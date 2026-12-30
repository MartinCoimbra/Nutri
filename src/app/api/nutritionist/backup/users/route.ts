import { restoreUsers, usersWorkbook } from "@/lib/backup-excel"
import { HttpError } from "@/lib/errors"
import { fail, ok } from "@/lib/http"
import { requireUser } from "@/lib/services"

export async function GET(req: Request) {
  try {
    const user = await requireUser(req)
    const file = await usersWorkbook(user)
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=\"modo-nutri-usuarios.xlsx\"",
      },
    })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    const form = await req.formData()
    const file = form.get("file")
    if (!(file instanceof File)) throw new HttpError(400, "Elegí el Excel de usuarios")
    if (file.size > 8_000_000) throw new HttpError(400, "El archivo pesa más de 8 MB")
    if (!file.name.toLowerCase().endsWith(".xlsx")) throw new HttpError(400, "Subí el Excel de usuarios en formato .xlsx")
    return ok(await restoreUsers(user, new Uint8Array(await file.arrayBuffer())))
  } catch (error) {
    return fail(error)
  }
}
