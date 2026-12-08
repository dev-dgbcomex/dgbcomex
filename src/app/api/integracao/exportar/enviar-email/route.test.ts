import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"
import { POST } from "./route"

const sendMailMock = vi.fn()
const closeMock = vi.fn()

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({ sendMail: sendMailMock, close: closeMock })),
  },
}))

vi.mock("@/lib/auth", () => ({
  requireAuth: vi.fn(),
}))

vi.mock("@/lib/crypto", () => ({
  decrypt: vi.fn((s: string) => `senha-${s}`),
}))

vi.mock("@/lib/db", () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({ limit: vi.fn(async () => []) })),
      })),
    })),
  },
}))

import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { usuarios } from "@/lib/db/schema/usuarios"
import { emailConfig } from "@/lib/db/schema/email-config"
import { decrypt } from "@/lib/crypto"

const dbSelect = vi.mocked(db.select)

function montarDb(resUsuarios: any[], resConfig: any[]) {
  dbSelect.mockImplementation(() => ({
    from: (tabela: any) => {
      if (tabela === usuarios) {
        return {
          where: (c: any) => ({ limit: (n: number) => Promise.resolve(resUsuarios) }),
        }
      }
      if (tabela === emailConfig) {
        return {
          where: (c: any) => ({ limit: (n: number) => Promise.resolve(resConfig) }),
        }
      }
      return { where: () => ({ limit: () => Promise.resolve([]) }) }
    },
  }))
}

beforeEach(() => {
  vi.resetAllMocks()
  ;(requireAuth as any).mockResolvedValue({ userId: 1, session: { user: { id: "1" } } })
  sendMailMock.mockResolvedValue({})
  closeMock.mockClear()
})

const body = {
  assunto: "Exportação: Clientes selecionados",
  html: "<p>conteudo</p>",
  arquivos: [
    { nome: "a.csv", mime: "text/csv", conteudoBase64: "ZGF0YQ==" },
    { nome: "b.md", mime: "text/markdown", conteudoBase64: "ZGF0YQ==" },
    { nome: "c.pdf", mime: "application/pdf", conteudoBase64: "ZGF0YQ==" },
  ],
}

describe("POST /api/integracao/exportar/enviar-email", () => {
  it("envia e-mail com anexos para o usuario logado", async () => {
    montarDb([{ id: 1, email: "usuario@teste.com" }], [
      {
        id: 1,
        host: "smtp.gmail.com",
        port: 587,
        user: "app@example.com",
        pass: "abc",
        fromName: "PDM",
        ativo: true,
      },
    ])

    const req = new NextRequest("http://localhost/api/integracao/exportar/enviar-email", {
      method: "POST",
      body: JSON.stringify(body),
    })

    const res = await POST(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.sent).toBe(1)
    expect(json.para).toBe("usuario@teste.com")
    expect(json.anexos).toBe(3)
    expect(sendMailMock).toHaveBeenCalledTimes(1)
    const chamada = sendMailMock.mock.calls[0][0]
    expect(chamada.to).toBe("usuario@teste.com")
    expect(chamada.subject).toBe("Exportação: Clientes selecionados")
    expect(chamada.attachments).toHaveLength(3)
    expect(chamada.attachments[0].filename).toBe("a.csv")
    expect(closeMock).toHaveBeenCalledTimes(1)
  })

  it("retorna 400 quando nao tem campos obrigatorios", async () => {
    const req = new NextRequest("http://localhost/api/integracao/exportar/enviar-email", {
      method: "POST",
      body: JSON.stringify({ assunto: "x" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it("retorna 400 quando usuario nao tem email", async () => {
    montarDb([], [
      { id: 1, host: "s", port: 587, user: "u", pass: "p", fromName: "PDM", ativo: true },
    ])
    const req = new NextRequest("http://localhost/api/integracao/exportar/enviar-email", {
      method: "POST",
      body: JSON.stringify(body),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    expect(sendMailMock).not.toHaveBeenCalled()
  })

  it("retorna 400 quando nao ha config de email", async () => {
    montarDb([{ id: 1, email: "usuario@teste.com" }], [])
    const req = new NextRequest("http://localhost/api/integracao/exportar/enviar-email", {
      method: "POST",
      body: JSON.stringify(body),
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
  })

  it("propaga erro do transporte como 500", async () => {
    montarDb([{ id: 1, email: "usuario@teste.com" }], [
      { id: 1, host: "s", port: 587, user: "u", pass: "p", fromName: "PDM", ativo: true },
    ])
    sendMailMock.mockRejectedValue(new Error("falha smtp"))
    const req = new NextRequest("http://localhost/api/integracao/exportar/enviar-email", {
      method: "POST",
      body: JSON.stringify(body),
    })
    const res = await POST(req)
    expect(res.status).toBe(500)
  })
})
