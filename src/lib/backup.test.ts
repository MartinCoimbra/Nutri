import assert from "node:assert/strict"
import { test } from "node:test"
import ExcelJS from "exceljs"
import { buildPlansWorkbook, buildUsersWorkbook } from "./backup-excel"
import { createSeed } from "./seed"

async function load(buffer: Buffer) {
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(Uint8Array.from(buffer) as unknown as Parameters<ExcelJS.Xlsx["load"]>[0])
  return book
}

test("la copia de planes se lee por paciente y oculta los códigos", async () => {
  const db = createSeed()
  const nutritionist = db.users.find((user) => user.role === "NUTRITIONIST")
  assert.ok(nutritionist)
  const book = await load(await buildPlansWorkbook(db, nutritionist))
  const planes = book.getWorksheet("Planes")
  const equivalencias = book.getWorksheet("Equivalencias")
  assert.ok(planes)
  assert.ok(equivalencias)
  assert.equal(planes.getRow(1).getCell(1).value, "Paciente")
  assert.equal(planes.getRow(2).getCell(1).value, "Ana López")
  assert.equal(planes.getColumn(14).hidden, true)
  assert.equal(equivalencias.getRow(1).getCell(5).value, "Alimento")
  assert.ok(Number(equivalencias.rowCount) > 2)
})

test("la copia de usuarios muestra nombres y comidas, sin códigos a la vista", async () => {
  const db = createSeed()
  const nutritionist = db.users.find((user) => user.role === "NUTRITIONIST")
  assert.ok(nutritionist)
  const book = await load(await buildUsersWorkbook(db, nutritionist))
  const usuarios = book.getWorksheet("Usuarios")
  const comidas = book.getWorksheet("Comidas")
  const registros = book.getWorksheet("Registros")
  assert.ok(usuarios)
  assert.ok(comidas)
  assert.ok(registros)
  assert.equal(usuarios.getRow(1).getCell(1).value, "Nombre")
  assert.equal(usuarios.getRow(2).getCell(1).value, "Ana López")
  assert.equal(usuarios.getRow(2).getCell(3).value, "Activo")
  assert.equal(usuarios.getColumn(5).hidden, true)
  assert.equal(comidas.getRow(2).getCell(3).value, "Desayuno")
  assert.equal(comidas.rowCount, db.meals.length + 1)
  assert.equal(registros.rowCount, db.consumptions.length + 1)
})
