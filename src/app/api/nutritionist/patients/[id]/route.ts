import { fail, ok } from "@/lib/http"
import { patientDetail, requireUser, updatePatient } from "@/lib/services"

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    return ok(await patientDetail(user, id))
  } catch (error) {
    return fail(error)
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const body = (await req.json().catch(() => ({}))) as { name?: string; status?: string }
    return ok(await updatePatient(user, id, body))
  } catch (error) {
    return fail(error)
  }
}
