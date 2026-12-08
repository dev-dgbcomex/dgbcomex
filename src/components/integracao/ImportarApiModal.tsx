"use client"

import { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2, Globe, Download, X, Check, Database, Search } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import {
  colunasDaTabela,
  gerarCsv,
  gerarMarkdown,
  gerarPdfBase64,
  gerarHtmlEmail,
  montarArquivosExportacao,
  baixarTexto,
  baixarPdf,
  nomeArquivoExportacao,
  type DadosExportacao,
} from "@/lib/integracao/exportar-selecionados"

interface MappingConfig {
  fields?: Record<string, string>
  uniqueKey?: string
}

export interface Integracao {
  id: number
  nome: string
  baseUrl: string
  mapping?: MappingConfig
  telas?: string[]
  ativo?: boolean
}

/** O que a tela recebe quando a importação é feita por ela (e não por uma tabela local). */
export interface ContextoImportarApi {
  integracao: Integracao
  itens: Record<string, any>[]
  corpo: unknown
}

interface ImportarApiModalProps {
  tela: string
  existingRecords: Record<string, any>[]
  existingKey?: string
  onImportado?: () => void
  onClose: () => void
  extraImportParams?: Record<string, any>
  buscarExistentes?: () => Promise<Record<string, any>[]>
  /** Integração que a tela está usando: vem pré-selecionada na lista. */
  integracaoInicial?: number | null
  /**
   * Quando informado, o modal não importa numa tabela: ele entrega a integração
   * escolhida e a resposta para a tela tratar (é o caso do BI e do WMS, que não
   * têm tabela própria — a "importação" delas é a carga do ERP).
   */
  aoImportar?: (contexto: ContextoImportarApi) => Promise<void> | void
  rotuloImportar?: string
  /**
   * Seleção inicial depois de carregar a lista: `todos` (só os que ainda não
   * existem) ou `nenhum`. A importação de clientes usa `nenhum`: quem escolhe o
   * que vai entrar é o filtro de inatividade ou a marcação manual.
   */
  selecaoPadrao?: "todos" | "nenhum"
}

/** A API pode devolver a lista em `items`, `itens` ou `data` — ou ser a própria lista. */
function extrairItens(corpo: unknown): Record<string, any>[] {
  if (Array.isArray(corpo)) return corpo as Record<string, any>[]
  if (!corpo || typeof corpo !== "object") return []
  const registro = corpo as Record<string, any>
  const candidatos = [registro.items, registro.itens, registro.data]
  for (const candidato of candidatos) {
    if (Array.isArray(candidato)) return candidato as Record<string, any>[]
  }
  return []
}

/** Milissegundos da data de faturamento; `null` quando o item não tem (ou é inválida). */
function tempoFaturamento(item: Record<string, any>): number | null {
  const valor = item?.ultimo_faturamento
  if (valor == null || String(valor).trim() === "") return null
  const tempo = new Date(String(valor)).getTime()
  return Number.isNaN(tempo) ? null : tempo
}

/** Payload da importação de clientes (traz `ultimo_faturamento`). */
export function temFaturamento(itens: Record<string, any>[]): boolean {
  return itens.length > 0 && Object.prototype.hasOwnProperty.call(itens[0], "ultimo_faturamento")
}

/**
 * Clientes com faturamento primeiro (mais recente → mais antigo) e os **sem
 * faturamento sempre no fim**, independente de filtro. A ordenação é estável:
 * dentro de cada grupo a ordem que veio da API é mantida.
 */
export function ordenarPorFaturamento(
  itens: Record<string, any>[]
): Record<string, any>[] {
  return [...itens].sort((a, b) => {
    const ta = tempoFaturamento(a)
    const tb = tempoFaturamento(b)
    if (ta === null && tb === null) return 0
    if (ta === null) return 1
    if (tb === null) return -1
    return tb - ta
  })
}

/** Primeiro dia do mês `meses` atrás em milissegundos (mês fechado: 08/12 − 3 = 01/09). */
function inicioDoMesAtras(base: Date, meses: number): number {
  return new Date(base.getFullYear(), base.getMonth() - meses, 1).getTime()
}

/**
 * O cliente foi faturado dentro da faixa de inatividade?
 *
 * - `+3`, `+6`, `+12`: última nota entre X e 2X meses atrás (ex.: +3 = 3 a 6 meses).
 * - `+24`: última nota há **mais de** 24 meses.
 * - Cliente **sem** faturamento nunca entra na faixa.
 */
