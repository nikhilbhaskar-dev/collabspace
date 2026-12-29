
import { Router } from "express";
import { validate } from "../../middleware/validate.middleware.js";
import {
  registerSchema,
  loginSchema,
} from "./auth.validation.js";

import {
  register,
  login,
  logout,
  me,
} from "./auth.controller.js";

import { requireAuth } from "./auth.middleware.js";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);

export default router;
