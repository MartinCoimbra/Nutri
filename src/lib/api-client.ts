export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body && !(typeof FormData !== "undefined" && init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (res.status === 401 && typeof window !== "undefined" && window.location.pathname !== "/") {
    window.location.href = "/"
  }
  if (!res.ok) {
    const message = data.error || (res.status === 413 ? "El archivo es demasiado pesado." : "No se pudo completar la acción")
    throw new ApiError(res.status, message)
  }
  return data as T
}
