import { MEAL_TYPES, type MealType } from "./types"

export const MEAL_LABEL: Record<MealType, string> = {
  BREAKFAST: "Desayuno",
  LUNCH: "Almuerzo",
  SNACK: "Merienda",
  DINNER: "Cena",
  OTHER: "Otro momento",
}

export function isoDate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + days)
  return isoDate(date)
}

export function formatNum(value: number) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(value)
}

export function formatLong(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const text = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(y, m - 1, d))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d))
}

export function weekdayShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const text = new Intl.DateTimeFormat("es-AR", { weekday: "short" }).format(new Date(y, m - 1, d))
  return text.replace(".", "")
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return "Buenos días"
  if (hour < 19) return "Buenas tardes"
  return "Buenas noches"
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name
}

export function suggestedMeal(date = new Date()): MealType {
  const minutes = date.getHours() * 60 + date.getMinutes()
  if (minutes < 11 * 60) return "BREAKFAST"
  if (minutes < 15 * 60 + 30) return "LUNCH"
  if (minutes < 19 * 60) return "SNACK"
  return "DINNER"
}

export function whatsappHref(phone: string, text: string) {
  const digits = phone.replace(/[^\d]/g, "")
  if (digits.length < 8) return ""
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export function parseAmount(raw: string) {
  const value = Number(raw.replace(",", ".").trim())
  if (!Number.isFinite(value)) return null
  return value
}

export function isIsoDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function mealIndex(meal: MealType) {
  return MEAL_TYPES.indexOf(meal)
}
