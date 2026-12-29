
import { prisma } from "../../config/prisma.js";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "./project.validation.js";

function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

function createProjectKey(name: string) {
  return name
    .replace(/[^a-zA-Z0-9]+/g, "")
    .slice(0, 6)
    .toUpperCase() || "PROJ";
}

function handleUniqueError(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  ) {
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

      await tx.projectMember.create({
        data: {
          projectId: project.id,
          userId,
          role: "LEAD",
        },
      });

      return project;
    });
  } catch (error) {
    handleUniqueError(error);
  }
}

export async function getWorkspaceProjects(workspaceId: string) {
  return prisma.project.findMany({
    where: { workspaceId },
    include: {
      _count: {
        select: {
          members: true,
          tasks: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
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
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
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

  await prisma.projectMember.delete({
    where: { id: memberId },
  });
}
