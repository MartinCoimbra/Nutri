import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"

export async function GET() {
  const require = createRequire(`${process.cwd()}/package.json`)
  const path = require.resolve("pdfjs-dist/build/pdf.worker.min.mjs")
  const body = await readFile(path)
  return new Response(body, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  })
}
