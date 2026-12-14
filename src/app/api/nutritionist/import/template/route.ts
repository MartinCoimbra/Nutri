import { exampleWorkbook } from "@/lib/import-excel"
import { fail } from "@/lib/http"
import { HttpError } from "@/lib/errors"
import { requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    if (user.role !== "NUTRITIONIST") throw new HttpError(403, "Esta sección es para la nutricionista")
    const file = await exampleWorkbook()
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=\"nutritrack-plan-ejemplo.xlsx\"",
      },
    })
  } catch (error) {
    return fail(error)
  }
}
