import { API_BASE, apiFetch, parseErrorMessage } from './client'

export const authApi = {
  getProfile: () => apiFetch('/auth/profile'),
  updateProfile: (payload) =>
    apiFetch('/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  uploadAvatarFile: async (file) => {
    const token = localStorage.getItem('sb_token')
    const formData = new FormData()
    formData.append('avatar', file)
    let resp
    try {
      resp = await fetch(`${API_BASE}/auth/avatar`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      })
    } catch {
      throw new Error(`Cannot connect to Study Buddy server at ${API_BASE}.`)
    }
    if (!resp.ok) {
      const { message } = await parseErrorMessage(resp)
      throw new Error(message)
    }
    return resp.json()
  },
}

export const subjectsApi = {
  list: () => apiFetch('/subjects'),
  create: (payload) => apiFetch('/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => apiFetch(`/subjects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => apiFetch(`/subjects/${id}`, { method: 'DELETE' }),
}

export const timetableApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null),
    ).toString()
    return apiFetch(`/timetable${qs ? `?${qs}` : ''}`)
  },
  create: (payload) => apiFetch('/timetable', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    apiFetch(`/timetable/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => apiFetch(`/timetable/${id}`, { method: 'DELETE' }),
}

export const notesApi = {
  list: () => apiFetch('/notes'),
  create: (payload) => apiFetch('/notes', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => apiFetch(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleStatus: (id, status, activityDate) =>
    apiFetch(`/notes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, activity_date: activityDate }),
    }),
  remove: (id) => apiFetch(`/notes/${id}`, { method: 'DELETE' }),
  saveScratchpad: (subject, content) =>
    apiFetch(`/notes/scratchpads/${encodeURIComponent(subject)}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),
}

export const studyPlanApi = {
  get: (today) => apiFetch(`/study-plan${today ? `?today=${encodeURIComponent(today)}` : ''}`),
  generate: (payload) =>
    apiFetch('/study-plan/generate', { method: 'POST', body: JSON.stringify(payload) }),
  toggleTask: (taskId, status, activityDate) =>
    apiFetch(`/study-plan/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, activity_date: activityDate }),
    }),
  updateTaskTimer: (taskId, timeLimitMinutes, today) =>
    apiFetch(`/study-plan/tasks/${taskId}/timer`, {
      method: 'PATCH',
      body: JSON.stringify({ time_limit_minutes: Number(timeLimitMinutes), today }),
    }),
  reschedule: (referenceDate) =>
    apiFetch('/study-plan/reschedule', {
      method: 'POST',
      body: JSON.stringify({ reference_date: referenceDate }),
    }),
}

export const focusApi = {
  overview: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null),
    ).toString()
    return apiFetch(`/focus/overview${qs ? `?${qs}` : ''}`)
  },
  completePomodoro: (payload) =>
    apiFetch('/focus/pomodoro/complete', { method: 'POST', body: JSON.stringify(payload) }),
  submitHighScore: (gameId, score) =>
    apiFetch('/focus/games/highscore', {
      method: 'POST',
      body: JSON.stringify({ game_id: gameId, score }),
    }),
  rewardGame: (gameId, score, xpAmount, activityDate) =>
    apiFetch('/focus/games/reward', {
      method: 'POST',
      body: JSON.stringify({
        game_id: gameId,
        score,
        xp_amount: xpAmount,
        activity_date: activityDate,
      }),
    }),
}
