import ExcelJS from "exceljs"
import { HttpError } from "./errors"
import { MEAL_LABEL } from "./format"
import { readDb, updateDb } from "./store"
import type {
  Consumption,
  Database,
  Equivalence,
  FoodGroup,
  FreeFood,
  Meal,
  MealType,
  NutritionPlan,
  Patient,
  PatientStatus,
  PlanContent,
  PlanVersion,
  User,
} from "./types"
import { MEAL_TYPES } from "./types"
import { emptyPlan, normalizePlan } from "./validate"

const HASH = /^[a-f0-9]{32}:[a-f0-9]{64}$/
const ID = /^[a-zA-Z0-9_-]{1,80}$/
const MEAL_FROM_LABEL = Object.fromEntries(Object.entries(MEAL_LABEL).map(([key, label]) => [label.toLowerCase(), key])) as Record<string, MealType>

type SheetRow = Record<string, string>
type Column = { header: string; width: number; hidden?: boolean }

export async function plansWorkbook(user: User) {
  return buildPlansWorkbook(await readDb(), user)
}

export async function buildPlansWorkbook(db: Database, user: User) {
  assertNutritionist(user)
  const patients = db.patients.filter((item) => item.nutritionistId === user.id)
  const plans = db.plans.filter((item) => item.nutritionistId === user.id)
  const book = new ExcelJS.Workbook()
  book.creator = "Modo Nutri"

  addHelp(book, [
    "Copia de seguridad de planes alimentarios",
    "",
    "Las hojas se leen de izquierda a derecha: paciente, plan, grupos y alimentos.",
    "A la derecha hay columnas ocultas con códigos internos. Sirven para volver a subir el archivo.",
    "No las borres ni las cambies. Podés mostrarlas en Excel con clic derecho → Mostrar.",
    "Para restaurar, primero subí el Excel de usuarios y después este archivo.",
  ])

  const planes = addSheet(book, "Planes", [
    { header: "Paciente", width: 28 },
    { header: "Correo", width: 32 },
    { header: "Versión", width: 12 },
    { header: "Último cambio", width: 36 },
    { header: "Publicado el", width: 22 },
    { header: "Nombre del borrador", width: 28 },
    { header: "Descripción del borrador", width: 36 },
    { header: "Indicaciones del borrador", width: 42 },
    { header: "WhatsApp del borrador", width: 22 },
    { header: "Nombre publicado", width: 28 },
    { header: "Descripción publicada", width: 36 },
    { header: "Indicaciones publicadas", width: 42 },
    { header: "WhatsApp publicado", width: 22 },
    { header: "_plan_id", width: 28, hidden: true },
    { header: "_paciente_id", width: 28, hidden: true },
  ])
  for (const plan of plans) {
    const account = accountOf(db, patients, plan.patientId)
    planes.addRow([
      account?.name ?? "",
      account?.email ?? "",
      plan.version,
      plan.changeSummary,
      plan.publishedAt ?? "",
      plan.draft.name,
      plan.draft.description,
      plan.draft.indications,
      plan.draft.whatsapp ?? "",
      plan.published?.name ?? "",
      plan.published?.description ?? "",
      plan.published?.indications ?? "",
      plan.published?.whatsapp ?? "",
      plan.id,
      plan.patientId,
    ])
  }

  const grupos = addSheet(book, "Grupos", [
    { header: "Paciente", width: 28 },
    { header: "Plan", width: 28 },
    { header: "Copia", width: 16 },
    { header: "Grupo", width: 28 },
    { header: "Descripción", width: 36 },
    { header: "Porciones por día", width: 18 },
    { header: "Unidad", width: 16 },
    { header: "_plan_id", width: 28, hidden: true },
    { header: "_grupo_id", width: 22, hidden: true },
    { header: "_copia", width: 16, hidden: true },
    { header: "_orden", width: 10, hidden: true },
    { header: "_color", width: 12, hidden: true },
  ])
  const equivalencias = addSheet(book, "Equivalencias", [
    { header: "Paciente", width: 28 },
    { header: "Plan", width: 28 },
    { header: "Copia", width: 16 },
    { header: "Grupo", width: 28 },
    { header: "Alimento", width: 28 },
    { header: "Cantidad", width: 12 },
    { header: "Unidad", width: 16 },
    { header: "Porciones", width: 12 },
    { header: "Notas", width: 28 },
    { header: "_plan_id", width: 28, hidden: true },
    { header: "_grupo_id", width: 22, hidden: true },
    { header: "_alimento_id", width: 22, hidden: true },
    { header: "_copia", width: 16, hidden: true },
  ])
  const libres = addSheet(book, "Libres", [
    { header: "Paciente", width: 28 },
    { header: "Plan", width: 28 },
    { header: "Copia", width: 16 },
    { header: "Alimento", width: 28 },
    { header: "Descripción", width: 36 },
    { header: "Notas", width: 28 },
    { header: "_plan_id", width: 28, hidden: true },
    { header: "_libre_id", width: 22, hidden: true },
    { header: "_copia", width: 16, hidden: true },
  ])
  const versiones = addSheet(book, "Versiones", [
    { header: "Paciente", width: 28 },
    { header: "Versión", width: 12 },
    { header: "Cambio", width: 36 },
    { header: "Fecha", width: 22 },
    { header: "Nombre", width: 28 },
    { header: "Descripción", width: 36 },
    { header: "Indicaciones", width: 42 },
    { header: "WhatsApp", width: 20 },
    { header: "_plan_id", width: 28, hidden: true },
    { header: "_version_id", width: 28, hidden: true },
    { header: "_creado_por", width: 28, hidden: true },
    { header: "_publicado", width: 24, hidden: true },
  ])

  for (const plan of plans) {
    const account = accountOf(db, patients, plan.patientId)
    const patientName = account?.name ?? ""
    writePlanCopy(grupos, equivalencias, libres, patientName, plan.draft.name, plan.id, "borrador", plan.draft)
    if (plan.published) writePlanCopy(grupos, equivalencias, libres, patientName, plan.published.name, plan.id, "publicado", plan.published)
    for (const version of plan.versions) {
      versiones.addRow([
        patientName,
        version.version,
        version.changeSummary,
        version.createdAt,
        version.snapshot.name,
        version.snapshot.description,
        version.snapshot.indications,
        version.snapshot.whatsapp ?? "",
        plan.id,
        version.id,
        version.createdBy,
        version.publishedAt,
      ])
      writePlanCopy(grupos, equivalencias, libres, patientName, version.snapshot.name, plan.id, `version:${version.version}`, version.snapshot)
    }
  }

  return Buffer.from(await book.xlsx.writeBuffer())
}

