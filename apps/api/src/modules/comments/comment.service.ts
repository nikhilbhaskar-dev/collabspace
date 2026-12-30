import { prisma } from "../../config/prisma.js";
import { httpError } from "../../lib/errors.js";
import type {
  CreateCommentInput,
  UpdateCommentInput,
} from "./comment.validation.js";

async function ensureTask(
  workspaceId: string,
  projectId: string,
  taskId: string
) {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      projectId,
      project: { workspaceId },
    },
    select: { id: true },
  });

  if (!task) throw httpError("Task not found", 404);
}

async function validateMentions(
  workspaceId: string,
  userIds: string[]
) {
  const uniqueIds = [...new Set(userIds)];

  if (uniqueIds.length === 0) return uniqueIds;

  const members = await prisma.workspaceMember.findMany({
    where: {
      workspaceId,
      userId: { in: uniqueIds },
    },
    select: { userId: true },
  });

  if (members.length !== uniqueIds.length) {
    throw httpError(
      "You can only mention members of this workspace",
      400
    );
  }

  return uniqueIds;
}

async function getCommentOrThrow(
  taskId: string,
  commentId: string
) {
  const comment = await prisma.comment.findFirst({
    where: { id: commentId, taskId },
    select: {
      id: true,
      taskId: true,
      userId: true,
      parentId: true,
    },
  });

  if (!comment) throw httpError("Comment not found", 404);

  return comment;
}

const commentInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
    },
  },
  mentions: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  },
};

export async function createComment(
  workspaceId: string,
  projectId: string,
  taskId: string,
  userId: string,
  input: CreateCommentInput
) {
  await ensureTask(workspaceId, projectId, taskId);

  const mentionUserIds = await validateMentions(
    workspaceId,
    input.mentionUserIds
  );

  if (input.parentId) {
    const parent = await getCommentOrThrow(taskId, input.parentId);

    // Keep replies one level deep for a simple discussion thread.
    if (parent.parentId) {
      throw httpError("Replies to replies are not supported", 400);
    }
  }

  return prisma.comment.create({
    data: {
      taskId,
      userId,
      content: input.content,
      parentId: input.parentId ?? null,
      mentions: {
        create: mentionUserIds.map((mentionedUserId) => ({
          userId: mentionedUserId,
        })),
      },
    },
    include: commentInclude,
  });
}

export async function listComments(
  workspaceId: string,
  projectId: string,
  taskId: string
) {
  await ensureTask(workspaceId, projectId, taskId);

  return prisma.comment.findMany({
    where: {
      taskId,
      parentId: null,
    },
    include: {
      ...commentInclude,
      replies: {
        orderBy: { createdAt: "asc" },
        include: commentInclude,
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function updateComment(
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string,
  userId: string,
  input: UpdateCommentInput
) {
  await ensureTask(workspaceId, projectId, taskId);

  const comment = await getCommentOrThrow(taskId, commentId);

  if (comment.userId !== userId) {
    throw httpError("You can only edit your own comments", 403);
  }

  // Leave existing mentions alone when the client does not send any.
  const mentionUserIds = input.mentionUserIds
    ? await validateMentions(workspaceId, input.mentionUserIds)
    : null;

  return prisma.$transaction(async (tx) => {
    if (mentionUserIds) {
      await tx.commentMention.deleteMany({
        where: { commentId },
      });
    }

    if (mentionUserIds && mentionUserIds.length > 0) {
      await tx.commentMention.createMany({
        data: mentionUserIds.map((mentionedUserId) => ({
          commentId,
          userId: mentionedUserId,
        })),
        skipDuplicates: true,
      });
    }

    return tx.comment.update({
      where: { id: commentId },
      data: { content: input.content },
      include: commentInclude,
    });
  });
}


export async function deleteComment(
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string,
  userId: string
) {
  await ensureTask(workspaceId, projectId, taskId);

  const comment = await getCommentOrThrow(taskId, commentId);

  if (comment.userId !== userId) {
    throw httpError("You can only delete your own comments", 403);
  }

  await prisma.$transaction(async (tx) => {
    // Remove replies first when deleting a parent comment.
    await tx.comment.deleteMany({
      where: { parentId: commentId },
    });

    await tx.comment.delete({
      where: { id: commentId },
    });
  });
}

