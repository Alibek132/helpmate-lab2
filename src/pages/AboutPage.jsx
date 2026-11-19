import { Link } from "react-router-dom";

export default function AboutPage() {
  return (
    <div className="page-main"><div className="container">
      <header className="page-heading"><p className="eyebrow">О платформе</p><h1>Первый опыт должен быть доступным</h1><p>HelpMate связывает студентов с компаниями, которым нужны молодые специалисты.</p></header>
      <div className="role-grid">
        <section className="soft-card"><h2>Lab 4: Front-end</h2><p>React отвечает за компоненты, маршрутизацию, формы, фильтры, состояния загрузки и интерактивность.</p><Link className="button button-primary" to="/jobs">Проверить интерфейс</Link></section>
        <section className="soft-card"><h2>Lab 5: Back-end</h2><p>Express предоставляет REST API, JWT защищает маршруты, а SQLite хранит пользователей, вакансии, анкеты, отклики и сообщения.</p><Link className="button button-secondary" to="/register">Проверить регистрацию</Link></section>
      </div>
      <section className="section architecture-section">
        <div className="section-heading"><h2>Архитектура проекта</h2><p>Каждый слой отвечает только за свою задачу.</p></div>
        <div className="architecture-flow" aria-label="Схема архитектуры">
          <div className="architecture-node"><strong>React</strong><span>Интерфейс и состояние</span></div>
          <div className="architecture-arrow" aria-hidden="true">→</div>
          <div className="architecture-node"><strong>Express API</strong><span>Проверка и логика</span></div>
          <div className="architecture-arrow" aria-hidden="true">→</div>
          <div className="architecture-node"><strong>SQLite</strong><span>Постоянные данные</span></div>
        </div>
      </section>
    </div></div>
  );
}

export function NotFoundPage() {
  return <div className="page-main"><div className="container"><div className="empty-state"><h1>Страница не найдена</h1><p>Проверьте адрес или вернитесь на главную.</p><Link className="button button-primary" to="/">На главную</Link></div></div></div>;
}