export async function usersWorkbook(user: User) {
  return buildUsersWorkbook(await readDb(), user)
}

export async function buildUsersWorkbook(db: Database, user: User) {
  assertNutritionist(user)
  const patients = db.patients.filter((item) => item.nutritionistId === user.id)
  const patientIds = new Set(patients.map((item) => item.id))
  const book = new ExcelJS.Workbook()
  book.creator = "Modo Nutri"

  addHelp(book, [
    "Copia de seguridad de usuarios y registros",
    "",
    "Las hojas se leen fácil: pacientes, comidas y lo que registraron.",
    "A la derecha hay columnas ocultas con códigos y la clave interna de acceso.",
    "No las borres. Guardá el archivo en un lugar privado y no lo compartas.",
    "Para restaurar, subí primero este archivo y después el de planes.",
  ])

  const usuarios = addSheet(book, "Usuarios", [
    { header: "Nombre", width: 28 },
    { header: "Correo", width: 32 },
    { header: "Estado", width: 14 },
    { header: "Alta", width: 22 },
    { header: "_usuario_id", width: 28, hidden: true },
    { header: "_paciente_id", width: 28, hidden: true },
    { header: "_clave_interna", width: 72, hidden: true },
    { header: "_ultima_version_vista", width: 22, hidden: true },
  ])
  for (const patient of patients) {
    const account = db.users.find((item) => item.id === patient.userId)
    if (!account) continue
    usuarios.addRow([
      account.name,
      account.email,
      patient.status === "ACTIVE" ? "Activo" : "Inactivo",
      patient.createdAt,
      account.id,
      patient.id,
      account.passwordHash,
      patient.lastSeenPlanVersion,
    ])
  }

  const mealById = new Map(db.meals.map((meal) => [meal.id, meal]))
  const comidas = addSheet(book, "Comidas", [
    { header: "Paciente", width: 28 },
    { header: "Fecha", width: 14 },
    { header: "Comida", width: 16 },
    { header: "_comida_id", width: 28, hidden: true },
    { header: "_paciente_id", width: 28, hidden: true },
    { header: "_creado", width: 24, hidden: true },
  ])
  for (const meal of db.meals.filter((item) => patientIds.has(item.patientId))) {
    comidas.addRow([
      accountOf(db, patients, meal.patientId)?.name ?? "",
      meal.date,
      MEAL_LABEL[meal.mealType],
      meal.id,
      meal.patientId,
      meal.createdAt,
    ])
  }

  const registros = addSheet(book, "Registros", [
    { header: "Paciente", width: 28 },
    { header: "Fecha", width: 14 },
    { header: "Comida", width: 16 },
    { header: "Alimento", width: 28 },
    { header: "Cantidad", width: 12 },
    { header: "Unidad", width: 16 },
    { header: "Porciones", width: 12 },
    { header: "Grupo", width: 24 },
    { header: "Límite del día", width: 14 },
    { header: "Notas", width: 28 },
    { header: "_registro_id", width: 28, hidden: true },
    { header: "_comida_id", width: 28, hidden: true },
    { header: "_alimento_id", width: 22, hidden: true },
    { header: "_version_plan", width: 14, hidden: true },
    { header: "_grupo_id", width: 22, hidden: true },
    { header: "_color", width: 12, hidden: true },
    { header: "_unidad_grupo", width: 16, hidden: true },
    { header: "_creado", width: 24, hidden: true },
    { header: "_actualizado", width: 24, hidden: true },
  ])
  const mealIds = new Set(db.meals.filter((item) => patientIds.has(item.patientId)).map((item) => item.id))
  for (const item of db.consumptions.filter((row) => mealIds.has(row.mealId))) {
    const meal = mealById.get(item.mealId)
    registros.addRow([
      meal ? accountOf(db, patients, meal.patientId)?.name ?? "" : "",
      meal?.date ?? "",
      meal ? MEAL_LABEL[meal.mealType] : "",
      item.foodNameSnapshot,
      item.quantityConsumed,
      item.quantityUnitSnapshot,
      item.portionsConsumed,
      item.groupNameSnapshot,
      item.dailyLimitSnapshot,
      item.notes,
      item.id,
      item.mealId,
      item.foodEquivalenceId,
      item.planVersion,
      item.groupId,
      item.groupColorSnapshot,
      item.groupUnitSnapshot,
      item.createdAt,
      item.updatedAt,
    ])
  }

  return Buffer.from(await book.xlsx.writeBuffer())
}

