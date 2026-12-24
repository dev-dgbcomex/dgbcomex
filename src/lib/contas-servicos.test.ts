import { describe, expect, it } from "vitest"
import {
  CATEGORIAS_CONTA,
  categoriaParaTipo,
  contaServicoLinkSchema,
  contaServicoSchema,
  ehUrlClicavel,
  iconeParaTipo,
  logoUrlParaTipo,
  revelarCampoSchema,
  SERVICOS,
  serializarConta,
  servicosPorCategoria,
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
    porta: 443,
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
  it("gera URL do logo oficial para serviços, redes sociais e fabricantes e null para tipos sem marca", () => {
    expect(logoUrlParaTipo("google")).toBe("https://cdn.simpleicons.org/google")
    expect(logoUrlParaTipo("aws")).toBe("https://cdn.simpleicons.org/amazonwebservices")
    expect(logoUrlParaTipo("cloudflare")).toBe("https://cdn.simpleicons.org/cloudflare")
    expect(logoUrlParaTipo("instagram")).toBe("https://cdn.simpleicons.org/instagram")
    expect(logoUrlParaTipo("x")).toBe("https://cdn.simpleicons.org/x")
    expect(logoUrlParaTipo("linkedin")).toContain("linkedin.svg")
    expect(logoUrlParaTipo("locaweb")).toContain("locaweb.com.br")
    expect(logoUrlParaTipo("locaweb")).toContain("theme/dark")
    expect(logoUrlParaTipo("registrobr")).toContain("registro.br")
    expect(logoUrlParaTipo("mikrotik")).toBe("https://cdn.simpleicons.org/mikrotik")
    expect(logoUrlParaTipo("cisco")).toBe("https://cdn.simpleicons.org/cisco")
    expect(logoUrlParaTipo("ftp")).toBeNull()
    expect(logoUrlParaTipo("router")).toBeNull()
    expect(logoUrlParaTipo("servidor")).toBeNull()
    expect(logoUrlParaTipo("dvd")).toBeNull()
    expect(logoUrlParaTipo("outro")).toBeNull()
  })

  it("cataloga serviços, redes sociais e equipamentos com categorias e ícones próprios", () => {
    expect(CATEGORIAS_CONTA.map((c) => c.id)).toEqual([
      "servico",
      "social",
      "equipamento",
      "fabricante",
      "outro",
    ])
    expect(servicosPorCategoria("servico").map(([key]) => key)).toContain("cloudflare")
    expect(servicosPorCategoria("servico").map(([key]) => key)).toContain("locaweb")
    expect(servicosPorCategoria("servico").map(([key]) => key)).toContain("registrobr")
    expect(servicosPorCategoria("servico").map(([key]) => key)).toContain("ftp")
    for (const tipo of [
      "instagram",
      "facebook",
      "linkedin",
      "x",
      "youtube",
      "tiktok",
      "whatsapp",
      "telegram",
      "threads",
      "pinterest",
      "bluesky",
    ]) {
      expect(servicosPorCategoria("social").map(([key]) => key)).toContain(tipo)
    }
    expect(servicosPorCategoria("equipamento").map(([key]) => key)).toContain("router")
    expect(servicosPorCategoria("equipamento").map(([key]) => key)).toContain("servidor")
    expect(servicosPorCategoria("equipamento").map(([key]) => key)).toContain("dvd")
    expect(categoriaParaTipo("router")).toBe("equipamento")
    expect(categoriaParaTipo("mikrotik")).toBe("fabricante")
    expect(categoriaParaTipo("instagram")).toBe("social")
    expect(categoriaParaTipo("locaweb")).toBe("servico")
    expect(categoriaParaTipo("registrobr")).toBe("servico")
    expect(categoriaParaTipo("google")).toBe("servico")
    expect(categoriaParaTipo("desconhecido")).toBe("outro")
    expect(iconeParaTipo("ftp")).toBe("FolderOpen")
    expect(iconeParaTipo("locaweb")).toBe("Globe")
    expect(iconeParaTipo("linkedin")).toBe("BriefcaseBusiness")
    expect(iconeParaTipo("router")).toBe("Router")
    expect(iconeParaTipo("servidor")).toBe("Server")
    expect(iconeParaTipo("dvd")).toBe("Disc3")
    expect(iconeParaTipo("outro")).toBe("KeyRound")
    expect(SERVICOS.locaweb.label).toBe("Locaweb")
    expect(SERVICOS.registrobr.label).toBe("Registro.br")
    expect(SERVICOS.ftp.label).toBe("FTP")
    expect(SERVICOS.cloudflare.label).toBe("Cloudflare")
    expect(SERVICOS.instagram.label).toBe("Instagram")
    expect(SERVICOS.router.label).toBe("Router")
    expect(SERVICOS.servidor.label).toBe("Servidor")
    expect(SERVICOS.dvd.label).toBe("DVD")
  })

  it("aceita novos tipos no schema e expõe categoria e rótulo sem segredos", () => {
    for (const tipo of [
      "router",
      "servidor",
      "dvd",
      "mikrotik",
      "locaweb",
      "registrobr",
      "ftp",
      "cloudflare",
      "instagram",
      "linkedin",
    ]) {
      expect(contaServicoSchema.safeParse({ tipo, nome: "Entrada" }).success).toBe(true)
    }
    const dto = serializarConta(contaFake({ tipo: "router", nome: "Router da matriz" }))
    expect(dto.tipo).toBe("router")
    expect(dto.tipoLabel).toBe("Router")
    expect(dto.categoria).toBe("equipamento")
    expect(dto.logoUrl).toBeNull()
    expect(dto.senha).toBeNull()
    expect(dto.porta).toBe(443)
    expect(JSON.stringify(dto)).not.toContain("super-secreta")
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

  it("valida campos obrigatórios e endereço livre sem exigir esquema", () => {
    expect(contaServicoSchema.safeParse({ nome: "GitHub" }).success).toBe(true)
    expect(contaServicoSchema.safeParse({ nome: "" }).success).toBe(false)
    for (const bloqueado of [
      "javascript:alert(1)",
      "data:text/html,<script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
    ]) {
      expect(contaServicoSchema.safeParse({ nome: "X", url: bloqueado }).success).toBe(false)
    }
    for (const endereco of [
      "https://github.com",
      "http://192.168.1.1",
      "ftp://ftp.empresa.com.br",
      "mqtt://broker.local",
      "ssh://admin@192.168.1.10",
      "192.168.1.1",
      "router.local",
      "broker.local:1883",
    ]) {
      expect(contaServicoSchema.safeParse({ nome: "X", url: endereco }).success).toBe(true)
    }
    expect(contaServicoSchema.safeParse({ nome: "X", tipo: "inexistente" }).success).toBe(false)
    expect(ehUrlClicavel("https://github.com")).toBe(true)
    expect(ehUrlClicavel("ftp://ftp.empresa.com.br")).toBe(true)
    expect(ehUrlClicavel("mqtt://broker.local")).toBe(false)
    expect(ehUrlClicavel("192.168.1.1")).toBe(false)
    expect(ehUrlClicavel(null)).toBe(false)
  })

  it("valida porta opcional de 1 a 65535", () => {
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: 1883 }).success).toBe(true)
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: "1883" })).toMatchObject({
      success: true,
      data: { porta: 1883 },
    })
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: "" })).toMatchObject({
      success: true,
      data: { porta: null },
    })
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: null }).success).toBe(true)
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: 0 }).success).toBe(false)
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: 65536 }).success).toBe(false)
    expect(contaServicoSchema.safeParse({ nome: "Broker", porta: "abc" }).success).toBe(false)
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
