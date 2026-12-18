import {
  demoApplications,
  demoJobs,
  demoMessages,
  demoStudents,
  demoUsers,
} from "./demoData.js";
import bcrypt from "bcryptjs";
import { validateReview } from "../shared/reviews.js";

const API_BASE = import.meta.env.VITE_API_URL || "/api";
const storageKey = "helpmate-demo-database";

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function getDemoStore() {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    const store = JSON.parse(saved);
    if (!store.users) store.users = [];
    if (!store.avatars) store.avatars = {};
    if (!store.reviews) store.reviews = [];
    return store;
  }
  const initial = {
    users: [],
    avatars: {},
    jobs: demoJobs,
    students: demoStudents,
    applications: demoApplications,
    messages: demoMessages,
    reviews: [],
  };
  localStorage.setItem(storageKey, JSON.stringify(initial));
  return initial;
}

function saveDemoStore(store) {
  localStorage.setItem(storageKey, JSON.stringify(store));
}

function demoUser(store, token) {
  const sample = demoUsers[token];
  return sample ? { ...sample, avatar_image: store.avatars[sample.id] || null } : store.users.find((user) => token === `demo-user-${user.id}`) || null;
}

function demoStudent(store, student) {
  const account = store.users.find((user) => user.id === student.user_id);
  return { ...student, avatar_image: account?.avatar_image || store.avatars[student.user_id] || null };
}

function publicDemoUser(user) {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

async function request(path, { method = "GET", body, token } = {}) {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 503 && data.code === "DATABASE_NOT_CONFIGURED") {
        return demoRequest(path, method, body, token);
      }
      throw new ApiError(data.error || "Ошибка запроса.", response.status);
    }
    // await нужен здесь, чтобы ошибка разбора HTML попала в catch и включила demo mode.
    return response.status === 204 ? null : await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (path === "/reviews" && method !== "GET") throw new ApiError("Не удалось отправить отзыв. Проверьте соединение и попробуйте снова.", 503);
    return demoRequest(path, method, body, token);
  }
}

