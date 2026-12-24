// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { createFetchMock, renderPage } from "@/test/harness"
import ContasServicosPage from "./page"

const contas = [
  {
    id: 1,
    tipo: "google",
    nome: "Google principal",
    descricao: "Conta de serviços",
    observacao: "Titular Tiago",
    usuario: "admin@empresa.com",
    senha: null,
    secret: null,
    temSenha: true,
    temSecret: true,
    url: "https://accounts.google.com",
    porta: 443,
    ativo: true,
    logoUrl: "https://cdn.simpleicons.org/google",
  },
  {
    id: 2,
    tipo: "github",
    nome: "GitHub da empresa",
    descricao: "Repositórios",
    observacao: null,
    usuario: "dev@empresa.com",
    senha: null,
    secret: null,
    temSenha: false,
    temSecret: false,
    url: null,
    ativo: true,
    logoUrl: "https://cdn.simpleicons.org/github",
  },
  {
    id: 3,
    tipo: "router",
    nome: "Router da matriz",
    descricao: "Roteador principal",
    observacao: "Sala de servidores",
    usuario: "admin",
    senha: null,
    secret: null,
    temSenha: true,
    temSecret: false,
    url: "mqtt://192.168.1.1",
    porta: 1883,
    ativo: true,
    logoUrl: null,
  },
]

let fetchMock: ReturnType<typeof createFetchMock>

beforeEach(() => {
  fetchMock = createFetchMock(({ method, url }) => {
    if (method === "GET" && url === "/api/admin/contas-servicos") return { json: contas }
    if (method === "GET" && url.startsWith("/api/admin/logs")) return { json: { itens: [] } }
    if (method === "DELETE" && url === "/api/admin/contas-servicos/1") return { json: { success: true } }
    return { status: 404, json: { error: "Rota não mockada" } }
  })
  vi.stubGlobal("fetch", fetchMock.fn)
})

describe("Contas de Serviços — listagem", () => {
  it("renderiza contas, proteção de segredos e link de nova conta", async () => {
    renderPage(<ContasServicosPage />)
    expect(await screen.findByText("Google principal")).toBeTruthy()
    expect(screen.getByText("GitHub da empresa")).toBeTruthy()
    expect(screen.getAllByText("Senha protegida").length).toBeGreaterThan(0)
    expect(screen.getByText("Secret protegido")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Nova Conta/ }).getAttribute("href")).toBe(
      "/admin/configuracoes/contas/nova"
    )
    expect(screen.getByText(/mqtt:\/\/192\.168\.1\.1 · porta 1883/)).toBeTruthy()
  })

  it("filtra contas pela busca", async () => {
    renderPage(<ContasServicosPage />)
    await screen.findByText("Google principal")
    fireEvent.change(screen.getByLabelText("Buscar contas"), { target: { value: "GitHub" } })
    expect(screen.queryByText("Google principal")).toBeNull()
    expect(screen.getByText("GitHub da empresa")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Buscar contas"), { target: { value: "1883" } })
    expect(screen.queryByText("GitHub da empresa")).toBeNull()
    expect(screen.getByText("Router da matriz")).toBeTruthy()
  })

  it("exibe equipamentos com ícone próprio e filtra por tipo", async () => {
    renderPage(<ContasServicosPage />)
    expect(await screen.findByText("Router da matriz")).toBeTruthy()
    expect(screen.getByLabelText("Logo de Router")).toBeTruthy()

    fireEvent.change(screen.getByLabelText("Filtrar por serviço ou equipamento"), {
      target: { value: "router" },
    })
    expect(screen.queryByText("Google principal")).toBeNull()
    expect(screen.getByText("Router da matriz")).toBeTruthy()
  })

  it("exclui conta após confirmação", async () => {
    renderPage(<ContasServicosPage />)
    await screen.findByText("Google principal")
    fireEvent.click(screen.getByRole("button", { name: "Excluir conta Google principal" }))
    expect(await screen.findByText(/Excluir "Google principal"/)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }))
    await waitFor(() => {
      expect(fetchMock.calls.some((c) => c.method === "DELETE" && c.url.endsWith("/1"))).toBe(true)
    })
  })
})
