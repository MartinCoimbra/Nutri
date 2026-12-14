import ExcelJS from "exceljs"
import { HttpError } from "./errors"
import { finishImport, type DraftFree, type DraftGroup } from "./import-build"
import type { ImportResult } from "./import-types"
import { parsePortion } from "./portion-text"

export async function exampleWorkbook() {
  const book = new ExcelJS.Workbook()
  book.creator = "NutriTrack"
  const help = book.addWorksheet("Instrucciones")
  help.getColumn(1).width = 110
  const lines = [
    "Cómo cargar un plan en NutriTrack",
    "",
    "1. Usá la hoja Equivalencias para los grupos y los alimentos.",
    "2. La primera fila de cada grupo lleva porciones_por_dia. En las filas siguientes del mismo grupo podés dejarla vacía.",
    "3. cantidad y unidad son lo que equivale a la columna porciones. Casi siempre porciones es 1.",
    "   Ejemplo: 1 unidad de manzana = 1 porción de Frutas. Si media banana también es 1 porción, cantidad es 0,5 o 1/2.",
    "4. La hoja Libre es para lo que no suma porciones. Si no hay, dejala vacía.",
    "5. La hoja Plan es el nombre, la descripción y las indicaciones.",
    "6. No borres la fila de títulos. Las filas de ejemplo sí se pueden borrar y reemplazar.",
    "7. Guardá el archivo como .xlsx y subilo en el paciente. Queda en el borrador para revisarlo. No se publica solo.",
    "8. El PDF también se puede subir, pero las tablas complejas conviene pasarlas por esta planilla.",
  ]
  lines.forEach((line, index) => {
    const row = help.getRow(index + 1)
    row.getCell(1).value = line
    if (index === 0) row.font = { bold: true, size: 16 }
  })

  const plan = book.addWorksheet("Plan")
  plan.columns = [
    { header: "campo", width: 22 },
    { header: "valor", width: 88 },
  ]
  plan.addRows([
    ["nombre", "Plan de ejemplo"],
    ["descripcion", "Plan de muestra para ver el formato. Reemplazá este texto."],
    ["indicaciones", "Revisá las porciones con el paciente antes de publicar."],
  ])
  styleHeader(plan)

  const foods = book.addWorksheet("Equivalencias")
  foods.columns = [
    { header: "grupo", width: 22 },
    { header: "porciones_por_dia", width: 20 },
    { header: "descripcion", width: 42 },
    { header: "alimento", width: 28 },
    { header: "cantidad", width: 14 },
    { header: "unidad", width: 22 },
    { header: "porciones", width: 14 },
    { header: "notas", width: 36 },
  ]
  foods.addRows([
    ["Lácteos", 2, "Preferí versiones sin azúcar si el plan lo pide", "Yogur natural", 1, "pote", 1, ""],
    ["Lácteos", "", "", "Leche", 1, "taza", 1, ""],
    ["Frutas", 3, "", "Manzana", 1, "unidad", 1, ""],
    ["Frutas", "", "", "Banana", "1/2", "unidad", 1, "o 1 unidad chica"],
    ["Verduras", 2, "", "Tomate", 1, "unidad", 1, ""],
  ])
  styleHeader(foods)

  const free = book.addWorksheet("Libre")
  free.columns = [
    { header: "nombre", width: 28 },
    { header: "descripcion", width: 42 },
    { header: "notas", width: 36 },
  ]
  free.addRow(["Agua", "Cuando quieras", "No suma porciones"])
  free.addRow(["Caldo de verduras", "", ""])
  styleHeader(free)

  const buffer = await book.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

export async function importExcel(data: Uint8Array, fallbackName: string): Promise<ImportResult> {
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(data as unknown as Parameters<ExcelJS.Xlsx["load"]>[0])
  } catch {
    throw new HttpError(400, "No se pudo abrir ese Excel. Guardalo como .xlsx usando la planilla de ejemplo.")
  }

  const warnings = ["Revisá el borrador antes de publicar. Lo que ya estaba publicado no cambia hasta que publiques esta versión."]
  const meta = readMeta(book)
  const groups = readGroups(book, warnings)
  const freeFoods = readFree(book, warnings)
  if (groups.length === 0 && freeFoods.length === 0) {
    throw new HttpError(400, "Ese Excel no tiene alimentos. Descargá el ejemplo y respetá los títulos de las columnas.")
  }
  return finishImport({
    name: meta.nombre || fallbackName,
    description: meta.descripcion,
    indications: meta.indicaciones,
    groups,
    freeFoods,
    warnings,
  })
}

function readMeta(book: ExcelJS.Workbook) {
  const sheet = findSheet(book, "plan")
  const meta = { nombre: "", descripcion: "", indicaciones: "" }
  if (!sheet) return meta
  sheet.eachRow((row, index) => {
    if (index === 1 && fold(cellText(row.getCell(1))) === "campo") return
    const key = fold(cellText(row.getCell(1))).replace(/\s+/g, "")
    const value = cellText(row.getCell(2))
    if (key === "nombre" || key === "name") meta.nombre = value
    if (key === "descripcion" || key === "description") meta.descripcion = value
    if (key === "indicaciones" || key === "indicacion") meta.indicaciones = value
  })
  return meta
}

