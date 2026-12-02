// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { createFetchMock, navMock, renderPage } from "@/test/harness"
import ContasPagarProgramadoDetalhePage from "./page"
import { exportarCsvProgramado } from "./components/programado-csv"
import {
  CABECALHO_CSV_PROGRAMADO,
  FILTROS_PROGRAMADO_VAZIOS,
  agruparProgramadoPorFornecedor,
  agruparProgramadoPorSituacao,
  filtrarProgramado,
  linhasCsvProgramado,
  rotuloDocumentoProgramado,
  seriePorMesProgramado,
  type DetalheContasPagarProgramado,
  type ItemProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"

const INTEGRACAO_CONTAS_PAGAS = {
  id: 4,
  nome: "Contas Pagas",
  baseUrl: "https://api.erp.local/contas-pagas/{data}",
}

const INTEGRACAO = {
  id: 5,
  nome: "Contas a Pagar Programado",
  baseUrl: "https://api.erp.local/contas-a-pagar-programado/{data}",
}

function item(over: Partial<ItemProgramado> = {}): ItemProgramado {
  return {
    empresa: "13",
    documento: "000007424",
    serie: "U",
    parcela: "01",
    emissao: "2026-11-10",
    vencimento: "2026-12-10",
    fornecedor: "AABQQ",
    tipo_fornecedor: "0",
    razao_social: "MOSTRUARIO FAST LTDA",
    total_documento: 260,
    valor_parcela: 130,
    valor_baixado: 0,
    valor_saldo: 130,
    referente: "IMPORTACAO",
    situacao: "VENCE_NO_MES",
    dias_atraso: 0,
    dias_a_vencer: 8,
    ...over,
  }
}

function detalhe(itens: ItemProgramado[] = [item()]): DetalheContasPagarProgramado {
  const valor = itens.reduce((soma, atual) => soma + atual.valor_parcela, 0)
  const vencidos = itens.filter((atual) => atual.situacao === "VENCIDO")
  return {
    referencia: {
      hoje: "2026-12-02",
      inicio_mes: "2026-12-01",
      fim_mes: "2027-01-01",
      limite: "2050-12-31",
      mes: "2026-12",
      rotulo: "dezembro/2026",
      periodo: "01/12/2026 a 31/12/2026",
    },
    totais: {
      documentos: new Set(itens.map((atual) => atual.documento)).size,
      valor,
      documentos_mes: new Set(itens.map((atual) => atual.documento)).size,
      valor_mes: valor,
      documentos_vencidos_mes: new Set(vencidos.map((atual) => atual.documento)).size,
      valor_vencidos_mes: vencidos.reduce((soma, atual) => soma + atual.valor_parcela, 0),
      parcelas: itens.length,
    },
    itens,
    por_fornecedor: [],
    por_mes: [],
    por_empresa: [],
    por_situacao: [],
  }
}

function detalheVariado(): DetalheContasPagarProgramado {
  return detalhe([
    item(),
    item({
      documento: "000009999",
      fornecedor: "00055",
      razao_social: "MF LOG TRANSPORTES LTDA",
      vencimento: "2026-12-01",
      valor_parcela: 250,
      valor_saldo: 200,
      referente: "FRETE INTERNACIONAL",
      situacao: "VENCIDO",
      dias_atraso: 1,
    }),
    item({
      documento: "000007424",
      parcela: "02",
      vencimento: "2027-01-10",
      valor_parcela: 130,
      valor_saldo: 130,
      situacao: "A_VENCER",
      dias_a_vencer: 39,
    }),
  ])
}

function mockRotas(resposta: DetalheContasPagarProgramado, status = 200) {
  return createFetchMock(({ url }) => {
    if (url.startsWith("/api/integracao/listar")) {
      return { status: 200, json: { integracoes: [INTEGRACAO_CONTAS_PAGAS, INTEGRACAO] } }
    }
    if (url.includes("/detalhe/contas-pagar-programado-detalhe")) {
      return { status, json: resposta }
    }
    return { status: 404, json: { error: `Rota não mockada: ${url}` } }
  })
}

beforeEach(() => {
  navMock.setPathname("/bi/integracoes/contas-a-pagar-programado")
})

describe("ContasPagarProgramadoDetalhePage", () => {
  it("usa a integração 'Contas a Pagar Programado' e não 'Contas Pagas'", async () => {
    const { fn, calls } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)
    await screen.findByRole("status", { name: "títulos a pagar" })

    const consulta = calls.find((c) => c.url.includes("contas-pagar-programado-detalhe"))
    expect(consulta?.url).toBe(
      "/api/integracao/5/detalhe/contas-pagar-programado-detalhe"
    )
    expect(consulta?.url).not.toContain("/api/integracao/4/")
  })

  it("mostra os quatro números do card mais os vencidos no mês", async () => {
    const { fn } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)

    expect(await screen.findByRole("status", { name: "títulos a pagar" })).toHaveTextContent("2")
    expect(screen.getByRole("status", { name: "total a pagar" })).toHaveTextContent(
      "R$ 510,00"
    )
    expect(screen.getByRole("status", { name: "títulos a pagar no mês" })).toHaveTextContent(
      "2"
    )
    expect(screen.getByRole("status", { name: "valor a pagar no mês" })).toHaveTextContent(
      "R$ 510,00"
    )
    expect(screen.getByRole("status", { name: "vencidos no mês" })).toHaveTextContent("1")
    expect(screen.getByText(/R\$ 250,00 em parcelas vencidas/)).toBeInTheDocument()
  })

  it("abre o card do fornecedor com a parcela, o saldo e a situação", async () => {
    const { fn } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)
    const lista = await screen.findByRole("region", { name: "Fornecedores" })

    fireEvent.click(
      within(lista).getByRole("button", { name: "Ver títulos de MF LOG TRANSPORTES LTDA" })
    )

    expect(await within(lista).findByText("000009999/U 01")).toBeInTheDocument()
    expect(within(lista).getByText("Vencido")).toBeInTheDocument()
    expect(within(lista).getByText("1 dia em atraso")).toBeInTheDocument()
    expect(within(lista).getByText("FRETE INTERNACIONAL")).toBeInTheDocument()
    expect(within(lista).getAllByText("R$ 250,00").length).toBeGreaterThan(0)
    expect(within(lista).getByText("R$ 200,00")).toBeInTheDocument()
  })

  it("mostra os quatro gráficos do recorte", async () => {
    const { fn } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)

    await screen.findByRole("region", { name: "Fornecedores" })
    for (const titulo of [
      "Contas a pagar por mês",
      "Contas a pagar por fornecedor (top 8)",
      "Participação por empresa",
      "Situação dos títulos",
    ]) {
      expect(screen.getByText(titulo)).toBeInTheDocument()
    }
  })

  it("filtra por busca e por situação sem consultar o ERP de novo", async () => {
    const { fn, calls } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)
    const lista = await screen.findByRole("region", { name: "Fornecedores" })
    const antes = calls.filter((c) => c.url.includes("contas-pagar-programado-detalhe")).length

    fireEvent.change(screen.getByLabelText("Buscar nos títulos"), {
      target: { value: "frete internacional" },
    })

    await waitFor(() => {
      expect(within(lista).queryByText("MOSTRUARIO FAST LTDA")).not.toBeInTheDocument()
    })
    expect(within(lista).getByText("MF LOG TRANSPORTES LTDA")).toBeInTheDocument()
    expect(calls.filter((c) => c.url.includes("contas-pagar-programado-detalhe")).length).toBe(
      antes
    )

    fireEvent.change(screen.getByLabelText("Buscar nos títulos"), { target: { value: "" } })
    fireEvent.click(screen.getByLabelText("Abrir opções de Situação"))
    fireEvent.click(screen.getByRole("option", { name: /Vencido/ }))

    await waitFor(() => {
      expect(within(lista).queryByText("MOSTRUARIO FAST LTDA")).not.toBeInTheDocument()
    })
    expect(within(lista).getByText("MF LOG TRANSPORTES LTDA")).toBeInTheDocument()
  })

  it("filtra pelo mês de vencimento localmente e limpa tudo", async () => {
    const { fn } = mockRotas(detalheVariado())
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)
    const lista = await screen.findByRole("region", { name: "Fornecedores" })

    fireEvent.change(screen.getByLabelText("Mês de vencimento"), {
      target: { value: "2027-01" },
    })

    await waitFor(() => {
      expect(within(lista).queryByText("MF LOG TRANSPORTES LTDA")).not.toBeInTheDocument()
    })
    expect(within(lista).getByText("MOSTRUARIO FAST LTDA")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }))
    await waitFor(() => {
      expect(within(lista).getByText("MF LOG TRANSPORTES LTDA")).toBeInTheDocument()
    })
    expect(screen.getByLabelText("Mês de vencimento")).toHaveValue("")
  })

  it("mostra erro da API quando a consulta falha", async () => {
    const { fn } = createFetchMock(({ url }) => {
      if (url.startsWith("/api/integracao/listar")) {
        return { status: 200, json: { integracoes: [INTEGRACAO] } }
      }
      return { status: 500, json: { detail: "Falha ao falar com o ERP" } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)

    expect(await screen.findByText("Falha ao falar com o ERP")).toBeInTheDocument()
  })

  it("avisa quando nenhum título casa com os filtros", async () => {
    const { fn } = mockRotas(detalhe([]))
    vi.stubGlobal("fetch", fn)

    renderPage(<ContasPagarProgramadoDetalhePage />)

    expect(
      await screen.findByText(/Nenhum título com esses filtros/)
    ).toBeInTheDocument()
  })
})

