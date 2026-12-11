import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api from "../api.js";
import { isLoggedIn } from "../auth.js";
import { errorMessage } from "../utils.js";
import "./Login.css";

const RESEND_SECONDS = 60;

export default function ForgotPassword() {
  const [step, setStep] = useState(1); // 1 = enter email, 2 = enter OTP + new password
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const navigate = useNavigate();

  // Counts down the "Resend OTP" timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Already logged in, go straight to the dashboard
if (isLoggedIn()) {
    return <Navigate to="/dashboard" replace />;
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Asks the server to email an OTP (also used by "Resend")
  const requestOtp = async () => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data } = await api.post("/api/auth/forgot-password", { email: normalizedEmail });
      setInfo(data.message);
      setStep(2);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = (e) => {
    e.preventDefault();
    if (busy || !normalizedEmail) return;
    requestOtp();
  };

  const resend = () => {
    if (busy || cooldown > 0) return;
    setOtp("");
    requestOtp();
  };

  const changeEmail = () => {
    setStep(1);
    setOtp("");
    setNewPassword("");
    setConfirm("");
    setError("");
    setInfo("");
    setCooldown(0);
  };

  const submitReset = async (e) => {
    e.preventDefault();
    if (busy) return;

    if (!/^\d{6}$/.test(otp)) return setError("Enter the 6-digit OTP");
    if (newPassword.length < 8) return setError("Password must be at least 8 characters");
    if (newPassword.length > 72) return setError("Password must be at most 72 characters");
    if (newPassword !== confirm) return setError("The two passwords do not match");

    setBusy(true);
    setError("");
    try {
      await api.post("/api/auth/reset-password", {
        email: normalizedEmail,
        otp,
        newPassword,
      });
      navigate("/login", {
        replace: true,
        state: { message: "Password changed. Please log in with your new password." },
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">🔑</div>
        <h2>Forgot Password</h2>

        {step === 1 && (
          <>
            <p className="muted login-sub">
              Enter your registered email. We will send you a 6-digit OTP.
            </p>

            <form onSubmit={submitEmail}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoFocus
                required
              />

              {error && <div className="login-error" role="alert">{error}</div>}

              <button className="btn btn-primary btn-block" disabled={busy || !normalizedEmail}>
                {busy ? "Sending..." : "Send OTP"}
              </button>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <p className="muted login-sub">
              Enter the OTP sent to <strong>{normalizedEmail}</strong> and choose a new password.
            </p>

            {info && <div className="login-info" role="status">{info}</div>}

            <form onSubmit={submitReset}>
              <label htmlFor="otp">OTP</label>
              <input
                id="otp"
                className="otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="------"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoFocus
                required
              />

              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <small className="muted login-hint">At least 8 characters.</small>

              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />

              {error && <div className="login-error" role="alert">{error}</div>}

              <button className="btn btn-primary btn-block" disabled={busy}>
                {busy ? "Saving..." : "Change password"}
              </button>
            </form>

            <div className="login-row">
              <button type="button" className="login-linkbtn" onClick={changeEmail} disabled={busy}>
                Change email
              </button>
              <button type="button" className="login-linkbtn" onClick={resend}
                      disabled={busy || cooldown > 0}>
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </>
        )}

        <Link to="/login" className="login-back">← Back to login</Link>
      </div>
    </div>
  );
}