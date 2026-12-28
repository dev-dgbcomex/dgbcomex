// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { fireEvent, screen } from "@testing-library/react"
import { createFetchMock, renderPage } from "@/test/harness"
import { BiIntegracaoKpiCard } from "./bi-integracao-kpi-card"
import type { BiIntegracaoResumo } from "./bi-integracao-dashboard"
import { corPorTitulo, PALETA_DRACULA } from "@/lib/dracula"

function integracao(over: Partial<BiIntegracaoResumo> = {}): BiIntegracaoResumo {
  return {
    id: 1,
    nome: "Custos Administrativos Mensal",
    baseUrl: "https://api.erp.local/custos-administrativos-mensal",
    tipoAuth: "login",
    ...over,
  }
}

function mockExecutar(valor: unknown = 170459.83) {
  const { fn } = createFetchMock(() => ({ status: 200, json: { Administrativo: valor } }))
  vi.stubGlobal("fetch", fn)
  return fn
}

describe("BiIntegracaoKpiCard — botão de detalhe", () => {
  it("aponta o custo administrativo para a tela nova", async () => {
    mockExecutar()
    renderPage(<BiIntegracaoKpiCard integracao={integracao()} />)

    const link = await screen.findByRole("link", {
      name: /Ver detalhes de Custos Administrativos Mensal/,
    })
    expect(link).toHaveAttribute("href", "/bi/integracoes/custos-administrativos")
  })

  it("mantém o faturamento apontando para a tela dele", async () => {
    mockExecutar(1000)
    renderPage(
      <BiIntegracaoKpiCard
        integracao={integracao({
          nome: "Faturamento do Dia",
          baseUrl: "https://api.erp.local/faturamento-mensal",
        })}
      />
    )

    const link = await screen.findByRole("link", { name: /Ver detalhes de Faturamento/ })
    expect(link).toHaveAttribute("href", "/bi/integracoes/faturamento")
  })

  it("não mostra botão em card que não tem tela de detalhe", async () => {
    mockExecutar(10)
    renderPage(
      <BiIntegracaoKpiCard
        integracao={integracao({ nome: "Desconto", baseUrl: "https://api.erp.local/desconto" })}
      />
    )

    await screen.findByText("Desconto")
    expect(screen.queryByRole("link", { name: /Ver detalhes de/ })).not.toBeInTheDocument()
  })
})

describe("BiIntegracaoKpiCard — cor e ícone", () => {
  it("aplica a cor do tema Dracula derivada do título", async () => {
    mockExecutar(10)
    renderPage(<BiIntegracaoKpiCard integracao={integracao()} />)

    const card = await screen.findByRole("button", { name: /Abrir detalhes de/ })
    const estilo = corPorTitulo("Custos Administrativos Mensal")

    expect(card.style.getPropertyValue("--card-realce")).toBe(estilo.cor)
    expect(card.style.getPropertyValue("--card-borda")).toBe(estilo.borda)
    expect(card.style.getPropertyValue("--card-fundo")).toContain("linear-gradient")
    expect(card.style.getPropertyValue("--card-fundo-escuro")).toContain("linear-gradient")
    expect(Object.values(PALETA_DRACULA)).toContain(estilo.cor)
  })

  it("mostra um pequeno ícone ao lado do título", async () => {
    mockExecutar(10)
    renderPage(<BiIntegracaoKpiCard integracao={integracao()} />)

    const titulo = await screen.findByRole("heading", { level: 3 })
    expect(titulo.textContent).toBe("Custos Administrativos Mensal")
    expect(titulo.querySelector("svg")).not.toBeNull()
  })
})

describe("BiIntegracaoKpiCard — Pedidos Separados Aguardando Faturamento", () => {
  const pedidosIntegracao = () =>
    integracao({
      id: 21,
      nome: "Pedidos Separados Aguardando Faturamento",
      baseUrl:
        "http://api.local:58245/crm/pedidos-romaneio-sem-faturamento",
    })

  it("mostra erro visível quando o /executar devolve HTTP 200 com success:false e responseBody string", async () => {
    const { fn } = createFetchMock(() => ({
      status: 200,
      json: {
        success: false,
        status: 500,
        time: 42,
        responseBody: "Internal Server Error",
      },
    }))
    vi.stubGlobal("fetch", fn)

    renderPage(<BiIntegracaoKpiCard integracao={pedidosIntegracao()} />)

    const alerta = await screen.findByRole("alert")
    expect(alerta).toHaveTextContent("Erro ao consultar integração")
    expect(alerta).toHaveTextContent("HTTP 500: Internal Server Error")
    expect(screen.queryByText("Sem resposta")).not.toBeInTheDocument()
  })

  it("exibe os valores aninhados em resumo, o link de detalhe e o modal de informações preenchido", async () => {
    const { fn } = createFetchMock(() => ({
      status: 200,
      json: {
        success: true,
        status: 200,
        time: 193,
        responseBody: {
          resumo: {
            valor_total_pedidos: 60292.36,
            metragem_total: 9696.3,
            qtde_pedidos: 6,
            qtde_rolos_romaneados: 149,
            percentual_faturamento_atual: 0.029721,
            faturamento_mes_referencia: 2028624.22,
            mes_referencia: "2026-12-01",
          },
        },
      },
    }))
    vi.stubGlobal("fetch", fn)

    renderPage(<BiIntegracaoKpiCard integracao={pedidosIntegracao()} />)

    expect(await screen.findByText("Valor total dos pedidos")).toBeInTheDocument()
    expect(screen.getByText(/60\.292,36/)).toBeInTheDocument()
    expect(screen.getByText("9.696,3")).toBeInTheDocument()
    expect(screen.getByText("149")).toBeInTheDocument()
    expect(screen.getByText("2,97%")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()

    const link = screen.getByRole("link", {
      name: "Ver detalhes de Pedidos Separados Aguardando Faturamento",
    })
    expect(link).toHaveAttribute("href", "/bi/integracoes/pedidos-romaneio-sem-faturamento")

    fireEvent.click(screen.getByRole("button", { name: "Sobre Pedidos Separados Aguardando Faturamento" }))

    expect(await screen.findByText("Resumo consolidado")).toBeInTheDocument()
    expect(screen.getByText("Faturamento do mes")).toBeInTheDocument()
    expect(screen.getByText(/2\.028\.624,22/)).toBeInTheDocument()
    expect(document.body.textContent).not.toContain("[object Object]")
  })
})
