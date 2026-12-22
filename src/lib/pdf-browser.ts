import { clusterLines, glyphsFromItems, type PdfLine } from "./pdf-lines"

export async function readPdfInBrowser(data: ArrayBuffer): Promise<PdfLine[]> {
  const pdfjs = await import("pdfjs-dist")
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf-worker"
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise
  const glyphs = []
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    glyphs.push(...glyphsFromItems(pageNumber, content.items))
  }
  const lines = clusterLines(glyphs)
  if (lines.length === 0) throw new Error("No encontramos texto en ese PDF. Si es una foto, usá el Excel de ejemplo.")
  return lines
}