describe("contas a pagar programado: helpers", () => {
  it("conta o documento uma vez mesmo com duas parcelas no fornecedor", () => {
    const grupos = agruparProgramadoPorFornecedor([
      item(),
      item({ parcela: "02", valor_parcela: 70 }),
    ])

    expect(grupos).toHaveLength(1)
    expect(grupos[0]).toMatchObject({
      razao_social: "MOSTRUARIO FAST LTDA",
      parcelas: 2,
      documentos: 1,
      valor: 200,
    })
  })

  it("filtra ignorando acento e caixa na busca e no fornecedor", () => {
    const itens = [
      item({ razao_social: "SERVIÇOS GERAIS LTDA" }),
      item({
        documento: "000009999",
        fornecedor: "00055",
        razao_social: "MF LOG TRANSPORTES",
        situacao: "VENCIDO",
        vencimento: "2026-12-01",
      }),
    ]

    expect(filtrarProgramado(itens, FILTROS_PROGRAMADO_VAZIOS, "servicos")).toHaveLength(1)
    expect(
      filtrarProgramado(itens, { ...FILTROS_PROGRAMADO_VAZIOS, fornecedor: "mf log" }, "")
    ).toHaveLength(1)
    expect(
      filtrarProgramado(itens, { ...FILTROS_PROGRAMADO_VAZIOS, situacao: "Vencido" }, "")
    ).toHaveLength(1)
  })

  it("monta a série por vencimento e ordena as situações", () => {
    const itens = [
      item({ vencimento: "2026-12-10", valor_parcela: 100 }),
      item({ documento: "B", vencimento: "2027-01-05", valor_parcela: 50 }),
      item({
        documento: "C",
        vencimento: "2026-12-20",
        valor_parcela: 25,
        situacao: "A_VENCER",
      }),
    ]

    expect(seriePorMesProgramado(itens)).toEqual([
      { mes: "2026-12", rotulo: "dez/2026", parcelas: 2, valor: 125 },
      { mes: "2027-01", rotulo: "jan/2027", parcelas: 1, valor: 50 },
    ])

    expect(agruparProgramadoPorSituacao(itens).map((grupo) => grupo.rotulo)).toEqual([
      "Vence no mês",
      "A vencer",
    ])
    expect(rotuloDocumentoProgramado(item())).toBe("000007424/U 01")
  })

  it("gera as linhas do CSV com valor bruto e saldo separados", () => {
    const linhas = linhasCsvProgramado([item()])

    expect(CABECALHO_CSV_PROGRAMADO).toContain("Valor da parcela")
    expect(CABECALHO_CSV_PROGRAMADO).toContain("Saldo")
    expect(linhas[0]).toContain("000007424/U 01")
    expect(linhas[0]).toContain(130)
    expect(linhas[0]).toContain(130)
    expect(linhas[0]).toContain("Vence no mês")
  })
})