function demoRequest(path, method, body, token) {
  const store = getDemoStore();
  const [pathname, queryString] = path.split("?");
  const query = new URLSearchParams(queryString || "");
  const parts = pathname.split("/").filter(Boolean);

  if (pathname === "/health") return { status: "demo", database: "localStorage" };
  if (pathname === "/reviews" && method === "GET") return { reviews: [...store.reviews].reverse(), storage: "browser" };
  if (pathname === "/reviews" && method === "POST") {
    let data;
    try { data = validateReview(body); } catch (error) { throw new ApiError(error.message, 400); }
    const review = { ...data, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    store.reviews.push(review);
    try { saveDemoStore(store); }
    catch { throw new ApiError("В браузере недостаточно места для сохранения отзыва.", 507); }
    return { review, storage: "browser" };
  }
  if (pathname === "/stats") {
    return {
      jobs: store.jobs.length,
      students: store.students.length,
      cities: new Set(store.students.map((student) => student.city)).size,
    };
  }

  if (pathname === "/auth/login" && method === "POST") {
    if (body.email === "student@helpmate.kz" && body.password === "student123") {
      return { token: "demo-student", user: demoUsers["demo-student"] };
    }
    if (body.email === "employer@helpmate.kz" && body.password === "employer123") {
      return { token: "demo-employer", user: demoUsers["demo-employer"] };
    }
    const email = body.email?.trim().toLowerCase();
    const user = store.users.find((item) => item.email === email);
    if (user && bcrypt.compareSync(body.password || "", user.passwordHash)) {
      return { token: `demo-user-${user.id}`, user: publicDemoUser(user) };
    }
    throw new ApiError("Неверный email или пароль.", 401);
  }

  if (pathname === "/auth/register" && method === "POST") {
    const email = body.email?.trim().toLowerCase();
    if (!["student", "employer"].includes(body.role) || !body.name?.trim() || !email || !body.password || !body.city?.trim()) {
      throw new ApiError("Заполните все поля формы.", 400);
    }
    if (body.password.length < 6) throw new ApiError("Пароль должен содержать минимум 6 символов.", 400);
    if (store.users.some((user) => user.email === email) || Object.values(demoUsers).some((user) => user.email === email)) {
      throw new ApiError("Пользователь с таким email уже существует.", 409);
    }
    const user = {
      id: Date.now(), role: body.role, name: body.name.trim(), email,
      city: body.city.trim(), passwordHash: bcrypt.hashSync(body.password, 10),
    };
    store.users.push(user);
    saveDemoStore(store);
    return { token: `demo-user-${user.id}`, user: publicDemoUser(user) };
  }
  if (pathname === "/auth/me") return { user: publicDemoUser(demoUser(store, token)) };
  if (pathname === "/auth/me/avatar" && method === "PUT") {
    const user = demoUser(store, token);
    if (!user) throw new ApiError("Сначала войдите в аккаунт.", 401);
    if (body.avatar_image !== null && !/^data:image\/(jpeg|png|webp);base64,/.test(body.avatar_image || "")) throw new ApiError("Недопустимое фото.", 400);
    const saved = store.users.find((item) => item.id === user.id);
    if (saved) saved.avatar_image = body.avatar_image;
    else store.avatars[user.id] = body.avatar_image;
    saveDemoStore(store);
    return { user: publicDemoUser(demoUser(store, token)) };
  }

  if (parts[0] === "jobs") {
    if (parts[1] && method === "GET") {
      const job = store.jobs.find((item) => item.id === Number(parts[1]));
      if (!job) throw new ApiError("Вакансия не найдена.", 404);
      return { job };
    }
    if (method === "GET") {
      const search = (query.get("search") || "").toLowerCase();
      const city = query.get("city") || "";
      const format = query.get("format") || "";
      return {
        jobs: store.jobs.filter(
          (job) =>
            (!search || `${job.title} ${job.company}`.toLowerCase().includes(search)) &&
            (!city || job.city === city) &&
            (!format || job.work_format === format),
        ),
      };
    }
    if (method === "POST") {
      const user = demoUser(store, token);
      if (user?.role !== "employer") throw new ApiError("Войдите как работодатель.", 403);
      const job = { ...body, id: Date.now(), employer_id: user.id };
      store.jobs.unshift(job);
      saveDemoStore(store);
      return { job };
    }
    if (method === "PUT") {
      const job = store.jobs.find((item) => item.id === Number(parts[1]));
      if (!job) throw new ApiError("Вакансия не найдена.", 404);
      if (job.employer_id !== demoUser(store, token)?.id) throw new ApiError("Нет доступа к вакансии.", 403);
      Object.assign(job, body);
      saveDemoStore(store);
      return { job };
    }
    if (method === "DELETE") {
      const job = store.jobs.find((item) => item.id === Number(parts[1]));
      if (!job) throw new ApiError("Вакансия не найдена.", 404);
      if (job.employer_id !== demoUser(store, token)?.id) throw new ApiError("Нет доступа к вакансии.", 403);
      store.jobs = store.jobs.filter((job) => job.id !== Number(parts[1]));
      saveDemoStore(store);
      return null;
    }
  }

  if (parts[0] === "students") {
    if (pathname === "/students/me/profile" && method === "GET") {
      const user = demoUser(store, token);
      const student = store.students.find((item) => item.user_id === user?.id);
      return { student: student ? demoStudent(store, student) : null };
    }
    if (parts[1] && method === "GET") {
      const student = store.students.find((item) => item.id === Number(parts[1]));
      if (!student) throw new ApiError("Анкета не найдена.", 404);
      return { student: demoStudent(store, student) };
    }
    if (method === "GET") {
      const search = (query.get("search") || "").toLowerCase();
      const city = query.get("city") || "";
      return {
        students: store.students.filter(
          (student) =>
            (!search || `${student.name} ${student.specialty}`.toLowerCase().includes(search)) &&
            (!city || student.city === city),
        ).map((student) => demoStudent(store, student)),
      };
    }
    if (method === "POST") {
      const user = demoUser(store, token);
      if (user?.role !== "student") throw new ApiError("Войдите как студент.", 403);
      const student = {
        ...body,
        id: Date.now(),
        user_id: user.id,
        name: user.name,
        city: user.city,
        skills: Array.isArray(body.skills) ? body.skills : body.skills.split(",").map((s) => s.trim()),
      };
      store.students.unshift(student);
      saveDemoStore(store);
      return { student };
    }
    if (method === "PUT") {
      const student = store.students.find((item) => item.id === Number(parts[1]));
      if (!student) throw new ApiError("Анкета не найдена.", 404);
      if (student.user_id !== demoUser(store, token)?.id) throw new ApiError("Нет доступа к анкете.", 403);
      Object.assign(student, body, {
        skills: Array.isArray(body.skills) ? body.skills : body.skills.split(",").map((s) => s.trim()),
      });
      saveDemoStore(store);
      return { student };
    }
  }

  if (parts[0] === "applications") {
    const user = demoUser(store, token);
    if (!user) throw new ApiError("Войдите в аккаунт.", 401);
    if (method === "GET") return { applications: store.applications.filter((item) => user.role === "student" ? item.student_id === user.id : store.jobs.some((job) => job.id === item.job_id && job.employer_id === user.id)) };
    if (method === "POST") {
      if (user.role !== "student") throw new ApiError("Откликаться могут только студенты.", 403);
      const job = store.jobs.find((item) => item.id === Number(body.job_id));
      if (!job) throw new ApiError("Вакансия не найдена.", 404);
      const application = {
        id: Date.now(),
        job_id: Number(body.job_id),
        student_id: user.id,
        title: job?.title,
        company: job?.company,
        cover_letter: body.cover_letter,
        status: "new",
      };
      store.applications.unshift(application);
      saveDemoStore(store);
      return { application };
    }
    if (method === "PUT") {
      const application = store.applications.find((item) => item.id === Number(parts[1]));
      Object.assign(application, body);
      saveDemoStore(store);
      return { application };
    }
    if (method === "DELETE") {
      store.applications = store.applications.filter((item) => item.id !== Number(parts[1]));
      saveDemoStore(store);
      return null;
    }
  }

  if (parts[0] === "messages") {
    const user = demoUser(store, token);
    if (!user) throw new ApiError("Войдите в аккаунт.", 401);
    if (method === "GET") return { messages: store.messages.filter((message) => message.sender_id === user.id || message.receiver_id === user.id) };
    if (method === "POST") {
      const message = {
        id: Date.now(),
        sender_id: user.id,
        receiver_id: Number(body.receiver_id),
        sender_name: user.name,
        receiver_name: body.receiver_id === 1 ? "Айдана Серикова" : "Алия Нурова",
        text: body.text,
      };
      store.messages.push(message);
      saveDemoStore(store);
      return { message };
    }
  }

  throw new ApiError("Функция недоступна в демонстрационном режиме.", 404);
}

const queryString = (filters = {}) => {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== "" && value !== undefined),
  );
  return query.size ? `?${query}` : "";
};

