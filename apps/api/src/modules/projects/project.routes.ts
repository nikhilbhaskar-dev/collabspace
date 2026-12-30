import { Router } from "express";

import { validateIdParams } from "../../middleware/params.middleware.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { requireWorkspaceRole } from "../workspaces/workspace.middleware.js";
import { requireProjectRole } from "./project.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";

import {
  createProjectSchema,
  updateProjectSchema,
  addProjectMemberSchema,
  updateProjectMemberSchema,
} from "./project.validation.js";

import * as controller from "./project.controller.js";

const router = Router({ mergeParams: true });

validateIdParams(router, ["projectId", "memberId"]);

router.use(requireAuth);

// Create and list projects.
router.post(
  "/",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  validate(createProjectSchema),
  controller.create
);

router.get(
  "/",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  controller.list
);

// Project details.
router.get(
  "/:projectId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.getOne
);

// Update and delete.
router.patch(
  "/:projectId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  requireProjectRole(["LEAD"]),
  validate(updateProjectSchema),
  controller.update
);

router.delete(
  "/:projectId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  requireProjectRole(["LEAD"]),
  controller.remove
);

// People who can be assigned to tasks.
router.get(
  "/:projectId/assignees",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.assignees
);

// Project members.
router.get(
  "/:projectId/members",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.members
);

router.post(
  "/:projectId/members",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  requireProjectRole(["LEAD"]),
  validate(addProjectMemberSchema),
  controller.addMember
);

router.patch(
  "/:projectId/members/:memberId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  requireProjectRole(["LEAD"]),
  validate(updateProjectMemberSchema),
  controller.updateMember
);

router.delete(
  "/:projectId/members/:memberId",
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER"]),
  requireProjectRole(["LEAD"]),
  controller.removeMember
);

export default router;
