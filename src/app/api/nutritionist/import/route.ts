import { fail, ok } from "@/lib/http"
import { HttpError } from "@/lib/errors"
import { importExcel } from "@/lib/import-excel"
import { importPdf, interpretLines } from "@/lib/import-pdf"
import { linesFromClient } from "@/lib/pdf-lines"
import { requireUser } from "@/lib/services"

export async function POST(req: Request) {
  try {
    const user = await requireUser(req)
    if (user.role !== "NUTRITIONIST") throw new HttpError(403, "Esta sección es para la nutricionista")
    const contentType = req.headers.get("content-type") || ""
    if (contentType.includes("application/json")) {
      const length = Number(req.headers.get("content-length") || 0)
      if (length > 2_000_000) throw new HttpError(400, "El PDF tiene demasiado texto para importarlo de una vez.")
      const body = (await req.json().catch(() => null)) as { lines?: unknown; patientName?: string } | null
      const patientName = typeof body?.patientName === "string" ? body.patientName.trim() : ""
      const fallback = patientName ? `Plan de ${patientName.split(/\s+/)[0]}` : "Plan importado"
      return ok(interpretLines(linesFromClient(body?.lines), fallback))
    }
    const form = await req.formData()
    const file = form.get("file")
    if (!(file instanceof File)) throw new HttpError(400, "Elegí un PDF o un Excel")
    if (file.size > 8_000_000) throw new HttpError(400, "El archivo pesa más de 8 MB")
    const patientName = typeof form.get("patientName") === "string" ? String(form.get("patientName")).trim() : ""
    const fallback = patientName ? `Plan de ${patientName.split(/\s+/)[0]}` : "Plan importado"
    const data = new Uint8Array(await file.arrayBuffer())
    const filename = file.name.toLowerCase()
    if (filename.endsWith(".pdf") || file.type === "application/pdf") return ok(await importPdf(data, fallback))
    if (filename.endsWith(".xlsx")) return ok(await importExcel(data, fallback))
    throw new HttpError(400, "Subí un PDF o un Excel .xlsx. Si el Excel es viejo, guardalo de nuevo como .xlsx.")
  } catch (error) {
    return fail(error)
  }
}
