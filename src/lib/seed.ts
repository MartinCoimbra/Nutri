import { randomUUID } from "node:crypto"
import { isoDate } from "./format"
import { hashPassword } from "./passwords"
import type { Consumption, Database, Equivalence, FoodGroup, Meal, PlanContent } from "./types"
import { normalizePlan } from "./validate"

export function withRicherCatalog(plan: PlanContent): PlanContent | null {
  const fruits = plan.groups.find((group) => group.id === "g-frutas" || /^frutas$/i.test(group.name.trim()))
  if (!fruits || fruits.equivalences.length > 4) return null
  if (!fruits.equivalences.some((food) => /manzana/i.test(food.foodName))) return null
  const next = basePlan(fruits.dailyPortionLimit || 3)
  next.name = plan.name
  next.description = plan.description
  next.indications = plan.indications
  next.whatsapp = plan.whatsapp ?? ""
  for (const group of next.groups) {
    const prev = plan.groups.find((item) => item.id === group.id)
    if (prev) group.dailyPortionLimit = prev.dailyPortionLimit
  }
  return next
}

const COLORS = {
  cereales: "#e0a23a",
  verduras: "#3d8b5f",
  frutas: "#e07a5f",
  lacteos: "#6aa6d8",
  carnes: "#c46b6b",
  grasas: "#c6a15a",
}

function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

function food(id: string, foodName: string, quantity: number, unit: string, portions = 1, notes = ""): Equivalence {
  return { id, foodName, quantity, unit, portions, notes }
}

function group(
  id: string,
  name: string,
  description: string,
  dailyPortionLimit: number,
  color: string,
  displayOrder: number,
  equivalences: Equivalence[],
): FoodGroup {
  return {
    id,
    name,
    description,
    dailyPortionLimit,
    unit: "porción",
    displayOrder,
    color,
    equivalences,
  }
}

function basePlan(fruitLimit: number): PlanContent {
  return normalizePlan({
    name: "Plan de Ana",
    description: "Plan de ejemplo para recorrer la app. Las porciones las cargó Lucía y se pueden cambiar desde su panel.",
    indications: "Tomá agua durante el día. Este seguimiento no reemplaza la consulta: si un grupo se pasa, la app solo te avisa y te deja seguir registrando.",
    groups: [
      group("g-cereales", "Cereales, tubérculos y leguminosas", "Base de las comidas principales.", 2, COLORS.cereales, 0, [
        food("e-papa", "Papa chica", 1, "unidad"),
        food("e-boniato", "Boniato", 80, "g"),
        food("e-pan", "Pan", 1, "rodaja"),
        food("e-arroz", "Arroz cocido", 0.5, "taza"),
        food("e-fideos", "Fideos cocidos", 0.5, "taza"),
        food("e-avena", "Avena", 3, "cucharadas"),
        food("e-polenta", "Polenta cocida", 0.5, "taza"),
        food("e-choclo", "Choclo", 0.5, "taza"),
        food("e-lentejas", "Lentejas cocidas", 0.5, "taza"),
        food("e-garbanzos", "Garbanzos cocidos", 0.5, "taza"),
        food("e-quinoa", "Quinoa cocida", 0.5, "taza"),
      ]),
      group("g-verduras", "Verduras", "Crudas o cocidas, según la comida.", 3, COLORS.verduras, 1, [
        food("e-ensalada", "Ensalada cruda", 1, "plato"),
        food("e-verdura", "Verdura cocida", 0.5, "taza"),
        food("e-tomate", "Tomate", 1, "unidad"),
        food("e-zanahoria", "Zanahoria", 1, "unidad"),
        food("e-zapallo", "Zapallo", 0.5, "taza"),
        food("e-zapallito", "Zapallito", 0.5, "taza"),
        food("e-espinaca", "Espinaca", 1, "taza"),
        food("e-brocoli", "Brócoli", 1, "taza"),
        food("e-lechuga", "Lechuga", 2, "tazas"),
        food("e-pepino", "Pepino", 1, "unidad"),
        food("e-remolacha", "Remolacha", 0.5, "taza"),
        food("e-berenjena", "Berenjena", 0.5, "taza"),
        food("e-chauchas", "Chauchas", 0.5, "taza"),
        food("e-acelga", "Acelga", 1, "taza"),
      ]),
      group("g-frutas", "Frutas", "Enteras o picadas.", fruitLimit, COLORS.frutas, 2, [
        food("e-manzana", "Manzana", 1, "unidad"),
        food("e-banana", "Banana", 1, "unidad"),
        food("e-frutilla", "Frutillas", 1, "taza"),
        food("e-naranja", "Naranja", 1, "unidad"),
        food("e-mandarina", "Mandarina", 2, "unidades"),
        food("e-pera", "Pera", 1, "unidad"),
        food("e-durazno", "Durazno", 1, "unidad"),
        food("e-ciruela", "Ciruela", 2, "unidades"),
        food("e-kiwi", "Kiwi", 1, "unidad"),
        food("e-uva", "Uva", 1, "taza"),
        food("e-anana", "Ananá", 1, "taza"),
        food("e-sandia", "Sandía", 1, "taza"),
        food("e-melon", "Melón", 1, "taza"),
        food("e-arandanos", "Arándanos", 1, "taza"),
      ]),
      group("g-lacteos", "Lácteos", "Preferí versiones sin azúcar agregada si el plan lo indica.", 2, COLORS.lacteos, 3, [
        food("e-yogur", "Yogur natural", 1, "pote"),
        food("e-leche", "Leche", 1, "taza"),
        food("e-queso", "Queso fresco", 30, "g"),
        food("e-ricota", "Ricota", 3, "cucharadas"),
        food("e-yogur-bebible", "Yogur bebible", 1, "vaso"),
      ]),
      group("g-carnes", "Carnes", "Cocidas, sin rebozar. El huevo no entra en este grupo.", 2, COLORS.carnes, 4, [
        food("e-pollo", "Pechuga de pollo", 100, "g"),
        food("e-carne", "Carne vacuna magra", 100, "g"),
        food("e-pescado", "Pescado", 120, "g"),
        food("e-atun", "Atún al natural", 80, "g"),
        food("e-cerdo", "Cerdo magro", 100, "g"),
      ]),
      group("g-huevos", "Huevos", "No reemplaza a la carne. Cada huevo es una porción de este grupo.", 2, "#d47a9a", 5, [
        food("e-huevo", "Huevo", 1, "unidad"),
      ]),
      group("g-grasas", "Aceites y grasas", "Para cocinar o condimentar.", 3, COLORS.grasas, 6, [
        food("e-aceite", "Aceite", 1, "cucharadita"),
        food("e-palta", "Palta", 0.25, "unidad"),
        food("e-nueces", "Frutos secos", 10, "unidades"),
        food("e-aceitunas", "Aceitunas", 6, "unidades"),
        food("e-semillas", "Semillas", 1, "cucharada"),
      ]),
    ],
    freeFoods: [
      { id: "f-agua", name: "Agua e infusiones sin azúcar", description: "Cuando quieras, durante el día.", notes: "" },
      { id: "f-hierbas", name: "Condimentos y hierbas", description: "Para dar sabor, sin sumar porciones.", notes: "" },
      { id: "f-caldo", name: "Caldos desgrasados", description: "Definidos por la nutricionista dentro de este plan.", notes: "" },
    ],
  })
}

