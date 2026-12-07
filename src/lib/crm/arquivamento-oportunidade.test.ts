// @vitest-environment node
import { describe, expect, it } from "vitest"
import {
  fechadaAntesDoMesAtual,
  inicioDoMesAtual,
  motivoNaoArquivavel,
  podeArquivarOportunidade,
  statusFechadoOportunidade,
} from "./arquivamento-oportunidade"

const agora = new Date(2026, 11, 7, 12, 0, 0) // 07/12/2026

describe("statusFechadoOportunidade", () => {
  it("reconhece os status fechados", () => {
    expect(statusFechadoOportunidade("FECHADO_GANHO")).toBe(true)
    expect(statusFechadoOportunidade("FECHADO_PERDIDO")).toBe(true)
  })

  it("considera o status legado GANHO como fechado", () => {
    expect(statusFechadoOportunidade("GANHO")).toBe(true)
  })

  it("ignora status em andamento e vazio", () => {
    expect(statusFechadoOportunidade("NOVO")).toBe(false)
    expect(statusFechadoOportunidade("NEGOCIACAO")).toBe(false)
    expect(statusFechadoOportunidade(null)).toBe(false)
    expect(statusFechadoOportunidade(undefined)).toBe(false)
  })
})

describe("inicioDoMesAtual", () => {
  it("retorna o primeiro dia do mês à meia-noite", () => {
    const inicio = inicioDoMesAtual(agora)
    expect(inicio.getFullYear()).toBe(2026)
    expect(inicio.getMonth()).toBe(11)
    expect(inicio.getDate()).toBe(1)
    expect(inicio.getHours()).toBe(0)
  })
})

describe("fechadaAntesDoMesAtual", () => {
  it("aceita datas anteriores ao mês corrente", () => {
    expect(fechadaAntesDoMesAtual(new Date(2026, 10, 30), agora)).toBe(true)
    expect(fechadaAntesDoMesAtual("2026-01-15T10:00:00Z", agora)).toBe(true)
  })

  it("recusa datas do mês corrente e futuras", () => {
    expect(fechadaAntesDoMesAtual(new Date(2026, 11, 1), agora)).toBe(false)
    expect(fechadaAntesDoMesAtual(new Date(2026, 11, 20), agora)).toBe(false)
  })

  it("recusa data ausente ou inválida", () => {
    expect(fechadaAntesDoMesAtual(null, agora)).toBe(false)
    expect(fechadaAntesDoMesAtual(undefined, agora)).toBe(false)
    expect(fechadaAntesDoMesAtual("data-invalida", agora)).toBe(false)
  })
})

describe("motivoNaoArquivavel", () => {
  it("explica o bloqueio de negócio em andamento", () => {
    expect(motivoNaoArquivavel({ status: "NEGOCIACAO", updatedAt: "2026-01-10" }, agora)).toMatch(
      /fechadas/i
    )
  })

  it("explica o bloqueio de negócio fechado no mês atual", () => {
    expect(
      motivoNaoArquivavel({ status: "FECHADO_GANHO", updatedAt: "2026-12-02" }, agora)
    ).toMatch(/meses anteriores/i)
  })

  it("libera negócio fechado em mês anterior", () => {
    expect(
      motivoNaoArquivavel({ status: "FECHADO_PERDIDO", updatedAt: "2026-11-30" }, agora)
    ).toBeNull()
  })
})

describe("podeArquivarOportunidade", () => {
  it("só libera fechados em meses anteriores", () => {
    expect(
      podeArquivarOportunidade({ status: "FECHADO_GANHO", updatedAt: new Date(2026, 10, 30) }, agora)
    ).toBe(true)
    expect(
      podeArquivarOportunidade({ status: "FECHADO_GANHO", updatedAt: new Date(2026, 11, 5) }, agora)
    ).toBe(false)
    expect(
      podeArquivarOportunidade({ status: "PROPOSTA", updatedAt: new Date(2026, 10, 30) }, agora)
    ).toBe(false)
  })
})