function readGroups(book: ExcelJS.Workbook, warnings: string[]) {
  const sheet = [...book.worksheets].find((item) => sheetHas(item, ["grupo", "alimento"])) ?? findSheet(book, "equivalencias")
  if (!sheet) return []
  let header: string[] | null = null
  const groups = new Map<string, DraftGroup>()
  let lastGroup = ""
  let lastLimit = ""
  let lastDescription = ""
  sheet.eachRow((row) => {
    if (!header) {
      const labels = Array.from({ length: 12 }, (_, index) => fold(cellText(row.getCell(index + 1))))
      if (labels.includes("grupo") && labels.includes("alimento")) header = labels
      return
    }
    const pick = (name: string) => {
      const index = header!.findIndex((label) => label === name || label.replace(/\s+/g, "_") === name)
      return index >= 0 ? cellText(row.getCell(index + 1)) : ""
    }
    const explicitName = pick("grupo")
    const limitRaw = pick("porciones_por_dia") || pick("porciones_dia") || pick("limite")
    const description = pick("descripcion")
    const foodName = pick("alimento")
    const amountRaw = pick("cantidad")
    const unit = pick("unidad")
    const portionsRaw = pick("porciones")
    const notes = pick("notas") || pick("nota")
    const groupName = explicitName || lastGroup
    if (!groupName && !foodName) return
    if (!groupName) {
      warnings.push("Había una fila sin grupo y se omitió.")
      return
    }
    const sameGroup = !explicitName || fold(explicitName) === fold(lastGroup)
    if (limitRaw) lastLimit = limitRaw
    else if (!sameGroup) lastLimit = ""
    if (description) lastDescription = description
    else if (!sameGroup) lastDescription = ""
    lastGroup = groupName
    const key = fold(groupName)
    let group = groups.get(key)
    if (!group) {
      const limit = readNumber(limitRaw || (sameGroup ? lastLimit : ""))
      group = { name: groupName, description: description || (sameGroup ? lastDescription : ""), dailyPortionLimit: limit ?? 0, equivalences: [] }
      groups.set(key, group)
      if (limit === null) warnings.push(`A ${groupName} le falta porciones por día. Quedó en 0 para que lo completes.`)
    } else if (description && !group.description) group.description = description
    if (!foodName) return
    const amount = readAmount(amountRaw, unit)
    if (!amount) {
      warnings.push(`No se entendió la cantidad de ${foodName}. Esa fila no se cargó.`)
      return
    }
    if (group.equivalences.some((food) => fold(food.foodName) === fold(foodName))) {
      warnings.push(`${foodName} estaba repetido en ${group.name} y se dejó una sola vez.`)
      return
    }
    const portions = readNumber(portionsRaw)
    group.equivalences.push({
      foodName,
      quantity: amount.quantity,
      unit: amount.unit,
      portions: portions && portions > 0 ? portions : 1,
      notes,
    })
  })
  return [...groups.values()]
}

function readFree(book: ExcelJS.Workbook, warnings: string[]) {
  const sheet = findSheet(book, "libre") ?? [...book.worksheets].find((item) => sheetHas(item, ["nombre"]) && !sheetHas(item, ["alimento"]))
  if (!sheet) return []
  const foods: DraftFree[] = []
  let header: string[] | null = null
  sheet.eachRow((row) => {
    if (!header) {
      const labels = [1, 2, 3, 4].map((index) => fold(cellText(row.getCell(index))))
      if (labels.includes("nombre")) header = labels
      return
    }
    const pick = (name: string) => {
      const index = header!.findIndex((label) => label === name)
      return index >= 0 ? cellText(row.getCell(index + 1)) : ""
    }
    const name = pick("nombre")
    if (!name) return
    if (foods.some((food) => fold(food.name) === fold(name))) {
      warnings.push(`${name} estaba repetido en consumo libre y se dejó una sola vez.`)
      return
    }
    foods.push({ name, description: pick("descripcion"), notes: pick("notas") || pick("nota") })
  })
  return foods
}

function readAmount(amountRaw: string, unitRaw: string) {
  if (!amountRaw && !unitRaw) return null
  const direct = readNumber(amountRaw)
  if (direct && direct > 0 && unitRaw) return { quantity: direct, unit: unitRaw }
  const parsed = parsePortion(`${amountRaw} ${unitRaw}`.trim())
  if (parsed) return parsed
  if (direct && direct > 0) return { quantity: direct, unit: unitRaw || "unidad" }
  return null
}

function readNumber(raw: string) {
  const text = raw.trim()
  if (!text) return null
  const mixed = text.match(/^(\d+)\s*y\s*(\d+)\s*\/\s*(\d+)$/i)
  if (mixed && Number(mixed[3]) !== 0) return round(Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]))
  const fraction = text.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (fraction && Number(fraction[2]) !== 0) return round(Number(fraction[1]) / Number(fraction[2]))
  const value = Number(text.replace(",", "."))
  if (!Number.isFinite(value) || value < 0 || value > 10000) return null
  return round(value)
}

function round(value: number) {
  return Math.round(value * 1000) / 1000
}

function sheetHas(sheet: ExcelJS.Worksheet, names: string[]) {
  const first = sheet.getRow(1)
  const labels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((index) => fold(cellText(first.getCell(index))))
  return names.every((name) => labels.includes(name))
}

function findSheet(book: ExcelJS.Workbook, name: string) {
  return book.worksheets.find((sheet) => fold(sheet.name) === name)
}

function cellText(cell: ExcelJS.Cell) {
  const value = cell.value
  if (value === null || value === undefined) return ""
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim()
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === "object" && "richText" in value && Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text).join("").trim()
  }
  if (typeof value === "object" && "text" in value && typeof value.text === "string") return value.text.trim()
  if (typeof value === "object" && "result" in value && (typeof value.result === "string" || typeof value.result === "number")) return String(value.result).trim()
  return ""
}

function styleHeader(sheet: ExcelJS.Worksheet) {
  const row = sheet.getRow(1)
  row.font = { bold: true, color: { argb: "FFF7F4EE" } }
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E4D3A" } }
  row.alignment = { vertical: "middle" }
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } }
}

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}
