
import { z } from "zod";

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  parentId: z.string().uuid().nullable().optional(),
  mentionUserIds: z.array(z.string().uuid()).max(50).default([]),
});

export const updateCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  mentionUserIds: z.array(z.string().uuid()).max(50).optional(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
