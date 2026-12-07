// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { screen, waitFor, fireEvent, within } from "@testing-library/react"
import OportunidadesKanban from "./oportunidades-kanban"
import { invalidarCacheStatuses } from "@/hooks/use-statuses"
import { createFetchMock, renderPage } from "@/test/harness"

const statusNovos = [
  {
    id: 1,
    nome: "NOVO",
    rotulo: "Novo",
    tipo: "OPORTUNIDADE",
    cor: "#3b82f6",
    ordem: 1,
    ativo: true,
    exibirKanban: true,
  },
  {
    id: 2,
    nome: "PROSPECCAO",
    rotulo: "Prospecção",
    tipo: "OPORTUNIDADE",
    cor: "#8b5cf6",
    ordem: 2,
    ativo: true,
    exibirKanban: false,
  },
  {
    id: 3,
    nome: "DESATIVADO",
    rotulo: "Desativado",
    tipo: "OPORTUNIDADE",
    cor: "#94a3b8",
    ordem: 3,
    ativo: false,
    exibirKanban: true,
  },
  {
    id: 4,
    nome: "FECHADO_GANHO",
    rotulo: "Ganho",
    tipo: "OPORTUNIDADE",
    cor: "#10b981",
    ordem: 4,
    ativo: true,
    exibirKanban: true,
  },
  {
    id: 5,
    nome: "FECHADO_PERDIDO",
    rotulo: "Perdido",
    tipo: "OPORTUNIDADE",
    cor: "#ef4444",
    ordem: 5,
    ativo: true,
    exibirKanban: true,
  },
]

