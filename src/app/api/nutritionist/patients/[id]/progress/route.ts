import { fail, ok } from "@/lib/http"
import { patientProgress, requireUser } from "@/lib/services"

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const today = new URL(req.url).searchParams.get("today") || ""
    return ok(await patientProgress(user, id, today))
  } catch (error) {
    return fail(error)
  }
}
