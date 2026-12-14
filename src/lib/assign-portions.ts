export function assignByCenter<F extends { y: number }, P extends { y: number }>(foods: F[], portions: P[]) {
  const foodRows = [...foods].sort((a, b) => b.y - a.y)
  const portionRows = [...portions].sort((a, b) => b.y - a.y)
  if (foodRows.length === 0 || portionRows.length === 0) return [] as { food: F; portion: P }[]
  if (portionRows.length > foodRows.length) return nearest(foodRows, portionRows)
  const paired = partition(foodRows, portionRows)
  return paired ?? nearest(foodRows, portionRows)
}

function partition<F extends { y: number }, P extends { y: number }>(foods: F[], portions: P[]) {
  const n = foods.length
  const m = portions.length
  const inf = Number.POSITIVE_INFINITY
  const cost = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(inf))
  const startAt = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(-1))
  cost[0][0] = 0
  for (let group = 1; group <= m; group += 1) {
    for (let end = group; end <= n; end += 1) {
      for (let start = group - 1; start < end; start += 1) {
        if (cost[group - 1][start] === inf) continue
        const center = (foods[start].y + foods[end - 1].y) / 2
        const next = cost[group - 1][start] + Math.abs(center - portions[group - 1].y)
        if (next < cost[group][end]) {
          cost[group][end] = next
          startAt[group][end] = start
        }
      }
    }
  }
  if (cost[m][n] === inf) return null
  const chunks: { food: F; portion: P }[][] = []
  let end = n
  for (let group = m; group >= 1; group -= 1) {
    const start = startAt[group][end]
    const chunk: { food: F; portion: P }[] = []
    for (let index = start; index < end; index += 1) chunk.push({ food: foods[index], portion: portions[group - 1] })
    chunks.push(chunk)
    end = start
  }
  return chunks.reverse().flat()
}

function nearest<F extends { y: number }, P extends { y: number }>(foods: F[], portions: P[]) {
  return foods.map((food) => {
    let best = portions[0]
    let distance = Math.abs(food.y - best.y)
    for (const portion of portions) {
      const next = Math.abs(food.y - portion.y)
      if (next < distance) {
        best = portion
        distance = next
      }
    }
    return { food, portion: best }
  })
}