export async function restoreUsers(user: User, data: Uint8Array) {
  const book = await loadBook(data)
  const usuarios = rowsOf(book, "Usuarios")
  const comidas = rowsOf(book, "Comidas")
  const registros = rowsOf(book, "Registros")
  if (usuarios.length === 0) throw new HttpError(400, "El Excel de usuarios no tiene pacientes para restaurar")

  return updateDb((db) => {
    assertNutritionist(user)
    const restoredIds = new Set<string>()

    for (const row of usuarios) {
      const userId = requiredId(pick(row, "_usuario_id", "usuario_id"), "Hay un usuario sin identificador")
      const patientId = requiredId(pick(row, "_paciente_id", "paciente_id"), "Hay un paciente sin identificador")
      const name = requiredText(pick(row, "Nombre", "nombre"), "Cada paciente necesita un nombre")
      const email = requiredText(pick(row, "Correo", "correo"), "Cada paciente necesita un correo").toLowerCase()
      const status = readStatus(pick(row, "Estado", "estado"))
      const passwordHash = requiredText(pick(row, "_clave_interna", "clave_interna"), "Falta la clave interna de un paciente")
      if (!HASH.test(passwordHash)) throw new HttpError(400, "La clave interna de un paciente no es válida")
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, `El correo ${email} no es válido`)

      const emailOwner = db.users.find((item) => item.email === email)
      if (emailOwner && emailOwner.id !== userId) throw new HttpError(400, `El correo ${email} ya pertenece a otra cuenta`)
      const existingUser = db.users.find((item) => item.id === userId)
      if (existingUser && existingUser.role !== "PATIENT") throw new HttpError(400, "Ese archivo intenta cambiar una cuenta que no es de paciente")
      const existingPatient = db.patients.find((item) => item.id === patientId)
      if (existingPatient && existingPatient.nutritionistId !== user.id) {
        throw new HttpError(400, "Ese archivo tiene un paciente de otro consultorio")
      }

      const createdAt = pick(row, "Alta", "creado") || existingUser?.createdAt || new Date().toISOString()
      const account: User = { id: userId, name, email, passwordHash, role: "PATIENT", createdAt }
      if (existingUser) Object.assign(existingUser, account)
      else db.users.push(account)

      const patient: Patient = {
        id: patientId,
        userId,
        nutritionistId: user.id,
        status,
        lastSeenPlanVersion: numberOr(pick(row, "_ultima_version_vista", "ultima_version_vista"), 0),
        createdAt: createdAt || existingPatient?.createdAt || new Date().toISOString(),
      }
      if (existingPatient) Object.assign(existingPatient, patient)
      else db.patients.push(patient)

      if (!db.plans.some((item) => item.patientId === patientId)) {
        db.plans.push({
          id: `plan-${patientId}`.slice(0, 80),
          patientId,
          nutritionistId: user.id,
          version: 0,
          changeSummary: "",
          publishedAt: null,
          draft: emptyPlan(`Plan de ${name.split(/\s+/)[0]}`),
          published: null,
          versions: [],
        })
      }
      restoredIds.add(patientId)
    }

    const oldMealIds = new Set(db.meals.filter((item) => restoredIds.has(item.patientId)).map((item) => item.id))
    db.consumptions = db.consumptions.filter((item) => !oldMealIds.has(item.mealId))
    db.meals = db.meals.filter((item) => !restoredIds.has(item.patientId))

    for (const row of comidas) {
      const patientId = requiredId(pick(row, "_paciente_id", "paciente_id"), "Hay una comida sin paciente")
      if (!restoredIds.has(patientId)) throw new HttpError(400, "Hay una comida de un paciente que no está en la hoja Usuarios")
      const mealType = readMeal(pick(row, "Comida", "comida"))
      const meal: Meal = {
        id: requiredId(pick(row, "_comida_id", "comida_id"), "Hay una comida sin identificador"),
        patientId,
        date: requiredText(pick(row, "Fecha", "fecha"), "Hay una comida sin fecha").slice(0, 10),
        mealType,
        createdAt: pick(row, "_creado", "creado") || new Date().toISOString(),
      }
      db.meals.push(meal)
    }

    const mealIds = new Set(db.meals.map((item) => item.id))
    for (const row of registros) {
      const mealId = requiredId(pick(row, "_comida_id", "comida_id"), "Hay un registro sin comida")
      if (!mealIds.has(mealId)) throw new HttpError(400, "Hay un registro de una comida que no está en la hoja Comidas")
      const item: Consumption = {
        id: requiredId(pick(row, "_registro_id", "registro_id"), "Hay un registro sin identificador"),
        mealId,
        foodEquivalenceId: requiredText(pick(row, "_alimento_id", "alimento_id"), "Hay un registro sin alimento"),
        foodNameSnapshot: requiredText(pick(row, "Alimento", "alimento"), "Hay un registro sin nombre de alimento"),
        quantityConsumed: numberOr(pick(row, "Cantidad", "cantidad"), 0),
        quantityUnitSnapshot: requiredText(pick(row, "Unidad", "unidad"), "Hay un registro sin unidad"),
        portionsConsumed: numberOr(pick(row, "Porciones", "porciones"), 0),
        planVersion: numberOr(pick(row, "_version_plan", "version_plan"), 0),
        groupId: requiredText(pick(row, "_grupo_id", "grupo_id"), "Hay un registro sin grupo"),
        groupNameSnapshot: requiredText(pick(row, "Grupo", "grupo"), "Hay un registro sin nombre de grupo"),
        groupColorSnapshot: pick(row, "_color", "color") || "#3d8b5f",
        dailyLimitSnapshot: numberOr(pick(row, "Límite del día", "limite"), 0),
        groupUnitSnapshot: pick(row, "_unidad_grupo", "unidad_grupo") || "porción",
        notes: pick(row, "Notas", "notas"),
        createdAt: pick(row, "_creado", "creado") || new Date().toISOString(),
        updatedAt: pick(row, "_actualizado", "actualizado", "_creado", "creado") || new Date().toISOString(),
      }
      db.consumptions.push(item)
    }

    return { patients: restoredIds.size, meals: comidas.length, logs: registros.length }
  })
}

