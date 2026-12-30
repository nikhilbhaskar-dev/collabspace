import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  assigneeIds: z.array(z.string().uuid()).default([]),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  dueDate: z.coerce.date().nullable().optional(),
}).refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "Provide at least one field to update" }
);

export const assignTaskSchema = z.object({
  userIds: z.array(z.string().uuid()).max(50),
});

export const createTaskLabelSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i, "Color must be a hex value").default("#64748b"),
});

export const updateTaskLabelSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  color: z.string().trim().regex(/^#[0-9a-f]{6}$/i, "Color must be a hex value").optional(),
}).refine(
  (data) => Object.values(data).some((value) => value !== undefined),
  { message: "Provide at least one field to update" }
);

export const assignLabelSchema = z.object({
  labelIds: z.array(z.string().uuid()).max(50),
});

export const listTasksSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  assigneeId: z.string().uuid().optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z
    .enum(["createdAt", "dueDate", "priority", "number"])
    .default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
