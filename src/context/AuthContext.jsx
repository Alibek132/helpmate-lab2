import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";

const AuthContext = createContext(null);
const tokenKey = "helpmate-token";
const userKey = "helpmate-user";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem(userKey);
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) return;
    api.me(token)
      .then(({ user: nextUser }) => {
        if (nextUser) setUser(nextUser);
        else logout();
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [token]);

  function saveSession(session) {
    localStorage.setItem(tokenKey, session.token);
    localStorage.setItem(userKey, JSON.stringify(session.user));
    setToken(session.token);
    setUser(session.user);
  }

  async function login(credentials) {
    const session = await api.login(credentials);
    saveSession(session);
    return session.user;
  }

  async function register(data) {
    const session = await api.register(data);
    saveSession(session);
    return session.user;
  }

  async function updateAvatar(image) {
    const result = await api.updateAvatar(image, token);
    localStorage.setItem(userKey, JSON.stringify(result.user));
    setUser(result.user);
  }

  function logout() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    setToken(null);
    setUser(null);
    setLoading(false);
  }

  const value = useMemo(
    () => ({ user, token, loading, login, register, updateAvatar, logout }),
    [user, token, loading],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
