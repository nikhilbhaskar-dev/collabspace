import type { RequestHandler } from "express";
import * as workspaceService from "./workspace.service.js";

export const create: RequestHandler = async (req, res, next) => {
  try {
    const workspace = await workspaceService.createWorkspace(
      res.locals.authUser.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Workspace created successfully",
      data: { workspace },
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (_req, res, next) => {
  try {
    const workspaces = await workspaceService.getUserWorkspaces(
      res.locals.authUser.id
    );

    res.json({
      success: true,
      data: { workspaces },
    });
  } catch (error) {
    next(error);
  }
};

export const getOne: RequestHandler = async (req, res, next) => {
  try {
    const workspace = await workspaceService.getWorkspace(
      String(req.params.workspaceId)
    );

    res.json({
      success: true,
      data: { workspace: { ...workspace, role: res.locals.workspaceRole } },
    });
  } catch (error) {
    next(error);
  }
};

export const leave: RequestHandler = async (req, res, next) => {
  try {
    await workspaceService.leaveWorkspace(
      String(req.params.workspaceId),
      res.locals.authUser.id
    );

    res.json({ success: true, message: "You left the workspace" });
  } catch (error) {
    next(error);
  }
};

export const invitations: RequestHandler = async (req, res, next) => {
  try {
    const invitations = await workspaceService.listPendingInvitations(
      String(req.params.workspaceId)
    );

    res.json({ success: true, data: { invitations } });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const workspace = await workspaceService.updateWorkspace(
      String(req.params.workspaceId),
      req.body
    );

    res.json({
      success: true,
      message: "Workspace updated successfully",
      data: { workspace },
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    await workspaceService.deleteWorkspace(
      String(req.params.workspaceId)
    );

    res.json({
      success: true,
      message: "Workspace deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const members: RequestHandler = async (req, res, next) => {
  try {
    const members = await workspaceService.getWorkspaceMembers(
      String(req.params.workspaceId)
    );

    res.json({
      success: true,
      data: { members },
    });
  } catch (error) {
    next(error);
  }
};

export const updateRole: RequestHandler = async (req, res, next) => {
  try {
    const member = await workspaceService.updateMemberRole(
      String(req.params.workspaceId),
      String(req.params.memberId),
      req.body.role,
      res.locals.workspaceRole
    );

    res.json({
      success: true,
      message: "Member role updated successfully",
      data: { member },
    });
  } catch (error) {
    next(error);
  }
};

export const removeMember: RequestHandler = async (req, res, next) => {
  try {
    await workspaceService.removeMember(
      String(req.params.workspaceId),
      String(req.params.memberId),
      res.locals.authUser.id,
      res.locals.workspaceRole
    );

    res.json({
      success: true,
      message: "Member removed successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const invite: RequestHandler = async (req, res, next) => {
  try {
    const result = await workspaceService.createInvitation(
      String(req.params.workspaceId),
      res.locals.authUser.id,
      req.body.email,
      req.body.role,
      res.locals.workspaceRole
    );

    res.status(201).json({
      success: true,
      message: "Invitation created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const acceptInvite: RequestHandler = async (req, res, next) => {
  try {
    const result = await workspaceService.acceptInvitation(
      req.body.token,
      res.locals.authUser.id
    );

    res.json({
      success: true,
      message: "Invitation accepted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const revokeInvite: RequestHandler = async (req, res, next) => {
  try {
    const invitation = await workspaceService.revokeInvitation(
      String(req.params.workspaceId),
      String(req.params.invitationId)
    );

    res.json({
      success: true,
      message: "Invitation revoked successfully",
      data: { invitation },
    });
  } catch (error) {
    next(error);
  }
};
