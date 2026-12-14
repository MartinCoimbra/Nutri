import { NextResponse } from "next/server"
import { HttpError } from "./errors"

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status })
}

export function fail(error: unknown) {
  if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status })
  console.error(error)
  return NextResponse.json({ error: "Ocurrió un error inesperado." }, { status: 500 })
}
