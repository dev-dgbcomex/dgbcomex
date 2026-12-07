// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { screen, fireEvent, waitFor, within } from "@testing-library/react"
import OportunidadesPage from "./page"
import { createFetchMock, renderPage, findCall, toastMock } from "@/test/harness"
import { listSmokeSpec } from "@/test/list-smoke-spec"

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { role: "ADMIN" } } }),
}))

const oportunidades = [
  {
    id: 1,
    titulo: "Venda de malha 100% algodão",
    empresaNome: "Tecelagem Alpha",
    valorEstimado: "5000",
    temPedidoVenda: true,
    statusPedidoVenda: "FATURADO",
    valorFaturado: "773.60",
    status: "NOVO",
    responsavelNome: "Tiago",
    probabilidade: 50,
    createdAt: "2026-07-01T10:00:00Z",
  },
  {
    id: 2,
    titulo: "Confecção de uniformes",
    empresaNome: "Confecções Lima",
    valorEstimado: "1500",
    temPedidoVenda: false,
    statusPedidoVenda: null,
    valorFaturado: "0",
    status: "FECHADO_GANHO",
    responsavelNome: null,
    probabilidade: 0,
    createdAt: "2026-07-02T10:00:00Z",
  },
]

listSmokeSpec({
  title: "OportunidadesPage",
  component: <OportunidadesPage />,
  apiUrl: "/api/crm/oportunidades",
  heading: "Oportunidades",
  emptyText: "Nenhuma oportunidade encontrada",
  searchPlaceholder: "Buscar por título ou pessoa...",
  newLinkText: "Nova Oportunidade",
  newHref: "/comercial/crm/oportunidades/novo",
  editHref: (item) => `/comercial/crm/oportunidades/${item.id}`,
  primaryField: "titulo",
  data: oportunidades,
  firstItemText: "Venda de malha 100% algodão",
  secondItemText: "Confecção de uniformes",
  matchQuery: "malha",
  preparar: () => {
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))
  },
})

describe("OportunidadesPage filtro de responsável", () => {
  let fetchMock: ReturnType<typeof createFetchMock>

  beforeEach(() => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (
        method === "GET" &&
        (url === "/api/crm/oportunidades" || url === "/api/crm/oportunidades?mine=true")
      ) {
        return { json: oportunidades }
      }
      return { json: null }
    }
    fetchMock = createFetchMock(handler)
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("abre com Todas e oferece atalho para Saúde da Prospecção", async () => {
    renderPage(<OportunidadesPage />)

    expect(await screen.findByText("Venda de malha 100% algodão")).toBeInTheDocument()
    expect(
      within(screen.getByRole("group", { name: "Filtro de responsável" })).getByRole("button", {
        name: "Todas",
      })
    ).toHaveClass("bg-blue-600")
    expect(
      within(screen.getByRole("group", { name: "Filtro de arquivamento" })).getByRole("button", {
        name: "Ativas",
      })
    ).toHaveClass("bg-blue-600")
    expect(screen.getByRole("link", { name: "Saúde da Prospecção" })).toHaveAttribute(
      "href",
      "/comercial/crm/saude-prospeccao"
    )
    expect(findCall(fetchMock.calls, "/api/crm/oportunidades", "GET")).toBeDefined()
  })

  it("filtra as minhas oportunidades ao clicar em Minhas", async () => {
    renderPage(<OportunidadesPage />)
    await screen.findByText("Venda de malha 100% algodão")

    fireEvent.click(screen.getByRole("button", { name: "Minhas" }))

    await waitFor(() =>
      expect(findCall(fetchMock.calls, "/api/crm/oportunidades?mine=true", "GET")).toBeDefined()
    )
    expect(screen.getByRole("button", { name: "Minhas" })).toHaveClass("bg-blue-600")
  })
})

describe("OportunidadesPage kanban", () => {
  let fetchMock: ReturnType<typeof createFetchMock>

  beforeEach(() => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: oportunidades }
      return { json: null }
    }
    fetchMock = createFetchMock(handler)
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("abre em kanban por padrão", async () => {
    renderPage(<OportunidadesPage />)

    expect(await screen.findByRole("button", { name: "Flutuar" })).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.getByText("Venda de malha 100% algodão")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Kanban" })).toHaveAttribute("aria-pressed", "true")
  })
})

