// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder } from "@/test/route-db-mock"
import { PATCH } from "./route"

vi.mock("@/lib/auth", () => ({ requireAuth: vi.fn() }))
vi.mock("@/lib/db", () => ({ db: { select: vi.fn(), update: vi.fn() } }))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

const session = { session: { user: { name: "Tiago" } }, userId: 1 }

function patch(body: Record<string, unknown>, id = "10") {
  return PATCH(
    new NextRequest(`http://localhost/api/crm/oportunidades/${id}/arquivar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) }
  )
}

function mockOportunidade(registro: Record<string, unknown> | null) {
  vi.mocked(db.select).mockReturnValue(createQueryBuilder(registro ? [registro] : []))
}

function inicioDoMesPassado() {
  const agora = new Date()
  return new Date(agora.getFullYear(), agora.getMonth() - 1, 15)
}

describe("PATCH /api/crm/oportunidades/[id]/arquivar", () => {
  beforeEach(() => {
    vi.mocked(requireAuth).mockReset().mockResolvedValue(session as never)
    vi.mocked(registrarLog).mockReset().mockResolvedValue(undefined as never)
    vi.mocked(db.update).mockReturnValue(
      createQueryBuilder([{ id: 10, arquivado: true }]) as never
    )
  })

  it("retorna 401 sem autenticação", async () => {
    vi.mocked(requireAuth).mockResolvedValue(
      new NextResponse(JSON.stringify({ error: "Não autorizado" }), { status: 401 }) as never
    )
    const res = await patch({ arquivado: true })
    expect(res.status).toBe(401)
  })

  it("valida o corpo da requisição", async () => {
    const res = await patch({ arquivado: "sim" })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: "Informe arquivado: true ou false" })
    expect(db.update).not.toHaveBeenCalled()
  })

  it("retorna 404 quando a oportunidade não existe", async () => {
    mockOportunidade(null)
    const res = await patch({ arquivado: true })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: "Oportunidade não encontrada" })
  })

  it("bloqueia arquivamento de negócio em andamento", async () => {
    mockOportunidade({ id: 10, titulo: "Venda", status: "NEGOCIACAO", updatedAt: new Date(2020, 0, 1) })
    const res = await patch({ arquivado: true })
    expect(res.status).toBe(409)
    expect((await res.json()).error).toMatch(/fechadas/i)
    expect(db.update).not.toHaveBeenCalled()
  })

  it("bloqueia arquivamento de negócio fechado no mês atual", async () => {
    mockOportunidade({
      id: 10,
      titulo: "Venda",
      status: "FECHADO_GANHO",
      updatedAt: new Date(),
    })
    const res = await patch({ arquivado: true })
    expect(res.status).toBe(409)
    expect((await res.json()).error).toMatch(/meses anteriores/i)
    expect(db.update).not.toHaveBeenCalled()
  })

  it("arquiva negócio fechado em mês anterior sem tocar no status", async () => {
    mockOportunidade({
      id: 10,
      titulo: "Venda antiga",
      status: "FECHADO_GANHO",
      updatedAt: inicioDoMesPassado(),
    })
    const res = await patch({ arquivado: true })
    expect(res.status).toBe(200)
    expect(db.update).toHaveBeenCalled()
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "arquivar", entidade: "CrmOportunidade", entidadeId: 10 })
    )
  })

  it("desarquiva sem exigir negócio fechado", async () => {
    mockOportunidade({
      id: 10,
      titulo: "Venda",
      status: "NEGOCIACAO",
      updatedAt: new Date(),
    })
    const res = await patch({ arquivado: false })
    expect(res.status).toBe(200)
    expect(registrarLog).toHaveBeenCalledWith(expect.objectContaining({ acao: "desarquivar" }))
  })
})
