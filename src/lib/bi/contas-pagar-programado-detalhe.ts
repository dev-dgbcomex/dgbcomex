import { FORMATAR, semAcento } from "@/lib/bi/custo-detalhe"

export { FORMATAR }

export type SituacaoProgramado = "VENCIDO" | "VENCE_HOJE" | "VENCE_NO_MES" | "A_VENCER"

export const SITUACAO_PROGRAMADO_LABEL: Record<SituacaoProgramado, string> = {
  VENCIDO: "Vencido",
  VENCE_HOJE: "Vence hoje",
  VENCE_NO_MES: "Vence no mês",
  A_VENCER: "A vencer",
}

export const SITUACAO_PROGRAMADO_CLASSE: Record<SituacaoProgramado, string> = {
  VENCIDO: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  VENCE_HOJE: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  VENCE_NO_MES: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  A_VENCER: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
}

export interface ItemProgramado {
  empresa: string
  documento: string
  serie: string
  parcela: string
  emissao: string | null
  vencimento: string | null
  fornecedor: string
  tipo_fornecedor: string
  razao_social: string
  total_documento: number
  valor_parcela: number
  valor_baixado: number
  valor_saldo: number
  referente: string
  situacao: SituacaoProgramado
  dias_atraso: number
  dias_a_vencer: number
}

export interface TotaisProgramado {
  documentos: number
  valor: number
  documentos_mes: number
  valor_mes: number
  documentos_vencidos_mes: number
  valor_vencidos_mes: number
  parcelas: number
}

export interface ReferenciaProgramado {
  hoje: string
  inicio_mes: string
  fim_mes: string
  limite: string
  mes: string
  rotulo: string
  periodo: string
}

export interface GrupoFornecedorProgramado {
  chave: string
  fornecedor: string
  tipo_fornecedor: string
  razao_social: string
  parcelas: number
  documentos: number
  valor: number
  itens: ItemProgramado[]
}

export interface GrupoProgramado {
  chave: string
  rotulo: string
  parcelas: number
  documentos: number
  valor: number
}

export interface MesProgramado {
  mes: string
  rotulo: string
  parcelas: number
  valor: number
}

export interface DetalheContasPagarProgramado {
  referencia: ReferenciaProgramado
  totais: TotaisProgramado
  itens: ItemProgramado[]
  por_fornecedor: Omit<GrupoFornecedorProgramado, "itens">[]
  por_mes: MesProgramado[]
  por_empresa: { empresa: string; parcelas: number; valor: number }[]
  por_situacao: { situacao: SituacaoProgramado; rotulo: string; parcelas: number; valor: number }[]
}

export interface FiltrosProgramado {
  fornecedor: string
  empresa: string
  situacao: string
  mes: string
}

export const FILTROS_PROGRAMADO_VAZIOS: FiltrosProgramado = {
  fornecedor: "",
  empresa: "",
  situacao: "",
  mes: "",
}

export const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
]

export function rotuloMes(mes: string): string {
  const [ano, numero] = mes.split("-")
  const indice = Number(numero) - 1
  return MESES_CURTOS[indice] ? `${MESES_CURTOS[indice]}/${ano}` : mes
}

export function rotuloSituacao(situacao: SituacaoProgramado | string): string {
  return SITUACAO_PROGRAMADO_LABEL[situacao as SituacaoProgramado] ?? situacao
}

export function rotuloDocumentoProgramado(item: ItemProgramado): string {
  const base = [item.documento, item.serie].filter(Boolean).join("/")
  return item.parcela ? `${base} ${item.parcela}` : base || "—"
}

export function fornecedorProgramado(item: ItemProgramado): string {
  return item.razao_social || `Fornecedor ${item.fornecedor || "—"}`
}

const contem = (texto: string, busca: string) => semAcento(texto).includes(semAcento(busca))

export function filtrarProgramado(
  itens: ItemProgramado[],
  filtros: FiltrosProgramado,
  busca: string
): ItemProgramado[] {
  const termo = busca.trim()
  return itens.filter((item) => {
    if (filtros.fornecedor && !contem(`${fornecedorProgramado(item)} ${item.fornecedor}`, filtros.fornecedor))
      return false
    if (filtros.empresa && !contem(item.empresa, filtros.empresa)) return false
    if (filtros.mes && item.vencimento?.slice(0, 7) !== filtros.mes) return false
    if (
      filtros.situacao &&
      !contem(`${rotuloSituacao(item.situacao)} ${item.situacao}`, filtros.situacao)
    )
      return false
    if (
      termo &&
      !contem(
        [
          item.empresa,
          item.documento,
          item.serie,
          item.parcela,
          item.fornecedor,
          fornecedorProgramado(item),
          item.referente,
          rotuloSituacao(item.situacao),
        ].join(" "),
        termo
      )
    )
      return false
    return true
  })
}

function contarDocumentos(itens: ItemProgramado[]): number {
  return new Set(itens.map((item) => item.documento)).size
}

