import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";

type Tone = "success" | "error";
type ShowToast = (message: string, tone?: Tone) => void;

const ToastContext = createContext<ShowToast>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<
    { id: number; message: string; tone: Tone }[]
  >([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback<ShowToast>(
    (message, tone = "success") => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { id, message, tone }]);
      setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 md:inset-x-auto md:right-6 md:bottom-6 md:items-end"
      >
        {toasts.map(({ id, message, tone }) => (
          <div
            key={id}
            className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-lg bg-ink py-1 pr-1 pl-4 text-sm font-medium text-canvas shadow-lg"
          >
            {tone === "error" ? (
              <CircleAlert size={18} className="shrink-0" aria-label="Error" />
            ) : (
              <CircleCheck size={18} className="shrink-0" aria-hidden />
            )}
            <span className="py-2">{message}</span>
            <button
              onClick={() => dismiss(id)}
              aria-label="Dismiss"
              className="grid size-10 shrink-0 place-items-center rounded-md opacity-70 hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
