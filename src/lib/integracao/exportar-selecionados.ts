/**
 * Exportação da lista selecionada no importador via API (CSV, Markdown e PDF).
 *
 * As colunas, os rótulos e a formatação são os **mesmos** da tabela do modal —
 * o que aparece na tela é o que sai no arquivo.
 */

/** Colunas que sempre vêm primeiro (quando existem no payload). */
export const COLUNAS_PRIORIDADE = [
  "nome",
  "cnpj",
  "ultimo_faturamento",
  "valor_total_faturamento",
  "produtos_ultimo_faturamento",
]

/** Rótulos amigáveis das colunas. */
export const ROTULOS_COLUNAS: Record<string, string> = {
  nome: "Nome",
  razao_social: "Razão Social",
  cnpj: "CNPJ",
  cnpj_cpf: "CNPJ/CPF",
  ultimo_faturamento: "Últ. Faturamento",
  valor_total_faturamento: "Valor Últ. Fat.",
  produtos_ultimo_faturamento: "Produtos (últ. fat.)",
}

/** Colunas que nunca aparecem na tabela (técnicas ou repetidas). */
export const COLUNAS_OCULTAS = new Set([
  "id",
  "codigo_cliente",
  // repetem nome/cnpj; ficam só no payload (o campo alimenta razaoSocial na importação)
  "razao_social",
  "cnpj_cpf",
])

/** Data (ISO/SQL) como dd/mm/aaaa e valores em moeda BRL; resto como texto. */
export function formatarCelula(coluna: string, valor: unknown): string {
  if (valor == null || valor === "") return ""
  if (coluna === "ultimo_faturamento") {
    const d = new Date(String(valor))
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("pt-BR", { timeZone: "UTC" })
    }
    return String(valor)
  }
  if (coluna === "valor_total_faturamento") {
    const n = typeof valor === "number" ? valor : Number(String(valor).replace(",", "."))
    if (!isNaN(n)) {
      return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    }
    return String(valor)
  }
  if (typeof valor === "object") return JSON.stringify(valor)
  return String(valor)
}

/** Colunas exibidas (prioritárias primeiro, sem as ocultas), com limite opcional. */
export function colunasDaTabela(itens: Record<string, any>[], limite = 8): string[] {
  if (itens.length === 0) return []
  const todas = Object.keys(itens[0])
  const prioridadePresentes = COLUNAS_PRIORIDADE.filter((c) => todas.includes(c))
  const restantes = todas.filter(
    (c) => !COLUNAS_OCULTAS.has(c) && !prioridadePresentes.includes(c)
  )
  return [...prioridadePresentes, ...restantes].slice(0, limite)
}

export interface DadosExportacao {
  titulo: string
  subtitulo?: string
  colunas: string[]
  itens: Record<string, any>[]
  resumo?: Record<string, string | number>
  /** Quando definido, gera também o "Resumo" no arquivo. */
  rodape?: string
}

function linhasTabela(dados: DadosExportacao): string[][] {
  return dados.itens.map((item) =>
    dados.colunas.map((coluna) => formatarCelula(coluna, item[coluna]))
  )
}

function cabecalhos(dados: DadosExportacao): string[] {
  return dados.colunas.map((coluna) => ROTULOS_COLUNAS[coluna] ?? coluna)
}

/** Nome-base do arquivo: `clientes-selecionados-2026-12-08`. */
export function nomeArquivoExportacao(prefixo: string, quando: Date = new Date()): string {
  const data = quando.toISOString().slice(0, 10)
  const base = (prefixo || "selecionados")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
  return `${base || "selecionados"}-${data}`
}

