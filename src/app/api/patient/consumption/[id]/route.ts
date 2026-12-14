import { HttpError } from "@/lib/errors"
import { fail, ok } from "@/lib/http"
import { deleteConsumption, requireUser, updateConsumption } from "@/lib/services"

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const body = (await req.json().catch(() => null)) as { quantity?: number; today?: string; mealType?: string } | null
    if (!body || typeof body.quantity !== "number" || typeof body.today !== "string" || typeof body.mealType !== "string") {
      throw new HttpError(400, "Faltan datos para editar el registro")
    }
    return ok(await updateConsumption(user, id, body.quantity, body.today, body.mealType))
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const today = new URL(req.url).searchParams.get("today") || ""
    return ok(await deleteConsumption(user, id, today))
  } catch (error) {
    return fail(error)
  }
}
