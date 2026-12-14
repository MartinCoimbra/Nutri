import { fail, ok } from "@/lib/http"
import { getPatientPlan, requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    return ok(await getPatientPlan(user))
  } catch (error) {
    return fail(error)
  }
}