/** CSV com `;` (padrão do Excel em pt-BR) e BOM para os acentos. */
export function gerarCsv(dados: DadosExportacao): string {
  const escapar = (valor: string) =>
    /[;"\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor

  const linhas = [
    cabecalhos(dados).map(escapar).join(";"),
    ...linhasTabela(dados).map((linha) => linha.map(escapar).join(";")),
  ]
  return "\uFEFF" + linhas.join("\r\n")
}

/** Markdown com título, resumo em bullets e tabela. */
export function gerarMarkdown(dados: DadosExportacao): string {
  const sanitizar = (valor: string) => valor.replace(/\r?\n/g, " ").replace(/\|/g, "\\|")
  const partes: string[] = [`# ${dados.titulo}`, ""]

  if (dados.subtitulo) partes.push(`_${dados.subtitulo}_`, "")

  if (dados.resumo && Object.keys(dados.resumo).length > 0) {
    partes.push("## Resumo", "")
    for (const [rotulo, valor] of Object.entries(dados.resumo)) {
      partes.push(`- **${rotulo}:** ${valor}`)
    }
    partes.push("")
  }

  partes.push("## Clientes", "")
  partes.push(`| ${cabecalhos(dados).map(sanitizar).join(" | ")} |`)
  partes.push(`| ${dados.colunas.map(() => "---").join(" | ")} |`)
  for (const linha of linhasTabela(dados)) {
    partes.push(`| ${linha.map(sanitizar).join(" | ")} |`)
  }
  partes.push("")
  partes.push(`_${dados.rodape ?? `Exportado em ${new Date().toLocaleString("pt-BR")}`}_`)
  return partes.join("\n")
}

/** PDF em paisagem com cabeçalho, resumo e tabela. Retorna o base64 (sem data URI). */
export async function gerarPdfBase64(dados: DadosExportacao): Promise<string> {
  const { default: jsPDF } = await import("jspdf")
  await import("jspdf-autotable")

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const marginX = 14

  doc.setFillColor(7, 63, 184)
  doc.rect(0, 0, pageW, 20, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold").setFontSize(12)
  doc.text(dados.titulo, marginX, 12)

  doc.setTextColor(0, 0, 0)
  let y = 28
  doc.setFont("helvetica", "normal").setFontSize(9)
  const subtitulo = dados.subtitulo ?? `Exportado em ${new Date().toLocaleString("pt-BR")}`
  doc.text(subtitulo, marginX, y)
  y += 6

  if (dados.resumo && Object.keys(dados.resumo).length > 0) {
    doc.setFontSize(8)
    for (const [rotulo, valor] of Object.entries(dados.resumo)) {
      doc.text(`${rotulo}: ${valor}`, marginX, y)
      y += 4.5
    }
    y += 2
  }

  ;(doc as any).autoTable({
    head: [cabecalhos(dados)],
    body: linhasTabela(dados),
    startY: y,
    margin: { left: marginX, right: marginX },
    styles: { fontSize: 7, cellPadding: 1.6, overflow: "linebreak", textColor: [0, 0, 0] },
    headStyles: { fillColor: [7, 63, 184], textColor: 255, fontStyle: "bold", fontSize: 7 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  })

  const totalPaginas = doc.getNumberOfPages()
  for (let pagina = 1; pagina <= totalPaginas; pagina++) {
    doc.setPage(pagina)
    doc.setFontSize(6).setFont("helvetica", "normal").setTextColor(80, 80, 80)
    doc.text(
      dados.rodape ?? "DGBCOMEX — Relatório gerado automaticamente",
      marginX,
      pageH - 6
    )
    doc.text(`Página ${pagina} de ${totalPaginas}`, pageW - marginX, pageH - 6, {
      align: "right",
    })
  }

  // datauristring: "data:application/pdf;filename=generated.pdf;base64,JVBERi0..."
  const dataUri = doc.output("datauristring")
  const separador = dataUri.indexOf(",")
  return separador >= 0 ? dataUri.slice(separador + 1) : dataUri
}

export type FormatoExportacao = "csv" | "md" | "pdf"

/** Corpo do e-mail (HTML) com o resumo e as primeiras linhas da seleção. */
export function gerarHtmlEmail(dados: DadosExportacao, limiteLinhas = 30): string {
  const escapar = (valor: string) =>
    valor
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")

  const resumoHtml =
    dados.resumo && Object.keys(dados.resumo).length > 0
      ? `<ul>${Object.entries(dados.resumo)
          .map(([rotulo, valor]) => `<li><strong>${escapar(rotulo)}:</strong> ${escapar(String(valor))}</li>`)
          .join("")}</ul>`
      : ""

  const linhas = dados.itens.slice(0, limiteLinhas)
  const tabela = `
    <table cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px">
      <thead>
        <tr style="background:#f1f5f9">
          ${cabecalhos(dados).map((h) => `<th align="left" style="border-bottom:2px solid #e2e8f0">${escapar(h)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${linhas
          .map(
            (item) =>
              `<tr>${dados.colunas
                .map(
                  (coluna) =>
                    `<td style="border-bottom:1px solid #e2e8f0">${escapar(formatarCelula(coluna, item[coluna]))}</td>`
                )
                .join("")}</tr>`
          )
          .join("")}
      </tbody>
    </table>`
  const resto =
    dados.itens.length > linhas.length
      ? `<p style="font-family:Arial,sans-serif;font-size:12px;color:#64748b">Mostrando ${linhas.length} de ${dados.itens.length} — a lista completa está nos anexos.</p>`
      : ""

  return `<div style="font-family:Arial,sans-serif;font-size:13px;color:#0f172a">
    <h2 style="margin:0 0 4px">${escapar(dados.titulo)}</h2>
    <p style="color:#64748b;margin:0 0 12px">${escapar(dados.subtitulo ?? "")}</p>
    ${resumoHtml}
    ${tabela}
    ${resto}
    <p style="color:#94a3b8;font-size:11px;margin-top:16px">${escapar(
      dados.rodape ?? "DGBCOMEX — Relatório gerado automaticamente"
    )}</p>
  </div>`
}

/** Baixa um arquivo de texto (CSV/MD) no navegador. */
export function baixarTexto(nome: string, conteudo: string, formato: "csv" | "md") {
  const mime = formato === "csv" ? "text/csv;charset=utf-8;" : "text/markdown;charset=utf-8;"
  const blob = new Blob([conteudo], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${nome}.${formato}`
  link.click()
  URL.revokeObjectURL(url)
}

/** Baixa o PDF a partir do base64 gerado por `gerarPdfBase64`. */
export function baixarPdf(nome: string, base64: string) {
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  const blob = new Blob([bytes], { type: "application/pdf" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${nome}.pdf`
  link.click()
  URL.revokeObjectURL(url)
}

export interface ArquivoExportado {
  nome: string
  mime: string
  conteudoBase64: string
}

function paraBase64(conteudo: string): string {
  const bytes = new TextEncoder().encode(conteudo)
  let binario = ""
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario)
}

/** Os três arquivos (CSV, MD e PDF) prontos para anexar no e-mail. */
export async function montarArquivosExportacao(
  dados: DadosExportacao,
  nomeBase: string
): Promise<ArquivoExportado[]> {
  return [
    {
      nome: `${nomeBase}.csv`,
      mime: "text/csv",
      conteudoBase64: paraBase64(gerarCsv(dados)),
    },
    {
      nome: `${nomeBase}.md`,
      mime: "text/markdown",
      conteudoBase64: paraBase64(gerarMarkdown(dados)),
    },
    {
      nome: `${nomeBase}.pdf`,
      mime: "application/pdf",
      conteudoBase64: await gerarPdfBase64(dados),
    },
  ]
}