export async function restorePlans(user: User, data: Uint8Array) {
  const book = await loadBook(data)
  const planes = rowsOf(book, "Planes")
  const grupos = rowsOf(book, "Grupos")
  const equivalencias = rowsOf(book, "Equivalencias")
  const libres = rowsOf(book, "Libres")
  const versiones = rowsOf(book, "Versiones")
  if (planes.length === 0) throw new HttpError(400, "El Excel de planes no tiene planes para restaurar")

  return updateDb((db) => {
    assertNutritionist(user)
    let restored = 0
    for (const row of planes) {
      const patientId = requiredId(pick(row, "_paciente_id", "paciente_id"), "Hay un plan sin paciente")
      const patient = db.patients.find((item) => item.id === patientId && item.nutritionistId === user.id)
      if (!patient) throw new HttpError(400, "Primero subí el Excel de usuarios. Hay un plan de un paciente que todavía no está cargado.")
      const planId = requiredId(pick(row, "_plan_id", "plan_id"), "Hay un plan sin identificador")
      const draft = readPlanCopy(row, "borrador", planId, grupos, equivalencias, libres)
      const publishedName = pick(row, "Nombre publicado", "publicado_nombre")
      const published = publishedName ? readPlanCopy(row, "publicado", planId, grupos, equivalencias, libres) : null
      const versions: PlanVersion[] = versiones
        .filter((item) => pick(item, "_plan_id", "plan_id") === planId)
        .map((item) => ({
          id: requiredId(pick(item, "_version_id", "version_id"), "Hay una versión sin identificador"),
          version: numberOr(pick(item, "Versión", "version"), 0),
          snapshot: readPlanCopy(
            {
              "Nombre del borrador": pick(item, "Nombre", "nombre"),
              "Descripción del borrador": pick(item, "Descripción", "descripcion"),
              "Indicaciones del borrador": pick(item, "Indicaciones", "indicaciones"),
              "WhatsApp del borrador": pick(item, "WhatsApp", "whatsapp"),
            },
            "borrador",
            planId,
            grupos,
            equivalencias,
            libres,
            `version:${pick(item, "Versión", "version")}`,
          ),
          changeSummary: pick(item, "Cambio", "cambio"),
          createdBy: pick(item, "_creado_por", "creado_por") || user.id,
          createdAt: pick(item, "Fecha", "creado") || new Date().toISOString(),
          publishedAt: pick(item, "_publicado", "publicado", "Fecha", "creado") || new Date().toISOString(),
        }))

      const next: NutritionPlan = {
        id: planId,
        patientId,
        nutritionistId: user.id,
        version: numberOr(pick(row, "Versión", "version"), 0),
        changeSummary: pick(row, "Último cambio", "cambio"),
        publishedAt: pick(row, "Publicado el", "publicado") || null,
        draft,
        published,
        versions,
      }
      const index = db.plans.findIndex((item) => item.patientId === patientId)
      if (index >= 0) db.plans[index] = next
      else db.plans.push(next)
      restored += 1
    }
    return { plans: restored }
  })
}

