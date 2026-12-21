export const MEAL_TYPES = ["BREAKFAST", "LUNCH", "SNACK", "DINNER", "OTHER"] as const

export const FREE_GROUP_ID = "libre"

export type MealType = (typeof MEAL_TYPES)[number]

export type Role = "PATIENT" | "NUTRITIONIST"

export type PatientStatus = "ACTIVE" | "INACTIVE"

export type PortionStatus = "under" | "met" | "over"

export type Equivalence = {
  id: string
  foodName: string
  quantity: number
  unit: string
  portions: number
  notes: string
}

export type FoodGroup = {
  id: string
  name: string
  description: string
  dailyPortionLimit: number
  unit: string
  displayOrder: number
  color: string
  equivalences: Equivalence[]
}

export type FreeFood = {
  id: string
  name: string
  description: string
  notes: string
}

export type PlanContent = {
  name: string
  description: string
  indications: string
  whatsapp?: string
  groups: FoodGroup[]
  freeFoods: FreeFood[]
}

export type User = {
  id: string
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: string
}

export type PublicUser = {
  id: string
  name: string
  email: string
  role: Role
  status?: PatientStatus
  nutritionistName?: string
}

export type Patient = {
  id: string
  userId: string
  nutritionistId: string
  status: PatientStatus
  lastSeenPlanVersion: number
  createdAt: string
}

export type PlanVersion = {
  id: string
  version: number
  snapshot: PlanContent
  changeSummary: string
  createdBy: string
  createdAt: string
  publishedAt: string
}

export type NutritionPlan = {
  id: string
  patientId: string
  nutritionistId: string
  version: number
  changeSummary: string
  publishedAt: string | null
  draft: PlanContent
  published: PlanContent | null
  versions: PlanVersion[]
}

export type Meal = {
  id: string
  patientId: string
  date: string
  mealType: MealType
  createdAt: string
}

export type Consumption = {
  id: string
  mealId: string
  foodEquivalenceId: string
  foodNameSnapshot: string
  quantityConsumed: number
  quantityUnitSnapshot: string
  portionsConsumed: number
  planVersion: number
  groupId: string
  groupNameSnapshot: string
  groupColorSnapshot: string
  dailyLimitSnapshot: number
  groupUnitSnapshot: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type Database = {
  users: User[]
  patients: Patient[]
  plans: NutritionPlan[]
  meals: Meal[]
  consumptions: Consumption[]
}

export type DayItem = {
  id: string
  mealId: string
  mealType: MealType
  groupId: string
  groupName: string
  groupColor: string
  limit: number
  unit: string
  foodName: string
  quantity: number
  quantityUnit: string
  portions: number
  equivalenceId: string
  createdAt: string
}

export type GroupSummary = {
  id: string
  name: string
  description: string
  color: string
  unit: string
  limit: number
  consumed: number
  remaining: number
  status: PortionStatus
  archived: boolean
}

export type DayTotals = {
  allowed: number
  consumed: number
  remaining: number
  overGroups: string[]
}

export type DayResponse = {
  date: string
  live: boolean
  unseen: boolean
  version: number
  changeSummary: string
  nutritionistName: string
  nutritionistWhatsapp: string
  patientName: string
  planName: string | null
  indications: string
  catalog: PlanContent | null
  groups: GroupSummary[]
  meals: { mealType: MealType; items: DayItem[] }[]
  totals: DayTotals
}

export type PlanResponse = {
  patientName: string
  nutritionistName: string
  unseen: boolean
  version: number
  changeSummary: string
  publishedAt: string | null
  plan: PlanContent | null
}

export type HistoryGroup = {
  id: string
  name: string
  color: string
  consumed: number
  limit: number
}

export type HistoryMeal = {
  mealType: MealType
  portions: number
  groups: HistoryGroup[]
  foods: string[]
}

export type HistoryDay = {
  date: string
  consumed: number
  allowed: number
  count: number
  over: boolean
  groups: HistoryGroup[]
  meals: HistoryMeal[]
  free: string[]
}

export type PatientCard = {
  id: string
  name: string
  email: string
  status: PatientStatus
  hasPlan: boolean
  pending: boolean
  version: number
  tracking: {
    lastLog: string | null
    streak: number
    weekLogged: number
    weekInside: number
    week: { date: string; consumed: number; allowed: number; count: number; over: boolean }[]
    recent: { date: string; count: number; over: boolean }[]
  }
}

export type PatientProgress = {
  patient: { id: string; name: string; status: PatientStatus }
  days: HistoryDay[]
}

export type Overview = {
  nutritionistName: string
  stats: { patients: number; active: number; withoutPlan: number; pending: number }
  recent: {
    id: string
    patientId: string
    patientName: string
    version: number
    changeSummary: string
    publishedAt: string | null
  }[]
  patients: PatientCard[]
}

export type PatientDetail = {
  patient: { id: string; name: string; email: string; status: PatientStatus }
  plan: {
    id: string
    version: number
    changeSummary: string
    publishedAt: string | null
    draft: PlanContent
    published: PlanContent | null
    pending: boolean
    versions: { id: string; version: number; changeSummary: string; publishedAt: string }[]
  }
}
