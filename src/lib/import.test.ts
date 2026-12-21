import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { assignByCenter } from "./assign-portions"
import { exampleWorkbook, importExcel } from "./import-excel"
import { importPdf, interpretLines, type PdfLine } from "./import-pdf"
import { parsePortion } from "./portion-text"

test("lee cantidades con fracción y con y", () => {
  assert.deepEqual(parsePortion("1 taza (250 ml)"), { quantity: 1, unit: "taza (250 ml)" })
  assert.deepEqual(parsePortion("1 y 1/2 cucharadas"), { quantity: 1.5, unit: "cucharadas" })
  assert.deepEqual(parsePortion("1/2 taza cocida"), { quantity: 0.5, unit: "taza cocida" })
  assert.deepEqual(parsePortion("1/5 taza (30 g)"), { quantity: 0.2, unit: "taza (30 g)" })
  assert.equal(parsePortion("Papa"), null)
})

test("reparte una porción centrada entre los alimentos de la celda", () => {
  const foods = [
    { name: "Acelga", y: 750 },
    { name: "Arvejas", y: 708 },
    { name: "Chauchas", y: 666 },
    { name: "Zapallo", y: 624 },
    { name: "Calabaza", y: 582 },
    { name: "Brócoli", y: 539 },
    { name: "Coliflor", y: 496 },
    { name: "Tomate", y: 325 },
    { name: "Morrón", y: 154 },
    { name: "Nabo", y: 111 },
  ]
  const portions = [
    { unit: "1/2 taza", y: 666 },
    { unit: "2 tazas", y: 517 },
    { unit: "1 unidad", y: 325 },
    { unit: "2 unidades", y: 132 },
  ]
  const pairs = assignByCenter(foods, portions)
  const unit = (name: string) => pairs.find((pair) => pair.food.name === name)?.portion.unit
  assert.equal(unit("Calabaza"), "1/2 taza")
  assert.equal(unit("Brócoli"), "2 tazas")
  assert.equal(unit("Tomate"), "1 unidad")
  assert.equal(unit("Nabo"), "2 unidades")
})

test("arma grupos desde las líneas de una tabla", () => {
  const lines: PdfLine[] = [
    line(1, 400, "Grupo de los LÁCTEOS: se indica 1 porción"),
    line(1, 360, "Una porción equivale a:"),
    line(1, 320, "Leche descremada", "1 taza (250 ml)"),
    line(1, 280, "Yogur dietético", "1 taza (250 ml)"),
  ]
  const result = interpretLines(lines, "Plan importado")
  assert.equal(result.plan.groups.length, 1)
  assert.equal(result.plan.groups[0].name, "Lácteos")
  assert.equal(result.plan.groups[0].dailyPortionLimit, 1)
  assert.equal(result.plan.groups[0].equivalences[0].foodName, "Leche descremada")
  assert.equal(result.plan.groups[0].equivalences[0].quantity, 1)
  assert.equal(result.plan.groups[0].equivalences[1].foodName, "Yogur dietético")
})

test("el excel de ejemplo se vuelve a leer con los mismos grupos", async () => {
  const file = await exampleWorkbook()
  const result = await importExcel(new Uint8Array(file), "Plan importado")
  assert.equal(result.plan.name, "Plan de ejemplo")
  assert.deepEqual(
    result.plan.groups.map((group) => group.name),
    ["Lácteos", "Frutas", "Verduras"],
  )
  assert.equal(result.plan.groups[0].dailyPortionLimit, 2)
  assert.equal(result.plan.groups[0].equivalences.length, 2)
  const banana = result.plan.groups[1].equivalences.find((food) => food.foodName === "Banana")
  assert.equal(banana?.quantity, 0.5)
  assert.equal(result.plan.freeFoods[0].name, "Agua")
  assert.match(result.plan.indications, /Revisá las porciones/)
})

test("lee el plan de ejemplo en PDF", async () => {
  const path = "/Users/martincoimbra/.cursor/projects/Users-martincoimbra-Desktop-mynutri/attachments/23ae3a17-a52d-4e88-9654-af1c661dcc09/Plan_de_alimentacio_n_Diana_Tub.pdf"
  if (!existsSync(path)) return
  const result = await importPdf(new Uint8Array(readFileSync(path)), "Plan importado")
  const group = (name: string) => result.plan.groups.find((item) => item.name.toLowerCase().includes(name))
  assert.equal(result.plan.name, "Plan de Diana Tub")
  assert.equal(group("lácteos")?.dailyPortionLimit, 1)
  assert.equal(group("quesos")?.dailyPortionLimit, 2)
  assert.equal(group("carnes")?.dailyPortionLimit, 2)
  assert.equal(group("cereales")?.dailyPortionLimit, 2)
  assert.equal(group("vegetales")?.dailyPortionLimit, 4)
  assert.equal(group("frutas")?.dailyPortionLimit, 3)
  assert.equal(group("frutos")?.dailyPortionLimit, 1)
  assert.equal(group("panificados")?.dailyPortionLimit, 3)
  assert.equal(group("aceites")?.dailyPortionLimit, 2)
  const food = (groupName: string, foodName: string) => group(groupName)?.equivalences.find((item) => item.foodName.toLowerCase().includes(foodName))
  assert.equal(food("lácteos", "leche descremada")?.unit, "taza (250 ml)")
  assert.equal(food("cereales", "papa")?.unit, "unidad chica")
  assert.equal(food("cereales", "boniato")?.unit, "unidad chica")
  assert.equal(food("cereales", "arroz")?.quantity, 0.5)
  assert.match(food("cereales", "arroz")?.unit ?? "", /taza cocida/)
  assert.equal(food("cereales", "harinas")?.quantity, 0.2)
  assert.equal(food("vegetales", "calabaza")?.quantity, 0.5)
  assert.equal(food("vegetales", "brócoli")?.quantity, 2)
  assert.equal(food("vegetales", "morrón")?.quantity, 2)
  assert.equal(food("vegetales", "nabo")?.quantity, 2)
  assert.equal(food("frutas", "manzana")?.quantity, 1)
  assert.equal(food("frutas", "banana")?.quantity, 0.5)
  assert.equal(food("carnes", "pollo")?.unit, "bife chico (120 g)")
  assert.equal(food("carnes", "huevo"), undefined)
  assert.equal(group("huevos")?.dailyPortionLimit, 2)
  assert.equal(food("huevos", "huevo")?.quantity, 1)
  assert.equal(food("huevos", "huevo")?.portions, 1)
  assert.match(group("huevos")?.description ?? "", /no reemplaza a la carne/i)
  assert.equal(food("carnes", "cortes magros"), undefined)
  assert.ok(food("frutos", "almendras"))
  assert.ok(result.plan.freeFoods.some((item) => /gelatina/i.test(item.name)))
  assert.equal(result.plan.groups.some((item) => item.equivalences.some((food) => /dulce de leche/i.test(food.foodName))), false)
  assert.equal(result.plan.freeFoods.some((item) => /dulce de leche/i.test(item.name)), false)
  assert.match(result.plan.indications, /No aconsejados/)
  assert.match(result.plan.indications, /Desayuno|desayuno/)
  assert.equal(result.warnings.some((warning) => /encabezado de grupo/i.test(warning)), false)
})

function line(page: number, y: number, ...parts: string[]): PdfLine {
  return { page, y, parts: parts.map((text, index) => ({ x: index === 0 ? 80 : 360, text })) }
}
