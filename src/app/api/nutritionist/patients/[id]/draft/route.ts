import { fail, ok } from "@/lib/http"
import { requireUser, saveDraft } from "@/lib/services"

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req)
    const { id } = await ctx.params
    const body = (await req.json().catch(() => null)) as { draft?: unknown } | null
    return ok(await saveDraft(user, id, body?.draft))
  } catch (error) {
    return fail(error)
  }
}
