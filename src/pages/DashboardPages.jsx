import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import ImagePicker from "../components/ImagePicker.jsx";
import UserAvatar from "../components/UserAvatar.jsx";
import { JobCard } from "./JobsPage.jsx";

function LoginRequired() {
  return <EmptyState title="Войдите в аккаунт" text="Личный кабинет доступен после авторизации." action={<Link className="button button-primary" to="/login">Войти</Link>} />;
}

export function ProfilePage() {
  const { user, loading, updateAvatar } = useAuth();
  const [avatarError, setAvatarError] = useState("");
  const [jobs, setJobs] = useState([]);
  useEffect(() => {
    if (user?.role === "employer") api.getJobs().then(({ jobs }) => setJobs(jobs.filter((job) => Number(job.employer_id) === Number(user.id)))).catch((error) => setAvatarError(error.message));
  }, [user?.id, user?.role]);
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
      {user.role === "employer" && <section className="profile-jobs"><h2>Мои вакансии</h2><div className="card-list">{jobs.map((job) => <JobCard key={job.id} job={job} />)}</div>{jobs.length === 0 && <p>Опубликуйте первую вакансию — она появится здесь.</p>}</section>}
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
    try { setError(""); await api.updateApplication(id, { status: nextStatus }, token); load(); } catch (problem) { setError(problem.message); }
  }

  async function remove(id) {
    try { setError(""); await api.deleteApplication(id, token); load(); } catch (problem) { setError(problem.message); }
  }

  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">Личный кабинет</p><h1>{user.role === "student" ? "Мои отклики" : "Отклики кандидатов"}</h1><p>Данные загружаются из таблицы applications через защищённый API.</p></header>
      {error && status !== "error" && <p className="form-error" role="alert">{error}</p>}
      {status === "loading" && <LoadingState />}
      {status === "error" && <ErrorState message={error} onRetry={load} />}
      {status === "ready" && applications.length === 0 && <EmptyState title="Откликов пока нет" text="Новые заявки появятся на этой странице." />}
      {status === "ready" && <section className="card-list">{applications.map((application) => (
        <article className="application-card" key={application.id}>
          <div className="company-logo" aria-hidden="true">{String(application.company || application.student_name || "HM").slice(0, 2).toUpperCase()}</div>
          <div><h2 className="card-title">{application.title}</h2><p className="card-subtitle">{application.company || application.student_name}</p><p>{application.cover_letter}</p><span className="status">{statusLabels[application.status]}</span></div>
          <div className="application-actions">
            <Link className="button button-quiet button-small" to={`/messages?to=${user.role === "student" ? application.employer_id : application.student_id}`}>Написать</Link>
            {user.role === "employer" ? <select className="select" value={application.status} onChange={(event) => changeStatus(application.id, event.target.value)}><option value="new">Новый</option><option value="reviewed">Просмотрен</option><option value="interview">Собеседование</option><option value="accepted">Принят</option><option value="rejected">Отказ</option></select> : <button className="button button-quiet button-small" type="button" onClick={() => remove(application.id)}>Отменить</button>}
          </div>
        </article>
      ))}</section>}
    </div></div>
  );
}

export function MessagesPage() {
  const { user, token, loading } = useAuth();
  const [search, setSearch] = useSearchParams();
  const peer = search.get("to") || "";
  const [contacts, setContacts] = useState([]);
  const [contact, setContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setContact(null);
    setMessages([]);
    setError("");
    async function refresh() {
      try {
        const result = await api.getContacts(token);
        if (!active) return;
        setContacts(result.contacts);
        if (peer) {
          const [person, history] = await Promise.all([api.getContact(peer, token), api.getMessages(token, peer)]);
          if (!active) return;
          setContact(person.contact);
          setMessages(history.messages);
        }
      } catch (problem) { if (active) setError(problem.message); }
    }
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 8000);
    return () => { active = false; clearInterval(timer); };
  }, [token, peer]);

  if (loading) return <div className="page-main"><div className="container"><LoadingState /></div></div>;
  if (!user) return <div className="page-main"><div className="container"><LoginRequired /></div></div>;

  async function send(event) {
    event.preventDefault();
    if (!text.trim() || !contact || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.sendMessage({ receiver_id: contact.id, text }, token);
      setMessages((current) => [...current.filter((item) => item.id !== result.message.id), result.message]);
      setText("");
      const resultContacts = await api.getContacts(token);
      setContacts(resultContacts.contacts);
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  return <div className="page-main"><div className="container">
    <header className="page-heading"><p className="eyebrow">Личный кабинет</p><h1>Сообщения</h1><p>Продолжайте общение по вакансии или анкете. Переписка сохраняется в вашем аккаунте.</p></header>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="conversation-layout">
      <aside className="soft-card conversation-list"><h2>Диалоги</h2>
        {contacts.map((person) => <button key={person.id} className={`button ${String(person.id) === peer ? "button-primary" : "button-quiet"}`} onClick={() => setSearch({ to: person.id })} type="button">{person.name}</button>)}
        {contacts.length === 0 && <p>Начните диалог из вакансии или анкеты студента.</p>}
        <Link className="button button-secondary" to={user.role === "student" ? "/jobs" : "/students"}>{user.role === "student" ? "Найти вакансию" : "Найти студента"}</Link>
      </aside>
      {contact ? <section className="chat-panel chat-panel-wide">
        <header className="chat-head"><UserAvatar name={contact.name} image={contact.avatar_image} /><div><h2>{contact.name}</h2><p>{contact.role === "student" ? "Студент" : "Работодатель"}</p></div></header>
        <div className="chat-body" aria-live="polite">{messages.length === 0 && <p>Напишите первое сообщение.</p>}{messages.map((message) => <div className={`bubble ${Number(message.sender_id) === Number(user.id) ? "mine" : ""}`} key={message.id}>{message.text}</div>)}</div>
        <form className="chat-compose" onSubmit={send}><label className="field"><span>Новое сообщение</span><textarea className="textarea" required maxLength={3000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Напишите сообщение" /></label><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Отправляем…" : "Отправить"}</button></form>
      </section> : <EmptyState title={peer && !error ? "Открываем диалог" : "Выберите собеседника"} text="Откройте диалог слева или перейдите в каталог." />}
    </div>
  </div></div>;
}
