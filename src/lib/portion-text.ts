export type PortionText = { quantity: number; unit: string }

const MIXED = /^(\d+)\s*y\s*(\d+)\s*\/\s*(\d+)\s+(.+)$/i
const FRACTION = /^(\d+)\s*\/\s*(\d+)\s+(.+)$/
const NUMBER = /^(\d+(?:[.,]\d+)?)\s+(.+)$/

export function parsePortion(raw: string): PortionText | null {
  const text = raw.replace(/\s+/g, " ").trim()
  const mixed = text.match(MIXED)
  if (mixed) {
    const whole = Number(mixed[1])
    const fraction = Number(mixed[2]) / Number(mixed[3])
    if (!Number.isFinite(fraction) || Number(mixed[3]) === 0) return null
    return finish(whole + fraction, mixed[4])
  }
  const fraction = text.match(FRACTION)
  if (fraction) {
    if (Number(fraction[2]) === 0) return null
    return finish(Number(fraction[1]) / Number(fraction[2]), fraction[3])
  }
  const number = text.match(NUMBER)
  if (number) return finish(Number(number[1].replace(",", ".")), number[2])
  return null
}

function finish(quantity: number, unit: string): PortionText | null {
  const clean = unit.replace(/\s+/g, " ").trim()
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000 || clean.length === 0) return null
  return { quantity: Math.round(quantity * 1000) / 1000, unit: clean }
}
