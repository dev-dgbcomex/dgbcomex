// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen } from "@testing-library/react"
import { createFetchMock, navMock, renderPage } from "@/test/harness"
import PedidosRomaneioSemFaturamentoDetalhePage from "./page"

const INTEGRACAO = {
  id: 21,
  nome: "Pedidos Separados Aguardando Faturamento",
  baseUrl: "http://api.local:58245/crm/pedidos-romaneio-sem-faturamento",
}

const URL_LISTAR = "/api/integracao/listar?tela=bi"
const URL_DETALHE_1 =
  "/api/integracao/21/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe?pagina=1&por_pagina=50"
const URL_PECAS_1 =
  "/api/integracao/21/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe/pecas?empresa=13&pedido=00007302&romaneio=017963&pagina=1&por_pagina=50"
const URL_PECAS_2 =
  "/api/integracao/21/detalhe/crm/pedidos-romaneio-sem-faturamento/detalhe/pecas?empresa=13&pedido=00007302&romaneio=017963&pagina=2&por_pagina=50"

function pedido(over: Record<string, unknown> = {}) {
  return {
    empresa: "13",
    pedido: "00007302",
    cliente: "00123",
    razao_social: "TECIDOS BRASIL LTDA",
    romaneio: "017963",
    data_pedido: "2026-12-15",
    data_romaneio: "2026-12-16",
    valor_nota: 25000.5,
    metros: 4800.5,
    qtde_rolos: 55,
    ...over,
  }
}

function respostaDetalhe(itens = [pedido()]) {
  return {
    paginacao: {
      total: itens.length,
      pagina: 1,
      por_pagina: 50,
      total_paginas: 1,
    },
    itens,
  }
}

function peca(indice: number) {
  return {
    romaneio: "017963",
    nro_peca: String(indice).padStart(4, "0"),
    produto: "10101",
    cor: "BRANCO",
    desenho: "LISO",
    categoria: "TECIDO",
    qtde: 100,
    peso: 12.5,
    vr_unitario: 5,
    vr_total: 500,
    largura: "1,50",
    mts_rolo: 100,
    item_pedido: 1,
    situacao: null,
  }
}

beforeEach(() => {
  navMock.setPathname("/bi/integracoes/pedidos-romaneio-sem-faturamento")
})

