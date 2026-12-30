import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";

import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import workspaceRoutes from "./modules/workspaces/workspace.routes.js";
import projectRoutes from "./modules/projects/project.routes.js";
import taskRoutes from "./modules/tasks/task.routes.js";
import commentRoutes from "./modules/comments/comment.routes.js";
import meRoutes from "./modules/me/me.routes.js";

import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { validateIdParams } from "./middleware/params.middleware.js";

const app = express();

// Behind a hosting proxy the client IP is in X-Forwarded-For.
if (env.IS_PRODUCTION) app.set("trust proxy", 1);

validateIdParams(app, ["workspaceId", "projectId", "taskId"]);

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_ORIGINS,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// API routes
app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/me", meRoutes);
app.use("/api/v1/workspaces", workspaceRoutes);
app.use("/api/v1/workspaces/:workspaceId/projects", projectRoutes);
app.use(
  "/api/v1/workspaces/:workspaceId/projects/:projectId/tasks",
  taskRoutes
);
app.use(
  "/api/v1/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/comments",
  commentRoutes
);

// Fallbacks
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
