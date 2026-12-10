import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import ImagePicker from "../components/ImagePicker.jsx";
import UserAvatar from "../components/UserAvatar.jsx";

function LoginRequired() {
  return <EmptyState title="Войдите в аккаунт" text="Личный кабинет доступен после авторизации." action={<Link className="button button-primary" to="/login">Войти</Link>} />;
}

export function ProfilePage() {
  const { user, loading, updateAvatar } = useAuth();
  const [avatarError, setAvatarError] = useState("");
  if (loading) return <div className="page-main"><div className="container"><LoadingState /></div></div>;
  if (!user) return <div className="page-main"><div className="container"><LoginRequired /></div></div>;

  return (
    <div className="page-main"><div className="container">
      <section className="profile-header">
        <UserAvatar name={user.name} image={user.avatar_image} large />
        <div><p className="eyebrow">Личный кабинет</p><h1>{user.name}</h1><p>{user.role === "student" ? "Студент" : "Работодатель"}, {user.city}</p></div>
        <Link className="button button-primary" to={user.role === "student" ? "/post-resume" : "/post-job"}>{user.role === "student" ? "Изменить анкету" : "Создать вакансию"}</Link>
      </section>
      <section className="soft-card avatar-editor">
        <h2>Фото профиля</h2>
        <p>Аватар увидят другие пользователи рядом с вашей анкетой.</p>
        <ImagePicker label="Выберите аватар" value={user.avatar_image} onChange={async (image) => {
          setAvatarError("");
          try { await updateAvatar(image); } catch (error) { setAvatarError(error.message); }
        }} />
        {avatarError && <p className="form-error" role="alert">{avatarError}</p>}
      </section>
      <section className="dashboard-grid">
        <div className="dashboard-stat"><span>Роль</span><strong>{user.role === "student" ? "Студент" : "Компания"}</strong></div>
        <div className="dashboard-stat"><span>Город</span><strong>{user.city}</strong></div>
      </section>
      <div className="role-grid">
        <section className="soft-card"><h2>Отклики</h2><p>Просматривайте заявки и меняйте их статусы.</p><Link className="button button-secondary" to="/applications">Открыть отклики</Link></section>
        <section className="soft-card"><h2>Сообщения</h2><p>Продолжайте разговор со студентом или работодателем.</p><Link className="button button-secondary" to="/messages">Открыть чат</Link></section>
      </div>
    </div></div>
  );
}

const statusLabels = { new: "Новый", reviewed: "Просмотрен", interview: "Собеседование", accepted: "Принят", rejected: "Отказ" };

export function ApplicationsPage() {
  const { user, token } = useAuth();
  const [applications, setApplications] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!token) return;
    setStatus("loading");
    api.getApplications(token).then(({ applications: items }) => { setApplications(items); setStatus("ready"); }).catch((requestError) => { setError(requestError.message); setStatus("error"); });
  }, [token]);

  useEffect(load, [load]);
  if (!user) return <div className="page-main"><div className="container"><LoginRequired /></div></div>;

  async function changeStatus(id, nextStatus) {
    await api.updateApplication(id, { status: nextStatus }, token);
    load();
  }

  async function remove(id) {
    await api.deleteApplication(id, token);
    load();
  }

  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">Личный кабинет</p><h1>{user.role === "student" ? "Мои отклики" : "Отклики кандидатов"}</h1><p>Данные загружаются из таблицы applications через защищённый API.</p></header>
      {status === "loading" && <LoadingState />}
      {status === "error" && <ErrorState message={error} onRetry={load} />}
      {status === "ready" && applications.length === 0 && <EmptyState title="Откликов пока нет" text="Новые заявки появятся на этой странице." />}
      {status === "ready" && <section className="card-list">{applications.map((application) => (
        <article className="application-card" key={application.id}>
          <div className="company-logo" aria-hidden="true">{String(application.company || application.student_name || "HM").slice(0, 2).toUpperCase()}</div>
          <div><h2 className="card-title">{application.title}</h2><p className="card-subtitle">{application.company || application.student_name}</p><p>{application.cover_letter}</p><span className="status">{statusLabels[application.status]}</span></div>
          <div className="application-actions">
            {user.role === "employer" ? <select className="select" value={application.status} onChange={(event) => changeStatus(application.id, event.target.value)}><option value="new">Новый</option><option value="reviewed">Просмотрен</option><option value="interview">Собеседование</option><option value="accepted">Принят</option><option value="rejected">Отказ</option></select> : <button className="button button-quiet button-small" type="button" onClick={() => remove(application.id)}>Отменить</button>}
          </div>
        </article>
      ))}</section>}
    </div></div>
  );
}

export function MessagesPage() {
  const { user, token } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!token) return;
    api.getMessages(token).then(({ messages: items }) => setMessages(items)).catch((requestError) => setError(requestError.message));
  }, [token]);
  useEffect(load, [load]);

  if (!user) return <div className="page-main"><div className="container"><LoginRequired /></div></div>;

  async function send(event) {
    event.preventDefault();
    if (!text.trim()) return;
    try {
      await api.sendMessage({ receiver_id: user.role === "student" ? 2 : 1, text }, token);
      setText("");
      load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">Личный кабинет</p><h1>Сообщения</h1><p>Чат сохраняет каждое сообщение через POST-запрос.</p></header>
      <section className="chat-panel chat-panel-wide">
        <header className="chat-head"><div className="company-logo" aria-hidden="true">HM</div><div><h2>{user.role === "student" ? "Алия, Arman Tech" : "Айдана Серикова"}</h2><p>Диалог по работе</p></div></header>
        <div className="chat-body">{messages.map((message) => <div className={`bubble ${message.sender_id === user.id ? "mine" : ""}`} key={message.id}>{message.text}</div>)}</div>
        <form className="chat-compose" onSubmit={send}><label className="field"><span>Новое сообщение</span><input className="input" value={text} onChange={(event) => setText(event.target.value)} placeholder="Напишите сообщение" /></label><button className="button button-primary" type="submit">Отправить</button></form>
        {error && <p className="form-error" role="alert">{error}</p>}
      </section>
    </div></div>
  );
}
