import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ProtectedRoute, getHomePathForRole } from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { InstructorCatalogPage } from "./pages/InstructorCatalogPage";
import { InstructorCourseEnrollmentsPage } from "./pages/InstructorCourseEnrollmentsPage";
import { InstructorDashboardPage } from "./pages/InstructorDashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RegisterPage } from "./pages/RegisterPage";
import { StudentCoursesPage } from "./pages/StudentCoursesPage";
import { StudentEnrollmentsPage } from "./pages/StudentEnrollmentsPage";

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="fullscreen-loader">
        <span className="spinner spinner-lg" />
        <span>Loading CourseHub…</span>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Student routes */}
            <Route element={<ProtectedRoute allowedRole="STUDENT" />}>
              <Route path="/student" element={<AppShell />}>
                <Route index element={<StudentCoursesPage />} />
                <Route path="enrollments" element={<StudentEnrollmentsPage />} />
              </Route>
            </Route>

            {/* Instructor routes */}
            <Route element={<ProtectedRoute allowedRole="INSTRUCTOR" />}>
              <Route path="/instructor" element={<AppShell />}>
                <Route index element={<InstructorDashboardPage />} />
                <Route path="catalog" element={<InstructorCatalogPage />} />
                <Route
                  path="courses/:courseId/enrollments"
                  element={<InstructorCourseEnrollmentsPage />}
                />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
