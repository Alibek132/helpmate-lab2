import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState.jsx";

export const formatSalary = (salary) => `${Number(salary).toLocaleString("ru-RU")} ₸`;

export function JobCard({ job }) {
  return (
    <article className="job-card">
      {job.photo_image && <img className="job-photo" src={job.photo_image} alt={`Фото вакансии: ${job.title}`} />}
      <div className="company-logo" aria-hidden="true">{job.company.slice(0, 2).toUpperCase()}</div>
      <div>
        <h2 className="card-title"><Link to={`/jobs/${job.id}`}>{job.title}</Link></h2>
        <p className="card-subtitle">{job.company}, {job.city}</p>
        <div className="tag-row">
          {Boolean(job.is_demo) && <span className="tag demo-badge">Демо-вакансия</span>}
          <span className="tag">{job.work_format}</span>
          <span className="tag">{job.employment_type}</span>
        </div>
      </div>
      <div className="job-card-action">
        <span className="price">{formatSalary(job.salary)}</span>
        <Link className="button button-secondary button-small" to={`/jobs/${job.id}`}>Подробнее</Link>
      </div>
    </article>
  );
}

export default function JobsPage() {
  const [filters, setFilters] = useState({ search: "", city: "", format: "" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const loadJobs = useCallback(() => {
    setStatus("loading");
    api.getJobs(appliedFilters)
      .then(({ jobs: nextJobs }) => {
        setJobs(nextJobs);
        setStatus("ready");
      })
      .catch((requestError) => {
        setError(requestError.message);
        setStatus("error");
      });
  }, [appliedFilters]);

  useEffect(loadJobs, [loadJobs]);

  function submitFilters(event) {
    event.preventDefault();
    setAppliedFilters(filters);
  }

  function resetFilters() {
    const empty = { search: "", city: "", format: "" };
    setFilters(empty);
    setAppliedFilters(empty);
  }

  return (
    <div className="page-main">
      <div className="container">
        <header className="page-heading">
          <p className="eyebrow">Для студентов</p>
          <h1>Работа под ваш график</h1>
          <p>Стажировки, проекты и подработка от компаний Казахстана.</p>
        </header>
        {jobs.some((job) => job.is_demo) && <p className="demo-content-note">Демо-вакансии — учебные примеры для знакомства с сайтом. Они отмечены отдельно и не предлагают реальную работу.</p>}
        <form className="toolbar" onSubmit={submitFilters}>
          <label className="field">
            <span>Поиск</span>
            <input className="input" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="React, дизайн, маркетинг" />
          </label>
          <label className="field">
            <span>Город</span>
            <select className="select" value={filters.city} onChange={(event) => setFilters({ ...filters, city: event.target.value })}>
              <option value="">Все города</option>
              <option>Алматы</option><option>Астана</option><option>Караганда</option>
            </select>
          </label>
          <label className="field">
            <span>Формат</span>
            <select className="select" value={filters.format} onChange={(event) => setFilters({ ...filters, format: event.target.value })}>
              <option value="">Любой</option><option>Удаленно</option><option>Гибрид</option><option>Офис</option>
            </select>
          </label>
          <button className="button button-primary" type="submit">Найти</button>
        </form>

        {status === "ready" && (
          <div className="results-summary" aria-live="polite">
            <p>Найдено вакансий: {jobs.length}</p>
            {(appliedFilters.search || appliedFilters.city || appliedFilters.format) && (
              <button className="button button-quiet button-small" type="button" onClick={resetFilters}>Сбросить фильтры</button>
            )}
          </div>
        )}

        <div className="content-layout">
          <section className="card-list" aria-live="polite">
            {status === "loading" && <LoadingState />}
            {status === "error" && <ErrorState message={error} onRetry={loadJobs} />}
            {status === "ready" && jobs.map((job) => <JobCard key={job.id} job={job} />)}
            {status === "ready" && jobs.length === 0 && (
              <EmptyState title="Вакансии не найдены" text="Измените параметры поиска или сбросьте фильтры." />
            )}
          </section>
          <aside className="sidebar">
            <h2>Покажите себя</h2>
            <p>Заполненная анкета помогает работодателям найти вас.</p>
            <Link className="button button-primary" to="/post-resume">Создать анкету</Link>
            <Link className="button button-quiet" to="/applications">Мои отклики</Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
