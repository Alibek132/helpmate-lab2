import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const navigation = [
  ["/", "Главная"],
  ["/jobs", "Вакансии"],
  ["/students", "Студенты"],
  ["/reviews", "Отзывы"],
  ["/post-job", "Разместить вакансию"],
  ["/post-resume", "Создать анкету"],
];

function Navigation({ mobile = false }) {
  return (
    <nav className={mobile ? "mobile-panel" : "main-nav"} aria-label="Основная навигация">
      {navigation.map(([to, label]) => (
        <NavLink key={to} to={to} end={to === "/"}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <a className="skip-link" href="#main">Перейти к содержанию</a>
      <header className="site-header">
        <div className="container nav-shell">
          <NavLink className="brand" to="/" aria-label="HelpMate, главная">
            <span className="brand-mark">HM</span>
            <span>HelpMate</span>
          </NavLink>
          <Navigation />
          <div className="nav-auth">
            {user ? (
              <>
                <NavLink className="button button-quiet button-small" to="/profile">Профиль</NavLink>
                <button className="button button-primary button-small" type="button" onClick={logout}>
                  Выйти
                </button>
              </>
            ) : (
              <>
                <NavLink className="button button-quiet button-small" to="/login">Войти</NavLink>
                <NavLink className="button button-primary button-small" to="/register">Регистрация</NavLink>
              </>
            )}
          </div>
          <details className="mobile-menu">
            <summary className="button button-secondary button-small">Меню</summary>
            <Navigation mobile />
          </details>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h2>HelpMate</h2>
              <p>Платформа для первого опыта и молодых талантов Казахстана.</p>
            </div>
            <div className="footer-links">
              <h3>Возможности</h3>
              <NavLink to="/jobs">Вакансии</NavLink>
              <NavLink to="/students">Студенты</NavLink>
              <NavLink to="/about">О проекте</NavLink>
              <NavLink to="/reviews">Отзывы и предложения</NavLink>
            </div>
            <div className="footer-links">
              <h3>Аккаунт</h3>
              <NavLink to="/profile">Профиль</NavLink>
              <NavLink to="/applications">Отклики</NavLink>
              <NavLink to="/messages">Сообщения</NavLink>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 HelpMate</span>
            <span>React, Express, SQLite</span>
          </div>
        </div>
      </footer>
    </>
  );
}
