import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import {
  registerUser,
  loginUser,
  createSessionForUser,
  revokeSession,
  updateProfile,
  changePassword,
} from "./auth.service.js";

export const COOKIE_NAME = "collabspace_session";

const cookieOptions = {
  httpOnly: true,
  // Browsers reject SameSite=None cookies that are not Secure.
  secure: env.IS_PRODUCTION || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
  path: "/",
};

export const register: RequestHandler = async (req, res, next) => {
  try {
    const user = await registerUser(req.body);

    const session = await createSessionForUser(user.id);

    res.cookie(COOKIE_NAME, session.token, {
      ...cookieOptions,
      expires: session.expiresAt,
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    const result = await loginUser(req.body);

    res.cookie(COOKIE_NAME, result.token, {
      ...cookieOptions,
      expires: result.expiresAt,
    });

    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: { user: result.user },
    });
  } catch (error) {
    next(error);
  }
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (token) {
      await revokeSession(token);
    }

    res.clearCookie(COOKIE_NAME, cookieOptions);

    res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: { user: res.locals.authUser },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMe: RequestHandler = async (req, res, next) => {
  try {
    const user = await updateProfile(res.locals.authUser.id, req.body);

    res.json({ success: true, message: "Profile updated", data: { user } });
  } catch (error) {
    next(error);
  }
};

export const updatePassword: RequestHandler = async (req, res, next) => {
  try {
    await changePassword(
      res.locals.authUser.id,
      req.cookies[COOKIE_NAME],
      req.body
    );

    res.json({ success: true, message: "Password changed" });
  } catch (error) {
    next(error);
  }
};
