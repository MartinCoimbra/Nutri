import { HttpError } from "@/lib/errors"
import { fail, ok } from "@/lib/http"
import { addConsumption, addFreeConsumption, requireUser } from "@/lib/services"

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    const body = (await req.json().catch(() => null)) as {
      date?: string
      today?: string
      mealType?: string
      equivalenceId?: string
      freeFoodId?: string
      quantity?: number
    } | null
    if (!body || typeof body.date !== "string" || typeof body.today !== "string" || typeof body.mealType !== "string" || typeof body.quantity !== "number") {
      throw new HttpError(400, "Faltan datos para registrar la comida")
    }
    if (typeof body.freeFoodId === "string") {
      return ok(await addFreeConsumption(user, { date: body.date, today: body.today, mealType: body.mealType, freeFoodId: body.freeFoodId, quantity: body.quantity }))
    }
    if (typeof body.equivalenceId !== "string") throw new HttpError(400, "Faltan datos para registrar la comida")
    return ok(await addConsumption(user, { date: body.date, today: body.today, mealType: body.mealType, equivalenceId: body.equivalenceId, quantity: body.quantity }))
  } catch (error) {
    return fail(error)
  }
}
