// The only place that knows where the login is stored.
// sessionStorage = one login per browser tab, cleared when the tab is closed.

const TOKEN_KEY = "token";
const NAME_KEY = "name";
const ROLE_KEY = "role";
const NOTICE_KEY = "loginNotice";

// The old version kept the login in localStorage. Remove it so no old token stays behind.
["token", "name", "role"].forEach((k) => localStorage.removeItem(k));

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const isLoggedIn = () => !!getToken();
export const getName = () => sessionStorage.getItem(NAME_KEY) || "";

export function saveSession(data) {
  sessionStorage.setItem(TOKEN_KEY, token(data));
  sessionStorage.setItem(NAME_KEY, data.fullName || data.username);
  sessionStorage.setItem(ROLE_KEY, data.role);
}

function token(data) {
  return data.token;
}

// Used after a token refresh: only the token changes
export const saveToken = (token) => sessionStorage.setItem(TOKEN_KEY, token);

// Used after the profile is edited: only the shown name changes
export const saveName = (name) => sessionStorage.setItem(NAME_KEY, name);

// Logs out. The optional message is shown once on the login page.
export function endSession(message) {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(NAME_KEY);
  sessionStorage.removeItem(ROLE_KEY);
  if (message) sessionStorage.setItem(NOTICE_KEY, message);
}

export const peekNotice = () => sessionStorage.getItem(NOTICE_KEY);
export const clearNotice = () => sessionStorage.removeItem(NOTICE_KEY);

// Reads the expiry time (in milliseconds) from the token, or null if it cannot be read
export function tokenExpiresAt(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(part));
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}