function writePlanCopy(
  grupos: ExcelJS.Worksheet,
  equivalencias: ExcelJS.Worksheet,
  libres: ExcelJS.Worksheet,
  patientName: string,
  planName: string,
  planId: string,
  copy: string,
  plan: PlanContent,
) {
  const label = copyLabel(copy)
  for (const group of plan.groups) {
    grupos.addRow([
      patientName,
      planName,
      label,
      group.name,
      group.description,
      group.dailyPortionLimit,
      group.unit,
      planId,
      group.id,
      copy,
      group.displayOrder,
      group.color,
    ])
    for (const food of group.equivalences) {
      equivalencias.addRow([
        patientName,
        planName,
        label,
        group.name,
        food.foodName,
        food.quantity,
        food.unit,
        food.portions,
        food.notes,
        planId,
        group.id,
        food.id,
        copy,
      ])
    }
  }
  for (const food of plan.freeFoods) {
    libres.addRow([patientName, planName, label, food.name, food.description, food.notes, planId, food.id, copy])
  }
}

function readPlanCopy(
  row: SheetRow,
  prefix: "borrador" | "publicado",
  planId: string,
  grupos: SheetRow[],
  equivalencias: SheetRow[],
  libres: SheetRow[],
  copy: string = prefix,
): PlanContent {
  const wanted = normalizeCopy(copy)
  const groups: FoodGroup[] = grupos
    .filter((item) => pick(item, "_plan_id", "plan_id") === planId && normalizeCopy(pick(item, "_copia", "copia", "Copia")) === wanted)
    .map((item, index) => {
      const groupId = pick(item, "_grupo_id", "grupo_id")
      const equivalences: Equivalence[] = equivalencias
        .filter((food) => pick(food, "_plan_id", "plan_id") === planId && normalizeCopy(pick(food, "_copia", "copia", "Copia")) === wanted && pick(food, "_grupo_id", "grupo_id") === groupId)
        .map((food) => ({
          id: pick(food, "_alimento_id", "alimento_id"),
          foodName: pick(food, "Alimento", "alimento"),
          quantity: numberOr(pick(food, "Cantidad", "cantidad"), 0),
          unit: pick(food, "Unidad", "unidad"),
          portions: numberOr(pick(food, "Porciones", "porciones"), 0),
          notes: pick(food, "Notas", "notas"),
        }))
      return {
        id: groupId,
        name: pick(item, "Grupo", "nombre"),
        description: pick(item, "Descripción", "descripcion"),
        dailyPortionLimit: numberOr(pick(item, "Porciones por día", "porciones_por_dia"), 0),
        unit: pick(item, "Unidad", "unidad") || "porción",
        displayOrder: numberOr(pick(item, "_orden", "orden"), index),
        color: pick(item, "_color", "color") || "#3d8b5f",
        equivalences,
      }
    })
  const freeFoods: FreeFood[] = libres
    .filter((item) => pick(item, "_plan_id", "plan_id") === planId && normalizeCopy(pick(item, "_copia", "copia", "Copia")) === wanted)
    .map((item) => ({
      id: pick(item, "_libre_id", "libre_id"),
      name: pick(item, "Alimento", "nombre"),
      description: pick(item, "Descripción", "descripcion"),
      notes: pick(item, "Notas", "notas"),
    }))
  const nameKey = prefix === "borrador" ? ["Nombre del borrador", "borrador_nombre"] : ["Nombre publicado", "publicado_nombre"]
  const descriptionKey = prefix === "borrador" ? ["Descripción del borrador", "borrador_descripcion"] : ["Descripción publicada", "publicado_descripcion"]
  const indicationsKey = prefix === "borrador" ? ["Indicaciones del borrador", "borrador_indicaciones"] : ["Indicaciones publicadas", "publicado_indicaciones"]
  const whatsappKey = prefix === "borrador" ? ["WhatsApp del borrador", "borrador_whatsapp"] : ["WhatsApp publicado", "publicado_whatsapp"]
  return normalizePlan({
    name: pick(row, ...nameKey) || "Plan restaurado",
    description: pick(row, ...descriptionKey),
    indications: pick(row, ...indicationsKey),
    whatsapp: pick(row, ...whatsappKey),
    groups,
    freeFoods,
  })
}

