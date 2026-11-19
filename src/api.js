import {
  demoApplications,
  demoJobs,
  demoMessages,
  demoStudents,
  demoUsers,
} from "./demoData.js";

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
  if (saved) return JSON.parse(saved);
  const initial = {
    jobs: demoJobs,
    students: demoStudents,
    applications: demoApplications,
    messages: demoMessages,
  };
  localStorage.setItem(storageKey, JSON.stringify(initial));
  return initial;
}

function saveDemoStore(store) {
  localStorage.setItem(storageKey, JSON.stringify(store));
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
      throw new ApiError(data.error || "Ошибка запроса.", response.status);
    }
    // await нужен здесь, чтобы ошибка разбора HTML попала в catch и включила demo mode.
    return response.status === 204 ? null : await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    return demoRequest(path, method, body, token);
  }
}

function demoRequest(path, method, body, token) {
  const store = getDemoStore();
  const [pathname, queryString] = path.split("?");
  const query = new URLSearchParams(queryString || "");
  const parts = pathname.split("/").filter(Boolean);

  if (pathname === "/health") return { status: "demo", database: "localStorage" };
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
    throw new ApiError("Используйте демонстрационный аккаунт из подсказки.", 401);
  }

  if (pathname === "/auth/register" && method === "POST") {
    const newToken = body.role === "employer" ? "demo-employer" : "demo-student";
    return { token: newToken, user: { ...demoUsers[newToken], ...body, password: undefined } };
  }
  if (pathname === "/auth/me") return { user: demoUsers[token] || null };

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
      const job = { ...body, id: Date.now(), employer_id: 2 };
      store.jobs.unshift(job);
      saveDemoStore(store);
      return { job };
    }
    if (method === "DELETE") {
      store.jobs = store.jobs.filter((job) => job.id !== Number(parts[1]));
      saveDemoStore(store);
      return null;
    }
  }

  if (parts[0] === "students") {
    if (pathname === "/students/me/profile" && method === "GET") {
      return { student: store.students.find((item) => item.user_id === 1) || null };
    }
    if (parts[1] && method === "GET") {
      const student = store.students.find((item) => item.id === Number(parts[1]));
      if (!student) throw new ApiError("Анкета не найдена.", 404);
      return { student };
    }
    if (method === "GET") {
      const search = (query.get("search") || "").toLowerCase();
      const city = query.get("city") || "";
      return {
        students: store.students.filter(
          (student) =>
            (!search || `${student.name} ${student.specialty}`.toLowerCase().includes(search)) &&
            (!city || student.city === city),
        ),
      };
    }
    if (method === "POST") {
      const student = {
        ...body,
        id: Date.now(),
        user_id: 1,
        name: demoUsers["demo-student"].name,
        city: demoUsers["demo-student"].city,
        skills: Array.isArray(body.skills) ? body.skills : body.skills.split(",").map((s) => s.trim()),
      };
      store.students.unshift(student);
      saveDemoStore(store);
      return { student };
    }
    if (method === "PUT") {
      const student = store.students.find((item) => item.id === Number(parts[1]));
      if (!student) throw new ApiError("Анкета не найдена.", 404);
      Object.assign(student, body, {
        skills: Array.isArray(body.skills) ? body.skills : body.skills.split(",").map((s) => s.trim()),
      });
      saveDemoStore(store);
      return { student };
    }
  }

  if (parts[0] === "applications") {
    if (method === "GET") return { applications: store.applications };
    if (method === "POST") {
      const job = store.jobs.find((item) => item.id === Number(body.job_id));
      const application = {
        id: Date.now(),
        job_id: Number(body.job_id),
        student_id: 1,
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
    if (method === "GET") return { messages: store.messages };
    if (method === "POST") {
      const user = demoUsers[token] || demoUsers["demo-student"];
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
  health: () => request("/health"),
  stats: () => request("/stats"),
  login: (data) => request("/auth/login", { method: "POST", body: data }),
  register: (data) => request("/auth/register", { method: "POST", body: data }),
  me: (token) => request("/auth/me", { token }),
  getJobs: (filters) => request(`/jobs${queryString(filters)}`),
  getJob: (id) => request(`/jobs/${id}`),
  createJob: (data, token) => request("/jobs", { method: "POST", body: data, token }),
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
