import { useEffect, useState } from "react";
import { api } from "../api.js";
import { reviewRoles, reviewTasks, reviewDevices, reviewMetrics, validateReview } from "../../shared/reviews.js";
import { reviewExamples } from "../reviewExamples.js";
import { ErrorState, LoadingState } from "../components/AsyncState.jsx";

const emptyForm = {
  name: "", role: "student", rating: 0, comment: "", improvements: "", consent: false,
  task: "", device: "", task_success: "", difficulties: "", liked: "",
  findability: "", clarity: "", device_ease: "", search_ease: "",
};
const day = (value) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z"));

function ReviewCard({ review, example = false }) {
  return <article className="soft-card review-card">
    <div className="review-card-head"><strong>{review.name}</strong><span className="review-rating" aria-label={`Оценка ${review.rating} из 5`}>{"★".repeat(review.rating)}<span aria-hidden="true">{"☆".repeat(5 - review.rating)}</span></span></div>
    <p className="review-byline">{reviewRoles[review.role]}{example ? " · Демонстрационный пример" : ` · ${day(review.created_at)}`}</p>
    <p className="review-comment">{review.comment}</p>
    {review.improvements && <p className="review-suggestion"><strong>Предложение</strong><br />{review.improvements}</p>}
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

export default function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [storage, setStorage] = useState(null);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setStatus("loading");
    try {
      const result = await api.getReviews();
      setReviews(result.reviews);
      setStorage(result.storage);
      setStatus("ready");
    } catch (problem) { setLoadError(problem.message); setStatus("error"); }
  }
  useEffect(() => { load(); }, []);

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
      const result = await api.createReview(data);
      setReviews((current) => [result.review, ...current]);
      setStorage(result.storage);
      setForm(emptyForm);
      setNotice(result.storage === "browser" ? "Отзыв сохранён в этом браузере. Скачайте ответы CSV, чтобы передать его команде. Другие устройства его пока не увидят." : "Спасибо! Ваш отзыв опубликован и доступен другим посетителям.");
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  const average = reviews.length ? (reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length).toFixed(1) : "—";
  return <div className="page-main"><div className="container">
    <header className="page-heading"><p className="eyebrow">Помогите улучшить HelpMate</p><h1>Ваш опыт важен</h1><p>Расскажите, что получилось, где возникли трудности и что стоит изменить. Отзыв можно оставить без регистрации.</p><a className="button button-primary review-write-link" href="#review-form">Оставить отзыв</a></header>
    {status === "loading" && <LoadingState />}
    {status === "error" && <ErrorState message={loadError} onRetry={load} />}
    {status === "ready" && <>
      {storage === "browser" && <p className="review-storage-note" role="status">Сейчас отзывы сохраняются только в вашем браузере. Для передачи команде скачайте CSV. Общая публикация станет доступна после подключения базы.</p>}
      <div className="reviews-layout">
        <div>
          <section className="soft-card review-summary" aria-label="Оценки посетителей">
            <div><strong className="review-average">{average}</strong><span> из 5</span><p>Получено отзывов — {reviews.length}</p></div>
            <div className="review-bars">{[5, 4, 3, 2, 1].map((rating) => {
              const count = reviews.filter((item) => item.rating === rating).length;
              return <div className="review-bar-row" key={rating}><span>{rating} ★</span><meter min="0" max={Math.max(1, reviews.length)} value={count} aria-label={`${rating} из 5 — ${count} отзывов`} /><span>{count}</span></div>;
            })}</div>
          </section>
          <div className="reviews-list-heading"><h2>Отзывы посетителей</h2>{reviews.length > 0 && <button type="button" className="button button-quiet button-small" onClick={() => exportResponses(reviews, storage)}>Скачать ответы CSV</button>}</div>
          {reviews.length === 0 ? <div className="empty-state"><h3>Здесь появится первый отзыв</h3><p>Попробуйте найти работу или анкету и поделитесь впечатлениями.</p></div> : <div className="card-list">{reviews.map((review) => <ReviewCard key={review.id} review={review} />)}</div>}
          <details className="review-examples"><summary>Посмотреть примеры отзывов</summary><p>Примеры показывают, о чём можно рассказать. Они придуманы для демонстрации и не входят в оценки и выгрузку.</p><div className="card-list">{reviewExamples.map((review) => <ReviewCard key={review.id} review={review} example />)}</div></details>
        </div>
        <section className="form-panel review-form" id="review-form" aria-labelledby="review-form-title">
          <h2 id="review-form-title">Поделитесь впечатлениями</h2><p>Вопросы о сайте помогут команде выбрать следующие улучшения.</p>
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
              <button className="button button-primary" type="submit">{busy ? "Сохраняем…" : storage === "browser" ? "Сохранить в этом браузере" : "Опубликовать отзыв"}</button>
            </fieldset>
            {notice && <p className="form-message" role="status">{notice}</p>}
          </form>
        </section>
      </div>
    </>}
  </div></div>;
}
