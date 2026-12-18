import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";
import { reviewRoles, reviewTasks, reviewDevices, reviewMetrics, validateReview, filterReviews, reviewStatistics } from "../../shared/reviews.js";
import { ErrorState, LoadingState } from "../components/AsyncState.jsx";

const emptyForm = {
  name: "", role: "student", rating: 0, comment: "", improvements: "", consent: false,
  task: "", device: "", task_success: "", difficulties: "", liked: "",
  findability: "", clarity: "", device_ease: "", search_ease: "",
};
const day = (value) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z"));

function ReviewCard({ review, owned, confirming, deleting, onAskDelete, onCancel, onDelete }) {
  return <article className="soft-card review-card">
    <div className="review-card-head"><strong>{review.name}</strong><span className="review-rating" aria-label={`Оценка ${review.rating} из 5`}>{"★".repeat(review.rating)}<span aria-hidden="true">{"☆".repeat(5 - review.rating)}</span></span></div>
    <p className="review-byline">{reviewRoles[review.role]}{` · ${day(review.created_at)}`}</p>
    {Boolean(review.is_demo) && <span className="tag demo-badge">Демонстрационный пример</span>}
    <p className="review-comment">{review.comment}</p>
    {review.improvements && <p className="review-suggestion"><strong>Предложение</strong><br />{review.improvements}</p>}
    {owned && !review.is_demo && <div className="review-delete-actions">
      {confirming ? <><span>Удалить этот отзыв?</span><button className="button button-danger button-small" type="button" disabled={deleting} onClick={onDelete}>{deleting ? "Удаляем…" : "Да, удалить"}</button><button className="button button-quiet button-small" type="button" disabled={deleting} onClick={onCancel}>Отмена</button></> : <button className="button button-quiet button-small" type="button" onClick={onAskDelete}>Удалить мой отзыв</button>}
    </div>}
  </article>;
}

function exportResponses(reviews, storage) {
  const fields = ["id", "role", "task", "device", "task_success", "findability", "clarity", "device_ease", "search_ease", "rating", "difficulties", "liked", "improvements", "comment", "created_at"];
  // Табличный редактор должен прочитать ответы как текст, включая строки с '='.
  const cell = (value) => `"${String(value ?? "").replace(/^[=+@\-\t\r]/, (first) => "'" + first).replaceAll('"', '""')}"`;
  const lines = [[...fields, "storage"].map(cell).join(","), ...reviews.map((review) => [...fields.map((field) => review[field]), storage].map(cell).join(","))];
  const url = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "helpmate-reviews.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const receiptKey = "helpmate-review-delete-receipts";
function readReceipts() {
  try { const saved = JSON.parse(localStorage.getItem(receiptKey) || "{}"); return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}; }
  catch { return {}; }
}

