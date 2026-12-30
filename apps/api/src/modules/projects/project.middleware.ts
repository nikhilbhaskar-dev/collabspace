import type { RequestHandler } from "express";
import { prisma } from "../../config/prisma.js";
import { httpError } from "../../lib/errors.js";

type ProjectRole = "LEAD" | "MEMBER" | "VIEWER";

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

      // The project must belong to the workspace in the URL. Otherwise an
      // owner of one workspace could reach projects of another one.
      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId },
        select: { id: true },
      });

      if (!project) {
        throw httpError("Project not found", 404);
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

      // A workspace viewer is read-only everywhere, whatever the project says.
      const role: ProjectRole =
        workspaceRole === "VIEWER" ? "VIEWER" : membership.role;

      if (!allowedRoles.includes(role)) {
        throw httpError("Insufficient project permissions", 403);
      }

      res.locals.projectRole = role;
      next();
    } catch (error) {
      next(error);
    }
  };
}
