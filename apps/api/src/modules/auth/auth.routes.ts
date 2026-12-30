import { Router } from "express";
import { validate } from "../../middleware/validate.middleware.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from "./auth.validation.js";

import {
  register,
  login,
  logout,
  me,
  updateMe,
  updatePassword,
} from "./auth.controller.js";

import {
  loginLimiter,
  registerLimiter,
} from "../../middleware/rate-limit.middleware.js";
import { requireAuth } from "./auth.middleware.js";

const router = Router();

router.post("/register", registerLimiter, validate(registerSchema), register);
router.post("/login", validate(loginSchema), loginLimiter, login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);
router.patch("/me", requireAuth, validate(updateProfileSchema), updateMe);
router.post(
  "/change-password",
  requireAuth,
  validate(changePasswordSchema),
  updatePassword
);

export default router;
