// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { createFetchMock, navMock, renderPage, toastMock } from "@/test/harness"
import DetalheContaServicoPage from "./page"

const conta = {
  id: 3,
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
  criadoPorId: 7,
  criadoPorNome: "Tiago",
  atualizadoPorId: null,
  atualizadoPorNome: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  logoUrl: "https://cdn.simpleicons.org/google",
  links: [
    {
      id: 10,
      contaId: 3,
      titulo: "Drive de documentos",
      url: "https://drive.google.com/abc",
      tipo: "arquivo",
      observacao: "Contratos",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
}

let fetchMock: ReturnType<typeof createFetchMock>

beforeEach(() => {
  navMock.setParams({ id: "3" })
  fetchMock = createFetchMock(({ method, url, body }) => {
    if (method === "GET" && url === "/api/admin/contas-servicos/3") return { json: conta }
    if (method === "GET" && url.startsWith("/api/admin/logs")) return { json: { itens: [] } }
    if (method === "POST" && url === "/api/admin/contas-servicos/3/revelar") {
      if (body?.senhaAdmin === "senhaCorreta") return { json: { valor: "segredoRevelado" } }
      return { status: 401, json: { error: "Senha de administrador incorreta" } }
    }
    if (method === "POST" && url === "/api/admin/contas-servicos/3/links") {
      return { status: 201, json: { ...body, id: 11, contaId: 3 } }
    }
    if (method === "GET" && url === "/api/admin/contas-servicos/3/links") {
      return { json: conta.links }
    }
    return { status: 404, json: { error: "Rota não mockada" } }
  })
  vi.stubGlobal("fetch", fetchMock.fn)
})

describe("Detalhe da Conta de Serviço", () => {
  it("renderiza credenciais mascaradas, descrição, observação e links", async () => {
    renderPage(<DetalheContaServicoPage />)
    expect(await screen.findByRole("heading", { name: "Google principal" })).toBeTruthy()
    expect(screen.getByText("admin@empresa.com")).toBeTruthy()
    expect(screen.getAllByText("••••••••")).toHaveLength(2)
    expect(screen.getByText("Conta de serviços")).toBeTruthy()
    expect(screen.getByText("Titular Tiago")).toBeTruthy()
    expect(screen.getByText("Drive de documentos")).toBeTruthy()
    expect(screen.getByText("https://accounts.google.com")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Abrir site do serviço/ })).toBeTruthy()
    expect(screen.getByText("443")).toBeTruthy()
    expect(screen.getAllByText("Logs do Cofre").length).toBeGreaterThan(0)
  })

  it("exibe endereço MQTT sem virar link e sua porta", async () => {
    fetchMock = createFetchMock(({ method, url }) => {
      if (method === "GET" && url === "/api/admin/contas-servicos/3") {
        return { json: { ...conta, url: "mqtt://192.168.1.10", porta: 1883 } }
      }
      if (method === "GET" && url.startsWith("/api/admin/logs")) return { json: { itens: [] } }
      return { status: 404, json: { error: "Rota não mockada" } }
    })
    vi.stubGlobal("fetch", fetchMock.fn)

    renderPage(<DetalheContaServicoPage />)
    await screen.findByRole("heading", { name: "Google principal" })
    expect(screen.getByText("mqtt://192.168.1.10")).toBeTruthy()
    expect(screen.getByText("1883")).toBeTruthy()
    expect(screen.queryByRole("link", { name: /Abrir site do serviço/ })).toBeNull()
  })

  it("exige senha do administrador e exibe valor revelado somente no modal", async () => {
    renderPage(<DetalheContaServicoPage />)
    await screen.findByRole("heading", { name: "Google principal" })
    fireEvent.click(screen.getAllByRole("button", { name: "Revelar" })[0])

    expect(
      await screen.findByText("Confirmar senha para revelar senha")
    ).toBeTruthy()
    fireEvent.change(screen.getByLabelText("Sua senha de administrador"), {
      target: { value: "senhaCorreta" },
    })
    fireEvent.submit(
      screen.getByRole("button", { name: "Revelar" }).closest("form")!
    )

    expect(await screen.findByDisplayValue("segredoRevelado")).toBeTruthy()
    const call = fetchMock.calls.find((c) => c.url.endsWith("/revelar"))
    expect(call?.body).toEqual({ senhaAdmin: "senhaCorreta", campo: "senha" })

    fireEvent.click(screen.getByRole("button", { name: "Fechar e apagar" }))
    await waitFor(() => {
      expect(screen.queryByDisplayValue("segredoRevelado")).toBeNull()
    })
  })

  it("exibe erro quando a senha do administrador está incorreta", async () => {
    renderPage(<DetalheContaServicoPage />)
    await screen.findByRole("heading", { name: "Google principal" })
    fireEvent.click(screen.getAllByRole("button", { name: "Revelar" })[0])
    fireEvent.change(screen.getByLabelText("Sua senha de administrador"), {
      target: { value: "errada" },
    })
    fireEvent.submit(screen.getByRole("button", { name: "Revelar" }).closest("form")!)
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Senha de administrador incorreta"
    )
  })

  it("abre edição e salva alterações sem reenviar senha em branco", async () => {
    fetchMock = createFetchMock(({ method, url, body }) => {
      if (method === "GET" && url === "/api/admin/contas-servicos/3") return { json: conta }
      if (method === "GET" && url.startsWith("/api/admin/logs")) return { json: { itens: [] } }
      if (method === "PUT" && url === "/api/admin/contas-servicos/3") {
        return { json: { ...conta, ...body } }
      }
      return { status: 404, json: { error: "Rota não mockada" } }
    })
    vi.stubGlobal("fetch", fetchMock.fn)

    renderPage(<DetalheContaServicoPage />)
    await screen.findByRole("heading", { name: "Google principal" })
    fireEvent.click(screen.getByRole("button", { name: "Editar" }))
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Novo texto" } })
    fireEvent.change(screen.getByLabelText("Porta"), { target: { value: "8443" } })
    fireEvent.submit(screen.getByRole("button", { name: "Salvar alterações" }).closest("form")!)

    await waitFor(() => {
      expect(toastMock.success).toHaveBeenCalledWith("Conta atualizada")
    })
    const call = fetchMock.calls.find((c) => c.method === "PUT")
    expect(call?.body).toMatchObject({ descricao: "Novo texto", porta: 8443 })
    expect(call?.body).not.toHaveProperty("senha")
    expect(call?.body).not.toHaveProperty("secret")
  })

  it("adiciona link à conta", async () => {
    renderPage(<DetalheContaServicoPage />)
    await screen.findByRole("heading", { name: "Google principal" })
    fireEvent.click(screen.getByRole("button", { name: "Adicionar link" }))
    fireEvent.change(screen.getByLabelText(/Título/), { target: { value: "Repositório" } })
    fireEvent.change(screen.getByLabelText(/URL/), {
      target: { value: "https://github.com/empresa/repo" },
    })
    fireEvent.submit(screen.getByRole("button", { name: "Adicionar" }).closest("form")!)
    await waitFor(() => {
      expect(toastMock.success).toHaveBeenCalledWith("Link adicionado")
    })
    expect(
      fetchMock.calls.some(
        (c) => c.method === "POST" && c.url === "/api/admin/contas-servicos/3/links"
      )
    ).toBe(true)
  })
})
