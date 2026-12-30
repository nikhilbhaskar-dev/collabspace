export type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
export type ProjectRole = "LEAD" | "MEMBER" | "VIEWER";
export type TaskCounts = Record<TaskStatus, number>;

export interface Person {
  id: string;
  name: string;
  email: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  role: WorkspaceRole;
  createdAt: string;
  _count: { members: number; projects: number };
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  role: WorkspaceRole;
  user: Person;
}

export interface ProjectMember {
  id: string;
  userId: string;
  role: ProjectRole;
  user: Person;
}

export interface Invitation {
  id: string;
  email: string;
  role: WorkspaceRole;
  expiresAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  key: string;
  color: string | null;
}

export interface ProjectListItem extends Project {
  taskCounts: TaskCounts;
  _count: { members: number; tasks: number };
}

export interface ProjectDetail extends Project {
  role: ProjectRole;
}

export interface ProjectSummary {
  id: string;
  name: string;
  key: string;
  color: string | null;
  workspaceId: string;
  workspace: { name: string };
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  number: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  assignees: { user: Person }[];
  labels: { label: Label }[];
  createdBy?: { id: string; name: string };
  _count?: { comments: number };
}

export type MyTask = Omit<Task, "assignees"> & { project: ProjectSummary };

export interface Comment {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  user: Person;
  replies?: Comment[];
}

export interface HistoryItem {
  id: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  changedBy: { id: string; name: string };
}

export interface Overview {
  stats: {
    workspaces: number;
    projects: number;
    openTasks: number;
    completedTasks: number;
  };
  upcoming: Omit<MyTask, "labels">[];
  projects: (ProjectSummary & { taskCounts: TaskCounts })[];
  activity: (HistoryItem & {
    task: {
      id: string;
      number: number;
      title: string;
      project: ProjectSummary;
    };
  })[];
}
