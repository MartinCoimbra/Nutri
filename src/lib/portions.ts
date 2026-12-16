import type { PortionStatus } from "./types"

export function roundPortions(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

// La cantidad del alimento se guarda con 3 decimales.
// Redondear antes a 2 convierte 0,125 de palta en 0,13 y la porción queda en 0,52.
export function scaleQuantity(base: number, times: number) {
  return Math.round((base * times + Number.EPSILON) * 1000) / 1000
}

export function portionsForQuantity(
  equivalence: { quantity: number; portions: number },
  quantityConsumed: number,
) {
  if (!(equivalence.quantity > 0) || !(equivalence.portions > 0)) {
    throw new Error("La equivalencia no tiene una cantidad válida")
  }
  if (!(quantityConsumed >= 0)) {
    throw new Error("La cantidad consumida no es válida")
  }
  return roundPortions((quantityConsumed / equivalence.quantity) * equivalence.portions)
}

export function summarizeGroup(limit: number, portions: number[]) {
  const consumed = roundPortions(portions.reduce((sum, value) => sum + value, 0))
  const remaining = roundPortions(limit - consumed)
  let status: PortionStatus = "under"
  if (consumed > limit + 0.001) status = "over"
  else if (Math.abs(consumed - limit) <= 0.001) status = "met"
  return { consumed, remaining, status }
}
