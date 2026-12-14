import { fail, ok } from "@/lib/http"
import { publishPlan, requireUser } from "@/lib/services"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const body = (await req.json().catch(() => null)) as { draft?: unknown; changeSummary?: string } | null
    return ok(await publishPlan(user, id, body?.draft, typeof body?.changeSummary === "string" ? body.changeSummary : ""))
  } catch (error) {
    return fail(error)
  }
}