function eat(input: {
  id: string
  mealId: string
  equivalenceId: string
  name: string
  quantity: number
  unit: string
  portions: number
  groupId: string
  groupName: string
  color: string
  limit: number
  createdAt: string
}): Consumption {
  return {
    id: input.id,
    mealId: input.mealId,
    foodEquivalenceId: input.equivalenceId,
    foodNameSnapshot: input.name,
    quantityConsumed: input.quantity,
    quantityUnitSnapshot: input.unit,
    portionsConsumed: input.portions,
    planVersion: 2,
    groupId: input.groupId,
    groupNameSnapshot: input.groupName,
    groupColorSnapshot: input.color,
    dailyLimitSnapshot: input.limit,
    groupUnitSnapshot: "porción",
    notes: "",
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  }
}

export function createProductionDatabase(): Database {
  const name = process.env.ADMIN_NAME?.trim() ?? ""
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? ""
  const password = process.env.ADMIN_PASSWORD ?? ""
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    throw new Error("Para el primer arranque definí ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD de al menos 8 caracteres.")
  }
  return {
    users: [{ id: randomUUID(), name, email, passwordHash: hashPassword(password), role: "NUTRITIONIST", createdAt: new Date().toISOString() }],
    patients: [],
    plans: [],
    meals: [],
    consumptions: [],
  }
}

