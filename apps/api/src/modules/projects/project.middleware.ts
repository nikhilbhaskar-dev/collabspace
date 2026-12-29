
import type { RequestHandler } from "express";
import { prisma } from "../../config/prisma.js";

type ProjectRole = "LEAD" | "MEMBER" | "VIEWER";

function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export function requireProjectRole(
  allowedRoles: ProjectRole[]
): RequestHandler {
  return async (req, res, next) => {
    try {
      const projectId = String(req.params.projectId ?? "");
      const workspaceId = String(req.params.workspaceId ?? "");
      const userId = res.locals.authUser?.id;
      const workspaceRole = res.locals.workspaceRole;

      if (!projectId || !workspaceId || !userId) {
        throw httpError("Required project information is missing", 400);
      }

      // Workspace owners and admins can manage all projects.
      if (workspaceRole === "OWNER" || workspaceRole === "ADMIN") {
        res.locals.projectRole = "LEAD";
        return next();
      }

      const membership = await prisma.projectMember.findFirst({
        where: {
          projectId,
          project: { workspaceId },
          userId,
        },
      });

      if (!membership) {
        throw httpError("Project access denied", 403);
      }

      if (!allowedRoles.includes(membership.role as ProjectRole)) {
        throw httpError("Insufficient project permissions", 403);
      }

      res.locals.projectRole = membership.role;
      next();
    } catch (error) {
      next(error);
    }
  };
}
