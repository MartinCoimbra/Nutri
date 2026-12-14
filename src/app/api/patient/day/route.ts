import { fail, ok } from "@/lib/http"
import { getPatientDay, requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    const url = new URL(req.url)
    return ok(await getPatientDay(user, url.searchParams.get("date") || "", url.searchParams.get("today") || ""))
  } catch (error) {
    return fail(error)
  }
}
