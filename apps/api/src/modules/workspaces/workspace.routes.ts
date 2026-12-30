import { Router } from "express";

import { validateIdParams } from "../../middleware/params.middleware.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";

import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  updateMemberRoleSchema,
  inviteMemberSchema,
  acceptInvitationSchema,
} from "./workspace.validation.js";

import { requireWorkspaceRole } from "./workspace.middleware.js";

import * as controller from "./workspace.controller.js";

const router = Router();

validateIdParams(router, ["workspaceId", "memberId", "invitationId"]);

// All workspace routes require authentication.
router.use(requireAuth);

// Invitations: static route before /:workspaceId routes.
router.post(
  "/invitations/accept",
  validate(acceptInvitationSchema),
  controller.acceptInvite
);

// Workspace CRUD.
router.post(
  "/",
  validate(createWorkspaceSchema),
  controller.create
);

router.get("/", controller.list);

router.get(
  "/:workspaceId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  controller.getOne
);

router.patch(
  "/:workspaceId",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  validate(updateWorkspaceSchema),
  controller.update
);

router.delete(
  "/:workspaceId",
  requireWorkspaceRole(["OWNER"]),
  controller.remove
);

// Members.
router.get(
  "/:workspaceId/members",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  controller.members
);

router.patch(
  "/:workspaceId/members/:memberId/role",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  validate(updateMemberRoleSchema),
  controller.updateRole
);

router.delete(
  "/:workspaceId/members/:memberId",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  controller.removeMember
);

router.post(
  "/:workspaceId/leave",
  requireWorkspaceRole(["ADMIN", "MEMBER", "VIEWER", "OWNER"]),
  controller.leave
);

// Invitations.
router.get(
  "/:workspaceId/invitations",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  controller.invitations
);

router.post(
  "/:workspaceId/invitations",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  validate(inviteMemberSchema),
  controller.invite
);

router.delete(
  "/:workspaceId/invitations/:invitationId",
  requireWorkspaceRole(["OWNER", "ADMIN"]),
  controller.revokeInvite
);

export default router;
