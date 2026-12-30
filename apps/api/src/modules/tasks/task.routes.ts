import { Router } from "express";

import { validateIdParams } from "../../middleware/params.middleware.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { requireWorkspaceRole } from "../workspaces/workspace.middleware.js";
import { requireProjectRole } from "../projects/project.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";

import {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  createTaskLabelSchema,
  updateTaskLabelSchema,
  assignLabelSchema,
} from "./task.validation.js";

import * as controller from "./task.controller.js";

const router = Router({ mergeParams: true });

validateIdParams(router, ["taskId", "labelId"]);

router.use(requireAuth);
router.use(
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"])
);

// Task operations.
router.post(
  "/",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(createTaskSchema),
  controller.create
);

router.get(
  "/",
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.list
);

// Project task labels. Must come before "/:taskId", which would
// otherwise treat "labels" as a task id.
router.post(
  "/labels",
  requireProjectRole(["LEAD"]),
  validate(createTaskLabelSchema),
  controller.createLabel
);

router.get(
  "/labels",
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.listLabels
);

router.patch(
  "/labels/:labelId",
  requireProjectRole(["LEAD"]),
  validate(updateTaskLabelSchema),
  controller.updateLabel
);

router.delete(
  "/labels/:labelId",
  requireProjectRole(["LEAD"]),
  controller.deleteLabel
);

router.get(
  "/:taskId",
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.getOne
);

router.patch(
  "/:taskId",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(updateTaskSchema),
  controller.update
);

router.delete(
  "/:taskId",
  requireProjectRole(["LEAD"]),
  controller.remove
);

// Task assignments and history.
router.put(
  "/:taskId/assignees",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(assignTaskSchema),
  controller.assignUsers
);

router.get(
  "/:taskId/history",
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.history
);

router.put(
  "/:taskId/labels",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(assignLabelSchema),
  controller.assignLabels
);

export default router;
