import { createHmac, timingSafeEqual } from "crypto"

function sessionSecret() {
  const value = process.env.SESSION_SECRET
  if (value && value.length >= 32) return value
  if (process.env.NODE_ENV === "production") {
    throw new Error("Definí SESSION_SECRET con al menos 32 caracteres.")
  }
  return "nutritrack-demo-local-secret"
}
export const SESSION_COOKIE = "nt_session"
export const SESSION_MAX_AGE = 60 * 60 * 24 * 14

export function sealSession(userId: string) {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + SESSION_MAX_AGE * 1000 }),
  ).toString("base64url")
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

export function openSession(token: string) {
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null
  const expected = createHmac("sha256", sessionSecret()).update(payload).digest("base64url")
  const left = Buffer.from(signature)
  const right = Buffer.from(expected)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid?: string; exp?: number }
    if (!data.uid || !data.exp || data.exp < Date.now()) return null
    return { uid: data.uid }
  } catch {
    return null
  }
}

export function sessionCookie(req: Request, maxAge: number) {
  const forwarded = req.headers.get("x-forwarded-proto")
  const secure = forwarded ? forwarded.split(",")[0].trim() === "https" : new URL(req.url).protocol === "https:"
  return { httpOnly: true as const, sameSite: "lax" as const, secure, path: "/", maxAge }
}

export function readCookie(req: Request, name: string) {
  const header = req.headers.get("cookie") || ""
  const parts = header.split(";").map((part) => part.trim())
  const found = parts.find((part) => part.startsWith(`${name}=`))
  if (!found) return null
  return decodeURIComponent(found.slice(name.length + 1))
}
