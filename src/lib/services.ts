import { randomUUID } from "crypto"
import { buildDayView } from "./day"
import { HttpError } from "./errors"
import { isIsoDate } from "./format"
import { hashPassword, verifyPassword } from "./passwords"
import { portionsForQuantity, roundPortions } from "./portions"
import { openSession, readCookie, sealSession, SESSION_COOKIE } from "./session"
import { readDb, updateDb } from "./store"
import type {
  Consumption,
  Database,
  DayItem,
  DayResponse,
  HistoryDay,
  Meal,
  MealType,
  NutritionPlan,
  Overview,
  Patient,
  PatientDetail,
  PlanContent,
  PlanResponse,
  PublicUser,
  User,
} from "./types"
import { FREE_GROUP_ID, MEAL_TYPES } from "./types"
import { emptyPlan, isPending, normalizePlan } from "./validate"

const DUMMY_HASH = hashPassword("nutritrack-dummy-password")

export async function requireUser(req: Request) {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token) throw new HttpError(401, "Tenés que iniciar sesión")
  const session = openSession(token)
  if (!session) throw new HttpError(401, "La sesión venció")
  const db = await readDb()
  const user = db.users.find((item) => item.id === session.uid)
  if (!user) throw new HttpError(401, "Tenés que iniciar sesión")
  return user
}

export async function login(email: string, password: string) {
  const db = await readDb()
  const user = db.users.find((item) => item.email === email.trim().toLowerCase())
  const valid = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !valid) throw new HttpError(401, "Correo o contraseña incorrectos")
  if (user.role === "PATIENT") {
    const patient = db.patients.find((item) => item.userId === user.id)
    if (!patient || patient.status !== "ACTIVE") {
      throw new HttpError(403, "Tu cuenta está inactiva. Consultá con tu nutricionista.")
    }
  }
  return { token: sealSession(user.id), user: toPublic(user, db) }
}

export async function currentProfile(user: User) {
  const db = await readDb()
  return toPublic(user, db)
}