function addHelp(book: ExcelJS.Workbook, lines: string[]) {
  const help = book.addWorksheet("Instrucciones")
  help.getColumn(1).width = 110
  lines.forEach((line, index) => {
    const row = help.getRow(index + 1)
    row.getCell(1).value = line
    if (index === 0) row.font = { bold: true, size: 16 }
  })
}

function addSheet(book: ExcelJS.Workbook, name: string, columns: Column[]) {
  const sheet = book.addWorksheet(name)
  sheet.columns = columns.map((column) => ({ header: column.header, width: column.width, hidden: column.hidden }))
  sheet.getRow(1).font = { bold: true }
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F3EA" } }
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  columns.forEach((column, index) => {
    if (column.hidden) sheet.getColumn(index + 1).hidden = true
  })
  return sheet
}

async function loadBook(data: Uint8Array) {
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(data as unknown as Parameters<ExcelJS.Xlsx["load"]>[0])
  } catch {
    throw new HttpError(400, "No se pudo leer el Excel. Guardalo de nuevo como .xlsx.")
  }
  return book
}

function rowsOf(book: ExcelJS.Workbook, name: string) {
  const sheet = book.getWorksheet(name)
  if (!sheet) throw new HttpError(400, `Falta la hoja ${name}`)
  const headers: string[] = []
  const lastCol = Math.max(sheet.columnCount, sheet.getRow(1).cellCount)
  for (let column = 1; column <= lastCol; column += 1) {
    headers[column] = cellText(sheet.getRow(1).getCell(column).value)
  }
  const rows: SheetRow[] = []
  sheet.eachRow((row, index) => {
    if (index === 1) return
    const item: SheetRow = {}
    let empty = true
    headers.forEach((header, column) => {
      if (!header) return
      const value = cellText(row.getCell(column).value)
      item[header] = value
      if (value) empty = false
    })
    if (!empty) rows.push(item)
  })
  return rows
}

