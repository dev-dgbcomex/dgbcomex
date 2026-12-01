// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"
import { db } from "@/lib/db"
import { processarAutomacaoCRM } from "@/lib/crm/automacoes-crm"
import { somaFaturamentosOportunidade, somaOportunidade } from "@/lib/crm/valor-oportunidade"
import { createQueryBuilder, resetDb } from "@/test/route-db-mock"
import { promoverOportunidadeGanhaSeElegivel } from "./promover-oportunidade-ganha"

vi.mock("@/lib/db", () => ({
  db: { select: vi.fn() },
}))
vi.mock("@/lib/crm/automacoes-crm", () => ({ processarAutomacaoCRM: vi.fn() }))
vi.mock("@/lib/crm/valor-oportunidade", () => ({
  somaOportunidade: vi.fn(),
  somaFaturamentosOportunidade: vi.fn(),
}))

const oportunidade = {
  id: 10,
  status: "NEGOCIACAO",
  valorEstimado: 100,
}

describe("promoverOportunidadeGanhaSeElegivel", () => {
  beforeEach(() => {
    resetDb(db)
    vi.mocked(processarAutomacaoCRM).mockReset()
    vi.mocked(somaOportunidade).mockReset()
    vi.mocked(somaFaturamentosOportunidade).mockReset()
    vi.mocked(processarAutomacaoCRM).mockResolvedValue({ ok: true } as never)
    vi.mocked(somaOportunidade).mockResolvedValue(250)
    vi.mocked(somaFaturamentosOportunidade).mockResolvedValue(180)
  })

  it("não promove oportunidade inexistente", async () => {
    db.select.mockReturnValueOnce(createQueryBuilder([]))

    const resultado = await promoverOportunidadeGanhaSeElegivel({ oportunidadeId: 99 })

    expect(resultado.motivo).toBe("OPORTUNIDADE_NAO_ENCONTRADA")
    expect(processarAutomacaoCRM).not.toHaveBeenCalled()
  })

  it("não promove oportunidade fora dos status elegíveis", async () => {
    db.select.mockReturnValueOnce(createQueryBuilder([{ ...oportunidade, status: "FECHADO_GANHO" }]))

    const resultado = await promoverOportunidadeGanhaSeElegivel({ oportunidadeId: 10 })

    expect(resultado.motivo).toBe("STATUS_NAO_ELEGIVEL")
    expect(processarAutomacaoCRM).not.toHaveBeenCalled()
  })

  it("não promove sem pedido nem faturamento", async () => {
    db.select
      .mockReturnValueOnce(createQueryBuilder([oportunidade]))
      .mockReturnValueOnce(createQueryBuilder([]))
      .mockReturnValueOnce(createQueryBuilder([]))

    const resultado = await promoverOportunidadeGanhaSeElegivel({ oportunidadeId: 10 })

    expect(resultado.motivo).toBe("SEM_EVIDENCIA")
    expect(processarAutomacaoCRM).not.toHaveBeenCalled()
  })

  it("promove quando existe pedido e usa o maior valor", async () => {
    db.select
      .mockReturnValueOnce(createQueryBuilder([oportunidade]))
      .mockReturnValueOnce(createQueryBuilder([{ id: 1 }]))
      .mockReturnValueOnce(createQueryBuilder([]))

    const resultado = await promoverOportunidadeGanhaSeElegivel({
      oportunidadeId: 10,
      autor: { id: 2, nome: "Tiago" },
      origem: "TESTE",
    })

    expect(resultado.promoveu).toBe(true)
    expect(resultado.statusNovo).toBe("FECHADO_GANHO")
    expect(processarAutomacaoCRM).toHaveBeenCalledWith(
      expect.objectContaining({
        entidade: "OPORTUNIDADE",
        entidadeId: 10,
        statusNovo: "FECHADO_GANHO",
        valorEstimado: 250,
        probabilidade: 100,
        autor: { id: 2, nome: "Tiago" },
        origem: "TESTE",
      })
    )
  })

  it("promove somente por faturamento quando não há pedido", async () => {
    db.select
      .mockReturnValueOnce(createQueryBuilder([oportunidade]))
      .mockReturnValueOnce(createQueryBuilder([]))
      .mockReturnValueOnce(createQueryBuilder([{ id: 3 }]))

    const resultado = await promoverOportunidadeGanhaSeElegivel({ oportunidadeId: 10 })

    expect(resultado.promoveu).toBe(true)
    expect(somaFaturamentosOportunidade).toHaveBeenCalledWith(10)
    expect(processarAutomacaoCRM).toHaveBeenCalledWith(
      expect.objectContaining({ valorEstimado: 180 })
    )
  })

  it("devolve bloqueio sem lançar erro quando a automação falha", async () => {
    db.select
      .mockReturnValueOnce(createQueryBuilder([oportunidade]))
      .mockReturnValueOnce(createQueryBuilder([{ id: 1 }]))
      .mockReturnValueOnce(createQueryBuilder([]))
    vi.mocked(processarAutomacaoCRM).mockRejectedValue(new Error("falha"))

    const resultado = await promoverOportunidadeGanhaSeElegivel({ oportunidadeId: 10 })

    expect(resultado).toMatchObject({
      promoveu: false,
      motivo: "BLOQUEADA",
      statusAnterior: "NEGOCIACAO",
    })
  })
})
