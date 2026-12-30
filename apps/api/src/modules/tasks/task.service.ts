import { prisma } from "../../config/prisma.js";
import { errorCode, httpError } from "../../lib/errors.js";
import { assignableUserWhere } from "../projects/project.service.js";
import type {
  CreateTaskInput,
  UpdateTaskInput,
} from "./task.validation.js";

async function ensureProject(workspaceId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });

  if (!project) {
    throw httpError("Project not found", 404);
  }
}

async function ensureAssignees(
  workspaceId: string,
  projectId: string,
  userIds: string[]
) {
  const uniqueIds = [...new Set(userIds)];

  if (uniqueIds.length === 0) return uniqueIds;

  const allowed = await prisma.user.count({
    where: {
      id: { in: uniqueIds },
      ...assignableUserWhere(workspaceId, projectId),
    },
  });

  if (allowed !== uniqueIds.length) {
    throw httpError("Every assignee must have access to this project", 400);
  }

  return uniqueIds;
}

export async function createTask(
  workspaceId: string,
  projectId: string,
  userId: string,
  input: CreateTaskInput
) {
  await ensureProject(workspaceId, projectId);

  const assigneeIds = await ensureAssignees(
    workspaceId,
    projectId,
    input.assigneeIds
  );

  return prisma.$transaction(async (tx) => {
    // Lock the project row so two tasks created at the same moment
    // cannot be given the same number.
    await tx.$queryRaw`
      SELECT id FROM projects WHERE id = ${projectId}::uuid FOR UPDATE
    `;

    const lastTask = await tx.task.findFirst({
      where: { projectId },
      orderBy: { number: "desc" },
      select: { number: true },
    });

    const number = (lastTask?.number ?? 0) + 1;

    const task = await tx.task.create({
      data: {
        projectId,
        createdById: userId,
        number,
        title: input.title,
        description: input.description ?? null,
        status: input.status ?? "TODO",
        priority: input.priority ?? "MEDIUM",
        dueDate: input.dueDate ?? null,
        completedAt: input.status === "DONE" ? new Date() : null,
        assignees: {
          create: assigneeIds.map((assigneeId) => ({
            userId: assigneeId,
          })),
        },
      },
      include: {
        assignees: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    await tx.taskHistory.create({
      data: {
        taskId: task.id,
        changedById: userId,
        field: "created",
        oldValue: null,
        newValue: task.title,
      },
    });

    return task;
  });
}

export async function getTasks(
  workspaceId: string,
  projectId: string,
  filters: {
    status?: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    assigneeId?: string;
    search?: string;
    page: number;
    limit: number;
    sortBy: "createdAt" | "dueDate" | "priority" | "number";
    order: "asc" | "desc";
  }
) {
  await ensureProject(workspaceId, projectId);

  const where = {
    projectId,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.assigneeId
      ? { assignees: { some: { userId: filters.assigneeId } } }
      : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" as const } },
            { description: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [tasks, total] = await prisma.$transaction([
    prisma.task.findMany({
      where,
      include: {
        assignees: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        labels: {
          include: { label: true },
        },
        _count: { select: { comments: true } },
      },
      orderBy: { [filters.sortBy]: filters.order },
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.task.count({ where }),
  ]);

  return {
    tasks,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getTask(
  workspaceId: string,
  projectId: string,
  taskId: string
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
    include: {
      assignees: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
            },
          },
        },
      },
      labels: { include: { label: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });

  if (!task) throw httpError("Task not found", 404);

  return task;
}

export async function updateTask(
  workspaceId: string,
  projectId: string,
  taskId: string,
  userId: string,
  input: UpdateTaskInput
) {
  const existing = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
  });

  if (!existing) throw httpError("Task not found", 404);

  const changes: Array<{
    field: string;
    oldValue: string | null;
    newValue: string | null;
  }> = [];

  // Dates are compared by value: two Date objects are never "===".
  const toText = (value: string | Date | null) =>
    value instanceof Date ? value.toISOString() : value;

  for (const field of [
    "title",
    "description",
    "status",
    "priority",
    "dueDate",
  ] as const) {
    const next = input[field];
    if (next === undefined) continue;

    const oldValue = toText(existing[field]);
    const newValue = toText(next);

    if (oldValue !== newValue) changes.push({ field, oldValue, newValue });
  }

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.update({
      where: { id: taskId },
      data: {
        ...input,
        ...(input.status === "DONE"
          ? { completedAt: existing.completedAt ?? new Date() }
          : input.status !== undefined
            ? { completedAt: null }
            : {}),
      },
    });

    for (const change of changes) {
      await tx.taskHistory.create({
        data: {
          taskId,
          changedById: userId,
          ...change,
        },
      });
    }

    return task;
  });
}

export async function deleteTask(
  workspaceId: string,
  projectId: string,
  taskId: string
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
    select: { id: true },
  });

  if (!task) throw httpError("Task not found", 404);

  await prisma.task.delete({ where: { id: taskId } });
}