describe("OportunidadesKanban", () => {
  beforeEach(() => {
    invalidarCacheStatuses()
    const fetchMock = createFetchMock(({ method, url }) => {
      if (method === "GET" && url === "/api/admin/status?tipo=OPORTUNIDADE")
        return { json: statusNovos }
      return { json: null }
    })
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("mostra apenas status ativos com exibição no kanban habilitada", async () => {
    renderPage(<OportunidadesKanban oportunidades={[]} />)

    expect(await screen.findByText("Novo")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText("Prospecção")).not.toBeInTheDocument())
    expect(screen.queryByText("Desativado")).not.toBeInTheDocument()
  })

  it("usa as colunas do fallback quando não há status cadastrados", async () => {
    invalidarCacheStatuses()
    const fetchMock = createFetchMock(() => ({ json: null }))
    vi.stubGlobal("fetch", fetchMock.fn)

    renderPage(<OportunidadesKanban oportunidades={[]} />)

    expect(await screen.findByText("Novo")).toBeInTheDocument()
    expect(screen.getByText("Qualificação")).toBeInTheDocument()
    expect(screen.getByText("Perdido")).toBeInTheDocument()
  })

  it("mostra pedido e faturamento no card", async () => {
    renderPage(
      <OportunidadesKanban
        oportunidades={[
          {
            id: 11,
            titulo: "Pedido parcial",
            valorEstimado: "1000",
            temPedidoVenda: true,
            statusPedidoVenda: "PARCIAL",
            valorFaturado: "250.50",
            probabilidade: 50,
            empresaNome: null,
            clienteNome: null,
            responsavelNome: null,
            status: "NOVO",
          },
        ]}
      />
    )

    expect(await screen.findByText(/Pedido Parcial/)).toBeInTheDocument()
    expect(screen.getByText(/Faturado R\$\s*250,50/)).toBeInTheDocument()
  })

  describe("arquivamento", () => {
    const oportunidadeFechadaPassada = {
      id: 21,
      titulo: "Fechada no mês passado",
      valorEstimado: "1000",
      probabilidade: 80,
      empresaNome: null,
      clienteNome: null,
      responsavelNome: null,
      status: "FECHADO_GANHO",
      arquivado: false,
      updatedAt: new Date(2026, 10, 15).toISOString(),
    }

    const oportunidadeFechadaMesAtual = {
      id: 22,
      titulo: "Fechada este mês",
      valorEstimado: "1000",
      probabilidade: 80,
      empresaNome: null,
      clienteNome: null,
      responsavelNome: null,
      status: "FECHADO_PERDIDO",
      arquivado: false,
      updatedAt: new Date().toISOString(),
    }

    const oportunidadeArquivada = {
      id: 23,
      titulo: "Já arquivada",
      valorEstimado: "1000",
      probabilidade: 80,
      empresaNome: null,
      clienteNome: null,
      responsavelNome: null,
      status: "FECHADO_GANHO",
      arquivado: true,
      updatedAt: new Date(2026, 10, 15).toISOString(),
    }

    function montar(oportunidades: typeof oportunidadeFechadaPassada[], filtro: any = "ativas") {
      invalidarCacheStatuses()
      let ultimoBody: any = null
      const fetchMock = createFetchMock(({ method, url }) => {
        if (method === "GET" && url === "/api/admin/status?tipo=OPORTUNIDADE")
          return { json: statusNovos }
        if (method === "PATCH" && url?.endsWith("/arquivar")) {
          ultimoBody = null
          return { json: { ok: true } }
        }
        if (method === "POST" && url?.endsWith("/arquivar-todos")) {
          ultimoBody = null
          return { json: { arquivados: 1 } }
        }
        return { json: null }
      })
      vi.stubGlobal("fetch", fetchMock.fn)
      renderPage(
        <OportunidadesKanban
          oportunidades={oportunidades}
          filtroArquivado={filtro}
          onAtualizar={vi.fn()}
        />
      )
      return { ultimoBody: () => ultimoBody }
    }

    it("exibe botão 'Arquivar' em card fechado de mês anterior", async () => {
      montar([oportunidadeFechadaPassada])
      await screen.findByText("Fechada no mês passado")
      expect(screen.getByRole("button", { name: "Arquivar" })).toBeInTheDocument()
    })

    it("não exibe botão 'Arquivar' habilitado para fechado do mês atual", async () => {
      montar([oportunidadeFechadaMesAtual])
      await screen.findByText("Fechada este mês")
      const botao = screen.getByRole("button", { name: "Arquivar" })
      expect(botao).toBeDisabled()
    })

    it("exibe botão 'Desarquivar' e tarja 'Arquivada' em card arquivado", async () => {
      montar([oportunidadeArquivada])
      await screen.findByText("Já arquivada")
      expect(screen.getByText("Arquivada")).toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Desarquivar" })).toBeInTheDocument()
    })

    it("chama PATCH de arquivo e remove da lista na visão ativas", async () => {
      const outra = {
        ...oportunidadeFechadaPassada,
        id: 24,
        titulo: "Outra fechada para ficar",
      }
      montar([oportunidadeFechadaPassada, outra])
      await screen.findByText("Fechada no mês passado")
      await screen.findByText("Outra fechada para ficar")

      const card = screen.getByText("Fechada no mês passado").closest(".bg-white")
      fireEvent.click(within(card).getByRole("button", { name: "Arquivar" }))

      await waitFor(() =>
        expect(screen.queryByText("Fechada no mês passado")).not.toBeInTheDocument()
      )
      expect(screen.getByText("Outra fechada para ficar")).toBeInTheDocument()
    })

    it("chama PATCH de desarquivar e mantém na lista em todas", async () => {
      montar([oportunidadeArquivada], "todas")
      await screen.findByText("Já arquivada")
      fireEvent.click(screen.getByRole("button", { name: "Desarquivar" }))
      await waitFor(() =>
        expect(screen.getByText("Já arquivada")).toBeInTheDocument()
      )
    })

    it("card arquivado não é arrastável", async () => {
      montar([oportunidadeArquivada], "todas")
      await screen.findByText("Já arquivada")
      const card = screen.getByText("Já arquivada").closest(".bg-white") as HTMLElement
      expect(card).not.toBeNull()
      expect(card.className).not.toContain("cursor-grab")
      expect(card.className).toContain("cursor-pointer")
    })

    it("exibe 'Arquivar todos' na coluna fechada com elegíveis", async () => {
      montar([oportunidadeFechadaPassada])
      await screen.findByText("Ganho")
      expect(screen.getByRole("button", { name: /Arquivar todos/ })).toBeInTheDocument()
    })

    it("oculta 'Arquivar todos' quando o filtro é Arquivadas", async () => {
      montar([oportunidadeFechadaPassada], "arquivadas")
      await waitFor(() =>
        expect(screen.queryByText("Ganho")).not.toBeInTheDocument()
      )
      expect(screen.queryByRole("button", { name: /Arquivar todos/ })).not.toBeInTheDocument()
    })
  })
})