export async function getPatientDay(user: User, date: string, today: string) {
  if (!isIsoDate(date) || !isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  const db = await readDb()
  return dayFor(db, user, date, today)
}

export async function getPatientPlan(user: User): Promise<PlanResponse> {
  const db = await readDb()
  const { patient, plan, nutritionist } = patientContext(db, user)
  return {
    patientName: user.name,
    nutritionistName: nutritionist?.name ?? "Tu nutricionista",
    unseen: Boolean(plan && plan.version > patient.lastSeenPlanVersion),
    version: plan?.version ?? 0,
    changeSummary: plan?.changeSummary ?? "",
    publishedAt: plan?.publishedAt ?? null,
    plan: plan?.published ?? null,
  }
}

export async function getHistory(user: User, today: string) {
  if (!isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  const db = await readDb()
  const { patient, plan } = patientContext(db, user)
  return { days: historyDays(db, patient.id, plan?.published ?? null, today) }
}

export async function patientProgress(user: User, patientId: string, today: string) {
  if (!isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  const db = await readDb()
  const { patient, account, plan } = nutritionistPatient(db, user, patientId)
  return {
    patient: { id: patient.id, name: account.name, status: patient.status },
    days: historyDays(db, patient.id, plan.published, today),
  }
}

export async function acknowledgePlan(user: User) {
  return updateDb((db) => {
    const { patient, plan } = patientContext(db, user)
    patient.lastSeenPlanVersion = plan?.version ?? 0
    return { ok: true }
  })
}

export async function addConsumption(
  user: User,
  input: { date: string; today: string; mealType: string; equivalenceId: string; quantity: number },
) {
  if (!isIsoDate(input.date) || !isIsoDate(input.today)) throw new HttpError(400, "La fecha no es válida")
  const mealType = asMeal(input.mealType)
  const quantity = asQuantity(input.quantity)
  return updateDb((db) => {
    const { patient, plan } = patientContext(db, user)
    if (!plan?.published) throw new HttpError(400, "Todavía no hay un plan publicado")
    const found = findEquivalence(plan.published, input.equivalenceId)
    if (!found) throw new HttpError(404, "Ese alimento no está en el plan vigente")
    const portions = portionsForQuantity(found.equivalence, quantity)
    const meal = ensureMeal(db, patient.id, input.date, mealType)
    const now = new Date().toISOString()
    db.consumptions.push({
      id: randomUUID(),
      mealId: meal.id,
      foodEquivalenceId: found.equivalence.id,
      foodNameSnapshot: found.equivalence.foodName,
      quantityConsumed: quantity,
      quantityUnitSnapshot: found.equivalence.unit,
      portionsConsumed: portions,
      planVersion: plan.version,
      groupId: found.group.id,
      groupNameSnapshot: found.group.name,
      groupColorSnapshot: found.group.color,
      dailyLimitSnapshot: found.group.dailyPortionLimit,
      groupUnitSnapshot: found.group.unit,
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
    return dayFor(db, user, input.date, input.today)
  })
}

export async function addFreeConsumption(
  user: User,
  input: { date: string; today: string; mealType: string; freeFoodId: string; quantity: number },
) {
  if (!isIsoDate(input.date) || !isIsoDate(input.today)) throw new HttpError(400, "La fecha no es válida")
  const mealType = asMeal(input.mealType)
  const quantity = asQuantity(input.quantity)
  return updateDb((db) => {
    const { patient, plan } = patientContext(db, user)
    if (!plan?.published) throw new HttpError(400, "Todavía no hay un plan publicado")
    const food = plan.published.freeFoods.find((item) => item.id === input.freeFoodId)
    if (!food) throw new HttpError(404, "Ese alimento libre no está en el plan vigente")
    const meal = ensureMeal(db, patient.id, input.date, mealType)
    const now = new Date().toISOString()
    db.consumptions.push({
      id: randomUUID(),
      mealId: meal.id,
      foodEquivalenceId: food.id,
      foodNameSnapshot: food.name,
      quantityConsumed: quantity,
      quantityUnitSnapshot: "vez",
      portionsConsumed: 0,
      planVersion: plan.version,
      groupId: FREE_GROUP_ID,
      groupNameSnapshot: "Consumo libre",
      groupColorSnapshot: "#7d8b74",
      dailyLimitSnapshot: 0,
      groupUnitSnapshot: "vez",
      notes: "",
      createdAt: now,
      updatedAt: now,
    })
    return dayFor(db, user, input.date, input.today)
  })
}

export async function updateConsumption(user: User, id: string, quantityInput: number, today: string, mealTypeInput: string) {
  if (!isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  const quantity = asQuantity(quantityInput)
  const mealType = asMeal(mealTypeInput)
  return updateDb((db) => {
    const { patient, plan } = patientContext(db, user)
    const current = ownedConsumption(db, patient.id, id)
    const meal = db.meals.find((item) => item.id === current.mealId)
    if (!meal) throw new HttpError(404, "No encontramos esa comida")
    if (meal.mealType !== mealType) {
      const next = ensureMeal(db, patient.id, meal.date, mealType)
      current.mealId = next.id
      if (!db.consumptions.some((item) => item.mealId === meal.id)) {
        db.meals = db.meals.filter((item) => item.id !== meal.id)
      }
    }
    const match = plan?.published ? findEquivalence(plan.published, current.foodEquivalenceId) : null
    const previousQuantity = current.quantityConsumed
    const previousPortions = current.portionsConsumed
    current.quantityConsumed = quantity
    current.portionsConsumed = current.groupId === FREE_GROUP_ID
      ? 0
      : match
        ? portionsForQuantity(match.equivalence, quantity)
        : scaledPortions(previousQuantity, previousPortions, quantity)
    current.updatedAt = new Date().toISOString()
    if (match) {
      current.foodNameSnapshot = match.equivalence.foodName
      current.quantityUnitSnapshot = match.equivalence.unit
    }
    return dayFor(db, user, meal.date, today)
  })
}

export async function deleteConsumption(user: User, id: string, today: string) {
  if (!isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  return updateDb((db) => {
    const { patient } = patientContext(db, user)
    const current = ownedConsumption(db, patient.id, id)
    const meal = db.meals.find((item) => item.id === current.mealId)
    if (!meal) throw new HttpError(404, "No encontramos esa comida")
    db.consumptions = db.consumptions.filter((item) => item.id !== current.id)
    const still = db.consumptions.some((item) => item.mealId === meal.id)
    if (!still) db.meals = db.meals.filter((item) => item.id !== meal.id)
    return dayFor(db, user, meal.date, today)
  })
}

export async function overview(user: User, today: string): Promise<Overview> {
  if (!isIsoDate(today)) throw new HttpError(400, "La fecha no es válida")
  const db = await readDb()
  assertNutritionist(user)
  const patients = db.patients.filter((item) => item.nutritionistId === user.id)
  const cards = patients.map((patient) => patientCard(db, patient, today))
  const plans = db.plans.filter((plan) => plan.nutritionistId === user.id && plan.publishedAt)
  const recent = [...plans]
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
    .slice(0, 6)
    .map((plan) => ({
      id: plan.id,
      patientId: plan.patientId,
      patientName: patientName(db, plan.patientId),
      version: plan.version,
      changeSummary: plan.changeSummary,
      publishedAt: plan.publishedAt,
    }))
  return {
    nutritionistName: user.name,
    stats: {
      patients: cards.length,
      active: cards.filter((card) => card.status === "ACTIVE").length,
      withoutPlan: cards.filter((card) => !card.hasPlan).length,
      pending: cards.filter((card) => card.pending).length,
    },
    recent,
    patients: cards.sort((a, b) => a.name.localeCompare(b.name, "es")),
  }
}

export async function createPatient(user: User, input: { name: string; email: string; password: string }) {
  const name = input.name.trim()
  const email = input.email.trim().toLowerCase()
  if (name.length < 2) throw new HttpError(400, "El nombre es demasiado corto")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "El correo no es válido")
  if (input.password.length < 6) throw new HttpError(400, "La contraseña necesita al menos 6 caracteres")
  return updateDb((db) => {
    assertNutritionist(user)
    if (db.users.some((item) => item.email === email)) throw new HttpError(400, "Ese correo ya tiene una cuenta")
    const now = new Date().toISOString()
    const userId = randomUUID()
    const patientId = randomUUID()
    db.users.push({ id: userId, name, email, passwordHash: hashPassword(input.password), role: "PATIENT", createdAt: now })
    db.patients.push({ id: patientId, userId, nutritionistId: user.id, status: "ACTIVE", lastSeenPlanVersion: 0, createdAt: now })
    db.plans.push({
      id: randomUUID(),
      patientId,
      nutritionistId: user.id,
      version: 0,
      changeSummary: "",
      publishedAt: null,
      draft: emptyPlan(`Plan de ${name.split(/\s+/)[0]}`),
      published: null,
      versions: [],
    })
    return { id: patientId }
  })
}

export async function patientDetail(user: User, patientId: string): Promise<PatientDetail> {
  const db = await readDb()
  const { patient, account, plan } = nutritionistPatient(db, user, patientId)
  return {
    patient: { id: patient.id, name: account.name, email: account.email, status: patient.status },
    plan: publicPlan(plan),
  }
}

export async function updatePatient(user: User, patientId: string, input: { name?: string; status?: string }) {
  return updateDb((db) => {
    const { patient, account } = nutritionistPatient(db, user, patientId)
    if (typeof input.name === "string") {
      const name = input.name.trim()
      if (name.length < 2) throw new HttpError(400, "El nombre es demasiado corto")
      account.name = name.slice(0, 80)
    }
    if (input.status === "ACTIVE" || input.status === "INACTIVE") patient.status = input.status
    return { ok: true }
  })
}

export async function saveDraft(user: User, patientId: string, draft: unknown) {
  const content = normalizePlan(draft)
  return updateDb((db) => {
    const { plan } = nutritionistPatient(db, user, patientId)
    plan.draft = content
    return { pending: isPending(plan.draft, plan.published) }
  })
}

export async function publishPlan(user: User, patientId: string, draft: unknown, changeSummary: string) {
  const content = normalizePlan(draft)
  if (content.groups.length === 0) throw new HttpError(400, "Agregá al menos un grupo antes de publicar")
  const summary = changeSummary.trim().slice(0, 240) || "Actualización del plan"
  return updateDb((db) => {
    const { plan } = nutritionistPatient(db, user, patientId)
    const now = new Date().toISOString()
    plan.draft = content
    plan.published = structuredClone(content)
    plan.version += 1
    plan.changeSummary = summary
    plan.publishedAt = now
    plan.versions.push({
      id: randomUUID(),
      version: plan.version,
      snapshot: structuredClone(content),
      changeSummary: summary,
      createdBy: user.id,
      createdAt: now,
      publishedAt: now,
    })
    return { version: plan.version }
  })
}

function dayFor(db: Database, user: User, date: string, today: string): DayResponse {
  const { patient, plan, nutritionist } = patientContext(db, user)
  const live = date === today
  const view = buildDayView({ live, plan: plan?.published ?? null, items: itemsFor(db, patient.id, date) })
  return {
    date,
    live,
    unseen: Boolean(plan && plan.version > 0 && plan.version > patient.lastSeenPlanVersion),
    version: plan?.version ?? 0,
    changeSummary: plan?.changeSummary ?? "",
    nutritionistName: nutritionist?.name ?? "Tu nutricionista",
    nutritionistWhatsapp: plan?.published?.whatsapp ?? "",
    patientName: user.name,
    planName: plan?.published?.name ?? null,
    indications: plan?.published?.indications ?? "",
    catalog: plan?.published ?? null,
    groups: view.groups,
    meals: view.meals,
    totals: view.totals,
  }
}

function itemsFor(db: Database, patientId: string, date: string): DayItem[] {
  const meals = mealsOf(db, patientId).filter((meal) => meal.date === date)
  const mealIds = new Map(meals.map((meal) => [meal.id, meal]))
  return db.consumptions
    .filter((item) => mealIds.has(item.mealId))
    .map((item) => toDayItem(item, mealIds.get(item.mealId)!.mealType))
}

function toDayItem(item: Consumption, mealType: MealType): DayItem {
  return {
    id: item.id,
    mealId: item.mealId,
    mealType,
    groupId: item.groupId,
    groupName: item.groupNameSnapshot,
    groupColor: item.groupColorSnapshot,
    limit: item.dailyLimitSnapshot,
    unit: item.groupUnitSnapshot,
    foodName: item.foodNameSnapshot,
    quantity: item.quantityConsumed,
    quantityUnit: item.quantityUnitSnapshot,
    portions: item.portionsConsumed,
    equivalenceId: item.foodEquivalenceId,
    createdAt: item.createdAt,
  }
}

function mealsOf(db: Database, patientId: string) {
  return db.meals.filter((meal) => meal.patientId === patientId)
}

function ensureMeal(db: Database, patientId: string, date: string, mealType: MealType) {
  const found = db.meals.find((meal) => meal.patientId === patientId && meal.date === date && meal.mealType === mealType)
  if (found) return found
  const meal: Meal = { id: randomUUID(), patientId, date, mealType, createdAt: new Date().toISOString() }
  db.meals.push(meal)
  return meal
}

function patientContext(db: Database, user: User) {
  if (user.role !== "PATIENT") throw new HttpError(403, "Esta sección es para pacientes")
  const patient = db.patients.find((item) => item.userId === user.id)
  if (!patient) throw new HttpError(404, "No encontramos tu perfil")
  if (patient.status !== "ACTIVE") throw new HttpError(403, "Tu cuenta está inactiva")
  const plan = db.plans.find((item) => item.patientId === patient.id && item.nutritionistId === patient.nutritionistId) ?? null
  const nutritionist = db.users.find((item) => item.id === patient.nutritionistId) ?? null
  return { patient, plan, nutritionist }
}

function nutritionistPatient(db: Database, user: User, patientId: string) {
  assertNutritionist(user)
  const patient = db.patients.find((item) => item.id === patientId && item.nutritionistId === user.id)
  if (!patient) throw new HttpError(404, "No encontramos a esa paciente")
  const account = db.users.find((item) => item.id === patient.userId)
  if (!account) throw new HttpError(404, "No encontramos a esa paciente")
  const plan = db.plans.find((item) => item.patientId === patient.id && item.nutritionistId === user.id)
  if (!plan) throw new HttpError(404, "Este paciente no tiene un plan")
  return { patient, account, plan }
}

function assertNutritionist(user: User) {
  if (user.role !== "NUTRITIONIST") throw new HttpError(403, "Esta sección es para la nutricionista")
}

function ownedConsumption(db: Database, patientId: string, id: string) {
  const current = db.consumptions.find((item) => item.id === id)
  if (!current) throw new HttpError(404, "No encontramos ese registro")
  const meal = db.meals.find((item) => item.id === current.mealId)
  if (!meal || meal.patientId !== patientId) throw new HttpError(403, "Ese registro no es tuyo")
  return current
}

function findEquivalence(plan: PlanContent, equivalenceId: string) {
  for (const group of plan.groups) {
    const equivalence = group.equivalences.find((item) => item.id === equivalenceId)
    if (equivalence) return { group, equivalence }
  }
  return null
}

function scaledPortions(previousQuantity: number, previousPortions: number, quantity: number) {
  if (!(previousQuantity > 0)) throw new HttpError(400, "No se puede recalcular esta porción")
  return roundPortions(previousPortions * (quantity / previousQuantity))
}

function asMeal(value: string): MealType {
  if ((MEAL_TYPES as readonly string[]).includes(value)) return value as MealType
  throw new HttpError(400, "Elegí un horario de comida")
}

function asQuantity(value: number) {
  if (!Number.isFinite(value) || value <= 0 || value > 10000) {
    throw new HttpError(400, "La cantidad tiene que ser mayor a cero")
  }
  return Math.round(value * 1000) / 1000
}

function toPublic(user: User, db: Database): PublicUser {
  if (user.role === "NUTRITIONIST") return { id: user.id, name: user.name, email: user.email, role: user.role }
  const patient = db.patients.find((item) => item.userId === user.id)
  const nutritionist = db.users.find((item) => item.id === patient?.nutritionistId)
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: patient?.status,
    nutritionistName: nutritionist?.name,
  }
}

function historyDays(db: Database, patientId: string, plan: PlanContent | null, today: string): HistoryDay[] {
  const dates = new Set(mealsOf(db, patientId).map((meal) => meal.date))
  dates.add(today)
  return [...dates].sort().map((date) => {
    const view = buildDayView({
      live: date === today,
      plan,
      items: itemsFor(db, patientId, date),
    })
    return {
      date,
      consumed: view.totals.consumed,
      allowed: view.totals.allowed,
      count: view.meals.reduce((sum, meal) => sum + meal.items.length, 0),
      over: view.totals.overGroups.length > 0,
      groups: (plan?.groups ?? view.groups.filter((group) => !group.archived)).map((group) => {
        const logged = view.groups.find((item) => item.id === group.id)
        return {
          id: group.id,
          name: group.name,
          color: group.color,
          consumed: logged?.consumed ?? 0,
          limit: logged?.limit ?? ("dailyPortionLimit" in group ? group.dailyPortionLimit : group.limit),
        }
      }),
      meals: view.meals.map((meal) => {
        const portions = meal.items.filter((item) => item.groupId !== FREE_GROUP_ID)
        const buckets = new Map<string, { id: string; name: string; color: string; consumed: number; limit: number }>()
        for (const item of portions) {
          const current = buckets.get(item.groupId)
          if (current) current.consumed = roundPortions(current.consumed + item.portions)
          else buckets.set(item.groupId, { id: item.groupId, name: item.groupName, color: item.groupColor, consumed: item.portions, limit: item.limit })
        }
        return {
          mealType: meal.mealType,
          portions: roundPortions(portions.reduce((sum, item) => sum + item.portions, 0)),
          groups: [...buckets.values()],
          foods: [...new Set(meal.items.map((item) => item.foodName))],
        }
      }),
      free: view.meals.flatMap((meal) => meal.items.filter((item) => item.groupId === FREE_GROUP_ID).map((item) => item.foodName)),
    }
  })
}

function patientCard(db: Database, patient: Patient, today: string) {
  const account = db.users.find((item) => item.id === patient.userId)
  const plan = db.plans.find((item) => item.patientId === patient.id)
  const days = historyDays(db, patient.id, plan?.published ?? null, today)
  const map = new Map(days.map((day) => [day.date, day]))
  const weekDates = Array.from({ length: 7 }, (_, index) => shiftDate(today, index - 6))
  const week = weekDates.map((date) => {
    const day = map.get(date)
    return {
      date,
      consumed: day?.consumed ?? 0,
      allowed: day?.allowed ?? 0,
      count: day?.count ?? 0,
      over: day?.over ?? false,
    }
  })
  const recent = Array.from({ length: 14 }, (_, index) => {
    const date = shiftDate(today, index - 13)
    const day = map.get(date)
    return { date, count: day?.count ?? 0, over: day?.over ?? false }
  })
  const loggedDates = days.filter((day) => day.count > 0 && day.date <= today).map((day) => day.date)
  return {
    id: patient.id,
    name: account?.name ?? "Paciente",
    email: account?.email ?? "",
    status: patient.status,
    hasPlan: Boolean(plan?.published),
    pending: plan ? isPending(plan.draft, plan.published) : false,
    version: plan?.version ?? 0,
    tracking: {
      lastLog: loggedDates.at(-1) ?? null,
      streak: streakFrom(today, map),
      weekLogged: week.filter((day) => day.count > 0).length,
      weekInside: week.filter((day) => day.count > 0 && !day.over).length,
      week,
      recent,
    },
  }
}

function shiftDate(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function streakFrom(today: string, map: Map<string, HistoryDay>) {
  let cursor = (map.get(today)?.count ?? 0) > 0 ? today : shiftDate(today, -1)
  let streak = 0
  while ((map.get(cursor)?.count ?? 0) > 0) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

function patientName(db: Database, patientId: string) {
  const patient = db.patients.find((item) => item.id === patientId)
  return db.users.find((item) => item.id === patient?.userId)?.name ?? "Paciente"
}

function publicPlan(plan: NutritionPlan): PatientDetail["plan"] {
  return {
    id: plan.id,
    version: plan.version,
    changeSummary: plan.changeSummary,
    publishedAt: plan.publishedAt,
    draft: plan.draft,
    published: plan.published,
    pending: isPending(plan.draft, plan.published),
    versions: [...plan.versions]
      .sort((a, b) => b.version - a.version)
      .map((version) => ({
        id: version.id,
        version: version.version,
        changeSummary: version.changeSummary,
        publishedAt: version.publishedAt,
      })),
  }
}
