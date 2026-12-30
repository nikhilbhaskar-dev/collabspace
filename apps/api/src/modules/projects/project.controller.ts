import type { RequestHandler } from "express";
import * as projectService from "./project.service.js";

export const create: RequestHandler = async (req, res, next) => {
  try {
    const project = await projectService.createProject(
      String(req.params.workspaceId),
      res.locals.authUser.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (req, res, next) => {
  try {
    const projects = await projectService.getWorkspaceProjects(
      String(req.params.workspaceId),
      res.locals.authUser.id,
      res.locals.workspaceRole
    );

    res.json({
      success: true,
      data: { projects },
    });
  } catch (error) {
    next(error);
  }
};

export const getOne: RequestHandler = async (req, res, next) => {
  try {
    const project = await projectService.getProject(
      String(req.params.workspaceId),
      String(req.params.projectId)
    );

    res.json({
      success: true,
      data: { project: { ...project, role: res.locals.projectRole } },
    });
  } catch (error) {
    next(error);
  }
};

export const assignees: RequestHandler = async (req, res, next) => {
  try {
    const users = await projectService.getAssignableUsers(
      String(req.params.workspaceId),
      String(req.params.projectId)
    );

    res.json({ success: true, data: { users } });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const project = await projectService.updateProject(
      String(req.params.workspaceId),
      String(req.params.projectId),
      req.body
    );

    res.json({
      success: true,
      message: "Project updated successfully",
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    await projectService.deleteProject(
      String(req.params.workspaceId),
      String(req.params.projectId)
    );

    res.json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const members: RequestHandler = async (req, res, next) => {
  try {
    const members = await projectService.getProjectMembers(
      String(req.params.projectId)
    );

    res.json({
      success: true,
      data: { members },
    });
  } catch (error) {
    next(error);
  }
};

export const addMember: RequestHandler = async (req, res, next) => {
  try {
    const member = await projectService.addProjectMember(
      String(req.params.workspaceId),
      String(req.params.projectId),
      req.body.userId,
      req.body.role
    );

    res.status(201).json({
      success: true,
      message: "Project member added successfully",
      data: { member },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMember: RequestHandler = async (req, res, next) => {
  try {
    const member = await projectService.updateProjectMember(
      String(req.params.projectId),
      String(req.params.memberId),
      req.body.role
    );

    res.json({
      success: true,
      message: "Project member updated successfully",
      data: { member },
    });
  } catch (error) {
    next(error);
  }
};

export const removeMember: RequestHandler = async (req, res, next) => {
  try {
    await projectService.removeProjectMember(
      String(req.params.projectId),
      String(req.params.memberId)
    );

    res.json({
      success: true,
      message: "Project member removed successfully",
    });
  } catch (error) {
    next(error);
  }
};
