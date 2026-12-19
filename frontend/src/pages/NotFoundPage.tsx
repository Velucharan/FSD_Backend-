import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { getHomePathForRole } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";

export function NotFoundPage() {
  const { user } = useAuth();
  const target = user ? getHomePathForRole(user.role) : "/login";

  return (
    <div className="fullscreen-loader" style={{ padding: 24, textAlign: "center" }}>
      <span className="state-icon">
        <Compass size={22} />
      </span>
      <h1 style={{ fontSize: 22, color: "var(--text-primary)" }}>Page not found</h1>
      <p style={{ maxWidth: 360 }}>
        The page you requested does not exist or you do not have access to it.
      </p>
      <Link to={target} className="btn btn-primary" style={{ marginTop: 6 }}>
        Go to {user ? "Dashboard" : "Sign in"}
      </Link>
    </div>
  );
}
