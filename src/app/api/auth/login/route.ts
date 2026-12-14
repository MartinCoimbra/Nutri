import { fail, ok } from "@/lib/http"
import { HttpError } from "@/lib/errors"
import { login } from "@/lib/services"
import { SESSION_COOKIE, SESSION_MAX_AGE, sessionCookie } from "@/lib/session"

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { email?: string; password?: string } | null
    if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
      throw new HttpError(400, "Completá correo y contraseña")
    }
    const result = await login(body.email, body.password)
    const response = ok({ user: result.user })
    response.cookies.set(SESSION_COOKIE, result.token, sessionCookie(req, SESSION_MAX_AGE))
    return response
  } catch (error) {
    return fail(error)
  }
}
