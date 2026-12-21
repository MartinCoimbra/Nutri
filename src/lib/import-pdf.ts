import { assignByCenter } from "./assign-portions"
import { finishImport, type DraftFree, type DraftGroup } from "./import-build"
import type { ImportResult } from "./import-types"
import { parsePortion } from "./portion-text"
import { HttpError } from "./errors"

type Glyph = { page: number; x: number; y: number; w: number; text: string }
type LinePart = { x: number; text: string }
export type PdfLine = { page: number; y: number; parts: LinePart[] }

type OpenGroup = {
  name: string
  limit: number
  description: string[]
  foods: { y: number; name: string }[]
  portions: { y: number; quantity: number; unit: string }[]
  extras: DraftGroup["equivalences"]
}

type Mode = "intro" | "groups" | "free" | "avoid" | "prep" | "tips" | "distribution" | "subs" | "menu"

export async function importPdf(data: Uint8Array, fallbackName: string): Promise<ImportResult> {
  const lines = await readLines(data)
  return interpretLines(lines, fallbackName)
}

export function interpretLines(lines: PdfLine[], fallbackName: string): ImportResult {
  const ordered = [...lines].sort((a, b) => a.page - b.page || b.y - a.y)
  const warnings = [
    "Revisá el borrador antes de publicar. Lo que ya estaba publicado no cambia hasta que publiques esta versión.",
  ]
  const intro: string[] = []
  const blocks: Record<Exclude<Mode, "intro" | "groups" | "menu">, string[]> = {
    free: [],
    avoid: [],
    prep: [],
    tips: [],
    distribution: [],
    subs: [],
  }
  const groups: DraftGroup[] = []
  const freeFoods: DraftFree[] = []
  let mode: Mode = "intro"
  let current: OpenGroup | null = null
  let coverName = ""
  let pendingFree = ""
  let eggLimit = 0
  let eggClaraFree = false

  function flushFreeLine() {
    if (!pendingFree) return
    pushFree(freeFoods, pendingFree)
    pendingFree = ""
  }

  function flushGroup() {
    if (!current) return
    groups.push(closeGroup(current, warnings))
    current = null
  }

  for (const line of ordered) {
    const text = joinLine(line)
    if (!text) continue
    if (line.page === 1 && !coverName && looksLikeName(text)) coverName = text

    if (pendingFree && text.endsWith(",") === false && /^[a-záéíóúñ][^:]{0,80}\.?$/i.test(text) && !matchGroup(text)) {
      pendingFree = `${pendingFree} ${text}`.replace(/\s+/g, " ")
      flushFreeLine()
      continue
    }
    if (pendingFree) flushFreeLine()

    const freeLine = text.match(/^(?!alimentos de consumo libre)(.+de consumo libre)\s*:\s*(.+)$/i)
    if (freeLine) {
      pendingFree = `${cleanLabel(freeLine[1])}: ${freeLine[2]}`
      if (!pendingFree.endsWith(",")) flushFreeLine()
      continue
    }

    const nextMode = sectionMode(text)
    if (nextMode) {
      flushGroup()
      mode = nextMode
      if (nextMode === "menu") warnings.push("El menú semanal está armado como imagen y no se pudo leer como texto.")
      continue
    }

    const header = matchGroup(text)
    if (header) {
      flushGroup()
      mode = "groups"
      current = { name: header.name, limit: header.limit, description: header.extra ? [header.extra] : [], foods: [], portions: [], extras: [] }
      continue
    }

    const egg = text.match(/^huevo\s*:\s*hasta\s+(\d+)\s+unidades?\b(.*)$/i)
    if (egg) {
      eggLimit = Number(egg[1])
      eggClaraFree = eggClaraFree || (/clara/i.test(egg[2]) && /libre/i.test(egg[2]))
      if (eggClaraFree) pushFree(freeFoods, "Clara de huevo: El plan la marca como libre")
      continue
    }

    const listed = text.match(/una porci[oó]n equivale a\s+(.+?)\s+[-–—]\s+(.+)$/i)
    if (listed && current) {
      const portion = parsePortion(listed[1])
      if (portion) {
        for (const name of splitList(listed[2])) {
          current.extras.push({ foodName: name, quantity: portion.quantity, unit: portion.unit, portions: 1, notes: "" })
        }
      }
      continue
    }

    if (mode === "intro") {
      if (!/^(plan de|alimentaci[oó]n)$/i.test(text) && !looksLikeName(text) && !/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(text)) intro.push(text)
      continue
    }
    if (mode === "free") {
      blocks.free.push(text)
      continue
    }
    if (mode === "avoid" || mode === "prep" || mode === "tips" || mode === "distribution" || mode === "subs") {
      blocks[mode].push(text)
      continue
    }
    if (mode === "menu" || !current) continue
    if (/^una porci[oó]n equivale a:?$/i.test(text)) continue
    if (text.startsWith("*") || isProse(line, text)) {
      current.description.push(text.replace(/^\*+\s*/, "").trim())
      continue
    }

    const foods = line.parts.filter((part) => part.x < 300 && !parsePortion(part.text) && part.text.length > 1)
    const portions = line.parts.filter((part) => part.x >= 180 && parsePortion(part.text))
    if (foods.length === 0 && portions.length === 1) {
      const portion = parsePortion(portions[0].text)
      if (portion) current.portions.push({ y: line.y, ...portion })
      continue
    }
    if (foods.length === 1) {
      current.foods.push({ y: line.y, name: cleanLabel(foods[0].text) })
      if (portions.length === 1) {
        const portion = parsePortion(portions[0].text)
        if (portion) current.portions.push({ y: line.y, ...portion })
      }
    }
  }
  flushFreeLine()
  flushGroup()
  if (eggLimit > 0) {
    groups.push({
      name: "Huevos",
      description: "No reemplaza a la carne. Cada huevo es una porción de este grupo.",
      dailyPortionLimit: eggLimit,
      equivalences: [
        {
          foodName: "Huevo",
          quantity: 1,
          unit: "unidad",
          portions: 1,
          notes: eggClaraFree ? "La clara es libre." : "",
        },
      ],
    })
  }

  for (const line of blocks.free) pushFree(freeFoods, line)

  if (groups.length === 0 && freeFoods.length === 0) {
    throw new HttpError(400, "No encontramos grupos en ese PDF. Si el archivo es una foto o un menú armado como imagen, usá el Excel de ejemplo.")
  }

  for (const line of ordered) {
    const text = joinLine(line)
    if (!text || matchGroup(text)) continue
    if (/^grupo de /i.test(text) || /^[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ\s,]{2,50}:\s*se indica/i.test(text)) {
      warnings.push(`Había un encabezado de grupo que no se pudo leer: ${text}`)
    }
  }

  const shared = groups.some((group) => {
    const counts = new Map<string, number>()
    for (const food of group.equivalences) {
      const key = `${food.quantity}|${food.unit}`
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts.values()].some((count) => count > 1)
  })
  if (shared) warnings.push("Cuando el PDF junta varios alimentos en la misma porción, esa cantidad se usó para cada uno.")

  const indications = [
    sectionText("Recomendaciones", blocks.tips),
    sectionText("Preparación", blocks.prep),
    sectionText("No aconsejados", blocks.avoid),
    sectionText("Ejemplo de distribución del día", blocks.distribution),
    sectionText("Sustituciones", blocks.subs),
  ]
    .filter(Boolean)
    .join("\n\n")

  return finishImport({
    name: coverName ? `Plan de ${coverName}` : fallbackName,
    description: intro.join("\n\n"),
    indications,
    groups,
    freeFoods,
    warnings,
  })
}

