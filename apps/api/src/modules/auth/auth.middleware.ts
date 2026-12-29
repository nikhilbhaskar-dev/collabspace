
import type { RequestHandler } from "express";
import { getSessionUser } from "./auth.service.js";

const COOKIE_NAME = "collabspace_session";

export const requireAuth: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const session = await getSessionUser(token);

    if (!session) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });
      return;
    }

    res.locals.authUser = session.user;

    next();
  } catch (error) {
    next(error);
  }
};
