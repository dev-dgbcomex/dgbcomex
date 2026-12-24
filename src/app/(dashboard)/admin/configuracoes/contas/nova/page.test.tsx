// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { createFetchMock, navMock, renderPage, toastMock } from "@/test/harness"
import NovaContaServicoPage from "./page"

let fetchMock: ReturnType<typeof createFetchMock>

beforeEach(() => {
  fetchMock = createFetchMock(({ method, url, body }) => {
    if (method === "POST" && url === "/api/admin/contas-servicos") {
      return { status: 201, json: { ...body, id: 9, temSenha: true, temSecret: false } }
    }
    return { status: 404, json: { error: "Rota não mockada" } }
  })
  vi.stubGlobal("fetch", fetchMock.fn)
})

describe("Nova Conta de Serviço", () => {
  it("renderiza formulário com serviço, credenciais, descrição e observação", () => {
    renderPage(<NovaContaServicoPage />)
    expect(screen.getByRole("heading", { name: "Nova Conta" })).toBeTruthy()
    expect(screen.getByLabelText("Serviço ou equipamento")).toBeTruthy()
    expect(screen.getByLabelText(/Nome da conta/)).toBeTruthy()
    expect(screen.getByLabelText(/Usuário \/ Email/)).toBeTruthy()
    expect(screen.getByLabelText(/^Senha/)).toBeTruthy()
    expect(screen.getByLabelText(/Secret/)).toBeTruthy()
    expect(screen.getByLabelText("Descrição")).toBeTruthy()
    expect(screen.getByLabelText("Observação")).toBeTruthy()
    expect(screen.getByText(/criptografados antes de serem salvos/)).toBeTruthy()
  })

  it("cria conta via POST e redireciona para o detalhe", async () => {
    renderPage(<NovaContaServicoPage />)
    fireEvent.change(screen.getByLabelText("Serviço ou equipamento"), { target: { value: "google" } })
    fireEvent.change(screen.getByLabelText(/Nome da conta/), { target: { value: "Google principal" } })
    fireEvent.change(screen.getByLabelText(/Usuário \/ Email/), {
      target: { value: "admin@empresa.com" },
    })
    fireEvent.change(screen.getByLabelText(/^Senha/), { target: { value: "senha123" } })
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Serviços Google" } })
    fireEvent.change(screen.getByLabelText("Observação"), { target: { value: "Titular Tiago" } })

    fireEvent.submit(screen.getByRole("button", { name: "Criar conta" }).closest("form")!)

    await waitFor(() => {
      expect(navMock.router.push).toHaveBeenCalledWith("/admin/configuracoes/contas/9")
    })
    const call = fetchMock.calls.find((c) => c.method === "POST")
    expect(call?.body).toMatchObject({
      tipo: "google",
      nome: "Google principal",
      usuario: "admin@empresa.com",
      senha: "senha123",
      descricao: "Serviços Google",
      observacao: "Titular Tiago",
    })
    expect(toastMock.success).toHaveBeenCalledWith("Conta criada")
  })

  it("cadastra equipamento como Router com endereço de acesso", async () => {
    renderPage(<NovaContaServicoPage />)
    fireEvent.change(screen.getByLabelText("Serviço ou equipamento"), {
      target: { value: "router" },
    })
    fireEvent.change(screen.getByLabelText(/Nome da conta/), {
      target: { value: "Router da matriz" },
    })
    fireEvent.change(screen.getByLabelText(/URL \/ Endereço de acesso/), {
      target: { value: "http://192.168.1.1" },
    })
    fireEvent.submit(screen.getByRole("button", { name: "Criar conta" }).closest("form")!)

    await waitFor(() => {
      expect(navMock.router.push).toHaveBeenCalledWith("/admin/configuracoes/contas/9")
    })
    const call = fetchMock.calls.find((c) => c.method === "POST")
    expect(call?.body).toMatchObject({
      tipo: "router",
      nome: "Router da matriz",
      url: "http://192.168.1.1",
    })
  })

  it.each([
    ["locaweb", "Hospedagem Locaweb", "https://central.locaweb.com.br"],
    ["ftp", "FTP do site", "ftp://ftp.empresa.com.br"],
    ["instagram", "Instagram da empresa", "https://instagram.com/empresa"],
  ])("cadastra tipo %s no cofre", async (tipo, nome, url) => {
    renderPage(<NovaContaServicoPage />)
    fireEvent.change(screen.getByLabelText("Serviço ou equipamento"), { target: { value: tipo } })
    fireEvent.change(screen.getByLabelText(/Nome da conta/), { target: { value: nome } })
    fireEvent.change(screen.getByLabelText(/URL \/ Endereço de acesso/), {
      target: { value: url },
    })
    fireEvent.submit(screen.getByRole("button", { name: "Criar conta" }).closest("form")!)

    await waitFor(() => {
      expect(navMock.router.push).toHaveBeenCalledWith("/admin/configuracoes/contas/9")
    })
    const call = fetchMock.calls.find((c) => c.method === "POST")
    expect(call?.body).toMatchObject({ tipo, nome, url })
  })

  it("exibe erro da API sem redirecionar", async () => {
    fetchMock = createFetchMock(() => ({ status: 401, json: { error: "Não autorizado" } }))
    vi.stubGlobal("fetch", fetchMock.fn)
    renderPage(<NovaContaServicoPage />)
    fireEvent.change(screen.getByLabelText(/Nome da conta/), { target: { value: "Google" } })
    fireEvent.submit(screen.getByRole("button", { name: "Criar conta" }).closest("form")!)
    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith("Não autorizado")
    })
    expect(navMock.router.push).not.toHaveBeenCalled()
  })
})
