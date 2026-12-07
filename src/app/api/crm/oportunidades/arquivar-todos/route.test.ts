// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder } from "@/test/route-db-mock"
import { POST } from "./route"

vi.mock("@/lib/auth", () => ({ requireAuth: vi.fn() }))
vi.mock("@/lib/db", () => ({ db: { select: vi.fn(), update: vi.fn() } }))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

const session = { session: { user: { name: "Tiago" } }, userId: 1 }

function post(body?: Record<string, unknown>) {
  return POST(
    new NextRequest("http://localhost/api/crm/oportunidades/arquivar-todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    })
  )
}

function inicioDoMesPassado() {
  const agora = new Date()
  return new Date(agora.getFullYear(), agora.getMonth() - 1, 15)
}

describe("POST /api/crm/oportunidades/arquivar-todos", () => {
  beforeEach(() => {
    vi.mocked(requireAuth).mockReset().mockResolvedValue(session as never)
    vi.mocked(registrarLog).mockReset().mockResolvedValue(undefined as never)
    vi.mocked(db.update).mockReset()
    vi.mocked(db.update).mockReturnValue(createQueryBuilder([]) as never)
  })

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockResolvedValue(
      new NextResponse(JSON.stringify({ error: "Não autorizado" }), { status: 401 }) as never
    )
    const res = await post()
    expect(res.status).toBe(401)
  })

  it("arquiva somente os negócios fechados em meses anteriores", async () => {
    vi.mocked(db.select).mockReturnValue(
      createQueryBuilder([
        { id: 1, status: "FECHADO_GANHO", updatedAt: inicioDoMesPassado() },
        { id: 2, status: "FECHADO_GANHO", updatedAt: new Date() },
        { id: 3, status: "NEGOCIACAO", updatedAt: inicioDoMesPassado() },
      ]) as never
    )

    const res = await post({ status: "FECHADO_GANHO" })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ arquivados: 1 })

    const updateBuilder = vi.mocked(db.update).mock.results[0].value
    expect(updateBuilder.set).toHaveBeenCalledWith(
      expect.objectContaining({ arquivado: true })
    )
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "arquivar", entidade: "CrmOportunidade" })
    )
  })

  it("responde zero quando não há nada elegível", async () => {
    vi.mocked(db.select).mockReturnValue(
      createQueryBuilder([{ id: 3, status: "FECHADO_GANHO", updatedAt: new Date() }]) as never
    )
    const res = await post()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ arquivados: 0 })
    expect(db.update).not.toHaveBeenCalled()
    expect(registrarLog).not.toHaveBeenCalled()
  })
})
