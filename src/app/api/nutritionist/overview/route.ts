import { fail, ok } from "@/lib/http"
import { overview, requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    return ok(await overview(user))
  } catch (error) {
    return fail(error)
  }
}
