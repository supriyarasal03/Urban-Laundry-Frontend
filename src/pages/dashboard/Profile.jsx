import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import api from "../../api.js";
import { saveName, saveToken } from "../../auth.js";
import Notice from "../../components/Notice.jsx";
import { errorMessage } from "../../utils.js";
import "./Profile.css";

export default function Profile() {
  const { setName } = useOutletContext();

  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  // Puts the saved profile into the form
  const fill = (p) => {
    setProfile(p);
    setUsername(p.username || "");
    setFullName(p.fullName || "");
    setEmail(p.email || "");
  };

  useEffect(() => {
    api.get("/api/admin/profile")
      .then(({ data }) => fill(data))
      .catch((err) => setNotice({ type: "error", text: errorMessage(err) }))
      .finally(() => setLoading(false));
  }, []);

  const usernameChanged = !!profile && username.trim() !== profile.username;
  const emailChanged =
    !!profile && email.trim().toLowerCase() !== (profile.email || "").toLowerCase();
  const nameChanged = !!profile && fullName.trim() !== (profile.fullName || "");
  const changed = usernameChanged || emailChanged || nameChanged;

  // Username and email changes need the current password
  const needsPassword = usernameChanged || emailChanged;

  const canSave =
    changed &&
    username.trim() !== "" &&
    fullName.trim() !== "" &&
    email.trim() !== "" &&
    (!needsPassword || currentPassword !== "");

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !canSave) return;
    setBusy(true);
    setNotice(null);
    try {
      const { data } = await api.put("/api/admin/profile", {
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        currentPassword,
      });

      // A changed username comes with a new token: save it, or the next request logs out
      if (data.token) saveToken(data.token);

      fill(data);
      setCurrentPassword("");

      // Update the name shown in the sidebar and top bar
      const display = data.fullName || data.username;
      saveName(display);
      setName(display);

      setNotice({ type: "success", text: "Profile updated" });
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    if (profile) fill(profile);
    setCurrentPassword("");
    setNotice(null);
  };

  const initial = (profile?.fullName || profile?.username || "A").charAt(0).toUpperCase();

  return (
    <>
      <div className="page-head">
        <h1>My Profile</h1>
        <p className="muted">Change your username, name and email. The email is used to reset your password.</p>
      </div>

      <Notice notice={notice} onClose={() => setNotice(null)} />

      <form className="panel profile-card" onSubmit={submit}>
        {loading ? (
          <p className="muted">Loading...</p>
        ) : !profile ? (
          <p className="muted">Could not load your profile.</p>
        ) : (
          <>
            <div className="profile-head">
              <span className="profile-avatar">{initial}</span>
              <div>
                <strong>{profile.fullName || profile.username}</strong>
                <small className="muted">{profile.role}</small>
              </div>
            </div>

            <div className="profile-form">
              <div className="field">
                <label htmlFor="pf-username">Username</label>
                <input
                  id="pf-username"
                  type="text"
                  value={username}
                  maxLength={50}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                  required
                />
                <span className="profile-hint">
                  You log in with this. 3 to 50 characters: letters, numbers, dot, underscore, dash.
                </span>
              </div>

              <div className="field">
                <label htmlFor="pf-name">Full name</label>
                <input
                  id="pf-name"
                  type="text"
                  value={fullName}
                  maxLength={100}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="pf-email">Email</label>
                <input
                  id="pf-email"
                  type="email"
                  value={email}
                  maxLength={150}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              {needsPassword && (
                <div className="field">
                  <label htmlFor="pf-password">Current password</label>
                  <input
                    id="pf-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <span className="profile-hint">
                    Needed to confirm a username or email change.
                  </span>
                </div>
              )}

              <div className="profile-actions">
                <button className="btn btn-primary" disabled={busy || !canSave}>
                  {busy ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy || !changed}
                  onClick={reset}
                >
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}
      </form>
    </>
  );
}