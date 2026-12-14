import type { PlanContent } from "./types"

export type ImportResult = {
  plan: PlanContent
  warnings: string[]
  stats: { groups: number; foods: number; freeFoods: number }
}
