import { HttpError } from "@/lib/errors"
import { fail, ok } from "@/lib/http"
import { createPatient, requireUser } from "@/lib/services"

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    const body = (await req.json().catch(() => null)) as { name?: string; email?: string; password?: string } | null
    if (!body || typeof body.name !== "string" || typeof body.email !== "string" || typeof body.password !== "string") {
      throw new HttpError(400, "Completá nombre, correo y contraseña")
    }
    return ok(await createPatient(user, { name: body.name, email: body.email, password: body.password }), 201)
  } catch (error) {
    return fail(error)
  }
}
