import { fail, ok } from "@/lib/http"
import { overview, requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    const today = new URL(req.url).searchParams.get("today") || ""
    return ok(await overview(user, today))
  } catch (error) {
    return fail(error)
  }
}
