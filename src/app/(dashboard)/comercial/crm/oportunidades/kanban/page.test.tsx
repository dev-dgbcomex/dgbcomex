// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import KanbanOportunidadesPage from "./page"
import { createFetchMock, renderPage, findCall } from "@/test/harness"
import { invalidarCacheStatuses } from "@/hooks/use-statuses"

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { role: "ADMIN" } } }),
}))

const statuses = [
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

const oportunidades = [
  {
    id: 11,
    titulo: "Venda de malha 100% algodão",
    valorEstimado: "5000",
    probabilidade: 80,
    empresaNome: "Tecelagem Alpha",
    responsavelNome: "Tiago",
    status: "FECHADO_GANHO",
    arquivado: false,
    updatedAt: "2026-10-01T10:00:00Z",
  },
]

describe("KanbanOportunidadesPage", () => {
  let fetchMock: ReturnType<typeof createFetchMock>

  beforeEach(() => {
    invalidarCacheStatuses()
    fetchMock = createFetchMock(({ method, url }) => {
      if (method === "GET" && url === "/api/admin/status?tipo=OPORTUNIDADE")
        return { json: statuses }
      if (method === "GET" && url === "/api/crm/oportunidades")
        return { json: oportunidades }
      return { json: null }
    })
    vi.stubGlobal("fetch", fetchMock.fn)
  })

  it("renderiza o Kanban com título, filtro de arquivamento e links de navegação", async () => {
    renderPage(<KanbanOportunidadesPage />)

    expect(await screen.findByText("Kanban — Oportunidades CRM")).toBeInTheDocument()

    const grupo = screen.getByRole("group", { name: "Filtro de arquivamento" })
    expect(within(grupo).getByRole("button", { name: "Ativas" })).toBeInTheDocument()
    expect(within(grupo).getByRole("button", { name: "Arquivadas" })).toBeInTheDocument()
    expect(within(grupo).getByRole("button", { name: "Todas" })).toBeInTheDocument()

    expect(screen.getByRole("link", { name: "Lista" })).toHaveAttribute(
      "href",
      "/comercial/crm/oportunidades"
    )
    expect(
      screen.getAllByRole("link", { href: "/comercial/crm/oportunidades/novo" }).length
    ).toBeGreaterThan(0)

    expect(await screen.findByText("Venda de malha 100% algodão")).toBeInTheDocument()
    expect(findCall(fetchMock.calls, "/api/crm/oportunidades", "GET")).toBeDefined()
  })
})
