const API_BASE = import.meta.env.VITE_API_URL || "/api";

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Подтверждаем сохранение только после успешного ответа общей базы.
async function request(path, { method = "GET", body, token, deleteToken } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(deleteToken ? { "X-Review-Delete-Token": deleteToken } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(data?.error || "Не удалось выполнить запрос. Повторите попытку.", response.status);
    if (!data) throw new ApiError("Сервер вернул неполный ответ. Повторите попытку.", 502);
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("Не удалось связаться с сервером. Проверьте соединение и повторите попытку. Данные формы сохранены на экране.", 503);
  } finally {
    clearTimeout(timeout);
  }
}

const queryString = (filters = {}) => {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== "" && value !== undefined),
  );
  return query.size ? `?${query}` : "";
};

export const api = {
  getReviews: (token) => request("/reviews", { token }),
  createReview: (data, token) => request("/reviews", { method: "POST", body: data, token }),
  deleteReview: (id, token, deleteToken) => request(`/reviews/${id}`, { method: "DELETE", token, deleteToken }),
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
  getContacts: (token) => request("/messages/contacts", { token }),
  getContact: (id, token) => request(`/messages/contacts/${id}`, { token }),
  getMessages: (token, peer) => request(`/messages${queryString({ peer })}`, { token }),
  sendMessage: (data, token) => request("/messages", { method: "POST", body: data, token }),
};

export { ApiError };
