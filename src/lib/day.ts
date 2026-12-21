import { mealIndex } from "./format"
import { roundPortions, summarizeGroup } from "./portions"
import { FREE_GROUP_ID, type DayItem, type DayTotals, type GroupSummary, type MealType, type PlanContent } from "./types"

// El día de hoy mide con el límite vigente.
// Los días anteriores conservan el límite que estaba guardado al registrar.
export function buildDayView(input: { live: boolean; plan: PlanContent | null; items: DayItem[] }) {
  const portionItems = input.items.filter((item) => item.groupId !== FREE_GROUP_ID)
  const groups = input.live && input.plan ? liveGroups(input.plan, portionItems) : cluster(portionItems, false)
  const meals = groupMeals(input.items)
  return { groups, meals, totals: dayTotals(groups) }
}

function liveGroups(plan: PlanContent, items: DayItem[]): GroupSummary[] {
  const sorted = [...plan.groups].sort((a, b) => a.displayOrder - b.displayOrder)
  const known = new Set(sorted.map((group) => group.id))
  const current = sorted.map((group) => {
    const mine = items.filter((item) => item.groupId === group.id)
    const sum = summarizeGroup(
      group.dailyPortionLimit,
      mine.map((item) => item.portions),
    )
    return {
      id: group.id,
      name: group.name,
      description: group.description,
      color: group.color,
      unit: group.unit,
      limit: group.dailyPortionLimit,
      archived: false,
      ...sum,
    }
  })
  const orphans = items.filter((item) => !known.has(item.groupId))
  return [...current, ...cluster(orphans, true)]
}

function cluster(items: DayItem[], archived: boolean): GroupSummary[] {
  const buckets = new Map<string, DayItem[]>()
  for (const item of items) {
    const list = buckets.get(item.groupId) ?? []
    list.push(item)
    buckets.set(item.groupId, list)
  }
  return [...buckets.values()].map((list) => {
    const first = list[0]
    const sum = summarizeGroup(
      first.limit,
      list.map((item) => item.portions),
    )
    return {
      id: first.groupId,
      name: first.groupName,
      description: "",
      color: first.groupColor,
      unit: first.unit,
      limit: first.limit,
      archived,
      ...sum,
    }
  })
}

export function combineItems(items: DayItem[]): Array<DayItem & { ids: string[] }> {
  const order: string[] = []
  const map = new Map<string, DayItem & { ids: string[] }>()
  for (const item of items) {
    const key = `${item.mealType}\0${item.equivalenceId}\0${item.foodName}\0${item.quantityUnit}\0${item.groupId}`
    const found = map.get(key)
    if (!found) {
      order.push(key)
      map.set(key, { ...item, ids: [item.id] })
      continue
    }
    found.quantity = roundPortions(found.quantity + item.quantity)
    found.portions = roundPortions(found.portions + item.portions)
    found.ids.push(item.id)
  }
  return order.map((key) => map.get(key)!)
}

function groupMeals(items: DayItem[]) {
  const buckets = new Map<MealType, DayItem[]>()
  for (const item of items) {
    const list = buckets.get(item.mealType) ?? []
    list.push(item)
    buckets.set(item.mealType, list)
  }
  return [...buckets.entries()]
    .sort((a, b) => mealIndex(a[0]) - mealIndex(b[0]))
    .map(([mealType, mealItems]) => ({
      mealType,
      items: [...mealItems].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }))
}

export function dayTotals(groups: GroupSummary[]): DayTotals {
  const active = groups.filter((group) => !group.archived)
  const allowed = roundPortions(active.reduce((sum, group) => sum + group.limit, 0))
  const consumed = roundPortions(groups.reduce((sum, group) => sum + group.consumed, 0))
  const remaining = roundPortions(active.reduce((sum, group) => sum + Math.max(group.remaining, 0), 0))
  const overGroups = groups.filter((group) => group.status === "over").map((group) => group.name)
  return { allowed, consumed, remaining, overGroups }
}