function closeGroup(group: OpenGroup, warnings: string[]): DraftGroup {
  const equivalences: OpenGroup["extras"] = []
  if (group.foods.length > 0 && group.portions.length > 0) {
    const pairs = assignByCenter(group.foods, group.portions)
    const seen = new Set<string>()
    for (const pair of pairs) {
      const key = pair.food.name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      equivalences.push({ foodName: niceName(pair.food.name), quantity: pair.portion.quantity, unit: pair.portion.unit, portions: 1, notes: "" })
    }
  } else if (group.foods.length > 0) {
    warnings.push(`En ${group.name} había alimentos sin una cantidad clara y no se cargaron.`)
  }
  for (const extra of group.extras) equivalences.push({ ...extra, foodName: niceName(extra.foodName) })
  return {
    name: niceName(group.name, true),
    description: group.description.join(" ").replace(/\s+/g, " ").trim(),
    dailyPortionLimit: group.limit,
    equivalences,
  }
}

function pushFree(foods: DraftFree[], raw: string) {
  const text = cleanLabel(raw).replace(/\.$/, "")
  if (!text || /^(alimentos de consumo libre|moderado)$/i.test(text)) return
  const split = text.match(/^([^:]{2,80}):\s*(.+)$/)
  const name = (split ? split[1] : text).trim()
  const description = split ? split[2].trim() : ""
  if (foods.some((food) => food.name.toLowerCase() === name.toLowerCase())) return
  foods.push({ name, description, notes: "" })
}