describe("exportarCsvProgramado", () => {
  it("baixa o CSV com BOM e o período de referência", () => {
    const criar = vi.fn().mockReturnValue("blob:fake")
    const revogar = vi.fn()
    const clique = vi.fn()
    const original = document.createElement.bind(document)
    let nome = ""
    const partes: string[] = []

    vi.stubGlobal("URL", { ...URL, createObjectURL: criar, revokeObjectURL: revogar })
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const elemento = original(tag)
      if (tag === "a") {
        elemento.click = clique
        Object.defineProperty(elemento, "download", {
          set: (valor: string) => {
            nome = valor
          },
        })
      }
      return elemento
    })
    vi.stubGlobal(
      "Blob",
      class {
        constructor(conteudo: string[]) {
          partes.push(...conteudo)
        }
      }
    )

    exportarCsvProgramado([item()], "2026-12")

    expect(clique).toHaveBeenCalled()
    expect(nome).toBe("contas_a_pagar_programado_2026-12.csv")
    expect(revogar).toHaveBeenCalledWith("blob:fake")
    expect(partes[0].startsWith("\uFEFF")).toBe(true)
    expect(partes[0]).toContain("Valor da parcela")
    expect(partes[0]).toContain("MOSTRUARIO FAST LTDA")
    expect(partes[0]).toContain(";260;130;0;130")
  })
})