export const api = {
  getReviews: () => request("/reviews"),
  createReview: (data) => request("/reviews", { method: "POST", body: data }),
  health: () => request("/health"),
  stats: () => request("/stats"),
  login: (data) => request("/auth/login", { method: "POST", body: data }),
  register: (data) => request("/auth/register", { method: "POST", body: data }),
  me: (token) => request("/auth/me", { token }),
  updateAvatar: (avatar_image, token) => request("/auth/me/avatar", { method: "PUT", body: { avatar_image }, token }),
  getJobs: (filters) => request(`/jobs${queryString(filters)}`),
  getJob: (id) => request(`/jobs/${id}`),
  createJob: (data, token) => request("/jobs", { method: "POST", body: data, token }),
  updateJob: (id, data, token) => request(`/jobs/${id}`, { method: "PUT", body: data, token }),
  deleteJob: (id, token) => request(`/jobs/${id}`, { method: "DELETE", token }),
  getStudents: (filters) => request(`/students${queryString(filters)}`),
  getStudent: (id) => request(`/students/${id}`),
  getMyStudent: (token) => request("/students/me/profile", { token }),
  createStudent: (data, token) => request("/students", { method: "POST", body: data, token }),
  updateStudent: (id, data, token) => request(`/students/${id}`, { method: "PUT", body: data, token }),
  getApplications: (token) => request("/applications", { token }),
  createApplication: (data, token) =>
    request("/applications", { method: "POST", body: data, token }),
  updateApplication: (id, data, token) =>
    request(`/applications/${id}`, { method: "PUT", body: data, token }),
  deleteApplication: (id, token) => request(`/applications/${id}`, { method: "DELETE", token }),
  getMessages: (token) => request("/messages", { token }),
  sendMessage: (data, token) => request("/messages", { method: "POST", body: data, token }),
};

export { ApiError };
