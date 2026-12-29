
import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  key: z.string().trim().min(2).max(12)
    .regex(/^[A-Za-z0-9]+$/, "Project key must be alphanumeric")
    .optional(),
  color: z.string().trim().max(30).nullable().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  key: z.string().trim().min(2).max(12)
    .regex(/^[A-Za-z0-9]+$/, "Project key must be alphanumeric")
    .optional(),
  color: z.string().trim().max(30).nullable().optional(),
}).refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "Provide at least one field to update" }
);

export const addProjectMemberSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["MEMBER", "VIEWER"]).default("MEMBER"),
});

export const updateProjectMemberSchema = z.object({
  role: z.enum(["MEMBER", "VIEWER"]),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
