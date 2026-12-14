import { HttpError } from "./errors"
import { createProductionDatabase, createSeed } from "./seed"
import { supabaseAdmin } from "./supabase"
import type { Consumption, Database, Meal, MealType, NutritionPlan, Patient, PatientStatus, PlanContent, PlanVersion, Role, User } from "./types"

type Row = Record<string, unknown>

let chain: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>) {
  const run = chain.then(task, task)
  chain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

export function readDb() {
  return enqueue(async () => structuredClone(await load()))
}

export function updateDb<T>(fn: (db: Database) => T | Promise<T>) {
  return enqueue(async () => {
    const db = await load()
    const result = await fn(db)
    await saveDatabase(db)
    return result
  })
}

export async function saveDatabase(db: Database) {
  const supabase = supabaseAdmin()
  await removeMissing(supabase, "consumptions", db.consumptions.map((row) => row.id))
  await removeMissing(supabase, "meals", db.meals.map((row) => row.id))
  await removeMissing(supabase, "plans", db.plans.map((row) => row.id))
  await removeMissing(supabase, "patients", db.patients.map((row) => row.id))
  await removeMissing(supabase, "users", db.users.map((row) => row.id))
  await upsert(supabase, "users", db.users.map(userToRow))
  await upsert(supabase, "patients", db.patients.map(patientToRow))
  await upsert(supabase, "plans", db.plans.map(planToRow))
  await upsert(supabase, "meals", db.meals.map(mealToRow))
  await upsert(supabase, "consumptions", db.consumptions.map(consumptionToRow))
}

async function load(): Promise<Database> {
  const supabase = supabaseAdmin()
  const [users, patients, plans, meals, consumptions] = await Promise.all([
    supabase.from("users").select("*"),
    supabase.from("patients").select("*"),
    supabase.from("plans").select("*"),
    supabase.from("meals").select("*"),
    supabase.from("consumptions").select("*"),
  ])
  for (const result of [users, patients, plans, meals, consumptions]) {
    if (result.error) throw databaseError(result.error.message)
  }
  const db: Database = {
    users: (users.data ?? []).map((row) => userFromRow(row as Row)),
    patients: (patients.data ?? []).map((row) => patientFromRow(row as Row)),
    plans: (plans.data ?? []).map((row) => planFromRow(row as Row)),
    meals: (meals.data ?? []).map((row) => mealFromRow(row as Row)),
    consumptions: (consumptions.data ?? []).map((row) => consumptionFromRow(row as Row)),
  }
  if (isEmpty(db)) {
    const seed = process.env.NODE_ENV === "production" ? createProductionDatabase() : createSeed()
    await saveDatabase(seed)
    return seed
  }
  return db
}

function isEmpty(db: Database) {
  return db.users.length === 0 && db.patients.length === 0 && db.plans.length === 0 && db.meals.length === 0 && db.consumptions.length === 0
}

async function removeMissing(supabase: ReturnType<typeof supabaseAdmin>, table: string, keep: string[]) {
  const { data, error } = await supabase.from(table).select("id")
  if (error) throw databaseError(error.message)
  const remove = (data ?? []).map((row) => String(row.id)).filter((id) => !keep.includes(id))
  if (remove.length === 0) return
  const { error: deleteError } = await supabase.from(table).delete().in("id", remove)
  if (deleteError) throw databaseError(deleteError.message)
}

async function upsert(supabase: ReturnType<typeof supabaseAdmin>, table: string, rows: Row[]) {
  if (rows.length === 0) return
  const { error } = await supabase.from(table).upsert(rows)
  if (error) throw databaseError(error.message)
}

function databaseError(message: string) {
  if (/relation|schema cache|does not exist/i.test(message)) {
    return new HttpError(503, "Faltan las tablas en Supabase. Ejecutá supabase/schema.sql en el SQL Editor.")
  }
  return new HttpError(503, "No se pudo usar la base de Supabase.")
}

function iso(value: unknown) {
  if (typeof value !== "string" || value.length === 0) return new Date(0).toISOString()
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString()
}

function userToRow(user: User): Row {
  return { id: user.id, name: user.name, email: user.email, password_hash: user.passwordHash, role: user.role, created_at: user.createdAt }
}

function userFromRow(row: Row): User {
  return { id: String(row.id), name: String(row.name), email: String(row.email), passwordHash: String(row.password_hash), role: row.role as Role, createdAt: iso(row.created_at) }
}

function patientToRow(patient: Patient): Row {
  return {
    id: patient.id,
    user_id: patient.userId,
    nutritionist_id: patient.nutritionistId,
    status: patient.status,
    last_seen_plan_version: patient.lastSeenPlanVersion,
    created_at: patient.createdAt,
  }
}

function patientFromRow(row: Row): Patient {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    nutritionistId: String(row.nutritionist_id),
    status: row.status as PatientStatus,
    lastSeenPlanVersion: Number(row.last_seen_plan_version),
    createdAt: iso(row.created_at),
  }
}

