import { ok } from "@/lib/http"
import { SESSION_COOKIE, sessionCookie } from "@/lib/session"

export async function POST(req: Request) {
  const response = ok({ ok: true })
  response.cookies.set(SESSION_COOKIE, "", sessionCookie(req, 0))
  return response
}
