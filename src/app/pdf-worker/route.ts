import { readFile } from "node:fs/promises"
import path from "node:path"

export async function GET() {
  const file = path.join(process.cwd(), "node_modules/pdfjs-dist/build/pdf.worker.min.mjs")
  const body = await readFile(file)
  return new Response(body, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  })
}