describe("OportunidadesPage cards", () => {
  beforeEach(() => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: oportunidades }
      return { json: null }
    }
    const fetchMock = createFetchMock(handler)
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("mantém Cards disponível sem ser o padrão", async () => {
    renderPage(<OportunidadesPage />)

    await screen.findByText("Venda de malha 100% algodão")
    expect(screen.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-pressed", "false")
    expect(screen.getByRole("button", { name: "Flutuar" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Venda de malha 100% algodão" })).not.toBeInTheDocument()
  })

  it("alterna para cards mostrando os dados da oportunidade", async () => {
    renderPage(<OportunidadesPage />)

    await screen.findByText("Venda de malha 100% algodão")
    fireEvent.click(screen.getByRole("button", { name: "Cards" }))

    expect(await screen.findByText(/5\.000,00/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Venda de malha 100% algodão" })).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Flutuar" })).not.toBeInTheDocument()
  })

  it("filtra no modo cards e permite voltar para a tabela", async () => {
    renderPage(<OportunidadesPage />)

    await screen.findByText("Venda de malha 100% algodão")
    fireEvent.click(screen.getByRole("button", { name: "Cards" }))
    fireEvent.change(screen.getByPlaceholderText("Buscar por título ou pessoa..."), {
      target: { value: "uniformes" },
    })

    expect(await screen.findByText("Confecções Lima")).toBeInTheDocument()
    expect(screen.queryByText("Venda de malha 100% algodão")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))
    expect(await screen.findByRole("table")).toBeInTheDocument()
  })
})

describe("OportunidadesPage resumo de pedido e faturamento", () => {
  beforeEach(() => {
    const fetchMock = createFetchMock(({ method, url }) => {
      if (method === "GET" && url === "/api/crm/oportunidades") return { json: oportunidades }
      return { json: null }
    })
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("mostra pedido, faturamento e valor na tabela", async () => {
    renderPage(<OportunidadesPage />)
    await screen.findByText("Venda de malha 100% algodão")
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))

    expect(await screen.findByRole("columnheader", { name: /Pedido \/ Faturamento/ })).toBeInTheDocument()
    expect(screen.getAllByText(/Pedido Faturado/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Faturado R\$\s*773,60/).length).toBeGreaterThan(0)
    expect(screen.getAllByText("Sem pedido vinculado").length).toBeGreaterThan(0)
  })

  it("mostra pedido, faturamento e valor nos cards", async () => {
    renderPage(<OportunidadesPage />)
    await screen.findByText("Venda de malha 100% algodão")
    fireEvent.click(screen.getByRole("button", { name: "Cards" }))

    expect(await screen.findByText(/Pedido Faturado/)).toBeInTheDocument()
    expect(screen.getByText(/Faturado R\$\s*773,60/)).toBeInTheDocument()
    expect(screen.getByText("Sem pedido vinculado")).toBeInTheDocument()
  })

  it("mostra pedido, faturamento e valor no kanban", async () => {
    renderPage(<OportunidadesPage />)

    expect(await screen.findByText(/Pedido Faturado/)).toBeInTheDocument()
    expect(screen.getByText(/Faturado R\$\s*773,60/)).toBeInTheDocument()
    expect(screen.getByText("Sem pedido vinculado")).toBeInTheDocument()
  })
})

describe("OportunidadesPage status do cadastro", () => {
  it("usa rótulo e cor do cadastro de status", async () => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: [{ ...oportunidades[0], status: "PROSPECCAO" }] }
      if (method === "GET" && url === "/api/admin/status?tipo=OPORTUNIDADE")
        return {
          json: [
            {
              id: 10,
              nome: "PROSPECCAO",
              rotulo: "Prospecção",
              tipo: "OPORTUNIDADE",
              cor: "#8b5cf6",
              ordem: 1,
              ativo: true,
              exibirKanban: true,
            },
          ],
        }
      return { json: null }
    }
    const fetchMock = createFetchMock(handler)
    vi.stubGlobal("fetch", fetchMock.fn)

    renderPage(<OportunidadesPage />)
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))

    expect(await screen.findByText("Prospecção")).toBeInTheDocument()
    expect(screen.queryByText("PROSPECCAO")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Filtrar por status")).toBeInTheDocument()
  })
})

describe("OportunidadesPage exclusão", () => {
  let fetchMock: ReturnType<typeof createFetchMock>

  beforeEach(() => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: oportunidades }
      if (method === "DELETE" && url === "/api/crm/oportunidades/1")
        return { json: { success: true } }
      return { status: 404, json: { error: "Rota não mockada" } }
    }
    fetchMock = createFetchMock(handler)
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("abre modal e exclui a oportunidade confirmando", async () => {
    renderPage(<OportunidadesPage />)
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))
    await screen.findByText("Venda de malha 100% algodão")
    await screen.findByRole("table")

    const row = screen.getByText("Venda de malha 100% algodão").closest("tr")!
    fireEvent.click(within(row).getByRole("button", { name: "Excluir oportunidade" }))

    const dialog = screen.getByRole("dialog", { name: "Excluir oportunidade?" })
    fireEvent.click(within(dialog).getByRole("button", { name: "Excluir" }))

    await waitFor(() =>
      expect(findCall(fetchMock.calls, "/api/crm/oportunidades/1", "DELETE")).toBeDefined()
    )
    await waitFor(() =>
      expect(toastMock.success).toHaveBeenCalledWith("Oportunidade excluída com sucesso")
    )
  })

  it("mostra erro ao excluir sem permissão de administrador", async () => {
    const handler = ({ method, url }: { method: string; url: string }) => {
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: oportunidades }
      if (method === "DELETE" && url === "/api/crm/oportunidades/1")
        return { status: 403, json: { error: "Apenas administradores podem excluir" } }
      return { status: 404, json: { error: "Rota não mockada" } }
    }
    const noPermMock = createFetchMock(handler)
    vi.stubGlobal("fetch", noPermMock.fn)

    renderPage(<OportunidadesPage />)
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))
    await screen.findByText("Venda de malha 100% algodão")
    await screen.findByRole("table")

    const row = screen.getByText("Venda de malha 100% algodão").closest("tr")!
    fireEvent.click(within(row).getByRole("button", { name: "Excluir oportunidade" }))
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }))

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith("Apenas administradores podem excluir")
    )
  })

  it("link de edição abre a oportunidade em modo de edição", async () => {
    renderPage(<OportunidadesPage />)
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }))
    await screen.findByText("Venda de malha 100% algodão")
    await screen.findByRole("table")
    const edit = screen.getAllByTitle("Editar oportunidade")[0].closest("a")
    expect(edit).toHaveAttribute("href", "/comercial/crm/oportunidades/1?edit=true")
  })

  it("botão Status leva para o cadastro filtrado no Perfil", async () => {
    renderPage(<OportunidadesPage />)

    const link = screen.getByRole("link", { name: "Status" })
    expect(link).toHaveAttribute("href", "/perfil/menus?statusTipo=OPORTUNIDADE")
  })
})
