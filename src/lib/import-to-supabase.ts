import { readFile } from "node:fs/promises"
import { saveDatabase } from "./store"
import type { Database } from "./types"

async function main() {
  const raw = JSON.parse(await readFile("data/db.json", "utf8")) as Database
  await saveDatabase(raw)
  console.log(`Listo. Subí ${raw.users.length} cuentas, ${raw.patients.length} pacientes y ${raw.plans.length} planes.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
