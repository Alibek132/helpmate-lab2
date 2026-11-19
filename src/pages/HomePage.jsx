import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function HomePage() {
  const [stats, setStats] = useState({ jobs: 0, students: 0, cities: 0 });
  const [mode, setMode] = useState("loading");

  useEffect(() => {
    Promise.all([api.stats(), api.health()]).then(([nextStats, health]) => {
      setStats(nextStats);
      setMode(health.status === "ok" ? "api" : "demo");
    });
  }, []);

  return (
    <>
      <section className="container hero">
        <div>
          <p className="eyebrow">Работа и таланты рядом</p>
          <h1>Первый опыт начинается с <span>одной заявки</span></h1>
          <p className="hero-copy">Студенты находят гибкую работу. Компании находят мотивированных кандидатов.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/jobs">Найти работу</Link>
            <Link className="button button-secondary" to="/students">Найти сотрудника</Link>
          </div>
          <p className={`connection-status ${mode}`} aria-live="polite">
            {mode === "api" && "Backend и SQLite подключены"}
            {mode === "demo" && "Онлайн-демо сохраняет изменения в браузере"}
            {mode === "loading" && "Проверяем подключение"}
          </p>
        </div>
        <div className="hero-visual" aria-label="Студенты обсуждают рабочий проект">
          <img className="hero-photo" src="/leadmap-students.jpg" alt="Студенты работают вместе за ноутбуком" />
          <div className="floating-card">
            <strong>Новая возможность</strong>
            <p>Стажировка с гибким графиком и реальными задачами</p>
          </div>
        </div>
      </section>

      <section className="container stat-strip" aria-label="Данные платформы">
        <div className="stat"><strong>{stats.jobs}</strong><span>активных вакансий</span></div>
        <div className="stat"><strong>{stats.students}</strong><span>анкет студентов</span></div>
        <div className="stat"><strong>{stats.cities}</strong><span>города в базе</span></div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-heading">
            <h2>Одна площадка для двух целей</h2>
            <p>Выберите роль и начните с понятного действия.</p>
          </div>
          <div className="role-grid">
            <article className="role-card">
              <h3>Я студент</h3>
              <p>Создайте анкету, укажите навыки и откликайтесь на подходящие вакансии.</p>
              <Link className="button button-primary" to="/post-resume">Создать анкету</Link>
            </article>
            <article className="role-card">
              <h3>Я работодатель</h3>
              <p>Опубликуйте вакансию или найдите студента по навыкам и городу.</p>
              <Link className="button button-secondary" to="/post-job">Добавить вакансию</Link>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container how-grid">
          <img className="how-photo" src="/leadmap-interview.jpg" alt="Рабочая встреча студента и работодателя" />
          <div>
            <div className="section-heading">
              <h2>Как работает HelpMate</h2>
              <p>От регистрации до первого рабочего опыта за три действия.</p>
            </div>
            <div className="steps">
              <article className="step"><span className="step-number">1</span><div><h3>Заполните профиль</h3><p>Добавьте город, навыки и удобный график.</p></div></article>
              <article className="step"><span className="step-number">2</span><div><h3>Найдите совпадение</h3><p>Используйте поиск и фильтры React.</p></div></article>
              <article className="step"><span className="step-number">3</span><div><h3>Отправьте заявку</h3><p>Backend сохранит отклик в базе SQLite.</p></div></article>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