export function createSeed(): Database {
  const now = new Date().toISOString()
  const today = isoDate(new Date())
  const yesterday = isoDate(daysAgo(1))
  const older = isoDate(daysAgo(3))
  const published = basePlan(3)
  const first = basePlan(2)
  const draft = structuredClone(published)

  const meals: Meal[] = [
    { id: "m-hoy-desayuno", patientId: "p-ana", date: today, mealType: "BREAKFAST", createdAt: now },
    { id: "m-hoy-almuerzo", patientId: "p-ana", date: today, mealType: "LUNCH", createdAt: now },
    { id: "m-hoy-merienda", patientId: "p-ana", date: today, mealType: "SNACK", createdAt: now },
    { id: "m-ayer-cena", patientId: "p-ana", date: yesterday, mealType: "DINNER", createdAt: now },
    { id: "m-antes-desayuno", patientId: "p-ana", date: older, mealType: "BREAKFAST", createdAt: now },
  ]

  const consumptions: Consumption[] = [
    eat({ id: "c1", mealId: "m-hoy-desayuno", equivalenceId: "e-yogur", name: "Yogur natural", quantity: 1, unit: "pote", portions: 1, groupId: "g-lacteos", groupName: "Lácteos", color: COLORS.lacteos, limit: 2, createdAt: now }),
    eat({ id: "c2", mealId: "m-hoy-almuerzo", equivalenceId: "e-papa", name: "Papa chica", quantity: 1, unit: "unidad", portions: 1, groupId: "g-cereales", groupName: "Cereales, tubérculos y leguminosas", color: COLORS.cereales, limit: 2, createdAt: now }),
    eat({ id: "c3", mealId: "m-hoy-almuerzo", equivalenceId: "e-pollo", name: "Pechuga de pollo", quantity: 100, unit: "g", portions: 1, groupId: "g-carnes", groupName: "Carnes", color: COLORS.carnes, limit: 2, createdAt: now }),
    eat({ id: "c4", mealId: "m-hoy-merienda", equivalenceId: "e-manzana", name: "Manzana", quantity: 0.5, unit: "unidad", portions: 0.5, groupId: "g-frutas", groupName: "Frutas", color: COLORS.frutas, limit: 3, createdAt: now }),
    eat({ id: "c5", mealId: "m-ayer-cena", equivalenceId: "e-arroz", name: "Arroz cocido", quantity: 0.5, unit: "taza", portions: 1, groupId: "g-cereales", groupName: "Cereales, tubérculos y leguminosas", color: COLORS.cereales, limit: 2, createdAt: now }),
    eat({ id: "c6", mealId: "m-ayer-cena", equivalenceId: "e-ensalada", name: "Ensalada cruda", quantity: 1, unit: "plato", portions: 1, groupId: "g-verduras", groupName: "Verduras", color: COLORS.verduras, limit: 3, createdAt: now }),
    eat({ id: "c7", mealId: "m-ayer-cena", equivalenceId: "e-aceite", name: "Aceite", quantity: 1, unit: "cucharadita", portions: 1, groupId: "g-grasas", groupName: "Aceites y grasas", color: COLORS.grasas, limit: 3, createdAt: now }),
    eat({ id: "c8", mealId: "m-antes-desayuno", equivalenceId: "e-avena", name: "Avena", quantity: 3, unit: "cucharadas", portions: 1, groupId: "g-cereales", groupName: "Cereales, tubérculos y leguminosas", color: COLORS.cereales, limit: 2, createdAt: now }),
    eat({ id: "c9", mealId: "m-antes-desayuno", equivalenceId: "e-leche", name: "Leche", quantity: 1, unit: "taza", portions: 1, groupId: "g-lacteos", groupName: "Lácteos", color: COLORS.lacteos, limit: 2, createdAt: now }),
  ]

  return {
    users: [
      { id: "u-lucia", name: "Lucía Fernández", email: "lucia@nutritrack.app", passwordHash: hashPassword("lucia123"), role: "NUTRITIONIST", createdAt: now },
      { id: "u-ana", name: "Ana López", email: "ana@nutritrack.app", passwordHash: hashPassword("ana123"), role: "PATIENT", createdAt: now },
      { id: "u-joaquin", name: "Joaquín Pérez", email: "joaquin@nutritrack.app", passwordHash: hashPassword("joaquin123"), role: "PATIENT", createdAt: now },
    ],
    patients: [
      { id: "p-ana", userId: "u-ana", nutritionistId: "u-lucia", status: "ACTIVE", lastSeenPlanVersion: 1, createdAt: now },
      { id: "p-joaquin", userId: "u-joaquin", nutritionistId: "u-lucia", status: "ACTIVE", lastSeenPlanVersion: 0, createdAt: now },
    ],
    plans: [
      {
        id: "plan-ana",
        patientId: "p-ana",
        nutritionistId: "u-lucia",
        version: 2,
        changeSummary: "Actualicé las frutas a 3 porciones por día.",
        publishedAt: now,
        draft,
        published,
        versions: [
          { id: "v1", version: 1, snapshot: first, changeSummary: "Plan inicial.", createdBy: "u-lucia", createdAt: daysAgo(7).toISOString(), publishedAt: daysAgo(7).toISOString() },
          { id: "v2", version: 2, snapshot: published, changeSummary: "Actualicé las frutas a 3 porciones por día.", createdBy: "u-lucia", createdAt: now, publishedAt: now },
        ],
      },
      {
        id: "plan-joaquin",
        patientId: "p-joaquin",
        nutritionistId: "u-lucia",
        version: 0,
        changeSummary: "",
        publishedAt: null,
        draft: normalizePlan({ name: "Plan de Joaquín", description: "", indications: "", groups: [], freeFoods: [] }),
        published: null,
        versions: [],
      },
    ],
    meals,
    consumptions,
  }
}
