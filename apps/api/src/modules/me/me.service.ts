import { prisma } from "../../config/prisma.js";
import {
  countTasksByStatus,
  emptyTaskCounts,
} from "../projects/project.service.js";

// Mirrors requireWorkspaceRole + requireProjectRole: owners and admins see
// every project in their workspace, everyone else only the ones they joined.
function accessibleProject(userId: string) {
  return {
    OR: [
      {
        workspace: {
          members: {
            some: {
              userId,
              role: { in: ["OWNER" as const, "ADMIN" as const] },
            },
          },
        },
      },
      {
        workspace: { members: { some: { userId } } },
        members: { some: { userId } },
      },
    ],
  };
}

const projectSummary = {
  select: {
    id: true,
    name: true,
    key: true,
    color: true,
    workspaceId: true,
    workspace: { select: { name: true } },
  },
} as const;

export async function getMyTasks(userId: string) {
  return prisma.task.findMany({
    where: {
      assignees: { some: { userId } },
      project: accessibleProject(userId),
    },
    include: {
      project: projectSummary,
      labels: { include: { label: true } },
    },
    orderBy: [
      { dueDate: { sort: "asc", nulls: "last" } },
      { priority: "desc" },
      { createdAt: "desc" },
    ],
    take: 500,
  });
}

export async function getOverview(userId: string) {
  const project = accessibleProject(userId);
  const mine = { assignees: { some: { userId } }, project };

  const [
    workspaces,
    projects,
    openTasks,
    completedTasks,
    upcoming,
    recentProjects,
    activity,
  ] = await Promise.all([
    prisma.workspaceMember.count({ where: { userId } }),
    prisma.project.count({ where: project }),
    prisma.task.count({ where: { ...mine, status: { not: "DONE" } } }),
    prisma.task.count({ where: { ...mine, status: "DONE" } }),
    prisma.task.findMany({
      where: { ...mine, status: { not: "DONE" } },
      include: { project: projectSummary },
      orderBy: [
        { dueDate: { sort: "asc", nulls: "last" } },
        { priority: "desc" },
      ],
      take: 6,
    }),
    prisma.project.findMany({
      where: project,
      ...projectSummary,
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.taskHistory.findMany({
      where: { task: { project } },
      include: {
        changedBy: { select: { id: true, name: true } },
        task: {
          select: {
            id: true,
            number: true,
            title: true,
            project: projectSummary,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const counts = await countTasksByStatus(recentProjects.map(({ id }) => id));

  return {
    stats: { workspaces, projects, openTasks, completedTasks },
    upcoming,
    projects: recentProjects.map((item) => ({
      ...item,
      taskCounts: counts.get(item.id) ?? emptyTaskCounts(),
    })),
    activity,
  };
}
