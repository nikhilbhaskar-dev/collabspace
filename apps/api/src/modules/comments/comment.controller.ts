
import type { RequestHandler } from "express";
import * as commentService from "./comment.service.js";

function getIds(req: Parameters<RequestHandler>[0]) {
  return {
    workspaceId: String(req.params.workspaceId),
    projectId: String(req.params.projectId),
    taskId: String(req.params.taskId),
    commentId: String(req.params.commentId ?? ""),
  };
}

export const create: RequestHandler = async (req, res, next) => {
  try {
    const ids = getIds(req);

    const comment = await commentService.createComment(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      res.locals.authUser.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Comment added successfully",
      data: { comment },
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (req, res, next) => {
  try {
    const ids = getIds(req);

    const comments = await commentService.listComments(
      ids.workspaceId,
      ids.projectId,
      ids.taskId
    );

    res.json({
      success: true,
      data: { comments },
    });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const ids = getIds(req);

    const comment = await commentService.updateComment(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      ids.commentId,
      res.locals.authUser.id,
      req.body
    );

    res.json({
      success: true,
      message: "Comment updated successfully",
      data: { comment },
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    const ids = getIds(req);

    await commentService.deleteComment(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      ids.commentId,
      res.locals.authUser.id
    );

    res.json({
      success: true,
      message: "Comment deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};
