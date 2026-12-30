import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";

import { api, get } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { timeAgo } from "../lib/format";
import { useAction } from "../lib/hooks";
import type { Comment } from "../lib/types";
import {
  Avatar,
  Button,
  ConfirmDialog,
  FormError,
  LoadError,
  LoadingBlocks,
  Panel,
} from "./ui";

export default function Comments({
  taskPath,
  canComment,
}: {
  taskPath: string;
  canComment: boolean;
}) {
  const path = `${taskPath}/comments`;
  const comments = useQuery({
    queryKey: ["comments", path],
    queryFn: async () => (await get<{ comments: Comment[] }>(path)).comments,
    refetchInterval: 15_000,
  });

  return (
    <Panel title="Comments">
      {comments.isPending ? (
        <LoadingBlocks count={2} className="mb-3 h-16" />
      ) : comments.isError && !comments.data ? (
        <LoadError error={comments.error} onRetry={() => void comments.refetch()} />
      ) : (
        <ul className="space-y-6">
          {comments.data?.map((comment) => (
            <li key={comment.id}>
              <CommentItem comment={comment} path={path} canComment={canComment} />
            </li>
          ))}
          {comments.data?.length === 0 && (
            <li className="text-sm text-muted">
              {canComment
                ? "No comments yet. Ask a question or share an update."
                : "No comments yet."}
            </li>
          )}
        </ul>
      )}
      {canComment && (
        <div className="mt-6 border-t border-line pt-5">
          <CommentForm
            label="Add a comment"
            action="Comment"
            onSubmit={(content) => api.post(path, { content })}
          />
        </div>
      )}
    </Panel>
  );
}

function CommentForm({
  label,
  action,
  initial = "",
  onSubmit,
  onDone,
}: {
  label: string;
  action: string;
  initial?: string;
  onSubmit: (content: string) => Promise<unknown>;
  /** Present for reply and edit forms, which close when finished. */
  onDone?: () => void;
}) {
  const [content, setContent] = useState(initial);
  const submit = useAction(() => onSubmit(content.trim()), {
    inlineError: true,
    onSuccess: () => {
      setContent("");
      onDone?.();
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submit.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <textarea
        aria-label={label}
        placeholder={label}
        required
        rows={3}
        maxLength={5000}
        autoFocus={Boolean(onDone)}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        className="control"
      />
      <FormError error={submit.error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={!content.trim()} loading={submit.isPending}>
          {action}
        </Button>
        {onDone && (
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  path,
  canComment,
  isReply = false,
}: {
  comment: Comment;
  path: string;
  canComment: boolean;
  isReply?: boolean;
}) {
  const { user } = useAuth();
  const [mode, setMode] = useState<"view" | "edit" | "reply" | "delete">("view");
  const view = () => setMode("view");
  const isMine = comment.user.id === user!.id;

  const remove = useAction(() => api.delete(`${path}/${comment.id}`), {
    success: "Comment deleted",
    inlineError: true,
    onSuccess: view,
  });

  const linkStyle =
    "min-h-8 text-xs font-semibold text-muted hover:text-ink hover:underline";

  return (
    <div className="flex gap-3">
      <Avatar name={comment.user.name} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{comment.user.name}</span>{" "}
          <time
            dateTime={comment.createdAt}
            title={new Date(comment.createdAt).toLocaleString()}
            className="text-xs text-muted"
          >
            {timeAgo(comment.createdAt)}
            {comment.updatedAt !== comment.createdAt && " (edited)"}
          </time>
        </p>

        {mode === "edit" ? (
          <div className="mt-2">
            <CommentForm
              label="Edit comment"
              action="Save"
              initial={comment.content}
              onSubmit={(content) => api.patch(`${path}/${comment.id}`, { content })}
              onDone={view}
            />
          </div>
        ) : (
          <p className="mt-1 text-sm leading-6 break-words whitespace-pre-wrap">
            {comment.content}
          </p>
        )}

        {canComment && mode !== "edit" && (
          <div className="mt-1 flex gap-4">
            {!isReply && (
              <button type="button" className={linkStyle} onClick={() => setMode("reply")}>
                Reply
              </button>
            )}
            {isMine && (
              <>
                <button type="button" className={linkStyle} onClick={() => setMode("edit")}>
                  Edit
                </button>
                <button type="button" className={linkStyle} onClick={() => setMode("delete")}>
                  Delete
                </button>
              </>
            )}
          </div>
        )}

        {comment.replies && comment.replies.length > 0 && (
          <ul className="mt-4 space-y-4">
            {comment.replies.map((reply) => (
              <li key={reply.id}>
                <CommentItem comment={reply} path={path} canComment={canComment} isReply />
              </li>
            ))}
          </ul>
        )}

        {mode === "reply" && (
          <div className="mt-3">
            <CommentForm
              label={`Reply to ${comment.user.name}`}
              action="Reply"
              onSubmit={(content) =>
                api.post(path, { content, parentId: comment.id })
              }
              onDone={view}
            />
          </div>
        )}
      </div>

      {mode === "delete" && (
        <ConfirmDialog
          title="Delete this comment?"
          description={
            comment.replies?.length
              ? "Its replies are deleted too. This can't be undone."
              : "This can't be undone."
          }
          action="Delete comment"
          loading={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate()}
          onClose={view}
        />
      )}
    </div>
  );
}
