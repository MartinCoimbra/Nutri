import { restorePlans, restoreUsers } from "@/lib/backup-excel"
import { HttpError } from "@/lib/errors"
import { fail, ok } from "@/lib/http"
import { requireUser } from "@/lib/services"
import ExcelJS from "exceljs"

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    const form = await req.formData()
    const files = form.getAll("file").filter((item): item is File => item instanceof File)
    if (files.length === 0) throw new HttpError(400, "Elegí los Excel para restaurar")
    if (files.some((file) => file.size > 8_000_000)) throw new HttpError(400, "Un archivo pesa más de 8 MB")
    if (files.some((file) => !file.name.toLowerCase().endsWith(".xlsx"))) throw new HttpError(400, "Subí archivos .xlsx")

    const users: Uint8Array[] = []
    const plans: Uint8Array[] = []
    for (const file of files) {
      const data = new Uint8Array(await file.arrayBuffer())
      const kind = await workbookKind(data)
      if (kind === "users") users.push(data)
      else if (kind === "plans") plans.push(data)
      else throw new HttpError(400, `${file.name} no es una copia de usuarios ni de planes`)
    }
    if (users.length === 0 && plans.length === 0) throw new HttpError(400, "No encontré un Excel de copia de seguridad")

    const result: { patients?: number; meals?: number; logs?: number; plans?: number } = {}
    for (const data of users) Object.assign(result, await restoreUsers(user, data))
    for (const data of plans) Object.assign(result, await restorePlans(user, data))
    return ok(result)
  } catch (error) {
    return fail(error)
  }
}

async function workbookKind(data: Uint8Array) {
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(data as unknown as Parameters<ExcelJS.Xlsx["load"]>[0])
  } catch {
    throw new HttpError(400, "No se pudo leer un Excel. Guardalo de nuevo como .xlsx.")
  }
  if (book.getWorksheet("Usuarios")) return "users"
  if (book.getWorksheet("Planes")) return "plans"
  return null
}
