import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { errorMessage, get } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { Workspace } from "./types";

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · CollabSpace` : "CollabSpace";
  }, [title]);
}

interface ActionOptions<Result> {
  success?: string;
  onSuccess?: (result: Result) => void;
  /** Set when the form shows the error itself. */
  inlineError?: boolean;
}

/** A mutation that refreshes on-screen data and reports the outcome. */
export function useAction<Result, Variables = void>(
  action: (variables: Variables) => Promise<Result>,
  { success, onSuccess, inlineError }: ActionOptions<Result> = {}
) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: action,
    onSuccess: (result) => {
      onSuccess?.(result);
      if (success) toast(success);
    },
    onError: (error) => {
      if (!inlineError) toast(errorMessage(error), "error");
    },
    // Only queries that are on screen are refetched right away.
    onSettled: () => {
      void queryClient.invalidateQueries();
    },
  });
}

export function useWorkspaces() {
  return useQuery({
    queryKey: ["workspaces"],
    queryFn: async () =>
      (await get<{ workspaces: Workspace[] }>("/workspaces")).workspaces,
  });
}
