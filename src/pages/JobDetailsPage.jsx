import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { ErrorState, LoadingState } from "../components/AsyncState.jsx";
import { formatSalary } from "./JobsPage.jsx";
import ImagePicker from "../components/ImagePicker.jsx";

export default function JobDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [coverLetter, setCoverLetter] = useState("Готов обсудить задачи и выполнить тестовое задание.");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api.getJob(id).then(({ job: nextJob }) => setJob(nextJob)).catch((requestError) => setError(requestError.message));
  }, [id]);

  async function apply() {
    try {
      await api.createApplication({ job_id: Number(id), cover_letter: coverLetter }, token);
      setNotice("Отклик сохранён. Посмотреть его можно в личном кабинете.");
    } catch (requestError) {
      setNotice(requestError.message);
    }
  }

  async function removeJob() {
    try {
      await api.deleteJob(id, token);
      navigate("/jobs");
    } catch (requestError) {
      setNotice(requestError.message);
    }
  }

  if (error) return <div className="page-main"><div className="container"><ErrorState message={error} /></div></div>;
  if (!job) return <div className="page-main"><div className="container"><LoadingState /></div></div>;

  return (
    <div className="page-main">
      <div className="container">
        <header className="page-heading">
          <p className="eyebrow">{job.company}</p>
          <h1>{job.title}</h1>
          <p>{job.city}, {job.work_format}, {job.employment_type}</p>
          {Boolean(job.is_demo) && <p className="demo-content-note">Демонстрационная вакансия. Можно проверить сохранение отклика, но ответа от реального работодателя здесь не будет.</p>}
        </header>
        <div className="detail-grid">
          <article className="detail-panel">
            {job.photo_image && <img className="job-detail-photo" src={job.photo_image} alt={`Фото вакансии: ${job.title}`} />}
            <h2>О вакансии</h2><p>{job.description}</p>
            <h2>Требования</h2><p>{job.requirements}</p>
            <div className="meta-grid">
              <div className="meta-box"><span>Оплата</span><strong>{formatSalary(job.salary)}</strong></div>
              <div className="meta-box"><span>Формат</span><strong>{job.work_format}</strong></div>
              <div className="meta-box"><span>Занятость</span><strong>{job.employment_type}</strong></div>
              <div className="meta-box"><span>Город</span><strong>{job.city}</strong></div>
            </div>
          </article>
          <aside className="sidebar">
            <h2>Действия</h2>
            {user?.role === "student" && (
              <>
                <label className="field"><span>Сопроводительное письмо</span><textarea className="textarea" value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} /></label>
                <button className="button button-primary" type="button" onClick={apply}>Откликнуться</button>
              </>
            )}
            {user && Number(job.employer_id) !== Number(user.id) && <Link className="button button-secondary" to={`/messages?to=${job.employer_id}`}>Написать работодателю</Link>}
            {!user && <Link className="button button-primary" to="/login">Войти для отклика</Link>}
            {user?.role === "employer" && Number(job.employer_id) === Number(user.id) && (
              <>
                <Link className="button button-secondary" to={`/post-job?edit=${job.id}`}>Редактировать вакансию</Link>
                <ImagePicker label="Фото вакансии" value={job.photo_image} onChange={async (photo_image) => {
                  try {
                    const result = await api.updateJob(id, { photo_image }, token);
                    setJob((current) => ({ ...current, ...result.job }));
                    setNotice("Фото вакансии сохранено.");
                  } catch (requestError) { setNotice(requestError.message); }
                }} />
                <button className="button button-danger" type="button" onClick={removeJob}>Удалить вакансию</button>
              </>
            )}
            <Link className="button button-quiet" to="/jobs">Назад к вакансиям</Link>
            {notice && <p className="form-message" role="status">{notice}</p>}
          </aside>
        </div>
      </div>
    </div>
  );
}
