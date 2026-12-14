import { fail, ok } from "@/lib/http"
import { currentProfile, requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    return ok({ user: await currentProfile(user) })
  } catch (error) {
    return fail(error)
  }
}
