import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { isAxiosError } from "axios";

import AppLayout from "./components/layout/AppLayout";
import AuthLayout from "./components/layout/AuthLayout";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import AcceptInvitationPage from "./pages/AcceptInvitationPage";
import DashboardPage from "./pages/DashboardPage";
import MyTasksPage from "./pages/MyTasksPage";
import ProjectsPage from "./pages/ProjectsPage";
import SettingsPage from "./pages/SettingsPage";
import TaskBoardPage from "./pages/TaskBoardPage";
import TaskDetailsPage from "./pages/TaskDetailsPage";
import WorkspacePage from "./pages/WorkspacePage";
import WorkspacesPage from "./pages/WorkspacesPage";
import { GuestRoute, ProtectedRoute } from "./routes/ProtectedRoute";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      // Retrying helps with network trouble, not with "forbidden".
      retry: (failures, error) =>
        failures < 1 &&
        !(isAxiosError(error) && (error.response?.status ?? 500) < 500),
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<GuestRoute />}>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/tasks" element={<MyTasksPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/workspaces" element={<WorkspacesPage />} />
                  <Route path="/workspaces/:workspaceId" element={<WorkspacePage />} />
                  <Route
                    path="/workspaces/:workspaceId/projects/:projectId"
                    element={<TaskBoardPage />}
                  />
                  <Route
                    path="/workspaces/:workspaceId/projects/:projectId/tasks/:taskId"
                    element={<TaskDetailsPage />}
                  />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/invitations/accept" element={<AcceptInvitationPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
