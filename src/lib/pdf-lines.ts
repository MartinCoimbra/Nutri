import { HttpError } from "./errors"

export type Glyph = { page: number; x: number; y: number; w: number; text: string }
export type PdfLine = { page: number; y: number; parts: { x: number; text: string }[] }

export function glyphsFromItems(page: number, items: unknown[]): Glyph[] {
  const glyphs: Glyph[] = []
  for (const item of items) {
    if (!item || typeof item !== "object" || !("str" in item)) continue
    const text = String(item.str).replace(/\s+/g, " ").trim()
    if (!text) continue
    const transform = "transform" in item && Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0]
    const width = "width" in item && typeof item.width === "number" ? item.width : text.length * 4
    glyphs.push({ page, x: Number(transform[4]) || 0, y: Number(transform[5]) || 0, w: width, text })
  }
  return glyphs
}

export function clusterLines(glyphs: Glyph[]): PdfLine[] {
  const sorted = [...glyphs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  const lines: { page: number; y: number; glyphs: Glyph[] }[] = []
  for (const glyph of sorted) {
    const last = lines[lines.length - 1]
    if (last && last.page === glyph.page && Math.abs(last.y - glyph.y) <= 3) last.glyphs.push(glyph)
    else lines.push({ page: glyph.page, y: glyph.y, glyphs: [glyph] })
  }
  return lines.map((line) => ({ page: line.page, y: line.y, parts: mergeParts(line.glyphs) }))
}

export function linesFromClient(input: unknown): PdfLine[] {
  if (!Array.isArray(input) || input.length === 0 || input.length > 6000) {
    throw new HttpError(400, "No encontramos texto en ese PDF. Si es una foto, usá el Excel de ejemplo.")
  }
  const lines: PdfLine[] = []
  for (const item of input) {
    if (!item || typeof item !== "object") throw new HttpError(400, "No pudimos leer el texto de ese PDF.")
    const row = item as Record<string, unknown>
    const page = Number(row.page)
    const y = Number(row.y)
    if (!Number.isFinite(page) || page < 1 || page > 40 || !Number.isFinite(y)) {
      throw new HttpError(400, "No pudimos leer el texto de ese PDF.")
    }
    if (!Array.isArray(row.parts) || row.parts.length === 0 || row.parts.length > 12) {
      throw new HttpError(400, "No pudimos leer el texto de ese PDF.")
    }
    const parts: PdfLine["parts"] = []
    for (const part of row.parts) {
      if (!part || typeof part !== "object") throw new HttpError(400, "No pudimos leer el texto de ese PDF.")
      const cell = part as Record<string, unknown>
      const x = Number(cell.x)
      const text = typeof cell.text === "string" ? cell.text.replace(/\s+/g, " ").trim().slice(0, 400) : ""
      if (!Number.isFinite(x) || !text) continue
      parts.push({ x, text })
    }
    if (parts.length > 0) lines.push({ page, y, parts })
  }
  if (lines.length === 0) throw new HttpError(400, "No encontramos texto en ese PDF. Si es una foto, usá el Excel de ejemplo.")
  return lines
}

function mergeParts(glyphs: Glyph[]) {
  const parts: { x: number; end: number; text: string }[] = []
  for (const glyph of [...glyphs].sort((a, b) => a.x - b.x)) {
    const last = parts[parts.length - 1]
    if (!last || glyph.x - last.end > 28) parts.push({ x: glyph.x, end: glyph.x + glyph.w, text: glyph.text })
    else {
      const gap = glyph.x - last.end
      last.text += `${gap > 1.5 ? " " : ""}${glyph.text}`
      last.end = Math.max(last.end, glyph.x + glyph.w)
    }
  }
  return parts.map((part) => ({ x: part.x, text: part.text.replace(/\s+/g, " ").trim() })).filter((part) => part.text)
}