function sectionText(title: string, lines: string[]) {
  if (lines.length === 0) return ""
  return `${title}\n${lines.join("\n")}`
}

function sectionMode(text: string): Mode | null {
  const value = fold(text)
  if (value.startsWith("alimentos de consumo libre")) return "free"
  if (value.startsWith("alimentos no aconsejados")) return "avoid"
  if (value.startsWith("formas de preparacion")) return "prep"
  if (value === "recomendaciones") return "tips"
  if (value.startsWith("distribucion de los alimentos")) return "distribution"
  if (value === "sustituciones") return "subs"
  if (value.startsWith("ejemplo de plan de menu")) return "menu"
  return null
}

function matchGroup(text: string) {
  const standard = text.match(/grupo de (?:los|las|el|la)\s+(.+?)\s*:\s*se indica[n]?\s+(\d+(?:[.,]\d+)?)\s+porci[oó]n(?:es)?(?:\s*[-–—]\s*(.+))?$/i)
  if (standard) return { name: standard[1], limit: Number(standard[2].replace(",", ".")), extra: weekNote(standard[3] ?? "") }
  const plain = text.match(/^([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ\s,]{2,50}):\s*se indica[n]?\s+(\d+(?:[.,]\d+)?)\s+porci[oó]n(?:es)?(?:\s*[-–—]\s*(.+))?$/)
  if (plain && !/grupo de/i.test(plain[1])) return { name: plain[1], limit: Number(plain[2].replace(",", ".")), extra: weekNote(plain[3] ?? "") }
  return null
}

function weekNote(extra: string) {
  const times = extra.match(/(\d+)\s*v\s*\/\s*semana/i)
  if (times) return `${times[1]} veces por semana`
  return extra.replace(/\s+/g, " ").trim()
}

function isProse(line: PdfLine, text: string) {
  return line.parts.length === 1 && line.parts[0].x < 36 && text.length > 24
}

function looksLikeName(text: string) {
  if (/plan de|alimentaci/i.test(text) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(text)) return false
  const words = text.split(/\s+/)
  return words.length >= 2 && words.length <= 4 && words.every((word) => /^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]+$/.test(word))
}

function joinLine(line: PdfLine) {
  return line.parts
    .map((part) => part.text.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

function splitList(value: string) {
  return value
    .split(/,| y /i)
    .map((item) => cleanLabel(item))
    .filter((item) => item.length > 1)
}

function cleanLabel(value: string) {
  return value.replace(/^[\s✓•*-]+/, "").replace(/\s+/g, " ").trim()
}

function niceName(value: string, force = false) {
  const clean = value.replace(/^\*+|\*+$/g, "").replace(/\s+/g, " ").trim()
  const letters = clean.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "")
  const uniform = letters.length > 0 && (letters === letters.toUpperCase() || letters === letters.toLowerCase())
  if (!force && !uniform) return clean
  const lower = clean.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

async function readLines(data: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const doc = await pdfjs.getDocument({ data, disableWorker: true, isEvalSupported: false, useSystemFonts: true } as Parameters<typeof pdfjs.getDocument>[0]).promise
  const glyphs: Glyph[] = []
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    for (const item of content.items) {
      if (!item || typeof item !== "object" || !("str" in item)) continue
      const text = String(item.str).replace(/\s+/g, " ").trim()
      if (!text) continue
      const transform = "transform" in item && Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0]
      const width = "width" in item && typeof item.width === "number" ? item.width : text.length * 4
      glyphs.push({ page: pageNumber, x: Number(transform[4]) || 0, y: Number(transform[5]) || 0, w: width, text })
    }
  }
  return clusterLines(glyphs)
}

function clusterLines(glyphs: Glyph[]): PdfLine[] {
  const sorted = [...glyphs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
  const lines: { page: number; y: number; glyphs: Glyph[] }[] = []
  for (const glyph of sorted) {
    const last = lines[lines.length - 1]
    if (last && last.page === glyph.page && Math.abs(last.y - glyph.y) <= 3) last.glyphs.push(glyph)
    else lines.push({ page: glyph.page, y: glyph.y, glyphs: [glyph] })
  }
  return lines.map((line) => ({ page: line.page, y: line.y, parts: mergeParts(line.glyphs) }))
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
  return parts.map((part) => ({ x: part.x, text: part.text.replace(/\s+/g, " ").trim() }))
}
