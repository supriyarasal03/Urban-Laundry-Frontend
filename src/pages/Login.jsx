import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import api from "../api.js";
import { clearNotice, isLoggedIn, peekNotice, saveSession } from "../auth.js";
import "./Login.css";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Message from the password reset page
  const successMessage = location.state?.message;

  // Message such as "You were logged out after 15 minutes of inactivity"
  const [sessionNotice] = useState(() => peekNotice());
  useEffect(() => {
    clearNotice();
  }, []);

  // Already logged in, go straight to the dashboard
  if (isLoggedIn()) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/login", {
        username: username.trim(),
        password,
      });
      saveSession(data);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (!err.response) {
        setError("Cannot reach the server. Please try again.");
      } else if (err.response.status === 401) {
        setError(err.response.data?.message || "Invalid username or password");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo"><img src="/images/urban-logo.jpeg" alt="Urban Laundry" /></div>
        <h2>Admin Login</h2>
        <p className="muted login-sub">
          Sign in to manage orders, prices and services.
        </p>

        {sessionNotice && <div className="login-info" role="status">{sessionNotice}</div>}
        {successMessage && <div className="login-success" role="status">{successMessage}</div>}

        <form onSubmit={handleSubmit}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoFocus
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          <Link to="/forgot-password" className="login-forgot">Forgot password?</Link>

          {error && <div className="login-error" role="alert">{error}</div>}

          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <Link to="/" className="login-back">← Back to home</Link>
      </div>
    </div>
  );
}