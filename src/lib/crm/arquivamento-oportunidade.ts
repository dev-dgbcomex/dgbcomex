import { normalizarStatusOportunidade } from "./validacao-oportunidade"

export const STATUS_OPORTUNIDADE_FECHADOS = ["FECHADO_GANHO", "FECHADO_PERDIDO"] as const

export type StatusOportunidadeFechado = (typeof STATUS_OPORTUNIDADE_FECHADOS)[number]

export function statusFechadoOportunidade(status: string | null | undefined): boolean {
  const normalizado = normalizarStatusOportunidade(status)
  if (!normalizado) return false
  return (STATUS_OPORTUNIDADE_FECHADOS as readonly string[]).includes(normalizado)
}

export function inicioDoMesAtual(agora: Date = new Date()): Date {
  return new Date(agora.getFullYear(), agora.getMonth(), 1)
}

export function fechadaAntesDoMesAtual(
  dataReferencia: Date | string | null | undefined,
  agora: Date = new Date()
): boolean {
  if (!dataReferencia) return false
  const data = dataReferencia instanceof Date ? dataReferencia : new Date(dataReferencia)
  if (Number.isNaN(data.getTime())) return false
  return data.getTime() < inicioDoMesAtual(agora).getTime()
}

export type OportunidadeArquivavel = {
  status?: string | null
  updatedAt?: Date | string | null
}

export function motivoNaoArquivavel(
  oportunidade: OportunidadeArquivavel,
  agora: Date = new Date()
): string | null {
  if (!statusFechadoOportunidade(oportunidade.status)) {
    return "Só é possível arquivar oportunidades fechadas (Ganho ou Perdido)"
  }
  if (!fechadaAntesDoMesAtual(oportunidade.updatedAt, agora)) {
    return "Só é possível arquivar negócios fechados em meses anteriores"
  }
  return null
}

export function podeArquivarOportunidade(
  oportunidade: OportunidadeArquivavel,
  agora: Date = new Date()
): boolean {
  return motivoNaoArquivavel(oportunidade, agora) === null
}