describe("PedidosRomaneioSemFaturamentoDetalhePage", () => {
  it("lista pedidos via endpoint de detalhe (sem chamar /executar), com razão social, data dd/mm/aaaa e metros", async () => {
    const { fn, calls } = createFetchMock(({ url }) => {
      if (url === URL_LISTAR) return { status: 200, json: [INTEGRACAO] }
      if (url === URL_DETALHE_1) {
        return {
          status: 200,
          json: respostaDetalhe([
            pedido(),
            pedido({
              pedido: "017961",
              romaneio: "00007304",
              razao_social: "",
              cliente: "00456",
              data_pedido: null,
              valor_nota: 0,
              metros: 0,
            }),
          ]),
        }
      }
      return { status: 404, json: { error: `Rota não mockada: ${url}` } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<PedidosRomaneioSemFaturamentoDetalhePage />)

    expect(
      await screen.findByRole("heading", { name: /Pedidos Separados Aguardando Faturamento/ })
    ).toBeInTheDocument()
    expect(
      screen.getByText("Pedidos com romaneio separado que ainda não foram faturados")
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Informações da tela" })).toBeInTheDocument()

    expect(await screen.findByText("TECIDOS BRASIL LTDA")).toBeInTheDocument()
    expect(screen.getByText("15/12/2026")).toBeInTheDocument()
    expect(screen.getByText("4.800,50")).toBeInTheDocument()
    expect(screen.getByText("00456")).toBeInTheDocument()
    expect(screen.getByText("—")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: /Ver peças/ })).toHaveLength(2)

    expect(calls.some((c) => c.url.includes("/executar"))).toBe(false)
    expect(calls.some((c) => c.url === URL_DETALHE_1)).toBe(true)
  })

  it("abre o modal de informação 'i' com as regras da tela", async () => {
    const { fn } = createFetchMock(({ url }) => {
      if (url === URL_LISTAR) return { status: 200, json: [INTEGRACAO] }
      if (url === URL_DETALHE_1) return { status: 200, json: respostaDetalhe() }
      return { status: 404, json: { error: "Rota não mockada" } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<PedidosRomaneioSemFaturamentoDetalhePage />)
    await screen.findByText("TECIDOS BRASIL LTDA")

    fireEvent.click(screen.getByRole("button", { name: "Informações da tela" }))
    expect(
      await screen.findByText("Pedidos Separados Aguardando Faturamento — detalhe")
    ).toBeInTheDocument()
  })

  it("mostra alerta de erro com mensagem e botão Tentar novamente quando o detalhe falha", async () => {
    let falhar = true
    const { fn } = createFetchMock(({ url }) => {
      if (url === URL_LISTAR) return { status: 200, json: [INTEGRACAO] }
      if (url === URL_DETALHE_1) {
        if (falhar) return { status: 502, json: { error: "Falha ao consultar ERP" } }
        return { status: 200, json: respostaDetalhe() }
      }
      return { status: 404, json: { error: "Rota não mockada" } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<PedidosRomaneioSemFaturamentoDetalhePage />)

    const alerta = await screen.findByRole("alert")
    expect(alerta).toHaveTextContent("Falha ao consultar ERP")
    expect(screen.queryByText("Carregando pedidos...")).not.toBeInTheDocument()

    falhar = false
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }))

    expect(await screen.findByText("TECIDOS BRASIL LTDA")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("modal de peças mostra Total de peças = 55 com 50 itens e pagina para a página 2", async () => {
    const { fn, calls } = createFetchMock(({ url }) => {
      if (url === URL_LISTAR) return { status: 200, json: [INTEGRACAO] }
      if (url === URL_DETALHE_1) return { status: 200, json: respostaDetalhe() }
      if (url === URL_PECAS_1) {
        return {
          status: 200,
          json: {
            paginacao: { total: 55, pagina: 1, por_pagina: 50, total_paginas: 2 },
            itens: Array.from({ length: 50 }, (_, i) => peca(i + 1)),
          },
        }
      }
      if (url === URL_PECAS_2) {
        return {
          status: 200,
          json: {
            paginacao: { total: 55, pagina: 2, por_pagina: 50, total_paginas: 2 },
            itens: Array.from({ length: 5 }, (_, i) => peca(i + 51)),
          },
        }
      }
      return { status: 404, json: { error: `Rota não mockada: ${url}` } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<PedidosRomaneioSemFaturamentoDetalhePage />)

    fireEvent.click(await screen.findByRole("button", { name: /Ver peças/ }))

    expect(await screen.findByText("0050")).toBeInTheDocument()
    expect(screen.getByText("Total de peças").nextElementSibling).toHaveTextContent("55")
    expect(screen.getByText("Peças na página").nextElementSibling).toHaveTextContent("50")
    expect(screen.getByText(/página 1 de 2/)).toBeInTheDocument()
    expect(screen.getByText(/Data 15\/12\/2026/)).toBeInTheDocument()
    expect(screen.queryByText("0055")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Próxima página de peças" }))

    expect(await screen.findByText("0055")).toBeInTheDocument()
    expect(screen.queryByText("0001")).not.toBeInTheDocument()
    expect(screen.getByText("Total de peças").nextElementSibling).toHaveTextContent("55")
    expect(screen.getByText("Peças na página").nextElementSibling).toHaveTextContent("5")
    expect(screen.getByText(/página 2 de 2/)).toBeInTheDocument()
    expect(calls.some((c) => c.url === URL_PECAS_2)).toBe(true)
  })

  it("falha ao carregar peças mostra erro no modal com tentar novamente (sem 'Nenhuma peça encontrada')", async () => {
    let falhar = true
    const { fn } = createFetchMock(({ url }) => {
      if (url === URL_LISTAR) return { status: 200, json: [INTEGRACAO] }
      if (url === URL_DETALHE_1) return { status: 200, json: respostaDetalhe() }
      if (url === URL_PECAS_1) {
        if (falhar) return { status: 500, json: { detail: "Timeout no SQL Server" } }
        return {
          status: 200,
          json: {
            paginacao: { total: 1, pagina: 1, por_pagina: 50, total_paginas: 1 },
            itens: [peca(1)],
          },
        }
      }
      return { status: 404, json: { error: "Rota não mockada" } }
    })
    vi.stubGlobal("fetch", fn)

    renderPage(<PedidosRomaneioSemFaturamentoDetalhePage />)

    fireEvent.click(await screen.findByRole("button", { name: /Ver peças/ }))

    const alerta = await screen.findByRole("alert")
    expect(alerta).toHaveTextContent("Timeout no SQL Server")
    expect(screen.queryByText("Nenhuma peça encontrada")).not.toBeInTheDocument()

    falhar = false
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }))

    expect(await screen.findByText("0001")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})
