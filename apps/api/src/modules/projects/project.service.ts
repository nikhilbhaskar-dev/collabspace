import { prisma } from "../../config/prisma.js";
import { httpError, isUniqueViolation } from "../../lib/errors.js";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.validation.js";

function createProjectKey(name: string) {
  return name
    .replace(/[^a-zA-Z0-9]+/g, "")
    .slice(0, 6)
    .toUpperCase() || "PROJ";
}

function handleUniqueError(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw httpError("Project key already exists in this workspace", 409);
  }

  throw error;
}

export async function createProject(
  workspaceId: string,
  userId: string,
  input: CreateProjectInput
) {
  const key = input.key?.toUpperCase() ?? createProjectKey(input.name);

  try {
    return await prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          workspaceId,
          name: input.name,
          description: input.description ?? null,
          key,
          color: input.color ?? null,
        },
      });

      // Everyone in the workspace joins the project, matching what
      // happens when someone accepts an invitation later on.
      const workspaceMembers = await tx.workspaceMember.findMany({
        where: { workspaceId },
        select: { userId: true, role: true },
      });

      await tx.projectMember.createMany({
        data: workspaceMembers.map((member) => ({
          projectId: project.id,
          userId: member.userId,
          role:
            member.userId === userId
              ? ("LEAD" as const)
              : member.role === "VIEWER"
                ? ("VIEWER" as const)
                : ("MEMBER" as const),
        })),
      });

      return project;
    });
  } catch (error) {
    handleUniqueError(error);
  }
}

export async function getWorkspaceProjects(
  workspaceId: string,
  userId: string,
  workspaceRole: string
) {
  const managesWorkspace =
    workspaceRole === "OWNER" || workspaceRole === "ADMIN";

  const projects = await prisma.project.findMany({
    where: {
      workspaceId,
      // Only list projects the user is actually able to open.
      ...(managesWorkspace ? {} : { members: { some: { userId } } }),
    },
    include: {
      _count: { select: { members: true, tasks: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const counts = await countTasksByStatus(projects.map(({ id }) => id));

  return projects.map((project) => ({
    ...project,
    taskCounts: counts.get(project.id) ?? emptyTaskCounts(),
  }));
}

export type TaskCounts = {
  TODO: number;
  IN_PROGRESS: number;
  IN_REVIEW: number;
  DONE: number;
};

export function emptyTaskCounts(): TaskCounts {
  return { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 };
}

export async function countTasksByStatus(projectIds: string[]) {
  const groups = await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { projectId: { in: projectIds } },
    _count: { _all: true },
  });

  const counts = new Map<string, TaskCounts>();

  for (const group of groups) {
    const entry = counts.get(group.projectId) ?? emptyTaskCounts();
    entry[group.status] = group._count._all;
    counts.set(group.projectId, entry);
  }

  return counts;
}

// People who can open the project, and so can be given its tasks.
export async function getAssignableUsers(
  workspaceId: string,
  projectId: string
) {
  return prisma.user.findMany({
    where: assignableUserWhere(workspaceId, projectId),
    select: { id: true, name: true, email: true, avatarUrl: true },
    orderBy: { name: "asc" },
  });
}

export function assignableUserWhere(workspaceId: string, projectId: string) {
  return {
    workspaceMemberships: { some: { workspaceId } },
    OR: [
      { projectMemberships: { some: { projectId } } },
      {
        workspaceMemberships: {
          some: {
            workspaceId,
            role: { in: ["OWNER" as const, "ADMIN" as const] },
          },
        },
      },
    ],
  };
}

export async function getProject(
  workspaceId: string,
  projectId: string
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspaceId,
    },
    include: {
      members: {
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
      _count: {
        select: {
          tasks: true,
          documents: true,
        },
      },
    },
  });

  if (!project) {
    throw httpError("Project not found", 404);
  }

  return project;
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  input: UpdateProjectInput
) {
  try {
    const existing = await prisma.project.findFirst({
      where: { id: projectId, workspaceId },
      select: { id: true },
    });

    if (!existing) {
      throw httpError("Project not found", 404);
    }

    return await prisma.project.update({
      where: { id: projectId },
      data: {
        ...input,
        ...(input.key !== undefined
          ? { key: input.key.toUpperCase() }
          : {}),
      },
    });
  } catch (error) {
    handleUniqueError(error);
  }
}

export async function deleteProject(
  workspaceId: string,
  projectId: string
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });

  if (!project) {
    throw httpError("Project not found", 404);
  }

  await prisma.project.delete({
    where: { id: projectId },
  });
}

export async function getProjectMembers(projectId: string) {
  return prisma.projectMember.findMany({
    where: { projectId },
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
    orderBy: { joinedAt: "asc" },
  });
}

export async function addProjectMember(
  workspaceId: string,
  projectId: string,
  userId: string,
  role: "MEMBER" | "VIEWER"
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId },
    select: { id: true },
  });

  if (!project) {
    throw httpError("Project not found", 404);
  }

  const workspaceMember = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId,
      },
    },
  });

  if (!workspaceMember) {
    throw httpError("User must belong to the workspace first", 400);
  }

  try {
    return await prisma.projectMember.create({
      data: {
        projectId,
        userId,
        role,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw httpError("User is already a project member", 409);
    }

    throw error;
  }
}

export async function updateProjectMember(
  projectId: string,
  memberId: string,
  role: "MEMBER" | "VIEWER"
) {
  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  });

  if (!member) {
    throw httpError("Project member not found", 404);
  }

  if (member.role === "LEAD") {
    throw httpError("Project lead role cannot be changed here", 403);
  }

  return prisma.projectMember.update({
    where: { id: memberId },
    data: { role },
  });
}

export async function removeProjectMember(
  projectId: string,
  memberId: string
) {
  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  });

  if (!member) {
    throw httpError("Project member not found", 404);
  }

  if (member.role === "LEAD") {
    throw httpError("Project lead cannot be removed", 403);
  }

  const workspaceMember = await prisma.workspaceMember.findFirst({
    where: { userId: member.userId, workspace: { projects: { some: { id: projectId } } } },
    select: { role: true },
  });
  const keepsAccess =
    workspaceMember?.role === "OWNER" || workspaceMember?.role === "ADMIN";

  await prisma.$transaction([
    prisma.projectMember.delete({ where: { id: memberId } }),
    // Do not leave tasks assigned to someone who can no longer open them.
    prisma.taskAssignee.deleteMany({
      where: {
        userId: member.userId,
        task: { projectId: keepsAccess ? { in: [] } : projectId },
      },
    }),
  ]);
}
