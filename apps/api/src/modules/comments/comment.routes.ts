import { Router } from "express";

import { validateIdParams } from "../../middleware/params.middleware.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { requireWorkspaceRole } from "../workspaces/workspace.middleware.js";
import { requireProjectRole } from "../projects/project.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";

import {
  createCommentSchema,
  updateCommentSchema,
} from "./comment.validation.js";

import * as controller from "./comment.controller.js";

const router = Router({ mergeParams: true });

validateIdParams(router, ["commentId"]);

router.use(requireAuth);
router.use(
  requireWorkspaceRole(["OWNER", "ADMIN", "MEMBER", "VIEWER"])
);

router.get(
  "/",
  requireProjectRole(["LEAD", "MEMBER", "VIEWER"]),
  controller.list
);

router.post(
  "/",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(createCommentSchema),
  controller.create
);

router.patch(
  "/:commentId",
  requireProjectRole(["LEAD", "MEMBER"]),
  validate(updateCommentSchema),
  controller.update
);

router.delete(
  "/:commentId",
  requireProjectRole(["LEAD", "MEMBER"]),
  controller.remove
);

export default router;