export function agruparProgramadoPorFornecedor(
  itens: ItemProgramado[]
): GrupoFornecedorProgramado[] {
  const mapa = new Map<string, GrupoFornecedorProgramado>()
  for (const item of itens) {
    const chave = `${item.tipo_fornecedor}:${item.fornecedor}`
    const grupo = mapa.get(chave) ?? {
      chave,
      fornecedor: item.fornecedor,
      tipo_fornecedor: item.tipo_fornecedor,
      razao_social: fornecedorProgramado(item),
      parcelas: 0,
      documentos: 0,
      valor: 0,
      itens: [],
    }
    grupo.parcelas += 1
    grupo.valor += item.valor_parcela
    grupo.itens.push(item)
    mapa.set(chave, grupo)
  }

  return [...mapa.values()]
    .map((grupo) => ({
      ...grupo,
      documentos: contarDocumentos(grupo.itens),
      itens: [...grupo.itens].sort(
        (a, b) =>
          (a.vencimento ?? "").localeCompare(b.vencimento ?? "") ||
          a.documento.localeCompare(b.documento) ||
          a.parcela.localeCompare(b.parcela)
      ),
    }))
    .sort(
      (a, b) =>
        b.valor - a.valor || a.razao_social.localeCompare(b.razao_social, "pt-BR")
    )
}

function agruparProgramado(
  itens: ItemProgramado[],
  chaveDe: (item: ItemProgramado) => string,
  rotuloDe: (item: ItemProgramado) => string
): GrupoProgramado[] {
  const mapa = new Map<string, { grupo: GrupoProgramado; documentos: Set<string> }>()
  for (const item of itens) {
    const chave = chaveDe(item)
    const atual = mapa.get(chave) ?? {
      grupo: {
        chave,
        rotulo: rotuloDe(item),
        parcelas: 0,
        documentos: 0,
        valor: 0,
      },
      documentos: new Set<string>(),
    }
    atual.grupo.parcelas += 1
    atual.grupo.valor += item.valor_parcela
    atual.documentos.add(item.documento)
    mapa.set(chave, atual)
  }
  return [...mapa.values()]
    .map(({ grupo, documentos }) => ({ ...grupo, documentos: documentos.size }))
    .sort((a, b) => b.valor - a.valor)
}

export function agruparProgramadoPorEmpresa(itens: ItemProgramado[]): GrupoProgramado[] {
  return agruparProgramado(
    itens,
    (item) => item.empresa || "—",
    (item) => item.empresa || "—"
  )
}

const ORDEM_SITUACAO: Record<string, number> = {
  VENCIDO: 0,
  VENCE_HOJE: 1,
  VENCE_NO_MES: 2,
  A_VENCER: 3,
}

export function agruparProgramadoPorSituacao(itens: ItemProgramado[]): GrupoProgramado[] {
  return agruparProgramado(
    itens,
    (item) => item.situacao,
    (item) => rotuloSituacao(item.situacao)
  ).sort(
    (a, b) =>
      (ORDEM_SITUACAO[a.chave] ?? 99) - (ORDEM_SITUACAO[b.chave] ?? 99) || b.valor - a.valor
  )
}

export function seriePorMesProgramado(itens: ItemProgramado[]): MesProgramado[] {
  const mapa = new Map<string, MesProgramado>()
  for (const item of itens) {
    if (!item.vencimento) continue
    const mes = item.vencimento.slice(0, 7)
    const atual = mapa.get(mes) ?? {
      mes,
      rotulo: rotuloMes(mes),
      parcelas: 0,
      valor: 0,
    }
    atual.parcelas += 1
    atual.valor += item.valor_parcela
    mapa.set(mes, atual)
  }
  return [...mapa.values()].sort((a, b) => a.mes.localeCompare(b.mes))
}

export function mesesDisponiveisProgramado(itens: ItemProgramado[]): MesProgramado[] {
  return seriePorMesProgramado(itens)
}

export function totalProgramado(itens: ItemProgramado[]): number {
  return itens.reduce((soma, item) => soma + item.valor_parcela, 0)
}

export function participacaoProgramado(valor: number, total: number): number {
  return total > 0 ? (valor / total) * 100 : 0
}

export const CABECALHO_CSV_PROGRAMADO = [
  "Vencimento",
  "Empresa",
  "Documento",
  "Fornecedor",
  "Razão social",
  "Tipo fornecedor",
  "Parcela",
  "Emissão",
  "Referente",
  "Situação",
  "Dias em atraso",
  "Dias a vencer",
  "Total do documento",
  "Valor da parcela",
  "Valor baixado",
  "Saldo",
]

export function linhasCsvProgramado(itens: ItemProgramado[]): (string | number)[][] {
  return itens.map((item) => [
    item.vencimento ? FORMATAR.data(item.vencimento) : "",
    item.empresa,
    rotuloDocumentoProgramado(item),
    item.fornecedor,
    fornecedorProgramado(item),
    item.tipo_fornecedor,
    item.parcela,
    item.emissao ? FORMATAR.data(item.emissao) : "",
    item.referente,
    rotuloSituacao(item.situacao),
    item.dias_atraso,
    item.dias_a_vencer,
    item.total_documento,
    item.valor_parcela,
    item.valor_baixado,
    item.valor_saldo,
  ])
}
