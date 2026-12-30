import {
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { LoaderCircle, TriangleAlert, X } from "lucide-react";

import { errorMessage } from "../../api/client";
import { STATUSES, PRIORITIES, PROJECT_COLORS } from "../../lib/format";
import type { TaskCounts, TaskPriority, TaskStatus } from "../../lib/types";

// ---------------------------------------------------------------- Buttons

const buttonStyles = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  secondary: "border border-control bg-surface text-ink hover:bg-sunken",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
  danger: "bg-danger text-on-danger hover:bg-danger-hover",
};

export function buttonClass(variant: keyof typeof buttonStyles = "primary") {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonStyles;
  loading?: boolean;
}

export function Button({
  variant,
  loading = false,
  type = "button",
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonClass(variant)} ${className}`}
      {...props}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-sunken hover:text-ink disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ Forms

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (props: { id: string; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children({ id, ...(hint ? { "aria-describedby": `${id}-hint` } : {}) })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger-ink"
    >
      {typeof error === "string" ? error : errorMessage(error)}
    </p>
  );
}

// ---------------------------------------------------------------- Dialogs

export function Modal({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // showModal() gives us the focus trap, inert background and Escape key;
  // close() hands focus back to whatever opened the dialog. It has to be a
  // layout effect: by the time others clean up, the dialog has left the page.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl bg-surface text-ink shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 pt-4 pr-3 pl-6">
        <div className="pt-2">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        <IconButton label="Close" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}

export function ConfirmDialog({
  title,
  description,
  action,
  loading,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  action: string;
  loading: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} description={description} onClose={onClose}>
      <div className="space-y-4">
        <FormError error={error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} data-autofocus>
            Cancel
          </Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>
            {action}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ----------------------------------------------------------- Page scaffold

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight break-words md:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-prose text-muted">{description}</p>
        )}
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  className = "",
  children,
}: {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-5 ${className}`}>
      {title && (
        <div className="mb-4 flex min-h-6 items-center justify-between gap-3">
          <h2 className="font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-control px-6 py-12 text-center">
      <h2 className="font-bold">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">{description}</p>
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  );
}

export function LoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="rounded-xl bg-danger-soft px-6 py-10 text-center">
      <TriangleAlert className="mx-auto text-danger-ink" aria-hidden />
      <p className="mt-3 font-semibold">{errorMessage(error)}</p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-sunken ${className}`} />;
}

export function LoadingBlocks({ count = 3, className = "h-40" }) {
  return (
    <div role="status" aria-label="Loading" className="contents">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className={className} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Display

export function Avatar({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0]?.[0] ?? "?") + (words.length > 1 ? words.at(-1)![0] : "");
  return (
    <span
      aria-hidden
      title={name}
      className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-ink uppercase"
    >
      {initials}
    </span>
  );
}

export function ProjectTile({
  project,
}: {
  project: { id: string; key: string; color: string | null };
}) {
  const fallback =
    PROJECT_COLORS[parseInt(project.id.slice(0, 4), 16) % PROJECT_COLORS.length]!;
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold text-white"
      style={{ backgroundColor: project.color ?? fallback.value }}
    >
      {project.key.slice(0, 3)}
    </span>
  );
}

export function StatusLabel({ status }: { status: TaskStatus }) {
  const { label, dot } = STATUSES.find(({ value }) => value === status)!;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

// Signal-strength bars: priority stays readable without relying on colour.
export function PriorityLabel({ priority }: { priority: TaskPriority }) {
  const level = PRIORITIES.findIndex(({ value }) => value === priority);
  const urgent = priority === "URGENT";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${urgent ? "text-danger-ink" : "text-muted"}`}
    >
      <span aria-hidden className="flex h-3 items-end gap-0.5">
        {[4, 6, 9, 12].map((height, index) => (
          <span
            key={height}
            style={{ height }}
            className={`w-0.75 rounded-sm bg-current ${index > level ? "opacity-25" : ""}`}
          />
        ))}
      </span>
      {PRIORITIES[level]!.label}
    </span>
  );
}

export function LabelChip({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line px-2 py-0.5 text-xs font-medium">
      <span
        aria-hidden
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="truncate">{name}</span>
    </span>
  );
}

export function ProgressBar({ counts }: { counts: TaskCounts }) {
  const total = STATUSES.reduce((sum, { value }) => sum + counts[value], 0);
  const summary =
    total === 0 ? "No tasks yet" : `${counts.DONE} of ${total} tasks done`;
  return (
    <div>
      <div aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-sunken">
        {total > 0 &&
          [...STATUSES].reverse().map(
            ({ value, dot }) =>
              value !== "TODO" &&
              counts[value] > 0 && (
                <span
                  key={value}
                  className={dot}
                  style={{ width: `${(counts[value] / total) * 100}%` }}
                />
              )
          )}
      </div>
      <p className="mt-2 text-xs text-muted">{summary}</p>
    </div>
  );
}
