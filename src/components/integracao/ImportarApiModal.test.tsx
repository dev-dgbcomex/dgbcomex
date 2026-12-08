// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { createFetchMock, renderPage } from "@/test/harness"
import ImportarApiModal from "./ImportarApiModal"

const INTEGRACOES = [
  {
    id: 1,
    nome: "Faturamento do Dia",
    baseUrl: "http://erp/faturamento/{data}",
    telas: ["bi"],
    ativo: true,
    mapping: {},
  },
  {
    id: 2,
    nome: "Contas Pagas",
    baseUrl: "http://erp/contas-pagas/{data}",
    telas: ["bi"],
    ativo: true,
    mapping: {},
  },
]

function mockListar(extra: Record<string, unknown>[] = []) {
  return createFetchMock(({ url }) => {
    if (url.startsWith("/api/integracao/listar")) {
      return { json: [...INTEGRACOES, ...extra] }
    }
    if (url.includes("/testar")) {
      return {
        json: {
          success: true,
          status: 200,
          responseBody: { itens: [{ pedido: "P1", valor: 10 }] },
        },
      }
    }
    return { status: 404, json: { error: `Rota não mockada: ${url}` } }
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("ImportarApiModal", () => {
  it("lista as integrações da tela e marca a que está em uso", async () => {
    const { fn } = mockListar()
    vi.stubGlobal("fetch", fn)

    renderPage(
      <ImportarApiModal
        tela="bi"
        existingRecords={[]}
        integracaoInicial={2}
        onClose={() => {}}
      />
    )

    expect(await screen.findByRole("button", { name: /Faturamento do Dia/ })).toBeInTheDocument()
    const emUso = screen.getByRole("button", { name: /Contas Pagas/ })
    expect(emUso).toHaveTextContent("(em uso)")
  })

  it("não lista integração de outra tela", async () => {
    const { fn } = mockListar([
      { id: 3, nome: "api-microdata-wms-pedidos", baseUrl: "http://erp/wms/pedidos", telas: ["wms"], ativo: true },
    ])
    vi.stubGlobal("fetch", fn)

    renderPage(<ImportarApiModal tela="bi" existingRecords={[]} onClose={() => {}} />)

    expect(await screen.findByRole("button", { name: /Faturamento do Dia/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /api-microdata-wms-pedidos/ })).not.toBeInTheDocument()
  })

  it("executa o endpoint escolhido e mostra os itens", async () => {
    const { fn, calls } = mockListar()
    vi.stubGlobal("fetch", fn)

    renderPage(
      <ImportarApiModal
        tela="bi"
        existingRecords={[]}
        integracaoInicial={2}
        onClose={() => {}}
      />
    )

    fireEvent.click(await screen.findByRole("button", { name: "Executar" }))

    await waitFor(() => {
      expect(calls.some((c) => c.url === "/api/admin/integracoes/2/testar")).toBe(true)
    })
    expect(await screen.findByText("P1")).toBeInTheDocument()
  })

  it("no modo da tela entrega a integração escolhida ao callback", async () => {
    const { fn } = mockListar()
    vi.stubGlobal("fetch", fn)
    const aoImportar = vi.fn()

    renderPage(
      <ImportarApiModal
        tela="bi"
        existingRecords={[]}
        integracaoInicial={1}
        aoImportar={aoImportar}
        onClose={() => {}}
      />
    )

    fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
    await screen.findByText("P1")

    fireEvent.click(screen.getByRole("button", { name: /^Importar/ }))
    // Confirmação antes de gravar: mostra o que entra e só executa no segundo clique
    fireEvent.click(await screen.findByRole("button", { name: /Confirmar importação/ }))

    await waitFor(() => expect(aoImportar).toHaveBeenCalled())
    const contexto = aoImportar.mock.calls[0][0]
    expect(contexto.integracao.id).toBe(1)
    expect(contexto.itens).toHaveLength(1)
    expect(contexto.itens[0].pedido).toBe("P1")
  })

  it("no modo da tela aceita resposta sem lista", async () => {
    const { fn } = createFetchMock(({ url }) => {
      if (url.startsWith("/api/integracao/listar")) return { json: INTEGRACOES }
      if (url.includes("/testar")) {
        return { json: { success: true, status: 200, responseBody: { Valor: 42 } } }
      }
      return { status: 404, json: {} }
    })
    vi.stubGlobal("fetch", fn)
    const aoImportar = vi.fn()

    renderPage(
      <ImportarApiModal
        tela="bi"
        existingRecords={[]}
        integracaoInicial={1}
        aoImportar={aoImportar}
        onClose={() => {}}
      />
    )

    fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
    await screen.findByText(/42/)

    fireEvent.click(screen.getByRole("button", { name: /^Importar/ }))
    await waitFor(() => expect(aoImportar).toHaveBeenCalled())
    expect(aoImportar.mock.calls[0][0].corpo).toEqual({ Valor: 42 })
  })

  it("sem callback de tela só oferece item selecionado", async () => {
    const { fn } = mockListar()
    vi.stubGlobal("fetch", fn)

    renderPage(<ImportarApiModal tela="bi" existingRecords={[]} onClose={() => {}} />)

    fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
    await screen.findByText("P1")

    // Sem chave única configurada, o item fica sem seleção: o importador padrão
    // descarta o que não tem o campo.
    expect(screen.getByRole("button", { name: /^Importar/ })).toBeDisabled()
  })

  describe("importação de clientes (api-microdata)", () => {
    const INTEGRACAO_CLIENTES = {
      id: 9,
      nome: "Clientes",
      baseUrl: "http://erp/crm/clientes",
      telas: ["clientes"],
      ativo: true,
      mapping: {},
    }

    function mesesAtras(meses: number): string {
      const d = new Date()
      d.setMonth(d.getMonth() - meses)
      const iso = d.toISOString().slice(0, 10)
      return `${iso} 00:00:00`
    }

    const CLIENTES = [
      {
        id: "00.007.940/0001-02",
        codigo_cliente: "00.007.940/0001-02",
        nome: "TALENTU S MOVEIS LTDA",
        razao_social: "TALENTU S MOVEIS LTDA",
        cnpj: "00.007.940/0001-02",
        cnpj_cpf: "00.007.940/0001-02",
        ultimo_faturamento: "2025-01-23 00:00:00",
        valor_total_faturamento: 7349.19,
        produtos_ultimo_faturamento: "000019-VELUDO JAGUAR, 000015-VELUDINHO",
      },
      {
        id: "11.111.111/0001-11",
        codigo_cliente: "11.111.111/0001-11",
        nome: "CLIENTE RECENTE",
        cnpj: "11.111.111/0001-11",
        ultimo_faturamento: mesesAtras(1),
        valor_total_faturamento: 100,
        produtos_ultimo_faturamento: "000014-VELUDO CONFORT",
      },
      {
        id: "22.222.222/0001-22",
        codigo_cliente: "22.222.222/0001-22",
        nome: "CLIENTE INATIVO 4M",
        cnpj: "22.222.222/0001-22",
        ultimo_faturamento: mesesAtras(4),
        valor_total_faturamento: 200,
        produtos_ultimo_faturamento: "000015-VELUDINHO",
      },
      {
        id: "33.333.333/0001-33",
        codigo_cliente: "33.333.333/0001-33",
        nome: "CLIENTE INATIVO 30M",
        cnpj: "33.333.333/0001-33",
        ultimo_faturamento: mesesAtras(30),
        valor_total_faturamento: 300,
        produtos_ultimo_faturamento: "000010-VELUDO ANIMALE",
      },
      {
        id: "44.444.444/0001-44",
        codigo_cliente: "44.444.444/0001-44",
        nome: "CLIENTE SEM FATURAMENTO",
        cnpj: "44.444.444/0001-44",
        ultimo_faturamento: null,
        valor_total_faturamento: null,
        produtos_ultimo_faturamento: null,
      },
    ]

    function mockClientes(extras: { url: string; method?: string; json: unknown }[] = []) {
      return createFetchMock(({ url, method }) => {
        if (url.startsWith("/api/integracao/listar")) {
          return { json: [INTEGRACAO_CLIENTES] }
        }
        if (url.includes("/testar")) {
          return {
            json: { success: true, status: 200, responseBody: { itens: CLIENTES } },
          }
        }
        const extra = extras.find((e) => e.url === url && (!e.method || e.method === method))
        if (extra) return { json: extra.json }
        return { status: 404, json: { error: `Rota não mockada: ${url}` } }
      })
    }

    async function abrirModal(existingRecords: Record<string, unknown>[] = []) {
      const mock = mockClientes()
      vi.stubGlobal("fetch", mock.fn)
      const view = renderPage(
        <ImportarApiModal
          tela="clientes"
          existingRecords={existingRecords as never}
          existingKey="cnpj"
          integracaoInicial={9}
          onClose={() => {}}
        />
      )
      fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
      await screen.findByText("TALENTU S MOVEIS LTDA")
      return view
    }

    /** Nomes na ordem em que aparecem na tabela (coluna 1, depois do checkbox). */
    function nomesNaTabela(): string[] {
      return Array.from(document.querySelectorAll("tbody tr")).map(
        (tr) => tr.children[1]?.textContent ?? ""
      )
    }

    it("mostra Nome, CNPJ, Últ. Faturamento, Valor e Produtos como primeiras colunas", async () => {
      await abrirModal()

      const cabecalhos = screen.getAllByRole("columnheader").map((th) => th.textContent)
      expect(cabecalhos.slice(1, 6)).toEqual([
        "Nome",
        "CNPJ",
        "Últ. Faturamento",
        "Valor Últ. Fat.",
        "Produtos (últ. fat.)",
      ])
      expect(cabecalhos).not.toContain("id")
      expect(cabecalhos).not.toContain("codigo_cliente")
      // razão social/CNPJ duplicados não entram, para sobrar espaço para contato e endereço
      expect(cabecalhos).not.toContain("razao_social")
      expect(cabecalhos).not.toContain("cnpj_cpf")
    })

    it("formata a data como dd/mm/aaaa e o valor como moeda", async () => {
      await abrirModal()

      expect(screen.getByText("23/01/2025")).toBeInTheDocument()
      expect(screen.getByText(/R\$\s?7\.349,19/)).toBeInTheDocument()
      expect(screen.getByText("000019-VELUDO JAGUAR, 000015-VELUDINHO")).toBeInTheDocument()
    })

    it("filtra por inatividade mostrando só quem foi faturado na faixa", async () => {
      await abrirModal()

      fireEvent.click(screen.getByRole("button", { name: "+3 MESES" }))

      expect(screen.getByText("CLIENTE INATIVO 4M")).toBeInTheDocument()
      expect(screen.queryByText("CLIENTE RECENTE")).not.toBeInTheDocument()
      expect(screen.queryByText("CLIENTE INATIVO 30M")).not.toBeInTheDocument()
      // sem faturamento não entra em nenhuma faixa
      expect(screen.queryByText("CLIENTE SEM FATURAMENTO")).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole("button", { name: "Limpar" }))
      expect(screen.getByText("CLIENTE RECENTE")).toBeInTheDocument()
      expect(screen.getByText("CLIENTE SEM FATURAMENTO")).toBeInTheDocument()
    })

    it("joga os clientes sem faturamento para o fim da lista", async () => {
      await abrirModal()

      const nomes = nomesNaTabela()
      expect(nomes[nomes.length - 1]).toBe("CLIENTE SEM FATURAMENTO")
      // entre os faturados, o mais recente primeiro
      expect(nomes[0]).toBe("CLIENTE RECENTE")
    })

    it("confirma a importação mostrando os clientes selecionados", async () => {
      const mock = mockClientes([
        { url: "/api/integracao/importar", method: "POST", json: { importados: 1 } },
      ])
      vi.stubGlobal("fetch", mock.fn)

      renderPage(
        <ImportarApiModal
          tela="clientes"
          existingRecords={[]}
          existingKey="cnpj"
          integracaoInicial={9}
          selecaoPadrao="nenhum"
          onClose={() => {}}
        />
      )
      fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
      await screen.findByText("TALENTU S MOVEIS LTDA")

      // Nada marcado por padrão: o Importar fica desabilitado
      expect(screen.getByRole("button", { name: /^Importar/ })).toBeDisabled()

      fireEvent.click(screen.getByRole("button", { name: "+3 MESES" }))
      fireEvent.click(screen.getByRole("button", { name: /^Importar/ }))

      expect(await screen.findByText(/Confirmar importação de 1 item/)).toBeInTheDocument()
      expect(screen.getByText("CLIENTE INATIVO 4M")).toBeInTheDocument()
      expect(screen.queryByText("CLIENTE RECENTE")).not.toBeInTheDocument()

      // Voltar não importa nada
      fireEvent.click(screen.getByRole("button", { name: "Voltar" }))
      expect(mock.calls.some((c) => c.url === "/api/integracao/importar")).toBe(false)

      fireEvent.click(screen.getByRole("button", { name: /^Importar/ }))
      fireEvent.click(await screen.findByRole("button", { name: /Confirmar importação \(1\)/ }))

      await waitFor(() => {
        const post = mock.calls.find((c) => c.url === "/api/integracao/importar")
        expect(post).toBeTruthy()
        expect(post!.body.items).toHaveLength(1)
        expect(post!.body.items[0].nome).toBe("CLIENTE INATIVO 4M")
      })
    })

    it("seleciona tudo em todas as páginas e limpa a seleção de todas", async () => {
      const muitos = Array.from({ length: 60 }, (_, i) => ({
        id: `cli-${i}`,
        nome: `CLIENTE ${String(i + 1).padStart(3, "0")}`,
        cnpj: `${String(i + 1).padStart(2, "0")}.000.000/0001-00`,
        ultimo_faturamento: mesesAtras(1),
        valor_total_faturamento: 10,
        produtos_ultimo_faturamento: "000019-VELUDO JAGUAR",
      }))
      const mock = createFetchMock(({ url }) => {
        if (url.startsWith("/api/integracao/listar")) return { json: [INTEGRACAO_CLIENTES] }
        if (url.includes("/testar")) {
          return { json: { success: true, status: 200, responseBody: { itens: muitos } } }
        }
        return { status: 404, json: {} }
      })
      vi.stubGlobal("fetch", mock.fn)

      renderPage(
        <ImportarApiModal
          tela="clientes"
          existingRecords={[]}
          existingKey="cnpj"
          integracaoInicial={9}
          selecaoPadrao="nenhum"
          onClose={() => {}}
        />
      )
      fireEvent.click(await screen.findByRole("button", { name: "Executar" }))
      await screen.findByText("CLIENTE 001")

      expect(screen.getByText(/Página 1 de 2/)).toBeInTheDocument()

      // "Selecionar tudo" é a lista inteira (as 2 páginas), não só a visível
      fireEvent.click(screen.getByRole("button", { name: /Selecionar tudo \(60\)/ }))
      expect(screen.getByText(/60 selecionados/)).toBeInTheDocument()

      fireEvent.click(screen.getByRole("button", { name: "Próxima" }))
      const checkboxPagina2 = screen
        .getByText("CLIENTE 060")
        .closest("tr")!
        .querySelector("input[type=checkbox]") as HTMLInputElement
      expect(checkboxPagina2.checked).toBe(true)

      // "Limpar seleção" desmarca também o que está em outra página
      fireEvent.click(screen.getByRole("button", { name: "Limpar seleção" }))
      expect(screen.getByText(/0 selecionados/)).toBeInTheDocument()
      expect(checkboxPagina2.checked).toBe(false)
    })

    it("marca como duplicado o cliente que já existe pelo CNPJ", async () => {
      await abrirModal([
        { id: 1, nome: "TALENTU S MOVEIS LTDA", cnpj: "00.007.940/0001-02" },
      ])

      const linhaTalendu = screen.getByText("TALENTU S MOVEIS LTDA").closest("tr")!
      const checkbox = linhaTalendu.querySelector("input[type=checkbox]") as HTMLInputElement
      expect(checkbox).toBeDisabled()
      expect(checkbox.title).toBe("Duplicado")

      const linhaRecente = screen.getByText("CLIENTE RECENTE").closest("tr")!
      const checkboxRecente = linhaRecente.querySelector("input[type=checkbox]") as HTMLInputElement
      expect(checkboxRecente).not.toBeDisabled()
    })
  })
})
