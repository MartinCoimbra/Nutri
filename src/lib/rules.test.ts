import assert from "node:assert/strict"
import { test } from "node:test"
import { buildDayView } from "./day"
import { portionsForQuantity, summarizeGroup } from "./portions"
import type { DayItem, PlanContent } from "./types"

test("una papa de 1 porción deja 1 disponible sobre un límite de 2", () => {
  const summary = summarizeGroup(2, [1])
  assert.equal(summary.consumed, 1)
  assert.equal(summary.remaining, 1)
  assert.equal(summary.status, "under")
})

test("dos porciones completan el límite", () => {
  const summary = summarizeGroup(2, [1, 1])
  assert.equal(summary.consumed, 2)
  assert.equal(summary.remaining, 0)
  assert.equal(summary.status, "met")
})

test("superar el límite informa el consumo real y no lo recorta", () => {
  const summary = summarizeGroup(2, [1, 1, 1])
  assert.equal(summary.consumed, 3)
  assert.equal(summary.remaining, -1)
  assert.equal(summary.status, "over")
})

test("suma porciones calculadas y no la cantidad de alimentos", () => {
  const summary = summarizeGroup(2, [0.5, 0.5])
  assert.equal(summary.consumed, 1)
  assert.equal(summary.remaining, 1)
})

test("la equivalencia convierte cantidad en porciones, también fracciones", () => {
  assert.equal(portionsForQuantity({ quantity: 1, portions: 1 }, 0.5), 0.5)
  assert.equal(portionsForQuantity({ quantity: 10, portions: 1 }, 5), 0.5)
  assert.equal(portionsForQuantity({ quantity: 0.5, portions: 1 }, 0.5), 1)
  assert.equal(portionsForQuantity({ quantity: 100, portions: 1 }, 50), 0.5)
})

test("no inventa una equivalencia si la cantidad base es cero", () => {
  assert.throws(() => portionsForQuantity({ quantity: 0, portions: 1 }, 1))
})

test("un día anterior conserva el límite guardado aunque el plan vigente sea otro", () => {
  const plan: PlanContent = {
    name: "Plan",
    description: "",
    indications: "",
    freeFoods: [],
    groups: [
      {
        id: "g1",
        name: "Cereales",
        description: "",
        dailyPortionLimit: 5,
        unit: "porción",
        displayOrder: 0,
        color: "#e0a23a",
        equivalences: [],
      },
    ],
  }
  const item: DayItem = {
    id: "c",
    mealId: "m",
    mealType: "LUNCH",
    groupId: "g1",
    groupName: "Cereales",
    groupColor: "#e0a23a",
    limit: 2,
    unit: "porción",
    foodName: "Papa chica",
    quantity: 1,
    quantityUnit: "unidad",
    portions: 1,
    equivalenceId: "e",
    createdAt: "2026-12-06T12:00:00.000Z",
  }
  const past = buildDayView({ live: false, plan, items: [item] })
  assert.equal(past.groups[0].limit, 2)
  assert.equal(past.groups[0].consumed, 1)
  assert.equal(past.groups[0].remaining, 1)
  const today = buildDayView({ live: true, plan, items: [item] })
  assert.equal(today.groups[0].limit, 5)
  assert.equal(today.groups[0].consumed, 1)
  assert.equal(today.totals.remaining, 4)
})
