export const API_BASE = (
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000/api'
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function parseErrorMessage(response) {
  const rawText = await response.text().catch(() => '')
  if (rawText) {
    try {
      const data = JSON.parse(rawText)
      return {
        data,
        message:
          data.message ||
          data.msg ||
          data.error ||
          `Server error (${response.status} ${response.statusText})`,
      }
    } catch {
      return {
        data: { raw: rawText },
        message: `Server returned HTTP ${response.status} ${response.statusText || ''}`.trim(),
      }
    }
  }
  return {
    data: {},
    message: `Server returned HTTP ${response.status} ${response.statusText || ''}`.trim(),
  }
}

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('sb_token')
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new ApiError(
      `Cannot connect to Study Buddy server at ${API_BASE}. Make sure the Flask backend is running on port 5000.`,
      0,
      {},
    )
  }

  if (!response.ok) {
    const { data, message } = await parseErrorMessage(response)
    throw new ApiError(message, response.status, data)
  }

  return response.json().catch(() => ({}))
}
