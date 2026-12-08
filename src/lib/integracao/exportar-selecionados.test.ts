import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  colunasDaTabela,
  formatarCelula,
  gerarCsv,
  gerarMarkdown,
  gerarPdfBase64,
  montarArquivosExportacao,
  nomeArquivoExportacao,
} from "./exportar-selecionados"

const itens: Record<string, any>[] = [
  {
    nome: "TALENTU MOVEIS",
    cnpj: "00.007.940/0001-02",
    razao_social: "TALENTU S MOVEIS LTDA",
    ultimo_faturamento: "2026-10-20",
    valor_total_faturamento: 7349.19,
    produtos_ultimo_faturamento: "000019-VELUDO JAGUAR, 000015-VELUDINHO",
    email: "compras@talentu.com.br",
    telefone: "(017) 3421-8083",
    endereco: "AV FERES CURY,221",
    cidade: "VOTUPORANGA",
    uf: "SP",
    inscricao_estadual: "123.456.789",
  },
  {
    nome: "OUTRO CLIENTE",
    cnpj: "00.224.268/0001-07",
    razao_social: "OUTRO CLIENTE LTDA",
    ultimo_faturamento: null,
    valor_total_faturamento: null,
    produtos_ultimo_faturamento: null,
    email: null,
    telefone: null,
    endereco: null,
    cidade: null,
    uf: null,
    inscricao_estadual: null,
  },
]

describe("exportar-selecionados", () => {
  it("colunasDaTabela prioriza as colunas principais e respeita o limite", () => {
    const cols = colunasDaTabela(itens, 8)
    expect(cols[0]).toBe("nome")
    expect(cols[1]).toBe("cnpj")
    expect(cols[2]).toBe("ultimo_faturamento")
    expect(cols[3]).toBe("valor_total_faturamento")
    expect(cols[4]).toBe("produtos_ultimo_faturamento")
    expect(cols.length).toBeLessThanOrEqual(8)
    // ocultas nao aparecem
    expect(cols).not.toContain("id")
    expect(cols).not.toContain("razao_social")
    expect(cols).not.toContain("cnpj_cpf")
  })

  it("formatarCelula formata data, moeda e texto", () => {
    expect(formatarCelula("ultimo_faturamento", "2026-10-20")).toBe("20/10/2026")
    const moeda = formatarCelula("valor_total_faturamento", 7349.19)
    expect(moeda).toMatch(/^R\$/)
    expect(moeda).toContain("7.349,19")
    expect(formatarCelula("nome", "TALENTU MOVEIS")).toBe("TALENTU MOVEIS")
    expect(formatarCelula("email", null)).toBe("")
    expect(formatarCelula("email", "")).toBe("")
  })

  it("gerarCsv usa ponto-e-virgula com BOM", () => {
    const dados = {
      titulo: "T",
      colunas: ["nome", "cnpj"],
      itens: [{ nome: "A", cnpj: "1.234" }],
    }
    const csv = gerarCsv(dados)
    expect(csv.startsWith("\uFEFF")).toBe(true)
    expect(csv).toContain("Nome;CNPJ")
    expect(csv).toContain("A;1.234")
  })

  it("gerarMarkdown gera tabela e resumo", () => {
    const dados = {
      titulo: "Clientes",
      subtitulo: "Sub",
      colunas: ["nome", "cnpj"],
      itens: [{ nome: "A", cnpj: "1" }],
      resumo: { "Itens selecionados": 1 },
    }
    const md = gerarMarkdown(dados)
    expect(md).toContain("# Clientes")
    expect(md).toContain("_Sub_")
    expect(md).toContain("## Resumo")
    expect(md).toContain("- **Itens selecionados:** 1")
    expect(md).toContain("| Nome | CNPJ |")
    expect(md).toContain("| A | 1 |")
  })

  it("nomeArquivoExportacao normaliza e data", () => {
    expect(nomeArquivoExportacao("clientes selecionados")).toMatch(
      /^clientes-selecionados-\d{4}-\d{2}-\d{2}$/
    )
    expect(nomeArquivoExportacao("x", new Date("2026-12-08T00:00:00Z"))).toBe(
      "x-2026-12-08"
    )
  })

  it("montarArquivosExportacao retorna CSV, MD e PDF em base64", async () => {
    const dados = {
      titulo: "Clientes",
      colunas: ["nome", "cnpj"],
      itens: [{ nome: "A", cnpj: "1" }],
      resumo: { "Itens selecionados": 1 },
    }
    const arquivos = await montarArquivosExportacao(dados, "clientes-selecionados")
    expect(arquivos).toHaveLength(3)
    const nomes = arquivos.map((a) => a.nome)
    expect(nomes).toContain("clientes-selecionados.csv")
    expect(nomes).toContain("clientes-selecionados.md")
    expect(nomes).toContain("clientes-selecionados.pdf")
    const csv = arquivos.find((a) => a.nome.endsWith(".csv"))!
    expect(csv.conteudoBase64).toBeTruthy()
    const md = arquivos.find((a) => a.nome.endsWith(".md"))!
    expect(Buffer.from(md.conteudoBase64, "base64").toString("utf8")).toContain("| Nome | CNPJ |")
    const pdf = arquivos.find((a) => a.nome.endsWith(".pdf"))!
    expect(pdf.mime).toBe("application/pdf")
    // decodifica o pdf e verifica o cabecalho PDF
    const pdfBytes = Buffer.from(pdf.conteudoBase64, "base64")
    expect(pdfBytes.slice(0, 5).toString("latin1")).toBe("%PDF-")
  })
})
