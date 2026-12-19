import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarClock,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getHomePathForRole } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const signedInUser = await login({
        email: email.trim(),
        password,
      });
      navigate(getHomePathForRole(signedInUser.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in. Please try again.");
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
          <div className="auth-eyebrow">FSD-23 · Placement Training Project</div>
          <h1>Course Enrollment Management System</h1>
          <p>
            A role-based platform where instructors create and manage courses with strict start-date
            deadlines, and students browse and track their enrollments in real time.
          </p>
          <ul className="auth-features">
            <li>
              <span>
                <CalendarClock size={14} />
              </span>
              Strict enrollment cutoff enforced after every course start date
            </li>
            <li>
              <span>
                <ShieldCheck size={14} />
              </span>
              JWT authentication with STUDENT &amp; INSTRUCTOR access control
            </li>
            <li>
              <span>
                <Users size={14} />
              </span>
              Live database-backed seat capacity &amp; enrollment rosters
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
            <h2>Sign in to your account</h2>
            <p>Enter your registered email and password to continue.</p>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={17} />
                <span>{error}</span>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="login-email">
                Email address
              </label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  id="login-email"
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
              <label className="field-label" htmlFor="login-password">
                Password
              </label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="login-password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              Sign in
            </button>
          </form>

          <div className="auth-footer">
            New to CourseHub? <Link to="/register">Create an account</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
