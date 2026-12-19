import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Lock,
  Mail,
  Presentation,
  ShieldCheck,
  User as UserIcon,
  Users,
} from "lucide-react";
import { getHomePathForRole } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import type { UserRole } from "../types/api";

export function RegisterPage() {
  const { user, isLoading, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("STUDENT");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const createdUser = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      navigate(getHomePathForRole(createdUser.role), { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to create account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-aside" aria-label="CourseHub overview">
        <div className="brand-mark">
          <span className="brand-icon" aria-hidden="true">
            <GraduationCap size={20} />
          </span>
          <span>CourseHub</span>
        </div>

        <div className="auth-aside-content">
          <div className="auth-eyebrow">FSD-23 · Role-Based Access</div>
          <h1>Get started as a Student or Instructor</h1>
          <p>
            Choose your account role to unlock tailored dashboards. Access permissions are strictly
            enforced by both the UI and backend APIs.
          </p>
          <ul className="auth-features">
            <li>
              <span>
                <CalendarClock size={14} />
              </span>
              Students enroll in open courses before the start date deadline
            </li>
            <li>
              <span>
                <Users size={14} />
              </span>
              Instructors publish courses and manage enrolled student statuses
            </li>
            <li>
              <span>
                <ShieldCheck size={14} />
              </span>
              Passwords securely hashed with bcrypt and protected by JWT
            </li>
          </ul>
        </div>

        <div className="auth-aside-footer">
          FastAPI + SQLAlchemy Backend · React + TypeScript Frontend
        </div>
      </section>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-mobile-brand brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <GraduationCap size={20} />
            </span>
            <span>CourseHub</span>
          </div>

          <div className="auth-card-header">
            <h2>Create your account</h2>
            <p>Register with your role to access the CourseHub portal.</p>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={17} />
                <span>{error}</span>
              </div>
            )}

            <div className="field">
              <span className="field-label">Select your role</span>
              <div className="role-selector" role="radiogroup" aria-label="Account role">
                <button
                  type="button"
                  role="radio"
                  aria-checked={role === "STUDENT"}
                  className={`role-option ${role === "STUDENT" ? "selected" : ""}`}
                  onClick={() => setRole("STUDENT")}
                >
                  <span className="role-option-title">
                    <BookOpen size={15} />
                    Student
                  </span>
                  <span className="role-option-desc">
                    Browse courses, enroll before deadlines &amp; view status
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={role === "INSTRUCTOR"}
                  className={`role-option ${role === "INSTRUCTOR" ? "selected" : ""}`}
                  onClick={() => setRole("INSTRUCTOR")}
                >
                  <span className="role-option-title">
                    <Presentation size={15} />
                    Instructor
                  </span>
                  <span className="role-option-desc">
                    Create courses, set start dates &amp; manage rosters
                  </span>
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="register-name">
                Full name
              </label>
              <div className="input-with-icon">
                <UserIcon size={16} className="input-icon" />
                <input
                  id="register-name"
                  className="input"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g., Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={120}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="register-email">
                Email address
              </label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  id="register-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="register-password">
                Password
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="register-password"
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  maxLength={128}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={isSubmitting}
            >
              {isSubmitting && <span className="spinner" />}
              Create {role === "INSTRUCTOR" ? "Instructor" : "Student"} account
            </button>
          </form>

          <div className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
