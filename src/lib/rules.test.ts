import assert from "node:assert/strict"
import { test } from "node:test"
import { buildDayView, combineItems } from "./day"
import { portionsForQuantity, scaleQuantity, summarizeGroup } from "./portions"
import { FREE_GROUP_ID, type DayItem, type PlanContent } from "./types"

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
  assert.equal(portionsForQuantity({ quantity: 0.25, portions: 1 }, 0.5), 2)
  assert.equal(scaleQuantity(0.25, 0.5), 0.125)
  assert.equal(portionsForQuantity({ quantity: 0.25, portions: 1 }, scaleQuantity(0.25, 0.5)), 0.5)
})

test("en la misma comida, el mismo alimento se muestra sumado", () => {
  const apple = (id: string, mealType: DayItem["mealType"]): DayItem => ({
    id,
    mealId: mealType,
    mealType,
    groupId: "g",
    groupName: "Frutas",
    groupColor: "#e07a5f",
    limit: 3,
    unit: "porción",
    foodName: "Manzana",
    quantity: 0.5,
    quantityUnit: "unidad",
    portions: 0.5,
    equivalenceId: "e",
    createdAt: "2026-12-16T12:00:00.000Z",
  })
  const sameMeal = combineItems([apple("a", "LUNCH"), apple("b", "LUNCH"), apple("c", "LUNCH")])
  assert.equal(sameMeal.length, 1)
  assert.equal(sameMeal[0].quantity, 1.5)
  assert.equal(sameMeal[0].portions, 1.5)
  assert.deepEqual(sameMeal[0].ids, ["a", "b", "c"])
  const split = combineItems([apple("a", "BREAKFAST"), apple("b", "LUNCH")])
  assert.equal(split.length, 2)
})

test("el consumo libre no suma porciones ni crea un grupo", () => {
  const plan: PlanContent = {
    name: "Plan",
    description: "",
    indications: "",
    freeFoods: [],
    groups: [
      {
        id: "g1",
        name: "Frutas",
        description: "",
        dailyPortionLimit: 3,
        unit: "porción",
        displayOrder: 0,
        color: "#e07a5f",
        equivalences: [],
      },
    ],
  }
  const free: DayItem = {
    id: "f",
    mealId: "m",
    mealType: "BREAKFAST",
    groupId: FREE_GROUP_ID,
    groupName: "Consumo libre",
    groupColor: "#7d8b74",
    limit: 0,
    unit: "vez",
    foodName: "Mate",
    quantity: 1,
    quantityUnit: "vez",
    portions: 0,
    equivalenceId: "libre-1",
    createdAt: "2026-12-16T12:00:00.000Z",
  }
  const view = buildDayView({ live: true, plan, items: [free] })
  assert.equal(view.groups.length, 1)
  assert.equal(view.groups[0].consumed, 0)
  assert.equal(view.totals.consumed, 0)
  assert.equal(view.meals[0].items[0].foodName, "Mate")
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
