import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState.jsx";

const avatarNumber = (id) => 10 + (Number(id) * 11) % 60;

export default function StudentsPage() {
  const [filters, setFilters] = useState({ search: "", city: "" });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [students, setStudents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  const loadStudents = useCallback(() => {
    setStatus("loading");
    api.getStudents(appliedFilters)
      .then(({ students: nextStudents }) => {
        setStudents(nextStudents);
        setStatus("ready");
      })
      .catch((requestError) => {
        setError(requestError.message);
        setStatus("error");
      });
  }, [appliedFilters]);

  useEffect(loadStudents, [loadStudents]);

  function resetFilters() {
    const empty = { search: "", city: "" };
    setFilters(empty);
    setAppliedFilters(empty);
  }

  return (
    <div className="page-main">
      <div className="container">
        <header className="page-heading">
          <p className="eyebrow">Для работодателей</p>
          <h1>Найдите мотивированного студента</h1>
          <p>Смотрите навыки, доступный график и ожидания кандидатов.</p>
        </header>
        <form className="toolbar toolbar-compact" onSubmit={(event) => { event.preventDefault(); setAppliedFilters(filters); }}>
          <label className="field"><span>Навык или имя</span><input className="input" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="React, Figma, Айдана" /></label>
          <label className="field"><span>Город</span><select className="select" value={filters.city} onChange={(event) => setFilters({ ...filters, city: event.target.value })}><option value="">Все города</option><option>Алматы</option><option>Астана</option><option>Караганда</option></select></label>
          <button className="button button-primary" type="submit">Найти</button>
        </form>

        {status === "ready" && (
          <div className="results-summary" aria-live="polite">
            <p>Найдено анкет: {students.length}</p>
            {(appliedFilters.search || appliedFilters.city) && (
              <button className="button button-quiet button-small" type="button" onClick={resetFilters}>Сбросить фильтры</button>
            )}
          </div>
        )}

        {status === "loading" && <LoadingState />}
        {status === "error" && <ErrorState message={error} onRetry={loadStudents} />}
        {status === "ready" && (
          <section className="student-grid">
            {students.map((student) => (
              <article className="student-card" key={student.id}>
                <img className="avatar" src={`https://i.pravatar.cc/240?img=${avatarNumber(student.id)}`} alt={student.name} />
                <div>
                  <h2 className="card-title"><Link to={`/students/${student.id}`}>{student.name}</Link></h2>
                  <p className="card-subtitle">{student.specialty}, {student.course} курс, {student.city}</p>
                  <div className="tag-row">{student.skills.slice(0, 3).map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div>
                  <Link className="button button-secondary button-small" to={`/students/${student.id}`}>Смотреть профиль</Link>
                </div>
              </article>
            ))}
          </section>
        )}
        {status === "ready" && students.length === 0 && <EmptyState title="Анкеты не найдены" text="Измените параметры поиска или сбросьте фильтры." />}
      </div>
    </div>
  );
}