export default function ReviewsPage() {
  const { user, token } = useAuth();
  const [receipts, setReceipts] = useState(readReceipts);
  const [filters, setFilters] = useState({ rating: "", role: "", sort: "newest", mine: false });
  const [confirming, setConfirming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [listNotice, setListNotice] = useState("");
  const [listError, setListError] = useState("");
  const [reviews, setReviews] = useState([]);
  const [storage, setStorage] = useState(null);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await api.getReviews(token);
      setReviews(result.reviews);
      setStorage(result.storage);
      setStatus("ready");
    } catch (problem) { setLoadError(problem.message); setStatus("error"); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = { ...form, rating: Number(form.rating) };
      for (const key of Object.keys(reviewMetrics)) data[key] = form[key] ? Number(form[key]) : null;
      validateReview(data);
      const result = await api.createReview(data, token);
      setReviews((current) => [result.review, ...current]);
      setStorage(result.storage);
      setForm(emptyForm);
      setNotice("Спасибо! Ваш отзыв опубликован и доступен другим посетителям.");
      if (result.delete_token) {
        const next = { ...receipts, [result.review.id]: result.delete_token };
        setReceipts(next);
        try { localStorage.setItem(receiptKey, JSON.stringify(next)); }
        catch { setNotice("Отзыв опубликован. Браузер не разрешил сохранить право удаления после закрытия страницы."); }
      }
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  async function removeReview(review) {
    setDeleting(review.id);
    setListError("");
    setListNotice("");
    try {
      await api.deleteReview(review.id, token, receipts[review.id]);
      setReviews((current) => current.filter((item) => item.id !== review.id));
      const next = { ...receipts };
      delete next[review.id];
      setReceipts(next);
      try { localStorage.setItem(receiptKey, JSON.stringify(next)); } catch {}
      setConfirming(null);
      setListNotice("Ваш отзыв удалён.");
    } catch (problem) { setListError(problem.message); }
    finally { setDeleting(null); }
  }
  const { real, count, average } = reviewStatistics(reviews);
  const visibleReviews = filterReviews(reviews, filters, receipts);
  const exportReviews = visibleReviews.filter((review) => !review.is_demo);
  const resetFilters = () => setFilters({ rating: "", role: "", sort: "newest", mine: false });
  return <div className="page-main"><div className="container">
    <header className="page-heading"><p className="eyebrow">Помогите улучшить HelpMate</p><h1>Ваш опыт важен</h1><p>Расскажите, что получилось, где возникли трудности и что стоит изменить. Отзыв можно оставить без регистрации.</p><a className="button button-primary review-write-link" href="#review-form">Оставить отзыв</a></header>
    {status === "loading" && <LoadingState />}
    {status === "error" && <ErrorState message={loadError} onRetry={load} />}
    {status === "ready" && <>
      <div className="reviews-layout">
        <div>
          <section className="soft-card review-summary" aria-label="Оценки посетителей">
            <div><strong className="review-average">{average}</strong><span> из 5</span><p>Отзывов посетителей — {count}</p></div>
            <div className="review-bars">{[5, 4, 3, 2, 1].map((rating) => {
              const count = real.filter((item) => item.rating === rating).length;
              return <div className="review-bar-row" key={rating}><span>{rating} ★</span><meter min="0" max={Math.max(1, real.length)} value={count} aria-label={`${rating} из 5 — ${count} отзывов`} /><span>{count}</span></div>;
            })}</div>
          </section>
          <p className="form-note">Средняя оценка и диаграмма учитывают отзывы посетителей. Демонстрационные примеры исключены.</p>
          <div className="reviews-list-heading"><h2>Отзывы</h2>{exportReviews.length > 0 && <button type="button" className="button button-quiet button-small" onClick={() => exportResponses(exportReviews, storage)}>Скачать CSV</button>}</div>
          <div className="review-filters">
            <label className="field"><span>Оценка</span><select className="select" value={filters.rating} onChange={(event) => setFilters((current) => ({ ...current, rating: event.target.value }))}><option value="">Все оценки</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} из 5</option>)}</select></label>
            <label className="field"><span>Автор</span><select className="select" value={filters.role} onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value }))}><option value="">Все роли</option>{Object.entries(reviewRoles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            <label className="field"><span>Порядок</span><select className="select" value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}><option value="newest">Сначала новые</option><option value="oldest">Сначала старые</option><option value="rating">По оценке</option></select></label>
          </div>
          <div className="results-summary review-filter-summary"><label className="review-consent"><input type="checkbox" checked={filters.mine} onChange={(event) => setFilters((current) => ({ ...current, mine: event.target.checked }))} />Только мои</label><span aria-live="polite">Показано — {visibleReviews.length}</span>{(filters.rating || filters.role || filters.mine || filters.sort !== "newest") && <button className="button button-quiet button-small" type="button" onClick={resetFilters}>Сбросить</button>}</div>
          {listNotice && <p className="form-message" role="status">{listNotice}</p>}
          {listError && <p className="form-error" role="alert">{listError}</p>}
          {visibleReviews.length === 0 ? <div className="empty-state"><h3>{reviews.length ? "По этим условиям отзывов нет" : "Здесь появится первый отзыв"}</h3><p>{reviews.length ? "Попробуйте изменить фильтры." : "Попробуйте найти работу или анкету и поделитесь впечатлениями."}</p></div> : <div className="card-list">{visibleReviews.map((review) => <ReviewCard key={review.id} review={review} owned={review.can_delete || Boolean(receipts[review.id])} confirming={confirming === review.id} deleting={deleting === review.id} onAskDelete={() => setConfirming(review.id)} onCancel={() => setConfirming(null)} onDelete={() => removeReview(review)} />)}</div>}
        </div>
        <section className="form-panel review-form" id="review-form" aria-labelledby="review-form-title">
          <h2 id="review-form-title">Поделитесь впечатлениями</h2><p>Вопросы о сайте помогут команде выбрать следующие улучшения.</p>
          <p className="form-note">{user ? "Отзыв связан с вашим аккаунтом. Удалить его можно с любого устройства после входа." : <>Гостевой отзыв можно удалить из этого браузера. Для управления с других устройств <Link to="/login" className="text-link">войдите в аккаунт</Link>.</>}</p>
          <form onSubmit={submit}>
            <fieldset disabled={busy} className="review-fields">
              <label className="field"><span>Имя или псевдоним <small>необязательно</small></span><input className="input" maxLength={60} value={form.name} onChange={update("name")} autoComplete="nickname" placeholder="Как вас подписать" /></label>
              <label className="field"><span>Вы пользуетесь сайтом как</span><select className="select" value={form.role} onChange={update("role")}>{Object.entries(reviewRoles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
              <fieldset className="review-rating-field"><legend>Насколько вы довольны сайтом?</legend><div className="review-rating-options">{[1, 2, 3, 4, 5].map((value) => <label key={value}><input type="radio" name="rating" value={value} required checked={Number(form.rating) === value} onChange={update("rating")} /><span>{value} ★</span></label>)}</div><small>1 — совсем не доволен, 5 — полностью доволен</small></fieldset>
              <label className="field"><span>Ваш опыт</span><textarea className="textarea" required minLength={20} maxLength={3000} value={form.comment} onChange={update("comment")} placeholder="Что вы пробовали сделать? Что получилось, а что вызвало трудности?" /><small>Для подробного отзыва в учебном опросе напишите 5–7 предложений.</small></label>
              <label className="field"><span>Что улучшить в первую очередь? <small>необязательно</small></span><textarea className="textarea" maxLength={1000} value={form.improvements} onChange={update("improvements")} placeholder="Какое изменение было бы полезно вам?" /></label>
              <details className="review-survey"><summary>Ответить на вопросы об удобстве</summary><div className="review-fields">
                <label className="field"><span>Какую задачу вы пробовали выполнить?</span><select className="select" value={form.task} onChange={update("task")}><option value="">Выберите задачу</option>{Object.entries(reviewTasks).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                <label className="field"><span>С какого устройства вы зашли?</span><select className="select" value={form.device} onChange={update("device")}><option value="">Выберите устройство</option>{Object.entries(reviewDevices).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                <label className="field"><span>Удалось выполнить задачу?</span><select className="select" value={form.task_success} onChange={update("task_success")}><option value="">Выберите ответ</option><option value="yes">Да</option><option value="partly">Частично</option><option value="no">Нет</option></select></label>
                {Object.entries(reviewMetrics).map(([key, label]) => <label className="field" key={key}><span>{label}</span><select className="select" value={form[key]} onChange={update(key)}><option value="">Не оценивал(а)</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}{value === 1 ? " — очень трудно / неудобно" : value === 5 ? " — очень легко / удобно" : ""}</option>)}</select></label>)}
                <label className="field"><span>Что понравилось?</span><textarea className="textarea" maxLength={1000} value={form.liked} onChange={update("liked")} /></label>
                <label className="field"><span>С какими трудностями столкнулись?</span><textarea className="textarea" maxLength={1000} value={form.difficulties} onChange={update("difficulties")} /></label>
              </div></details>
              <label className="review-consent"><input type="checkbox" required checked={form.consent} onChange={(event) => setForm((current) => ({ ...current, consent: event.target.checked }))} /><span>Согласен(на) на публикацию всех ответов и их использование в учебном исследовании. Не указываю контакты и личные данные других людей.</span></label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button button-primary" type="submit">{busy ? "Сохраняем…" : "Опубликовать отзыв"}</button>
            </fieldset>
            {notice && <p className="form-message" role="status">{notice}</p>}
          </form>
        </section>
      </div>
    </>}
  </div></div>;
}
