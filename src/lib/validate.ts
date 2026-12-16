import { HttpError } from "./errors"
import type { Equivalence, FoodGroup, FreeFood, PlanContent } from "./types"

const COLOR = /^#[0-9a-fA-F]{6}$/
const ID = /^[a-zA-Z0-9_-]{1,80}$/

export const PLAN_LIMITS = {
  name: 80,
  description: 2000,
  indications: 6000,
  groupName: 80,
  groupDescription: 800,
  unit: 80,
  foodName: 120,
  notes: 200,
  freeName: 120,
  freeDescription: 400,
}

export function plansMatch(a: PlanContent | null, b: PlanContent | null) {
  if (!a || !b) return a === b
  return JSON.stringify(a) === JSON.stringify(b)
}

export function hasPlanContent(plan: PlanContent) {
  return plan.groups.length > 0 || plan.freeFoods.length > 0 || plan.indications.trim().length > 0
}

export function isPending(draft: PlanContent, published: PlanContent | null) {
  if (!published) return hasPlanContent(draft)
  return !plansMatch(draft, published)
}

export function emptyPlan(name: string): PlanContent {
  return { name, description: "", indications: "", groups: [], freeFoods: [] }
}

export function normalizePlan(input: unknown): PlanContent {
  if (!input || typeof input !== "object") throw new HttpError(400, "El plan no tiene un formato válido")
  const source = input as Record<string, unknown>
  const name = text(source.name, "El plan necesita un nombre", PLAN_LIMITS.name)
  const description = optionalText(source.description, PLAN_LIMITS.description)
  const indications = optionalText(source.indications, PLAN_LIMITS.indications)
  if (!Array.isArray(source.groups) || source.groups.length > 30) {
    throw new HttpError(400, "Revisá los grupos alimenticios")
  }
  if (!Array.isArray(source.freeFoods) || source.freeFoods.length > 40) {
    throw new HttpError(400, "Revisá el consumo libre")
  }
  const groups = source.groups.map((group, index) => normalizeGroup(group, index))
  const ids = new Set<string>()
  for (const group of groups) {
    if (ids.has(group.id)) throw new HttpError(400, "Hay grupos repetidos")
    ids.add(group.id)
    for (const food of group.equivalences) {
      if (ids.has(food.id)) throw new HttpError(400, "Hay alimentos repetidos")
      ids.add(food.id)
    }
  }
  const freeFoods = source.freeFoods.map((food) => normalizeFree(food))
  for (const food of freeFoods) {
    if (ids.has(food.id)) throw new HttpError(400, "Hay un consumo libre repetido")
    ids.add(food.id)
  }
  return { name, description, indications, whatsapp: phone(source.whatsapp), groups, freeFoods }
}

function phone(value: unknown) {
  if (value == null || value === "") return ""
  const clean = String(value).replace(/[\s()-]/g, "")
  if (!/^\+?[0-9]{8,15}$/.test(clean)) {
    throw new HttpError(400, "El WhatsApp tiene que tener el código de país, sin espacios. Por ejemplo 59899123456.")
  }
  return clean.replace(/^\+/, "")
}

function normalizeGroup(input: unknown, index: number): FoodGroup {
  if (!input || typeof input !== "object") throw new HttpError(400, "Hay un grupo incompleto")
  const source = input as Record<string, unknown>
  const equivalencesInput = source.equivalences
  if (!Array.isArray(equivalencesInput) || equivalencesInput.length > 200) {
    throw new HttpError(400, "Revisá las equivalencias")
  }
  return {
    id: id(source.id),
    name: text(source.name, "Cada grupo necesita un nombre", PLAN_LIMITS.groupName),
    description: optionalText(source.description, PLAN_LIMITS.groupDescription),
    dailyPortionLimit: amount(source.dailyPortionLimit, "La porción diaria no es válida", true),
    unit: text(source.unit, "Cada grupo necesita una unidad", PLAN_LIMITS.unit),
    displayOrder: index,
    color: typeof source.color === "string" && COLOR.test(source.color) ? source.color : "#3d8b5f",
    equivalences: equivalencesInput.map((item) => normalizeEquivalence(item)),
  }
}

function normalizeEquivalence(input: unknown): Equivalence {
  if (!input || typeof input !== "object") throw new HttpError(400, "Hay una equivalencia incompleta")
  const source = input as Record<string, unknown>
  return {
    id: id(source.id),
    foodName: text(source.foodName, "Cada alimento necesita un nombre", PLAN_LIMITS.foodName),
    quantity: amount(source.quantity, "La cantidad de la equivalencia tiene que ser mayor a cero", false),
    unit: text(source.unit, "Cada alimento necesita una unidad", PLAN_LIMITS.unit),
    portions: amount(source.portions, "Las porciones de la equivalencia tienen que ser mayores a cero", false),
    notes: optionalText(source.notes, PLAN_LIMITS.notes),
  }
}

function normalizeFree(input: unknown): FreeFood {
  if (!input || typeof input !== "object") throw new HttpError(400, "Hay un consumo libre incompleto")
  const source = input as Record<string, unknown>
  return {
    id: id(source.id),
    name: text(source.name, "El consumo libre necesita un nombre", PLAN_LIMITS.freeName),
    description: optionalText(source.description, PLAN_LIMITS.freeDescription),
    notes: optionalText(source.notes, PLAN_LIMITS.notes),
  }
}

function id(value: unknown) {
  if (typeof value !== "string" || !ID.test(value)) throw new HttpError(400, "Hay un identificador inválido")
  return value
}

function text(value: unknown, message: string, max: number) {
  if (typeof value !== "string" || value.trim().length === 0) throw new HttpError(400, message)
  return value.trim().slice(0, max)
}

function optionalText(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, max)
}

function amount(value: unknown, message: string, allowZero: boolean) {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(",", ".")) : NaN
  if (!Number.isFinite(number) || number < 0 || number > 10000) throw new HttpError(400, message)
  if (!allowZero && number <= 0) throw new HttpError(400, message)
  return Math.round(number * 1000) / 1000
}
