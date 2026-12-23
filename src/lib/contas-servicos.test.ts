import { describe, expect, it } from "vitest"
import {
  contaServicoLinkSchema,
  contaServicoSchema,
  logoUrlParaTipo,
  revelarCampoSchema,
  serializarConta,
} from "./contas-servicos"
import type { ContaServico } from "./db/schema/contas-servicos"

function contaFake(overrides: Partial<ContaServico> = {}): ContaServico {
  return {
    id: 1,
    tipo: "google",
    nome: "Google principal",
    descricao: "Conta de serviços",
    observacao: "Titular Tiago",
    usuario: "admin@empresa.com",
    senha: "enc:super-secreta",
    secret: "enc:token-2fa",
    url: "https://accounts.google.com",
    ativo: true,
    criadoPorId: 1,
    criadoPorNome: "Tiago",
    atualizadoPorId: null,
    atualizadoPorNome: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  }
}

describe("contas-servicos", () => {
  it("gera URL do logo oficial para serviços conhecidos e null para outro", () => {
    expect(logoUrlParaTipo("google")).toBe("https://cdn.simpleicons.org/google")
    expect(logoUrlParaTipo("aws")).toBe("https://cdn.simpleicons.org/amazonwebservices")
    expect(logoUrlParaTipo("outro")).toBeNull()
  })

  it("serializa conta sem jamais expor senha ou secret", () => {
    const dto = serializarConta(contaFake())
    const json = JSON.stringify(dto)
    expect(dto.senha).toBeNull()
    expect(dto.secret).toBeNull()
    expect(dto.temSenha).toBe(true)
    expect(dto.temSecret).toBe(true)
    expect(dto.logoUrl).toBe("https://cdn.simpleicons.org/google")
    expect(json).not.toContain("super-secreta")
    expect(json).not.toContain("token-2fa")
    expect(json).not.toContain("enc:")
  })

  it("valida campos obrigatórios e URL opcional", () => {
    expect(contaServicoSchema.safeParse({ nome: "GitHub" }).success).toBe(true)
    expect(contaServicoSchema.safeParse({ nome: "" }).success).toBe(false)
    expect(contaServicoSchema.safeParse({ nome: "X", url: "javascript:alert(1)" }).success).toBe(
      false
    )
    expect(contaServicoSchema.safeParse({ nome: "X", url: "https://github.com" }).success).toBe(
      true
    )
    expect(contaServicoSchema.safeParse({ nome: "X", tipo: "inexistente" }).success).toBe(false)
  })

  it("valida payload de revelação e de link", () => {
    expect(revelarCampoSchema.safeParse({ senhaAdmin: "123", campo: "senha" }).success).toBe(true)
    expect(revelarCampoSchema.safeParse({ senhaAdmin: "", campo: "senha" }).success).toBe(false)
    expect(revelarCampoSchema.safeParse({ senhaAdmin: "123", campo: "url" }).success).toBe(false)
    expect(
      contaServicoLinkSchema.safeParse({ titulo: "Drive", url: "https://drive.google.com" }).success
    ).toBe(true)
    expect(contaServicoLinkSchema.safeParse({ titulo: "", url: "https://a.com" }).success).toBe(
      false
    )
  })
})