export function dentroDaFaixaInatividade(
  item: Record<string, any>,
  meses: number,
  hoje: Date = new Date()
): boolean {
  const tempo = tempoFaturamento(item)
  if (tempo === null) return false
  const corteAtual = inicioDoMesAtras(hoje, meses)
  if (meses >= 24) return tempo < corteAtual
  const corteProximo = inicioDoMesAtras(hoje, meses * 2)
  return tempo < corteAtual && tempo >= corteProximo
}


export default function ImportarApiModal({
  tela,
  existingRecords,
  existingKey = "idIntegracao",
  onImportado,
  onClose,
  extraImportParams,
  buscarExistentes,
  integracaoInicial = null,
  aoImportar,
  rotuloImportar,
  selecaoPadrao = "todos",
}: ImportarApiModalProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [items, setItems] = useState<Record<string, any>[]>([])
  const [corpo, setCorpo] = useState<unknown>(null)
  const [loadingData, setLoadingData] = useState(false)
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const [existingSet, setExistingSet] = useState<Set<string>>(new Set())
  const [existingRecordsCarregados, setExistingRecordsCarregados] = useState<Record<string, any>[]>(
    []
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [filtroInatividade, setFiltroInatividade] = useState<"3" | "6" | "12" | "24" | null>(null)
  const [pagina, setPagina] = useState(1)
  /** Passo de confirmação: mostra o que vai ser importado antes de gravar. */
  const [confirmando, setConfirmando] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [enviandoEmail, setEnviandoEmail] = useState(false)

  useEffect(() => {
    if (!buscarExistentes) return
    let ativo = true
    buscarExistentes()
      .then((recs) => {
        if (ativo) setExistingRecordsCarregados(recs || [])
      })
      .catch(() => {
        if (ativo) setExistingRecordsCarregados([])
      })
    return () => {
      ativo = false
    } // eslint-disable-line react-hooks/exhaustive-deps
  }, [])

  const {
    data: integracoes,
    isLoading: loadingInt,
    isError: integracoesError,
  } = useQuery<Integracao[]>({
    queryKey: ["integracoes-tela", tela],
    queryFn: async () => {
      const res = await fetch(`/api/integracao/listar?tela=${encodeURIComponent(tela)}`)
      if (!res.ok) throw new Error("Erro ao carregar integrações")
      const corpo = await res.json()
      const todas = (Array.isArray(corpo) ? corpo : (corpo?.integracoes ?? [])) as Integracao[]
      // A rota já filtra pela tela; o filtro aqui só protege quando a integração
      // traz as telas dela (sem o campo, é a lista que a rota devolveu).
      return todas.filter((i) => i.ativo !== false && (!i.telas || i.telas.includes(tela)))
    },
    enabled: true,
  })

  // A integração em uso pela tela vem pronta: é a que o card do BI e o proxy do WMS
  // usam. Sem ela, cai na primeira da lista.
  useEffect(() => {
    if (!integracoes || integracoes.length === 0) return
    if (selectedId !== null && integracoes.some((i) => i.id === selectedId)) return
    if (integracaoInicial && integracoes.some((i) => i.id === integracaoInicial)) {
      setSelectedId(integracaoInicial)
      return
    }
    setSelectedId(integracoes[0].id)
  }, [integracoes, selectedId, integracaoInicial])

  useEffect(() => {
    if (integracoesError) toast.error("Erro ao carregar integrações")
  }, [integracoesError])

  const integracao = (integracoes ?? []).find((i) => i.id === selectedId) || null
  /**
   * Sem chave única configurada, nada é descartado por falta de campo. No modo
   * `aoImportar` isso é o esperado: quem importa decide o que fazer com a resposta.
   */
  const uniqueKey = (integracao?.mapping?.uniqueKey ||
    (aoImportar ? "" : existingKey)) as string
  const fieldMapping = (integracao?.mapping?.fields || {}) as Record<string, string>

  useEffect(() => {
    const existing = new Set<string>()
    for (const r of [...existingRecords, ...existingRecordsCarregados]) {
      const val = r[existingKey]
      if (val != null) existing.add(String(val).trim().toLowerCase())
    }
    setExistingSet(existing)
  }, [existingRecords, existingRecordsCarregados, existingKey])

  function getMappedValue(item: Record<string, any>, mappedField: string) {
    const apiField = Object.entries(fieldMapping).find(([, v]) => v === mappedField)?.[0]
    if (!apiField) return item[mappedField]
    return item[apiField]
  }

  async function handleFetch() {
    if (!selectedId) return
    setLoadingData(true)
    setItems([])
    setCorpo(null)
    setSelectedRows(new Set())
    setSearchQuery("")
    setConfirmando(false)
    try {
      const res = await fetch(`/api/admin/integracoes/${selectedId}/testar`)
      const data = await res.json()
      if (!data.success) {
        toast.error(
          `API retornou erro: ${data.status}${data.statusText ? ` - ${data.statusText}` : ""}`
        )
        return
      }
      const body = data.responseBody
      const rawItems = extrairItens(body)
      if (rawItems.length === 0) {
        // Resposta sem lista (um consolidado, por exemplo): no modo da tela o corpo
        // inteiro é entregue para ela tratar.
        if (!aoImportar) {
          toast.error("Nenhum item encontrado na resposta")
          return
        }
        setCorpo(body)
        toast.success("Resposta recebida")
        return
      }
      setCorpo(body)
      // Sem faturamento sempre no fim (e, entre os faturados, o mais recente primeiro)
      const ordenados = temFaturamento(rawItems) ? ordenarPorFaturamento(rawItems) : rawItems
      setItems(ordenados)
      setPagina(1)
      // Padrão: selecionar todos os que ainda não existem (ou nada, conforme a tela)
      const autoSelect = new Set<number>()
      if (selecaoPadrao === "todos") {
        ordenados.forEach((item: any, idx: number) => {
          // Sem chave única (telas sem tabela local), tudo é selecionável.
          if (!uniqueKey) {
            autoSelect.add(idx)
            return
          }
          const keyVal = item[uniqueKey]
          const hasRequiredField = keyVal != null && String(keyVal).trim() !== ""
          if (hasRequiredField && !existingSet.has(String(keyVal).trim().toLowerCase())) {
            autoSelect.add(idx)
          }
        })
      }
      setSelectedRows(autoSelect)
      toast.success(`${ordenados.length} itens carregados`)
    } catch {
      toast.error("Erro ao executar requisição")
    } finally {
      setLoadingData(false)
    }
  }

  function toggleRow(idx: number) {
    setSelectedRows((prev) => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  function toggleAll() {
    const allFilteredSelected = filteredItems.every((item: any) =>
      selectedRows.has(items.indexOf(item))
    )
    if (allFilteredSelected) {
      const next = new Set(selectedRows)
      filteredItems.forEach((item: any) => next.delete(items.indexOf(item)))
      setSelectedRows(next)
    } else {
      const next = new Set(selectedRows)
      filteredItems.forEach((item: any) => next.add(items.indexOf(item)))
      setSelectedRows(next)
    }
  }

  /** Marca todos os itens do filtro atual (todas as páginas), pulando duplicados e sem chave. */
  function selecionarTodos() {
    const elegiveis: number[] = []
    filteredItems.forEach((item: any) => {
      const idx = items.indexOf(item)
      if (idx < 0) return
      if (isDuplicate(item) || hasMissingRequiredField(item)) return
      elegiveis.push(idx)
    })
    if (elegiveis.length === 0) {
      toast.info("Nenhum item disponível para selecionar")
      return
    }
    setSelectedRows(new Set(elegiveis))
    toast.success(`${elegiveis.length} item(ns) selecionado(s)`)
  }

  /** Tira todas as marcações; a lista e o filtro continuam como estão. */
  function limparSelecao() {
    setSelectedRows(new Set())
  }

  function selecionarAleatorios(qtd: number) {
    const elegiveis: number[] = []
    items.forEach((item: any, idx: number) => {
      if (selectedRows.has(idx)) return
      if (isDuplicate(item)) return
      if (hasMissingRequiredField(item)) return
      elegiveis.push(idx)
    })
    for (let i = elegiveis.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = elegiveis[i]
      elegiveis[i] = elegiveis[j]
      elegiveis[j] = tmp
    }
    const escolhidos = elegiveis.slice(0, Math.min(qtd, elegiveis.length))
    if (escolhidos.length === 0) {
      toast.info("Nenhum contato novo disponível para seleção aleatória")
      return
    }
    setSelectedRows((prev) => new Set([...prev, ...escolhidos]))
    toast.success(`${escolhidos.length} contato(s) aleatório(s) selecionado(s)`)
  }

  function isDuplicate(item: Record<string, any>) {
    if (!uniqueKey) return false
    const apiKeyField = Object.entries(fieldMapping).find(([, v]) => v === existingKey)?.[0]
    const val = item[apiKeyField || uniqueKey]
    if (!val) return false
    return existingSet.has(String(val).trim().toLowerCase())
  }

  function hasMissingRequiredField(item: Record<string, any>) {
    if (!uniqueKey) return false
    const apiKeyField = Object.entries(fieldMapping).find(([, v]) => v === uniqueKey)?.[0]
    const val = item[apiKeyField || uniqueKey]
    return val == null || String(val).trim() === ""
  }

  // Colunas fixas em ordem de exibicao para a importacao de clientes
  const COLUNAS_PRIORIDADE = [
    "nome",
    "cnpj",
    "ultimo_faturamento",
    "valor_total_faturamento",
    "produtos_ultimo_faturamento",
  ]
  // Rotulos amigaveis das colunas priorizadas
  const ROTULOS_COLUNAS: Record<string, string> = {
    nome: "Nome",
    razao_social: "Razão Social",
    cnpj: "CNPJ",
    cnpj_cpf: "CNPJ/CPF",
    ultimo_faturamento: "Últ. Faturamento",
    valor_total_faturamento: "Valor Últ. Fat.",
    produtos_ultimo_faturamento: "Produtos (últ. fat.)",
  }
  // Colunas que nunca devem aparecer na tabela do modal
  const COLUNAS_OCULTAS = new Set([
    "id",
    "codigo_cliente",
    // repetem nome/cnpj; ficam só no payload (o campo alimenta razaoSocial na importação)
    "razao_social",
    "cnpj_cpf",
  ])

  // Formata data (ISO/SQL) como dd/mm/aaaa e valores como moeda BRL
  function formatarCelula(col: string, valor: any): string {
    if (valor == null || valor === "") return ""
    if (col === "ultimo_faturamento") {
      const d = new Date(String(valor))
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("pt-BR", { timeZone: "UTC" })
      }
      return String(valor)
    }
    if (col === "valor_total_faturamento") {
      const n = typeof valor === "number" ? valor : Number(String(valor).replace(",", "."))
      if (!isNaN(n)) {
        return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      }
      return String(valor)
    }
    if (typeof valor === "object") return JSON.stringify(valor)
    return String(valor)
  }

  function calcularColumns() {
    if (items.length === 0) return []
    const todas = Object.keys(items[0])
    const prioridadePresentes = COLUNAS_PRIORIDADE.filter((c) => todas.includes(c))
    const restantes = todas.filter(
      (c) => !COLUNAS_OCULTAS.has(c) && !prioridadePresentes.includes(c)
    )
    return [...prioridadePresentes, ...restantes]
  }

  const columns = calcularColumns()

  /**
   * Filtro de inatividade: quando ativo, a lista mostra **só** os clientes
   * faturados dentro da faixa. Quem não tem faturamento fica fora.
   */
  function itemSatisfazFiltroInatividade(item: any): boolean {
    if (!filtroInatividade) return true
    return dentroDaFaixaInatividade(item, parseInt(filtroInatividade, 10))
  }

  /** Clique nos botões +3/+6/+12/+24 ou em Limpar. */
  function aplicarFiltroInatividade(valor: "3" | "6" | "12" | "24" | null) {
    setFiltroInatividade(valor)
    setPagina(1)
    setSearchQuery("")
    setConfirmando(false)
    if (valor === null) {
      setSelectedRows(new Set())
      return
    }
    const meses = parseInt(valor, 10)
    const marcados = new Set<number>()
    items.forEach((item: any, idx: number) => {
      if (!dentroDaFaixaInatividade(item, meses)) return
      if (isDuplicate(item) || hasMissingRequiredField(item)) return
      marcados.add(idx)
    })
    setSelectedRows(marcados)
    if (marcados.size === 0) {
      toast.info(`Nenhum cliente com faturamento na faixa de +${meses} meses`)
    } else {
      toast.success(`${marcados.size} cliente(s) na faixa de +${meses} meses selecionado(s)`)
    }
  }

  const filteredItems = items.filter(
    (item: any) =>
      itemSatisfazFiltroInatividade(item) &&
      (!searchQuery ||
        columns.some((col: any) =>
          String(item[col] ?? "").toLowerCase().includes(searchQuery.toLowerCase())
        ))
  )

  const TAMANHO_PAGINA = 50
  const totalPaginas = Math.max(1, Math.ceil(filteredItems.length / TAMANHO_PAGINA))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const itensDaPagina = filteredItems.slice(
    (paginaAtual - 1) * TAMANHO_PAGINA,
    paginaAtual * TAMANHO_PAGINA
  )
  const filteredSelectedRows = new Set(
    [...selectedRows].filter((i: any) => filteredItems.includes(items[i]))
  )

  /** Itens marcados (todas as páginas), já sem os que estão sem o campo obrigatório. */
  function itensSelecionados(): Record<string, any>[] {
    return items.filter(
      (_: any, i: any) => selectedRows.has(i) && !hasMissingRequiredField(items[i])
    )
  }

  /** Botão "Importar": valida e abre o passo de confirmação (não grava nada ainda). */
  function pedirConfirmacao() {
    if (!selectedId) return
    const selecionados = itensSelecionados()

    if (items.length > 0) {
      if (selectedRows.size === 0) {
        toast.error("Selecione ao menos um item")
        return
      }
      if (selecionados.length === 0) {
        toast.error("Os itens marcados estão sem o campo obrigatório — nada a importar")
        return
      }
    }

    // Sem lista (só o corpo consolidado): não há o que conferir item a item.
    if (selecionados.length === 0) {
      void executarImportacao(selecionados)
      return
    }
    setConfirmando(true)
  }

  async function executarImportacao(selectedItems: Record<string, any>[]) {
    if (!selectedId) return
    setConfirmando(false)
    setImporting(true)
    try {
      if (aoImportar) {
        if (!integracao) throw new Error("Integração não encontrada")
        await aoImportar({ integracao, itens: selectedItems, corpo })
        toast.success("Importação concluída")
        onImportado?.()
        onClose()
        return
      }

      const res = await fetch("/api/integracao/importar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entidade: tela,
          integracaoId: selectedId,
          fieldMapping,
          uniqueKey,
          items: selectedItems,
          ...extraImportParams,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro na importação")
      }
      const result = await res.json()
      toast.success(
        `${result.importados} importado(s)${result.duplicados ? `, ${result.duplicados} duplicado(s)` : ""}${result.vazios ? `, ${result.vazios} com campo vazio` : ""}`
      )
      onImportado?.()
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar")
    } finally {
      setImporting(false)
    }
  }

  /** Monta o pacote de exportação com base nos itens selecionados. */
  async function buildDadosExportacao(): Promise<DadosExportacao> {
    const itens = itensSelecionados()
    const colunas = colunasDaTabela(items, 8)
    const resumo: Record<string, string | number> = { "Itens selecionados": itens.length }
    if (temValorConfirmacao) {
      resumo["Soma do último faturamento"] = somaConfirmacao.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      })
    }
    return {
      titulo: "Clientes selecionados para importação",
      subtitulo: `Entidade: ${tela} · ${new Date().toLocaleString("pt-BR")}`,
      colunas,
      itens,
      resumo,
      rodape: "DGBCOMEX — Exportação gerada pelo importador via API",
    }
  }

  /** Baixa um único arquivo (CSV / MD / PDF) do navegador. */
  async function handleExportar(formato: "csv" | "md" | "pdf") {
    setExportando(true)
    try {
      const dados = await buildDadosExportacao()
      const nomeBase = nomeArquivoExportacao("clientes-selecionados")
      if (formato === "csv") {
        baixarTexto(`${nomeBase}.csv`, gerarCsv(dados), "csv")
        toast.success(`CSV baixado (${dados.itens.length} cliente(s))`)
      } else if (formato === "md") {
        baixarTexto(`${nomeBase}.md`, gerarMarkdown(dados), "md")
        toast.success(`Markdown baixado (${dados.itens.length} cliente(s))`)
      } else {
        const base64 = await gerarPdfBase64(dados)
        baixarPdf(`${nomeBase}.pdf`, base64)
        toast.success(`PDF baixado (${dados.itens.length} cliente(s))`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao exportar")
    } finally {
      setExportando(false)
    }
  }

  /** Gera CSV/MD/PDF e envia por e-mail para o próprio usuário logado. */
  async function handleEnviarEmail() {
    setEnviandoEmail(true)
    try {
      const dados = await buildDadosExportacao()
      const nomeBase = nomeArquivoExportacao("clientes-selecionados")
      const arquivos = await montarArquivosExportacao(dados, nomeBase)
      const res = await fetch("/api/integracao/exportar/enviar-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assunto: `Exportação: ${dados.titulo} (${nomeBase})`,
          html: gerarHtmlEmail(dados),
          arquivos,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro ao enviar e-mail")
      }
      toast.success(
        `Exportação enviada por e-mail para ${(await res.json()).para} (${arquivos.length} anexo(s))`
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar por e-mail")
    } finally {
      setEnviandoEmail(false)
    }
  }

  const podeImportar = aoImportar
    ? Boolean(integracao) && (items.length > 0 || corpo !== null)
    : selectedRows.size > 0

  // Dados do passo de confirmação (só calculados quando ele está aberto)
  const selecionadosParaConfirmar = confirmando ? itensSelecionados() : []
  const temValorConfirmacao = selecionadosParaConfirmar.some(
    (item: any) => item.valor_total_faturamento != null && item.valor_total_faturamento !== ""
  )
  const somaConfirmacao = selecionadosParaConfirmar.reduce((soma: number, item: any) => {
    const n = Number(String(item.valor_total_faturamento ?? "").replace(",", "."))
    return Number.isFinite(n) ? soma + n : soma
  }, 0)
  const duplicadosIgnorados = items.filter((item: any) => isDuplicate(item)).length

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 w-[95vw] max-w-5xl -translate-x-1/2 -translate-y-1/2 max-h-[90vh] overflow-hidden flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl outline-none">
          <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
            <DialogPrimitive.Title className="text-lg font-semibold flex items-center gap-2">
              <Database size={18} className="text-blue-500" />
              Importar via API
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Fechar"
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </DialogPrimitive.Close>
          </div>

          <div className="p-5 space-y-4 flex-1 overflow-auto">
            {loadingInt ? (
              <div className="flex justify-center p-8">
                <Loader2 className="animate-spin text-slate-400" size={24} />
              </div>
            ) : (integracoes ?? []).length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Nenhuma integração configurada para &quot;{tela}&quot;
              </p>
            ) : confirmando ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                  <p className="font-medium">
                    Confirmar importação de {selecionadosParaConfirmar.length} item(ns)?
                  </p>
                  <p className="mt-1 text-xs">
                    Entidade: <strong>{tela}</strong> · Integração:{" "}
                    <strong>{integracao?.nome ?? "—"}</strong>
                    {integracao?.baseUrl ? ` · ${integracao.baseUrl}` : ""}
                    {uniqueKey ? ` · Chave única: ${uniqueKey}` : ""}
                  </p>
                  <p className="mt-1 text-xs">
                    A importação usa só os itens da tabela abaixo (marcados). Nada é gravado antes
                    de você confirmar.
                    {duplicadosIgnorados > 0
                      ? ` ${duplicadosIgnorados} item(ns) já existente(s) ficam de fora.`
                      : ""}
                    {temValorConfirmacao
                      ? ` Soma do último faturamento: ${somaConfirmacao.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}.`
                      : ""}
                  </p>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-auto max-h-72">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0">
                      <tr>
                        {columns.slice(0, 8).map((col: any) => (
                          <th
                            key={col}
                            className="p-2 text-left text-xs font-medium text-slate-500 whitespace-nowrap"
                          >
                            {ROTULOS_COLUNAS[col] ?? col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selecionadosParaConfirmar.slice(0, 200).map((item: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-50 dark:bg-slate-800/30">
                          {columns.slice(0, 8).map((col: any) => (
                            <td
                              key={col}
                              title={formatarCelula(col, item[col])}
                              className="p-2 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap overflow-hidden text-ellipsis max-w-[200px]"
                            >
                              {formatarCelula(col, item[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {selecionadosParaConfirmar.length > 200 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mostrando os 200 primeiros de {selecionadosParaConfirmar.length} — todos os{" "}
                    {selecionadosParaConfirmar.length} serão importados.
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <Button variant="outline" onClick={() => setConfirmando(false)} disabled={importing}>
                    Voltar
                  </Button>
                  <Button
                    onClick={() => void executarImportacao(selecionadosParaConfirmar)}
                    disabled={importing}
                    className="gap-2"
                  >
                    {importing && <Loader2 size={16} className="animate-spin" />}
                    Confirmar importação ({selecionadosParaConfirmar.length})
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Integração:
                  </span>
                  <div className="flex gap-2 flex-wrap">
                    {(integracoes ?? []).map((int: any) => (
                      <button
                        key={int.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(int.id)
                          setItems([])
                          setCorpo(null)
                          setSelectedRows(new Set())
                        }}
                        className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                          selectedId === int.id
                            ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400"
                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        {int.nome}
                        {int.id === integracaoInicial && (
                          <span className="ml-1 text-[10px] uppercase tracking-wide opacity-70">
                            (em uso)
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    onClick={handleFetch}
                    disabled={!selectedId || loadingData}
                    className="gap-1"
                  >
                    {loadingData ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Download size={14} />
                    )}
                    Executar
                  </Button>
                </div>

                {integracao && (
                  <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Globe size={13} className="shrink-0" />
                    <span className="truncate">{integracao.baseUrl}</span>
                  </p>
                )}

                {items.length > 0 && (
                  <>
                    {items.filter((i: any) => hasMissingRequiredField(i)).length > 0 && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 rounded-lg">
                        {items.filter((i: any) => hasMissingRequiredField(i)).length} item(s) com
                        &quot;{uniqueKey}&quot; vazio — não serão selecionados para importação.
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative">
                        <Search
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          size={16}
                        />
                        <Input
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value)
                            setPagina(1)
                          }}
                          placeholder="Pesquisar na lista..."
                          className="pl-9 max-w-sm"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-slate-500 mr-1">Seleção:</span>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={selecionarTodos}
                          disabled={filteredItems.length === 0}
                          title="Marca todos os itens do filtro atual — inclusive os das outras páginas"
                        >
                          Selecionar tudo ({filteredItems.length})
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={limparSelecao}
                          disabled={selectedRows.size === 0}
                          title="Desmarca todos os itens — inclusive os das outras páginas"
                        >
                          Limpar seleção
                        </Button>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-slate-500 mr-1">Selecionar aleatórios:</span>
                        {[50, 100, 500].map((n: number) => (
                          <Button
                            key={n}
                            variant="outline"
                            size="xs"
                            onClick={() => selecionarAleatorios(n)}
                            disabled={items.length === 0}
                          >
                            {n}
                          </Button>
                        ))}
                      </div>
                      {temFaturamento(items) && (
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-slate-500 mr-1">Inatividade:</span>
                        {[
                          { label: "+3 MESES", value: "3" as const },
                          { label: "+6 MESES", value: "6" as const },
                          { label: "+12 MESES", value: "12" as const },
                          { label: "+24 MESES", value: "24" as const },
                        ].map((f) => (
                          <Button
                            key={f.label}
                            variant={
                              filtroInatividade === f.value
                                ? "default"
                                : "outline"
                            }
                            size="xs"
                            onClick={() =>
                              aplicarFiltroInatividade(
                                filtroInatividade === f.value ? null : f.value
                              )
                            }
                            className="border-slate-400 text-slate-600 dark:border-slate-600 dark:text-slate-400 dark:hover:border-slate-400 dark:hover:text-slate-200"
                          >
                            {f.label}
                          </Button>
                        ))}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => aplicarFiltroInatividade(null)}
                          disabled={!filtroInatividade}
                          className="border-slate-400 text-slate-600 dark:border-slate-600 dark:text-slate-400"
                        >
                          Limpar
                        </Button>
                      </div>
                      )}
                    </div>
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-auto max-h-96">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0">
                          <tr>
                            <th className="p-2 w-10">
                              <input
                                type="checkbox"
                                checked={
                                  filteredSelectedRows.size === filteredItems.length &&
                                  filteredItems.length > 0
                                }
                                onChange={toggleAll}
                                title={`Selecionar/limpar os ${filteredItems.length} itens filtrados`}
                                className="rounded"
                              />
                            </th>
                            {columns.slice(0, 8).map((col: any) => (
                              <th
                                key={col}
                                className="p-2 text-left text-xs font-medium text-slate-500 whitespace-nowrap"
                              >
                                {ROTULOS_COLUNAS[col] ?? col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {itensDaPagina.map((item: any) => {
                            const originalIdx = items.indexOf(item)
                            const dup = isDuplicate(item)
                            const missingField = hasMissingRequiredField(item)
                            const disabled = dup || missingField
                            return (
                              <tr
                                key={originalIdx}
                                className={`hover:bg-slate-50 dark:bg-slate-800/30 ${dup ? "opacity-50" : ""} ${missingField && !dup ? "opacity-40" : ""}`}
                              >
                                <td className="p-2">
                                  <input
                                    type="checkbox"
                                    checked={selectedRows.has(originalIdx)}
                                    onChange={() => toggleRow(originalIdx)}
                                    disabled={disabled}
                                    className="rounded"
                                    title={
                                      missingField
                                        ? `Campo obrigatório "${uniqueKey}" vazio`
                                        : dup
                                          ? "Duplicado"
                                          : ""
                                    }
                                  />
                                </td>
                                {columns.slice(0, 8).map((col: any) => (
                                  <td
                                    key={col}
                                    title={formatarCelula(col, item[col])}
                                    className="p-2 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap overflow-hidden text-ellipsis max-w-[200px]"
                                  >
                                    {formatarCelula(col, item[col])}
                                  </td>
                                ))}
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Página {paginaAtual} de {totalPaginas} · {filteredItems.length} item(ns)
                        {filtroInatividade ? ` com faturamento na faixa +${filtroInatividade} meses` : ""}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setPagina(1)}
                          disabled={paginaAtual <= 1}
                        >
                          Primeira
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setPagina(paginaAtual - 1)}
                          disabled={paginaAtual <= 1}
                        >
                          Anterior
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setPagina(paginaAtual + 1)}
                          disabled={paginaAtual >= totalPaginas}
                        >
                          Próxima
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setPagina(totalPaginas)}
                          disabled={paginaAtual >= totalPaginas}
                        >
                          Última
                        </Button>
                      </div>
                    </div>
                  </>
                )}

                {items.length === 0 && corpo !== null && (
                  <pre className="max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
                    {JSON.stringify(corpo, null, 2)}
                  </pre>
                )}

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {searchQuery || filtroInatividade ? `Exibindo ${filteredItems.length} de ` : ""}
                    {items.length} itens | {selectedRows.size} selecionados | {existingSet.size}{" "}
                    existentes
                    {uniqueKey
                      ? ` | ${items.filter((i: any) => hasMissingRequiredField(i)).length} sem ${uniqueKey}`
                      : ""}
                    {filtroInatividade ? ` | filtro: +${filtroInatividade} MESES` : ""}
                  </span>
                  {integracao?.mapping?.uniqueKey && (
                    <span className="flex items-center gap-1">
                      <Check size={12} className="text-green-500" />
                      Chave única: {integracao.mapping.uniqueKey}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {!confirmando && (items.length > 0 || (aoImportar && corpo !== null)) && (
            <div className="flex items-center justify-between gap-2 p-5 border-t border-slate-200 dark:border-slate-800">
              {selectedRows.size > 0 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExportar("csv")}
                    disabled={exportando}
                    title="Baixa a seleção em CSV"
                  >
                    {exportando && <Loader2 size={14} className="animate-spin" />}
                    CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExportar("md")}
                    disabled={exportando}
                    title="Baixa a seleção em Markdown"
                  >
                    {exportando && <Loader2 size={14} className="animate-spin" />}
                    MD
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExportar("pdf")}
                    disabled={exportando}
                    title="Baixa a seleção em PDF"
                  >
                    {exportando && <Loader2 size={14} className="animate-spin" />}
                    PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleEnviarEmail()}
                    disabled={enviandoEmail}
                    title="Envia a seleção (CSV, MD e PDF) por e-mail para o usuário logado"
                  >
                    {enviandoEmail && <Loader2 size={14} className="animate-spin" />}
                    Enviar por e-mail
                  </Button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={onClose}>
                  Cancelar
                </Button>
                <Button
                  onClick={pedirConfirmacao}
                  disabled={!podeImportar || importing}
                  className="gap-2"
                >
                  {importing && <Loader2 size={16} className="animate-spin" />}
                  {rotuloImportar ?? "Importar"}
                  {!aoImportar && selectedRows.size > 0 && ` (${selectedRows.size})`}
                </Button>
              </div>
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
