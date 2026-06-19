const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

let token = localStorage.getItem('token') || '';

async function handleResponse(response) {
  if (!response.ok) {
    const errorText = await response.text();
    let errorMessage = `API Error: ${response.status} ${response.statusText}`;
    try {
      const errorJson = JSON.parse(errorText);
      errorMessage = errorJson.detail || errorMessage;
    } catch {
      // Not JSON
    }
    throw new Error(errorMessage);
  }
  
  if (response.status === 204) {
    return null;
  }
  
  return response.json();
}

async function authFetch(url, options = {}) {
  options.headers = options.headers || {};
  if (token) {
    options.headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(url, options);
}

export const api = {
  // Authentication
  setToken(newToken) {
    token = newToken;
    if (newToken) {
      localStorage.setItem('token', newToken);
    } else {
      localStorage.removeItem('token');
    }
  },

  getToken() {
    return token;
  },

  async login(email, password) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await handleResponse(res);
    if (data && data.access_token) {
      this.setToken(data.access_token);
    }
    return data;
  },

  async signup(name, email, password) {
    const res = await fetch(`${BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    return handleResponse(res);
  },

  logout() {
    this.setToken('');
  },

  // Settings
  async getSettings() {
    const res = await authFetch(`${BASE_URL}/settings`);
    return handleResponse(res);
  },
  
  async updateSettings(settings) {
    const res = await authFetch(`${BASE_URL}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    return handleResponse(res);
  },

  // Courses
  async getCourses() {
    const res = await authFetch(`${BASE_URL}/courses`);
    return handleResponse(res);
  },

  async createCourse(course) {
    const res = await authFetch(`${BASE_URL}/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(course),
    });
    return handleResponse(res);
  },

  async deleteCourse(courseId) {
    const res = await authFetch(`${BASE_URL}/courses/${courseId}`, {
      method: 'DELETE',
    });
    return handleResponse(res);
  },

  // Tasks
  async getTasks(params = {}) {
    const url = new URL(`${BASE_URL}/tasks`);
    if (params.courseId) url.searchParams.append('course_id', params.courseId);
    if (params.isCompleted !== undefined) url.searchParams.append('is_completed', params.isCompleted);
    
    // We construct the URL search parameters, but fetch it using authFetch
    const res = await authFetch(url.toString());
    return handleResponse(res);
  },

  async createTask(task) {
    const res = await authFetch(`${BASE_URL}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    return handleResponse(res);
  },

  async updateTask(taskId, taskUpdate) {
    const res = await authFetch(`${BASE_URL}/tasks/${taskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskUpdate),
    });
    return handleResponse(res);
  },

  async deleteTask(taskId) {
    const res = await authFetch(`${BASE_URL}/tasks/${taskId}`, {
      method: 'DELETE',
    });
    return handleResponse(res);
  },

  // Study Sessions (Pomodoro logging)
  async logStudySession(taskId, minutesStudied) {
    const res = await authFetch(`${BASE_URL}/study-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task_id: taskId, minutes_studied: minutesStudied }),
    });
    return handleResponse(res);
  },

  // Smart Study Planner
  async generatePlanner() {
    const res = await authFetch(`${BASE_URL}/planner/generate`);
    return handleResponse(res);
  },

  // Dashboard Stats
  async getDashboardStats() {
    const res = await authFetch(`${BASE_URL}/dashboard/stats`);
    return handleResponse(res);
  }
};
