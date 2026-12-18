// Общие правила формы используются в браузере и на сервере.
export const reviewRoles = { student: "Студент", employer: "Работодатель", other: "Другой посетитель" };
export const reviewTasks = { jobs: "Найти вакансию", students: "Найти студента", resume: "Создать анкету", vacancy: "Разместить вакансию", other: "Другая задача" };
export const reviewDevices = { desktop: "Компьютер", mobile: "Телефон", tablet: "Планшет" };
export const reviewMetrics = {
  findability: "Легко найти нужную функцию",
  clarity: "Понятность интерфейса",
  device_ease: "Удобство на вашем устройстве",
  search_ease: "Удобство поиска и фильтров",
};

export function filterReviews(reviews, { rating = "", role = "", sort = "newest", mine = false } = {}, guestReceipts = {}) {
  const result = reviews.filter((review) => (!rating || review.rating === Number(rating)) && (!role || review.role === role) && (!mine || review.can_delete || Boolean(guestReceipts[review.id])));
  return result.sort((a, b) => sort === "oldest" ? a.id - b.id : sort === "rating" ? b.rating - a.rating || b.id - a.id : b.id - a.id);
}

export function reviewStatistics(reviews) {
  const real = reviews.filter((review) => !review.is_demo);
  return { real, count: real.length, average: real.length ? (real.reduce((sum, item) => sum + item.rating, 0) / real.length).toFixed(1) : "—" };
}

export function validateReview(body) {
  if (!body || typeof body !== "object") throw new Error("Заполните форму отзыва.");
  const text = (key, min, max, label) => {
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if (value.length < min || value.length > max) throw new Error(`${label} — от ${min} до ${max} символов.`);
    return value;
  };
  if (body.consent !== true) throw new Error("Подтвердите публикацию отзыва.");
  if (!Object.hasOwn(reviewRoles, body.role)) throw new Error("Выберите вашу роль.");
  if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) throw new Error("Выберите оценку от 1 до 5.");
  const data = {
    name: text("name", 0, 60, "Имя или псевдоним") || "Посетитель",
    role: body.role,
    rating: body.rating,
    comment: text("comment", 20, 3000, "Текст отзыва"),
    improvements: text("improvements", 0, 1000, "Предложения"),
    task: body.task || null,
    device: body.device || null,
    task_success: body.task_success || null,
    difficulties: text("difficulties", 0, 1000, "Трудности"),
    liked: text("liked", 0, 1000, "Что понравилось"),
  };
  if (data.task && !Object.hasOwn(reviewTasks, data.task)) throw new Error("Выберите задачу из списка.");
  if (data.device && !Object.hasOwn(reviewDevices, data.device)) throw new Error("Выберите устройство из списка.");
  if (data.task_success && !["yes", "partly", "no"].includes(data.task_success)) throw new Error("Укажите результат задачи.");
  for (const metric of Object.keys(reviewMetrics)) {
    const value = body[metric];
    if (value != null && (!Number.isInteger(value) || value < 1 || value > 5)) throw new Error("Оценки должны быть от 1 до 5.");
    data[metric] = value ?? null;
  }
  return data;
}
