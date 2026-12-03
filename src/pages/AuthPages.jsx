import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

function useDemoMode() {
  const [isDemo, setIsDemo] = useState(false);
  useEffect(() => {
    api.health().then(({ status }) => setIsDemo(status === "demo")).catch(() => {});
  }, []);
  return isDemo;
}

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "student@helpmate.kz", password: "student123" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isDemo = useDemoMode();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form);
      navigate("/profile");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-main auth-shell">
      <section className="auth-card">
        <h1>Вход в HelpMate</h1>
        <p>Войдите, чтобы отправлять отклики и управлять данными.</p>
        {isDemo && <p className="form-note">Демонстрационный режим: аккаунты сохраняются только в вашем браузере.</p>}
        {isDemo && <div className="demo-credentials">
          <strong>Студент:</strong> student@helpmate.kz / student123<br />
          <strong>Работодатель:</strong> employer@helpmate.kz / employer123
        </div>}
        <form className="auth-form" onSubmit={submit}>
          <label className="field"><span>Email</span><input className="input" type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label className="field"><span>Пароль</span><input className="input" type="password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Проверяем" : "Войти"}</button>
        </form>
        <p className="auth-footer">Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
      </section>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({ role: "student", name: "", email: "", password: "", city: "Алматы" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isDemo = useDemoMode();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await register(form);
      navigate("/profile");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-main auth-shell">
      <section className="auth-card">
        <h1>Создание аккаунта</h1>
        <p>Выберите роль. От неё зависят доступные действия.</p>
        {isDemo && <p className="form-note">Демонстрационный режим: аккаунт и данные сохраняются только в этом браузере и не видны другим пользователям.</p>}
        <form className="auth-form" onSubmit={submit}>
          <label className="field"><span>Роль</span><select className="select" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="student">Студент</option><option value="employer">Работодатель</option></select></label>
          <label className="field"><span>Имя</span><input className="input" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="field"><span>Email</span><input className="input" type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label className="field"><span>Город</span><input className="input" required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
          <label className="field"><span>Пароль</span><input className="input" type="password" minLength="6" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><small>Минимум 6 символов.</small></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Создаём" : "Зарегистрироваться"}</button>
        </form>
        <p className="auth-footer">Уже есть аккаунт? <Link to="/login">Войти</Link></p>
      </section>
    </div>
  );
}
