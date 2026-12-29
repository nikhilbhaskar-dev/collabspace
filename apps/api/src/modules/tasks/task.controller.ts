
import type { RequestHandler } from "express";
import * as taskService from "./task.service.js";

function routeIds(req: Parameters<RequestHandler>[0]) {
  return {
    workspaceId: String(req.params.workspaceId),
    projectId: String(req.params.projectId),
    taskId: String(req.params.taskId ?? ""),
  };
}

export const create: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    const task = await taskService.createTask(
      workspaceId,
      projectId,
      res.locals.authUser.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Task created successfully",
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    const result = await taskService.getTasks(
      workspaceId,
      projectId,
      {
        status: req.query.status as
          | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" | undefined,
        priority: req.query.priority as
          | "LOW" | "MEDIUM" | "HIGH" | "URGENT" | undefined,
        assigneeId: req.query.assigneeId as string | undefined,
        search: req.query.search as string | undefined,
        page: Math.max(1, Number(req.query.page) || 1),
        limit: Math.min(100, Math.max(1, Number(req.query.limit) || 20)),
        sortBy: (["createdAt", "dueDate", "priority", "number"].includes(
          String(req.query.sortBy)
        )
          ? String(req.query.sortBy)
          : "createdAt") as "createdAt" | "dueDate" | "priority" | "number",
        order: req.query.order === "asc" ? "asc" : "desc",
      }
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getOne: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    const task = await taskService.getTask(
      ids.workspaceId,
      ids.projectId,
      ids.taskId
    );

    res.json({ success: true, data: { task } });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    const task = await taskService.updateTask(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      res.locals.authUser.id,
      req.body
    );

    res.json({
      success: true,
      message: "Task updated successfully",
      data: { task },
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    await taskService.deleteTask(
      ids.workspaceId,
      ids.projectId,
      ids.taskId
    );

    res.json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const assignUsers: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    const assignees = await taskService.assignUsers(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      req.body.userIds
    );

    res.json({
      success: true,
      message: "Task assignees updated",
      data: { assignees },
    });
  } catch (error) {
    next(error);
  }
};

export const history: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    const history = await taskService.getTaskHistory(
      ids.workspaceId,
      ids.projectId,
      ids.taskId
    );

    res.json({ success: true, data: { history } });
  } catch (error) {
    next(error);
  }
};

export const createLabel: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    const label = await taskService.createTaskLabel(
      workspaceId,
      projectId,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Task label created",
      data: { label },
    });
  } catch (error) {
    next(error);
  }
};

export const listLabels: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    const labels = await taskService.listTaskLabels(
      workspaceId,
      projectId
    );

    res.json({ success: true, data: { labels } });
  } catch (error) {
    next(error);
  }
};

export const updateLabel: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    const label = await taskService.updateTaskLabel(
      workspaceId,
      projectId,
      String(req.params.labelId),
      req.body
    );

    res.json({
      success: true,
      message: "Task label updated",
      data: { label },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteLabel: RequestHandler = async (req, res, next) => {
  try {
    const { workspaceId, projectId } = routeIds(req);

    await taskService.deleteTaskLabel(
      workspaceId,
      projectId,
      String(req.params.labelId)
    );

    res.json({
      success: true,
      message: "Task label deleted",
    });
  } catch (error) {
    next(error);
  }
};

export const assignLabels: RequestHandler = async (req, res, next) => {
  try {
    const ids = routeIds(req);

    const assignments = await taskService.assignLabels(
      ids.workspaceId,
      ids.projectId,
      ids.taskId,
      req.body.labelIds
    );

    res.json({
      success: true,
      message: "Task labels updated",
      data: { assignments },
    });
  } catch (error) {
    next(error);
  }
};
