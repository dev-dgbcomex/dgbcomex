// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { PUT, DELETE } from "./route"

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authOptions: {} }))
vi.mock("@/lib/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

const params = Promise.resolve({ id: "3", linkId: "10" })
const linkRow = {
  id: 10,
  contaId: 3,
  titulo: "Drive atualizado",
  url: "https://drive.google.com/novo",
  tipo: "documento",
  observacao: null,
}

function req(method: string, payload?: unknown) {
  return new NextRequest("http://localhost/api/admin/contas-servicos/3/links/10", {
    method,
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  })
}

describe("PUT/DELETE /api/admin/contas-servicos/[id]/links/[linkId]", () => {
  beforeEach(() => {
    resetDb(db)
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "7", name: "Tiago", role: "ADMIN" },
    } as any)
  })

  it("atualiza link e registra log", async () => {
    vi.mocked(db.update).mockReturnValue(createQueryBuilder([linkRow]))
    const res = await PUT(
      req("PUT", { titulo: "Drive atualizado", url: "https://drive.google.com/novo" }),
      { params }
    )
    expect(res.status).toBe(200)
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "editar_link", entidade: "ContaServicoLink" })
    )
  })

  it("retorna 404 quando o link não pertence à conta", async () => {
    vi.mocked(db.update).mockReturnValue(createQueryBuilder([]))
    const res = await PUT(req("PUT", { titulo: "x" }), { params })
    expect(res.status).toBe(404)
  })

  it("exclui link e registra log", async () => {
    vi.mocked(db.delete).mockReturnValue(createQueryBuilder([linkRow]))
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([{ id: 3, nome: "Google" }]))
    const res = await DELETE(req("DELETE"), { params })
    expect(res.status).toBe(200)
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "excluir_link" })
    )
  })

  it("rejeita ids inválidos", async () => {
    const res = await DELETE(req("DELETE"), {
      params: Promise.resolve({ id: "abc", linkId: "10" }),
    })
    expect(res.status).toBe(400)
  })
})
