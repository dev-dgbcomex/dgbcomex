// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { getServerSession } from "next-auth"
import { db } from "@/lib/db"
import { encrypt } from "@/lib/crypto"
import { registrarLog } from "@/lib/log"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { GET, POST } from "./route"

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authOptions: {} }))
vi.mock("@/lib/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}))
vi.mock("@/lib/crypto", () => ({ encrypt: vi.fn((v: string) => `enc:${v}`), decrypt: vi.fn() }))
vi.mock("@/lib/log", () => ({ registrarLog: vi.fn() }))

function session(role = "ADMIN") {
  return { user: { id: "7", name: "Tiago", email: "tiago@empresa.com", role } }
}

function req(body?: unknown) {
  return new NextRequest("http://localhost/api/admin/contas-servicos", {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
}

const contaRow = {
  id: 1,
  tipo: "google",
  nome: "Google principal",
  descricao: "Serviços",
  observacao: "Titular Tiago",
  usuario: "admin@empresa.com",
  senha: "enc:segredo123",
  secret: "enc:token2fa",
  url: "https://accounts.google.com",
  porta: 443,
  ativo: true,
  criadoPorId: 7,
  criadoPorNome: "Tiago",
  atualizadoPorId: null,
  atualizadoPorNome: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
}

describe("GET/POST /api/admin/contas-servicos", () => {
  beforeEach(() => {
    resetDb(db)
    vi.clearAllMocks()
    vi.mocked(getServerSession).mockResolvedValue(session() as any)
  })

  it("nega acesso a perfil não administrador", async () => {
    vi.mocked(getServerSession).mockResolvedValue(session("CRM") as any)
    const res = await GET()
    expect(res.status).toBe(401)
    const post = await POST(req({ nome: "Google" }))
    expect(post.status).toBe(401)
    expect(db.insert).not.toHaveBeenCalled()
  })

  it("lista contas sem nunca retornar senha ou secret", async () => {
    vi.mocked(db.select).mockReturnValue(createQueryBuilder([contaRow]))
    const res = await GET()
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveLength(1)
    expect(data[0].senha).toBeNull()
    expect(data[0].secret).toBeNull()
    expect(data[0].temSenha).toBe(true)
    expect(data[0].temSecret).toBe(true)
    expect(data[0].porta).toBe(443)
    expect(JSON.stringify(data)).not.toContain("segredo123")
  })

  it("criptografa credenciais, registra log e não devolve segredos na criação", async () => {
    const builder = createQueryBuilder([contaRow])
    vi.mocked(db.insert).mockReturnValue(builder)
    const res = await POST(
      req({
        tipo: "google",
        nome: "Google principal",
        usuario: "admin@empresa.com",
        senha: "segredo123",
        secret: "token2fa",
      })
    )
    expect(res.status).toBe(201)
    expect(encrypt).toHaveBeenCalledWith("segredo123")
    expect(encrypt).toHaveBeenCalledWith("token2fa")
    const valores = builder.values.mock.calls[0][0] as Record<string, unknown>
    expect(valores.senha).toBe("enc:segredo123")
    expect(valores.secret).toBe("enc:token2fa")
    expect(valores.criadoPorId).toBe(7)
    expect(registrarLog).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "COFRE", acao: "criar", entidadeId: 1 })
    )
    const data = await res.json()
    expect(data.senha).toBeNull()
    expect(data.secret).toBeNull()
    expect(JSON.stringify(data)).not.toContain("segredo123")
  })

  it("salva endereço livre e porta sem esquema obrigatório", async () => {
    const builder = createQueryBuilder([{ ...contaRow, url: "mqtt://broker.local", porta: 1883 }])
    vi.mocked(db.insert).mockReturnValue(builder)
    const res = await POST(
      req({
        tipo: "servidor",
        nome: "Broker MQTT",
        url: "mqtt://broker.local",
        porta: 1883,
      })
    )
    expect(res.status).toBe(201)
    expect(builder.values.mock.calls[0][0]).toMatchObject({
      url: "mqtt://broker.local",
      porta: 1883,
    })
    const data = await res.json()
    expect(data.porta).toBe(1883)
  })

  it("valida payload inválido", async () => {
    const res = await POST(req({ nome: "" }))
    expect(res.status).toBe(400)
    expect(db.insert).not.toHaveBeenCalled()
  })
})
