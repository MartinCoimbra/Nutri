import { randomUUID } from "node:crypto"
import type { ImportResult } from "./import-types"
import type { Equivalence, FoodGroup, FreeFood } from "./types"
import { normalizePlan, PLAN_LIMITS } from "./validate"

const COLORS = ["#e0a23a", "#3d8b5f", "#e07a5f", "#6aa6d8", "#c46b6b", "#c6a15a", "#7d6bb5", "#d47a9a"]

export type DraftGroup = {
  name: string
  description: string
  dailyPortionLimit: number
  equivalences: Array<Omit<Equivalence, "id">>
}

export type DraftFree = Omit<FreeFood, "id">

export function finishImport(input: {
  name: string
  description: string
  indications: string
  groups: DraftGroup[]
  freeFoods: DraftFree[]
  warnings: string[]
}): ImportResult {
  const warnings = [...input.warnings]
  const groups: FoodGroup[] = input.groups.map((group, index) => ({
    id: randomUUID(),
    name: clip(group.name, PLAN_LIMITS.groupName, warnings, "un grupo"),
    description: clip(group.description, PLAN_LIMITS.groupDescription, warnings, group.name),
    dailyPortionLimit: group.dailyPortionLimit,
    unit: "porción",
    displayOrder: index,
    color: COLORS[index % COLORS.length],
    equivalences: group.equivalences.map((food) => ({
      id: randomUUID(),
      foodName: clip(food.foodName, PLAN_LIMITS.foodName, warnings, food.foodName),
      quantity: food.quantity,
      unit: clip(food.unit, PLAN_LIMITS.unit, warnings, food.foodName),
      portions: food.portions,
      notes: clip(food.notes, PLAN_LIMITS.notes, warnings, food.foodName),
    })),
  }))
  const freeFoods: FreeFood[] = input.freeFoods.map((food) => ({
    id: randomUUID(),
    name: clip(food.name, PLAN_LIMITS.freeName, warnings, food.name),
    description: clip(food.description, PLAN_LIMITS.freeDescription, warnings, food.name),
    notes: clip(food.notes, PLAN_LIMITS.notes, warnings, food.name),
  }))
  const plan = normalizePlan({
    name: clip(input.name, PLAN_LIMITS.name, warnings, "el nombre"),
    description: clip(input.description, PLAN_LIMITS.description, warnings, "la descripción", true),
    indications: clip(input.indications, PLAN_LIMITS.indications, warnings, "las indicaciones", true),
    groups,
    freeFoods,
  })
  const foods = plan.groups.reduce((sum, group) => sum + group.equivalences.length, 0)
  return {
    plan,
    warnings: unique(warnings),
    stats: { groups: plan.groups.length, foods, freeFoods: plan.freeFoods.length },
  }
}

function clip(value: string, max: number, warnings: string[], label: string, keepLines = false) {
  const text = (keepLines ? value.replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ") : value.replace(/\s+/g, " ")).trim()
  if (text.length <= max) return text
  warnings.push(`Se acortó el texto de ${label} porque era muy largo.`)
  return text.slice(0, max).trim()
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))]
}
