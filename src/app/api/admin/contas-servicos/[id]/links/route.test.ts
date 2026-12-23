// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { GET, POST } from "./route"

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authOptions: {} }))
vi.mock("@/lib/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

const params = Promise.resolve({ id: "3" })
const linkRow = {
  id: 10,
  contaId: 3,
  titulo: "Drive",
  url: "https://drive.google.com/abc",
  tipo: "arquivo",
  observacao: null,
}

function body(payload?: unknown) {
  return new NextRequest("http://localhost/api/admin/contas-servicos/3/links", {
    method: "POST",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  })
}

describe("GET/POST /api/admin/contas-servicos/[id]/links", () => {
  beforeEach(() => {
    resetDb(db)
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue({
      user: { id: "7", name: "Tiago", role: "ADMIN" },
    } as any)
  })

  it("lista links da conta", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([linkRow]))
    const res = await GET(body() as any, { params })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([linkRow])
  })

  it("cria link e registra log", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([{ id: 3, nome: "Google" }]))
    vi.mocked(db.insert).mockReturnValue(createQueryBuilder([linkRow]))
    const res = await POST(
      body({ titulo: "Drive", url: "https://drive.google.com/abc", tipo: "arquivo" }),
      { params }
    )
    expect(res.status).toBe(201)
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "COFRE",
        acao: "criar_link",
        entidade: "ContaServicoLink",
      })
    )
  })

  it("retorna 404 quando a conta não existe", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([]))
    const res = await POST(body({ titulo: "Drive", url: "https://drive.google.com" }), { params })
    expect(res.status).toBe(404)
    expect(db.insert).not.toHaveBeenCalled()
  })

  it("valida URL do link", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([{ id: 3, nome: "Google" }]))
    const res = await POST(body({ titulo: "Drive", url: "não-url" }), { params })
    expect(res.status).toBe(400)
    expect(db.insert).not.toHaveBeenCalled()
  })

  it("nega acesso a não administrador", async () => {
    vi.mocked(getServerSession).mockResolvedValue({ user: { id: "8", role: "USER" } } as any)
    const res = await GET(body() as any, { params })
    expect(res.status).toBe(401)
  })
})
