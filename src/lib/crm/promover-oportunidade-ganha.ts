import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { crmFaturamentos } from "@/lib/db/schema/crm-faturamentos"
import { crmOportunidades } from "@/lib/db/schema/crm-oportunidades"
import { crmPedidosVenda } from "@/lib/db/schema/crm-pedidos-venda"
import { processarAutomacaoCRM, type ResultadoAutomacao } from "@/lib/crm/automacoes-crm"
import { normalizarStatusOportunidade } from "@/lib/crm/validacao-oportunidade"
import { somaFaturamentosOportunidade, somaOportunidade } from "@/lib/crm/valor-oportunidade"

const STATUS_PROMOVIVEIS = new Set(["NOVO", "PROPOSTA", "NEGOCIACAO"])

export type ResultadoPromocaoOportunidadeGanha = {
  promoveu: boolean
  motivo:
    | "PROMOVIDA"
    | "OPORTUNIDADE_NAO_ENCONTRADA"
    | "STATUS_NAO_ELEGIVEL"
    | "SEM_EVIDENCIA"
    | "BLOQUEADA"
  statusAnterior: string | null
  statusNovo: string | null
  evidencias: {
    pedidos: number
    faturamentos: number
  }
  automacao?: ResultadoAutomacao
}

export async function promoverOportunidadeGanhaSeElegivel(params: {
  oportunidadeId: number
  autor?: { id?: number | null; nome?: string | null }
  origem?: string
}): Promise<ResultadoPromocaoOportunidadeGanha> {
  const [oportunidade] = await db
    .select({
      id: crmOportunidades.id,
      status: crmOportunidades.status,
      valorEstimado: crmOportunidades.valorEstimado,
    })
    .from(crmOportunidades)
    .where(eq(crmOportunidades.id, params.oportunidadeId))
    .limit(1)

  if (!oportunidade) {
    return {
      promoveu: false,
      motivo: "OPORTUNIDADE_NAO_ENCONTRADA",
      statusAnterior: null,
      statusNovo: null,
      evidencias: { pedidos: 0, faturamentos: 0 },
    }
  }

  const statusAnterior = normalizarStatusOportunidade(oportunidade.status)
  if (!statusAnterior || !STATUS_PROMOVIVEIS.has(statusAnterior)) {
    return {
      promoveu: false,
      motivo: "STATUS_NAO_ELEGIVEL",
      statusAnterior,
      statusNovo: statusAnterior,
      evidencias: { pedidos: 0, faturamentos: 0 },
    }
  }

  const [pedidos, faturamentos] = await Promise.all([
    db
      .select({ id: crmPedidosVenda.id })
      .from(crmPedidosVenda)
      .where(eq(crmPedidosVenda.oportunidadeId, oportunidade.id)),
    db
      .select({ id: crmFaturamentos.id })
      .from(crmFaturamentos)
      .where(eq(crmFaturamentos.oportunidadeId, oportunidade.id)),
  ])

  const evidencias = { pedidos: pedidos.length, faturamentos: faturamentos.length }
  if (evidencias.pedidos === 0 && evidencias.faturamentos === 0) {
    return {
      promoveu: false,
      motivo: "SEM_EVIDENCIA",
      statusAnterior,
      statusNovo: statusAnterior,
      evidencias,
    }
  }

  const [valorPedidos, valorFaturamentos] = await Promise.all([
    evidencias.pedidos > 0 ? somaOportunidade(oportunidade.id) : Promise.resolve(0),
    evidencias.pedidos === 0 && evidencias.faturamentos > 0
      ? somaFaturamentosOportunidade(oportunidade.id)
      : Promise.resolve(0),
  ])
  const valorAtual = Number(oportunidade.valorEstimado ?? 0)
  const valorEstimado = Math.max(
    Number.isFinite(valorAtual) ? valorAtual : 0,
    valorPedidos,
    valorFaturamentos
  )

  let automacao: ResultadoAutomacao
  try {
    automacao = await processarAutomacaoCRM({
      entidade: "OPORTUNIDADE",
      entidadeId: oportunidade.id,
      acao: "ALTERAR_STATUS",
      statusNovo: "FECHADO_GANHO",
      autor: params.autor,
      origem: params.origem ?? "AUTO_EVIDENCIA",
      valorEstimado: valorEstimado > 0 ? valorEstimado : undefined,
      probabilidade: 100,
      contexto: {
        promocaoAutomatica: true,
        pedidos: evidencias.pedidos,
        faturamentos: evidencias.faturamentos,
      },
    })
  } catch (error) {
    console.error("[promoverOportunidadeGanhaSeElegivel]", error)
    return {
      promoveu: false,
      motivo: "BLOQUEADA",
      statusAnterior,
      statusNovo: statusAnterior,
      evidencias,
    }
  }

  return {
    promoveu: automacao.ok,
    motivo: automacao.ok ? "PROMOVIDA" : "BLOQUEADA",
    statusAnterior,
    statusNovo: automacao.ok ? "FECHADO_GANHO" : statusAnterior,
    evidencias,
    automacao,
  }
}