function cellText(value: ExcelJS.CellValue) {
  if (value == null) return ""
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim()
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "object" && "text" in value && typeof value.text === "string") return value.text.trim()
  if (typeof value === "object" && "result" in value) return cellText(value.result as ExcelJS.CellValue)
  return String(value).trim()
}

function pick(row: SheetRow, ...keys: string[]) {
  for (const key of keys) {
    if (row[key]) return row[key]
  }
  return ""
}

function copyLabel(copy: string) {
  if (copy === "borrador") return "Borrador"
  if (copy === "publicado") return "Publicado"
  if (copy.startsWith("version:")) return `Versión ${copy.slice(8)}`
  return copy
}

function normalizeCopy(value: string) {
  const text = value.trim()
  if (!text) return ""
  if (/^borrador$/i.test(text)) return "borrador"
  if (/^publicado$/i.test(text)) return "publicado"
  const version = text.match(/^versi[oó]n\s+(\d+)$/i)
  if (version) return `version:${version[1]}`
  return text
}

function readStatus(value: string): PatientStatus {
  return /inactiv/i.test(value) || value === "INACTIVE" ? "INACTIVE" : "ACTIVE"
}

function readMeal(value: string): MealType {
  if (MEAL_TYPES.includes(value as MealType)) return value as MealType
  const mapped = MEAL_FROM_LABEL[value.trim().toLowerCase()]
  if (!mapped) throw new HttpError(400, "Hay una comida con un tipo inválido")
  return mapped
}

function accountOf(db: Database, patients: Patient[], patientId: string) {
  const patient = patients.find((item) => item.id === patientId)
  return patient ? db.users.find((item) => item.id === patient.userId) : undefined
}

function assertNutritionist(user: User) {
  if (user.role !== "NUTRITIONIST") throw new HttpError(403, "Esta sección es para la nutricionista")
}

function requiredId(value: string, message: string) {
  if (!ID.test(value)) throw new HttpError(400, message)
  return value
}

function requiredText(value: string, message: string) {
  if (!value) throw new HttpError(400, message)
  return value
}

function numberOr(value: string, fallback: number) {
  const number = Number(String(value).replace(",", "."))
  return Number.isFinite(number) ? number : fallback
}