export async function assignUsers(
  workspaceId: string,
  projectId: string,
  taskId: string,
  changedById: string,
  userIds: string[]
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
    select: {
      id: true,
      assignees: { select: { user: { select: { name: true } } } },
    },
  });

  if (!task) throw httpError("Task not found", 404);

  const uniqueIds = await ensureAssignees(
    workspaceId,
    projectId,
    userIds
  );

  return prisma.$transaction(async (tx) => {
    await tx.taskAssignee.deleteMany({ where: { taskId } });

    if (uniqueIds.length) {
      await tx.taskAssignee.createMany({
        data: uniqueIds.map((userId) => ({ taskId, userId })),
        skipDuplicates: true,
      });
    }

    const assignees = await tx.taskAssignee.findMany({
      where: { taskId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    const names = (list: { user: { name: string } }[]) =>
      list.map(({ user }) => user.name).sort().join(", ") || null;

    const oldValue = names(task.assignees);
    const newValue = names(assignees);

    if (oldValue !== newValue) {
      await tx.taskHistory.create({
        data: { taskId, changedById, field: "assignees", oldValue, newValue },
      });
    }

    return assignees;
  });
}

export async function getTaskHistory(
  workspaceId: string,
  projectId: string,
  taskId: string
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
    select: { id: true },
  });

  if (!task) throw httpError("Task not found", 404);

  return prisma.taskHistory.findMany({
    where: { taskId },
    include: {
      changedBy: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

// Task labels are scoped to a project.
export async function createTaskLabel(
  workspaceId: string,
  projectId: string,
  input: { name: string; color: string }
) {
  await ensureProject(workspaceId, projectId);

  try {
    return await prisma.taskLabel.create({
      data: { projectId, ...input },
    });
  } catch (error) {
    if (errorCode(error) === "P2002") {
      throw httpError("A label with this name already exists", 409);
    }
    throw error;
  }
}

export async function listTaskLabels(
  workspaceId: string,
  projectId: string
) {
  await ensureProject(workspaceId, projectId);

  return prisma.taskLabel.findMany({
    where: { projectId },
    orderBy: { name: "asc" },
  });
}

export async function updateTaskLabel(
  workspaceId: string,
  projectId: string,
  labelId: string,
  input: { name?: string; color?: string }
) {
  const label = await prisma.taskLabel.findFirst({
    where: { id: labelId, projectId, project: { workspaceId } },
  });

  if (!label) throw httpError("Label not found", 404);

  try {
    return await prisma.taskLabel.update({
      where: { id: labelId },
      data: input,
    });
  } catch (error) {
    if (errorCode(error) === "P2002") {
      throw httpError("A label with this name already exists", 409);
    }
    throw error;
  }
}

export async function deleteTaskLabel(
  workspaceId: string,
  projectId: string,
  labelId: string
) {
  const label = await prisma.taskLabel.findFirst({
    where: { id: labelId, projectId, project: { workspaceId } },
    select: { id: true },
  });

  if (!label) throw httpError("Label not found", 404);

  await prisma.taskLabel.delete({ where: { id: labelId } });
}

export async function assignLabels(
  workspaceId: string,
  projectId: string,
  taskId: string,
  labelIds: string[]
) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId, project: { workspaceId } },
    select: { id: true },
  });

  if (!task) throw httpError("Task not found", 404);

  const uniqueIds = [...new Set(labelIds)];

  const labels = await prisma.taskLabel.findMany({
    where: { id: { in: uniqueIds }, projectId },
    select: { id: true },
  });

  if (labels.length !== uniqueIds.length) {
    throw httpError("All labels must belong to this project", 400);
  }

  return prisma.$transaction(async (tx) => {
    await tx.taskLabelAssignment.deleteMany({ where: { taskId } });

    if (uniqueIds.length) {
      await tx.taskLabelAssignment.createMany({
        data: uniqueIds.map((labelId) => ({ taskId, labelId })),
        skipDuplicates: true,
      });
    }

    return tx.taskLabelAssignment.findMany({
      where: { taskId },
      include: { label: true },
    });
  });
}
