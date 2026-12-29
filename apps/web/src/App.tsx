
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";

import ProtectedRoute from "./routes/ProtectedRoute";

import AuthLayout from "./components/layout/AuthLayout";
import AppLayout from "./components/layout/AppLayout";

import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";

import DashboardPage from "./pages/DashboardPage";
import WorkspacesPage from "./pages/WorkspacesPage";
import ProjectsPage from "./pages/ProjectsPage";
import TaskBoardPage from "./pages/TaskBoardPage";
import TaskDetailsPage from "./pages/TaskDetailsPage";
import AcceptInvitationPage from "./pages/AcceptInvitationPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ComingSoon() {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900 p-8">
      <h1 className="text-2xl font-semibold">
        Coming soon
      </h1>

      <p className="mt-2 text-sm text-slate-400">
        This feature will be available in a future update.
      </p>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Authentication routes */}
            <Route element={<AuthLayout />}>
              <Route
                path="/login"
                element={<LoginPage />}
              />

              <Route
                path="/register"
                element={<RegisterPage />}
              />
            </Route>

            {/* Protected application routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route
                  path="/"
                  element={<DashboardPage />}
                />

                <Route
                  path="/workspaces"
                  element={<WorkspacesPage />}
                />

                <Route
                  path="/projects"
                  element={<ProjectsPage />}
                />

                {/* Project task board */}
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId"
                  element={<TaskBoardPage />}
                />

                {/* Individual task details */}
                <Route
                  path="/workspaces/:workspaceId/projects/:projectId/tasks/:taskId"
                  element={<TaskDetailsPage />}
                />

                <Route
                  path="/tasks"
                  element={<ComingSoon />}
                />

                <Route
                  path="/settings"
                  element={<ComingSoon />}
                />
                <Route
  path="/invitations/accept"
  element={<AcceptInvitationPage />}
/>
              </Route>
            </Route>

            {/* Unknown routes */}
            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
