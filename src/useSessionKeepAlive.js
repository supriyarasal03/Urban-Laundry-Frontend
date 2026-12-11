import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api.js";
import { endSession, getToken, saveToken, tokenExpiresAt } from "./auth.js";

const IDLE_LIMIT_MS = 15 * 60 * 1000;     // logout after 15 minutes without activity
const REFRESH_WINDOW_MS = 5 * 60 * 1000;  // refresh when 5 minutes or less are left
const CHECK_EVERY_MS = 30 * 1000;

const IDLE_MESSAGE = "You were logged out after 15 minutes of inactivity. Please log in again.";
const EXPIRED_MESSAGE = "Your session has expired. Please log in again.";
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];

// While the user is working, the login token is renewed quietly.
// When the user does nothing for 15 minutes, they are logged out.
export default function useSessionKeepAlive() {
  const navigate = useNavigate();
  const lastActivity = useRef(Date.now());
  const lastRefresh = useRef(0);
  const refreshing = useRef(false);

  useEffect(() => {
    const logout = (message) => {
      endSession(message);
      navigate("/login", { replace: true });
    };

    const onActivity = () => {
      const now = Date.now();
      // The tab was asleep for too long: do not count this movement as activity
      if (now - lastActivity.current >= IDLE_LIMIT_MS) {
        logout(IDLE_MESSAGE);
        return;
      }
      lastActivity.current = now;
    };

    const check = async () => {
      const token = getToken();
      if (!token) {
        logout();
        return;
      }

      const now = Date.now();
      const expiresAt = tokenExpiresAt(token);

      if (now - lastActivity.current >= IDLE_LIMIT_MS) {
        logout(IDLE_MESSAGE);
        return;
      }
      if (expiresAt && expiresAt <= now) {
        logout(EXPIRED_MESSAGE);
        return;
      }

      // Renew only if the user did something since the last renewal
      const nearExpiry = expiresAt && expiresAt - now <= REFRESH_WINDOW_MS;
      const wasActive = lastActivity.current > lastRefresh.current;

      if (nearExpiry && wasActive && !refreshing.current) {
        refreshing.current = true;
        try {
          const { data } = await api.post("/api/auth/refresh");
          saveToken(data.token);
          lastRefresh.current = Date.now();
        } catch {
          // A 401 is handled in api.js. Other errors: try again at the next check.
        } finally {
          refreshing.current = false;
        }
      }
    };

    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = setInterval(check, CHECK_EVERY_MS);
    check();

    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      clearInterval(timer);
    };
  }, [navigate]);
}