import { useQuery } from "@tanstack/react-query";

import { get } from "../api/client";
import type { Person, ProjectDetail } from "./types";

export function useProject(path: string) {
  return useQuery({
    queryKey: ["project", path],
    queryFn: async () => (await get<{ project: ProjectDetail }>(path)).project,
  });
}

/** People who can be assigned to this project's tasks. */
export function useAssignablePeople(path: string) {
  return useQuery({
    queryKey: ["project-people", path],
    queryFn: async () => (await get<{ users: Person[] }>(`${path}/assignees`)).users,
  });
}
