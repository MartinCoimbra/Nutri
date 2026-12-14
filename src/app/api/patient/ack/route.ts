import { fail, ok } from "@/lib/http"
import { acknowledgePlan, requireUser } from "@/lib/services"

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    return ok(await acknowledgePlan(user))
  } catch (error) {
    return fail(error)
  }
}
