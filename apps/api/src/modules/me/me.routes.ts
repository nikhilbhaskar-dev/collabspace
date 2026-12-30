import { Router } from "express";

import { requireAuth } from "../auth/auth.middleware.js";
import { getMyTasks, getOverview } from "./me.service.js";

const router = Router();

router.use(requireAuth);

// Express 5 forwards rejected promises to the error handler.
router.get("/tasks", async (_req, res) => {
  const tasks = await getMyTasks(res.locals.authUser.id);
  res.json({ success: true, data: { tasks } });
});

router.get("/overview", async (_req, res) => {
  const overview = await getOverview(res.locals.authUser.id);
  res.json({ success: true, data: overview });
});

export default router;
