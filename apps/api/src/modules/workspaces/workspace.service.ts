
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma.js";

const INVITATION_DURATION = 7 * 24 * 60 * 60 * 1000;

function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// --------------------------------------------------
// WORKSPACE MANAGEMENT
// --------------------------------------------------

export async function createWorkspace(
  userId: string,
  input: { name: string; description?: string | null }
) {
  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        ownerId: userId,
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId,
        role: "OWNER",
      },
    });

    return workspace;
  });
}

export async function getUserWorkspaces(userId: string) {
  return prisma.workspace.findMany({
    where: {
      members: {
        some: { userId },
      },
    },
    include: {
      _count: {
        select: {
          members: true,
          projects: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getWorkspace(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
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
        orderBy: { joinedAt: "asc" },
      },
      _count: {
        select: {
          projects: true,
          documents: true,
        },
      },
    },
  });

  if (!workspace) {
    throw httpError("Workspace not found", 404);
  }

  return workspace;
}

export async function updateWorkspace(
  workspaceId: string,
  input: { name?: string; description?: string | null }
) {
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: input,
  });
}

export async function deleteWorkspace(workspaceId: string) {
  await prisma.workspace.delete({
    where: { id: workspaceId },
  });
}

// --------------------------------------------------
// WORKSPACE MEMBERS
// --------------------------------------------------

export async function getWorkspaceMembers(workspaceId: string) {
  return prisma.workspaceMember.findMany({
    where: { workspaceId },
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

export async function updateMemberRole(
  workspaceId: string,
  memberId: string,
  role: "ADMIN" | "MEMBER" | "VIEWER",
  actorRole: string
) {
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
  });

  if (!member) {
    throw httpError("Workspace member not found", 404);
  }

  if (member.role === "OWNER") {
    throw httpError("The workspace owner role cannot be changed", 403);
  }

  if (actorRole === "ADMIN" && role === "ADMIN") {
    throw httpError("Admins cannot promote members to admin", 403);
  }

  return prisma.workspaceMember.update({
    where: { id: memberId },
    data: { role },
  });
}

export async function removeMember(
  workspaceId: string,
  memberId: string,
  actorUserId: string,
  actorRole: string
) {
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
  });

  if (!member) {
    throw httpError("Workspace member not found", 404);
  }

  if (member.role === "OWNER") {
    throw httpError("The workspace owner cannot be removed", 403);
  }

  if (actorRole === "ADMIN" && member.role === "ADMIN") {
    throw httpError("Admins cannot remove other admins", 403);
  }

  if (member.userId === actorUserId) {
    throw httpError("Use a leave-workspace action to leave", 400);
  }

  await prisma.workspaceMember.delete({
    where: { id: memberId },
  });
}

// --------------------------------------------------
// WORKSPACE INVITATIONS
// --------------------------------------------------

export async function createInvitation(
  workspaceId: string,
  invitedById: string,
  email: string,
  role: "ADMIN" | "MEMBER" | "VIEWER",
  actorRole: string
) {
  if (actorRole === "ADMIN" && role === "ADMIN") {
    throw httpError("Admins cannot invite other admins", 403);
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (user) {
    const existingMembership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: user.id,
        },
      },
    });

    if (existingMembership) {
      throw httpError("User is already a workspace member", 409);
    }
  }

  const existingInvitation = await prisma.invitation.findFirst({
    where: {
      workspaceId,
      email,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
  });

  if (existingInvitation) {
    throw httpError("A pending invitation already exists", 409);
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + INVITATION_DURATION);

  const invitation = await prisma.invitation.create({
    data: {
      workspaceId,
      invitedById,
      email,
      role,
      tokenHash,
      expiresAt,
    },
  });

  // Return the raw token once so it can be shared.
  return {
    invitation,
    token,
  };
}

// --------------------------------------------------
// ACCEPT INVITATION
// --------------------------------------------------

export async function acceptInvitation(
  token: string,
  userId: string
) {
  const hashedToken = hashToken(token);

  return prisma.$transaction(async (tx) => {
    // Find invitation using the correct Prisma model and field.
    const invitation = await tx.invitation.findUnique({
      where: {
        tokenHash: hashedToken,
      },
    });

    if (!invitation) {
      throw httpError("Invalid invitation", 404);
    }

    if (invitation.status !== "PENDING") {
      throw httpError("Invitation is no longer valid", 400);
    }

    if (invitation.expiresAt < new Date()) {
      throw httpError("Invitation has expired", 400);
    }

    // Verify invited user's email.
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    if (
      !user ||
      user.email.toLowerCase() !== invitation.email.toLowerCase()
    ) {
      throw httpError(
        "This invitation belongs to a different email address",
        403
      );
    }

    // Add user to workspace.
    await tx.workspaceMember.create({
      data: {
        workspaceId: invitation.workspaceId,
        userId,
        role: invitation.role,
      },
    });

    // Fetch existing projects in this workspace.
    const projects = await tx.project.findMany({
      where: {
        workspaceId: invitation.workspaceId,
      },
      select: {
        id: true,
      },
    });

    // Automatically grant project membership.
    if (projects.length > 0) {
      await tx.projectMember.createMany({
        data: projects.map((project) => ({
          projectId: project.id,
          userId,
          role:
            invitation.role === "VIEWER"
              ? "VIEWER"
              : "MEMBER",
        })),
        skipDuplicates: true,
      });
    }

    // Update the correct invitation model.
    await tx.invitation.update({
      where: {
        id: invitation.id,
      },
      data: {
        status: "ACCEPTED",
      },
    });

    return {
      workspaceId: invitation.workspaceId,
      role: invitation.role,
    };
  });
}

// --------------------------------------------------
// REVOKE INVITATION
// --------------------------------------------------

export async function revokeInvitation(
  workspaceId: string,
  invitationId: string
) {
  const invitation = await prisma.invitation.findFirst({
    where: {
      id: invitationId,
      workspaceId,
      status: "PENDING",
    },
  });

  if (!invitation) {
    throw httpError("Pending invitation not found", 404);
  }

  return prisma.invitation.update({
    where: { id: invitationId },
    data: { status: "REVOKED" },
  });
}
