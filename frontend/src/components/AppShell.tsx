import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getInitials } from "../lib/format";
import { RoleBadge } from "./StatusBadge";

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const isInstructor = user.role === "INSTRUCTOR";

  const navItems = isInstructor
    ? [
        { to: "/instructor", label: "My Courses", icon: LayoutDashboard, end: true },
        { to: "/instructor/catalog", label: "All Courses", icon: Library, end: false },
      ]
    : [
        { to: "/student", label: "Available Courses", icon: BookOpen, end: true },
        { to: "/student/enrollments", label: "My Enrollments", icon: ClipboardList, end: false },
      ];

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <GraduationCap size={20} />
            </span>
            <span>CourseHub</span>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-section-label">
          {isInstructor ? "Instructor Workspace" : "Student Workspace"}
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div style={{ paddingLeft: 6 }}>
            <RoleBadge role={user.role} />
          </div>
          <div className="user-card">
            <span className="avatar" aria-hidden="true">
              {getInitials(user.name)}
            </span>
            <div className="user-meta">
              <div className="user-name" title={user.name}>
                {user.name}
              </div>
              <div className="user-email" title={user.email}>
                {user.email}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-full btn-sm" onClick={handleLogout}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="mobile-topbar">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <GraduationCap size={18} />
            </span>
            <span>CourseHub</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
