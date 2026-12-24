// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import bcrypt from "bcryptjs"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"
import { decrypt } from "@/lib/crypto"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { POST } from "./route"

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authOptions: {} }))
vi.mock("@/lib/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock("@/lib/crypto", () => ({ encrypt: vi.fn(), decrypt: vi.fn((v: string) => v.replace("enc:", "")) }))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn() } }))

const params = Promise.resolve({ id: "3" })

function session(role = "ADMIN") {
  return { user: { id: "7", name: "Tiago", role } }
}

function body(payload: unknown) {
  return new NextRequest("http://localhost/api/admin/contas-servicos/3/revelar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
}

const contaRow = {
  id: 3,
  tipo: "google",
  nome: "Google principal",
  senha: "enc:senhaReal",
  secret: "enc:codigo2fa",
}

const adminRow = { id: 7, password: "$2a$10$hash" }

function mockDbComConta(
  overrides: Partial<Record<keyof typeof contaRow, string | null>> = {}
) {
  const conta = { ...contaRow, ...overrides }
  vi.mocked(db.select)
    .mockReturnValueOnce(createQueryBuilder([conta]))
    .mockReturnValueOnce(createQueryBuilder([adminRow]))
}

describe("POST /api/admin/contas-servicos/[id]/revelar", () => {
  beforeEach(() => {
    resetDb(db)
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(session() as any)
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never)
  })

  it("revela a senha somente após confirmar a senha do admin e registra log sem o valor", async () => {
    mockDbComConta()
    const res = await POST(body({ senhaAdmin: "senhaDoAdmin", campo: "senha" }), { params })
    expect(res.status).toBe(200)
    expect(bcrypt.compare).toHaveBeenCalledWith("senhaDoAdmin", "$2a$10$hash")
    expect(await res.json()).toEqual({ valor: "senhaReal" })
    expect(res.headers.get("Cache-Control")).toBe("no-store")
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "COFRE",
        acao: "revelar_senha",
        descricao: expect.not.stringContaining("senhaReal"),
      })
    )
  })

  it("revela secret e registra acao especifica", async () => {
    mockDbComConta()
    const res = await POST(body({ senhaAdmin: "senhaDoAdmin", campo: "secret" }), { params })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ valor: "codigo2fa" })
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "revelar_secret" })
    )
  })

  it("nega revelação com senha admin incorreta e registra falha", async () => {
    mockDbComConta()
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never)
    const res = await POST(body({ senhaAdmin: "errada", campo: "senha" }), { params })
    expect(res.status).toBe(401)
    expect(decrypt).not.toHaveBeenCalled()
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ acao: "revelar_falha" })
    )
  })

  it("retorna 404 quando o campo não tem valor", async () => {
    mockDbComConta({ secret: null })
    const res = await POST(body({ senhaAdmin: "senhaDoAdmin", campo: "secret" }), { params })
    expect(res.status).toBe(404)
  })

  it("nega acesso a não administrador sem consultar banco", async () => {
    vi.mocked(getServerSession).mockResolvedValue(session("CRM") as any)
    const res = await POST(body({ senhaAdmin: "x", campo: "senha" }), { params })
    expect(res.status).toBe(401)
    expect(db.select).not.toHaveBeenCalled()
  })
})
