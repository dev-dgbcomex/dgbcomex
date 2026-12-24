// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"
import { encrypt } from "@/lib/crypto"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { GET, PUT, DELETE } from "./route"

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authOptions: {} }))
vi.mock("@/lib/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock("@/lib/crypto", () => ({ encrypt: vi.fn((v: string) => `enc:${v}`), decrypt: vi.fn() }))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

const params = Promise.resolve({ id: "3" })

function session(role = "ADMIN") {
  return { user: { id: "7", name: "Tiago", role } }
}

function req(method: string, body?: unknown) {
  return new NextRequest(`http://localhost/api/admin/contas-servicos/3`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
}

const contaRow = {
  id: 3,
  tipo: "github",
  nome: "GitHub da empresa",
  descricao: "Repositórios",
  observacao: null,
  usuario: "dev@empresa.com",
  senha: "enc:ghp_antiga",
  secret: "enc:totp_antigo",
  url: "https://github.com",
  porta: 22,
  ativo: true,
  criadoPorId: 7,
  criadoPorNome: "Tiago",
  atualizadoPorId: null,
  atualizadoPorNome: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
}

const linkRow = {
  id: 10,
  contaId: 3,
  titulo: "Drive",
  url: "https://drive.google.com/abc",
  tipo: "arquivo",
  observacao: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
}

describe("GET/PUT/DELETE /api/admin/contas-servicos/[id]", () => {
  beforeEach(() => {
    resetDb(db)
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(session() as any)
  })

  it("retorna conta mascarada e links", async () => {
    vi.mocked(db.select)
      .mockReturnValueOnce(createQueryBuilder([contaRow]))
      .mockReturnValueOnce(createQueryBuilder([linkRow]))
    const res = await GET(req("GET"), { params })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.senha).toBeNull()
    expect(data.secret).toBeNull()
    expect(data.temSenha).toBe(true)
    expect(data.links).toHaveLength(1)
    expect(JSON.stringify(data)).not.toContain("ghp_antiga")
  })

  it("retorna 404 quando conta não existe", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([]))
    const res = await GET(req("GET"), { params })
    expect(res.status).toBe(404)
  })

  it("mantém senha e secret se omitidos no PUT", async () => {
    const builder = createQueryBuilder([contaRow])
    vi.mocked(db.update).mockReturnValue(builder)
    const res = await PUT(req("PUT", { nome: "GitHub da empresa", descricao: "Novo texto" }), {
      params,
    })
    expect(res.status).toBe(200)
    const valores = builder.set.mock.calls[0][0] as Record<string, unknown>
    expect(valores).not.toHaveProperty("senha")
    expect(valores).not.toHaveProperty("secret")
    expect(valores.descricao).toBe("Novo texto")
    expect(valores).not.toHaveProperty("porta")
    expect(registrarLog).toHaveBeenCalledWith(expect.objectContaining({ acao: "editar" }))
  })

  it("criptografa novos segredos e permite remover com null", async () => {
    const builder = createQueryBuilder([contaRow])
    vi.mocked(db.update).mockReturnValue(builder)
    await PUT(req("PUT", { senha: "novaSenha", secret: null }), { params })
    const valores = builder.set.mock.calls[0][0] as Record<string, unknown>
    expect(valores.senha).toBe("enc:novaSenha")
    expect(valores.secret).toBeNull()
  })

  it("atualiza endereço livre e porta, inclusive limpando a porta", async () => {
    const builder = createQueryBuilder([{ ...contaRow, url: "192.168.1.10", porta: null }])
    vi.mocked(db.update).mockReturnValue(builder)
    const res = await PUT(
      req("PUT", { url: "192.168.1.10", porta: "" }),
      { params }
    )
    expect(res.status).toBe(200)
    expect(builder.set.mock.calls[0][0]).toMatchObject({ url: "192.168.1.10", porta: null })
    const data = await res.json()
    expect(data.porta).toBeNull()
  })

  it("exclui conta e registra log sem segredos", async () => {
    vi.mocked(db.delete).mockReturnValue(createQueryBuilder([contaRow]))
    const res = await DELETE(req("DELETE"), { params })
    expect(res.status).toBe(200)
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "COFRE",
        acao: "excluir",
        descricao: expect.not.stringContaining("ghp_antiga"),
      })
    )
  })

  it("bloqueia edição de não administrador", async () => {
    vi.mocked(getServerSession).mockResolvedValue(session("USER") as any)
    const res = await PUT(req("PUT", { nome: "x" }), { params })
    expect(res.status).toBe(401)
    expect(db.update).not.toHaveBeenCalled()
  })
})