function planToRow(plan: NutritionPlan): Row {
  return {
    id: plan.id,
    patient_id: plan.patientId,
    nutritionist_id: plan.nutritionistId,
    version: plan.version,
    change_summary: plan.changeSummary,
    published_at: plan.publishedAt,
    draft: plan.draft,
    published: plan.published,
    versions: plan.versions,
  }
}

function planFromRow(row: Row): NutritionPlan {
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    nutritionistId: String(row.nutritionist_id),
    version: Number(row.version),
    changeSummary: String(row.change_summary ?? ""),
    publishedAt: row.published_at ? iso(row.published_at) : null,
    draft: row.draft as PlanContent,
    published: (row.published as PlanContent | null) ?? null,
    versions: (row.versions as PlanVersion[]) ?? [],
  }
}

function mealToRow(meal: Meal): Row {
  return { id: meal.id, patient_id: meal.patientId, date: meal.date, meal_type: meal.mealType, created_at: meal.createdAt }
}

function mealFromRow(row: Row): Meal {
  const date = String(row.date)
  return { id: String(row.id), patientId: String(row.patient_id), date: date.slice(0, 10), mealType: row.meal_type as MealType, createdAt: iso(row.created_at) }
}

function consumptionToRow(item: Consumption): Row {
  return {
    id: item.id,
    meal_id: item.mealId,
    food_equivalence_id: item.foodEquivalenceId,
    food_name_snapshot: item.foodNameSnapshot,
    quantity_consumed: item.quantityConsumed,
    quantity_unit_snapshot: item.quantityUnitSnapshot,
    portions_consumed: item.portionsConsumed,
    plan_version: item.planVersion,
    group_id: item.groupId,
    group_name_snapshot: item.groupNameSnapshot,
    group_color_snapshot: item.groupColorSnapshot,
    daily_limit_snapshot: item.dailyLimitSnapshot,
    group_unit_snapshot: item.groupUnitSnapshot,
    notes: item.notes,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

function consumptionFromRow(row: Row): Consumption {
  return {
    id: String(row.id),
    mealId: String(row.meal_id),
    foodEquivalenceId: String(row.food_equivalence_id),
    foodNameSnapshot: String(row.food_name_snapshot),
    quantityConsumed: Number(row.quantity_consumed),
    quantityUnitSnapshot: String(row.quantity_unit_snapshot),
    portionsConsumed: Number(row.portions_consumed),
    planVersion: Number(row.plan_version),
    groupId: String(row.group_id),
    groupNameSnapshot: String(row.group_name_snapshot),
    groupColorSnapshot: String(row.group_color_snapshot),
    dailyLimitSnapshot: Number(row.daily_limit_snapshot),
    groupUnitSnapshot: String(row.group_unit_snapshot),
    notes: String(row.notes ?? ""),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}
