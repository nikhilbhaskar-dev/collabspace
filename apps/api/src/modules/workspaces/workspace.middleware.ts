
import type { RequestHandler } from "express";
import { prisma } from "../../config/prisma.js";

type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export function requireWorkspaceRole(
  allowedRoles: WorkspaceRole[]
): RequestHandler {
  return async (req, res, next) => {
    try {
      const userId = res.locals.authUser?.id;
      const workspaceId = String(req.params.workspaceId ?? "");

      if (!userId) {
        throw httpError("Authentication required", 401);
      }

      if (!workspaceId) {
        throw httpError("Workspace ID is required", 400);
      }

      const membership = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId,
            userId,
          },
        },
      });

      if (!membership) {
        throw httpError("Workspace access denied", 403);
      }

      if (!allowedRoles.includes(membership.role as WorkspaceRole)) {
        throw httpError("Insufficient workspace permissions", 403);
      }

      res.locals.workspaceRole = membership.role;
      res.locals.workspaceId = workspaceId;

      next();
    } catch (error) {
      next(error);
    }
  };
}
