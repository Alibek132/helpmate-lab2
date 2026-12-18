import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import ImagePicker from "../components/ImagePicker.jsx";

function AccessNotice({ role }) {
  return (
    <div className="empty-state">
      <h2>Нужен аккаунт с ролью «{role === "student" ? "Студент" : "Работодатель"}»</h2>
      <p>Войдите или зарегистрируйтесь, чтобы сохранить данные.</p>
      <Link className="button button-primary" to="/login">Войти</Link>
    </div>
  );
}

export function PostJobPage() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [search] = useSearchParams();
  const editId = search.get("edit");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "", company: "", city: "Алматы", work_format: "Гибрид",
    employment_type: "Частичная занятость", salary: 150000, description: "", requirements: "", photo_image: null,
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editId || !user) return;
    setBusy(true);
    api.getJob(editId).then(({ job }) => {
      if (Number(job.employer_id) !== Number(user.id)) throw new Error("Можно менять только свою вакансию.");
      setForm(job);
    }).catch((problem) => setError(problem.message)).finally(() => setBusy(false));
  }, [editId, user?.id]);

  if (user?.role !== "employer") {
    return <div className="page-main"><div className="container"><AccessNotice role="employer" /></div></div>;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const data = { ...form, salary: Number(form.salary) };
      const { job } = editId ? await api.updateJob(editId, data, token) : await api.createJob(data, token);
      navigate(`/jobs/${job.id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally { setBusy(false); }
  }

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">Для работодателей</p><h1>{editId ? "Измените вакансию" : "Опубликуйте вакансию"}</h1><p>Расскажите о работе и добавьте фото, чтобы студенты заметили ваше предложение.</p></header>
      <div className="detail-grid">
        <form className="form-panel" onSubmit={submit}>
          <div className="form-grid">
            <label className="field"><span>Название вакансии</span><input className="input" required value={form.title} onChange={update("title")} /></label>
            <label className="field"><span>Компания</span><input className="input" required value={form.company} onChange={update("company")} /></label>
            <label className="field"><span>Город</span><input className="input" required value={form.city} onChange={update("city")} /></label>
            <label className="field"><span>Формат</span><select className="select" value={form.work_format} onChange={update("work_format")}><option>Удаленно</option><option>Гибрид</option><option>Офис</option></select></label>
            <label className="field"><span>Тип занятости</span><select className="select" value={form.employment_type} onChange={update("employment_type")}><option>Стажировка</option><option>Частичная занятость</option><option>Проектная работа</option></select></label>
            <label className="field"><span>Оплата в тенге</span><input className="input" type="number" min="0" required value={form.salary} onChange={update("salary")} /></label>
            <label className="field field-full"><span>Описание</span><textarea className="textarea" required value={form.description} onChange={update("description")} /></label>
            <label className="field field-full"><span>Требования</span><textarea className="textarea" required value={form.requirements} onChange={update("requirements")} /></label>
            <ImagePicker label="Фото вакансии (необязательно)" value={form.photo_image} onChange={(photo_image) => setForm((current) => ({ ...current, photo_image }))} />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Сохраняем…" : editId ? "Сохранить изменения" : "Опубликовать"}</button><Link className="button button-quiet" to="/jobs">Отмена</Link></div>
        </form>
        <aside className="sidebar"><h2>Совет</h2><p>Укажите понятные задачи, график и требования. Фото поможет показать рабочее место или команду.</p></aside>
      </div>
    </div></div>
  );
}

export function PostResumePage() {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [profileId, setProfileId] = useState(null);
  const [form, setForm] = useState({ specialty: "", university: "", course: 1, skills: "", availability: "20 часов в неделю", work_format: "Гибрид", expected_salary: 140000, bio: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.role !== "student") return;
    api.getMyStudent(token).then(({ student }) => {
      if (!student) return;
      setProfileId(student.id);
      setForm({ ...student, skills: student.skills.join(", ") });
    }).catch(() => {});
  }, [user, token]);

  if (user?.role !== "student") {
    return <div className="page-main"><div className="container"><AccessNotice role="student" /></div></div>;
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const data = { ...form, course: Number(form.course), expected_salary: Number(form.expected_salary) };
    try {
      const result = profileId
        ? await api.updateStudent(profileId, data, token)
        : await api.createStudent(data, token);
      navigate(`/students/${result.student.id}`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">Для студентов</p><h1>{profileId ? "Измените рабочую анкету" : "Создайте рабочую анкету"}</h1><p>Покажите навыки, учебные проекты и доступное время.</p></header>
      <div className="detail-grid">
        <form className="form-panel" onSubmit={submit}>
          <div className="form-grid">
            <label className="field"><span>Специальность</span><input className="input" required value={form.specialty} onChange={update("specialty")} /></label>
            <label className="field"><span>Университет</span><input className="input" required value={form.university} onChange={update("university")} /></label>
            <label className="field"><span>Курс</span><input className="input" type="number" min="1" max="6" required value={form.course} onChange={update("course")} /></label>
            <label className="field"><span>Формат</span><select className="select" value={form.work_format} onChange={update("work_format")}><option>Удаленно</option><option>Гибрид</option><option>Офис</option></select></label>
            <label className="field field-full"><span>Навыки через запятую</span><input className="input" required value={form.skills} onChange={update("skills")} placeholder="React, Figma, Excel" /></label>
            <label className="field"><span>Доступность</span><input className="input" required value={form.availability} onChange={update("availability")} /></label>
            <label className="field"><span>Ожидаемая оплата</span><input className="input" type="number" min="0" required value={form.expected_salary} onChange={update("expected_salary")} /></label>
            <label className="field field-full"><span>О себе</span><textarea className="textarea" required value={form.bio} onChange={update("bio")} /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions"><button className="button button-primary" type="submit">Сохранить анкету</button><Link className="button button-quiet" to="/students">Отмена</Link></div>
        </form>
        <aside className="sidebar"><h2>Полезный совет</h2><p>Укажите учебные проекты, волонтёрство и личные работы. Официальный опыт не обязателен.</p></aside>
      </div>
    </div></div>
  );
}
