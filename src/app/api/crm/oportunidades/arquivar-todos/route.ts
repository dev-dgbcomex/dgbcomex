import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { crmOportunidades } from "@/lib/db/schema/crm-oportunidades"
import { and, eq, inArray } from "drizzle-orm"
import { handleApiError } from "@/lib/api-error"
import { registrarLog } from "@/lib/log"
import {
  STATUS_OPORTUNIDADE_FECHADOS,
  podeArquivarOportunidade,
  statusFechadoOportunidade,
} from "@/lib/crm/arquivamento-oportunidade"
import { normalizarStatusOportunidade } from "@/lib/crm/validacao-oportunidade"

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth

    const body = await req.json().catch(() => ({}))
    const statusFiltro = normalizarStatusOportunidade(body?.status)

    if (statusFiltro && !statusFechadoOportunidade(statusFiltro)) {
      return NextResponse.json(
        { error: "Só é possível arquivar oportunidades fechadas (Ganho ou Perdido)" },
        { status: 400 }
      )
    }

    const statusAlvo = statusFiltro
      ? [statusFiltro]
      : [...STATUS_OPORTUNIDADE_FECHADOS]

    const candidatas = await db
      .select({
        id: crmOportunidades.id,
        status: crmOportunidades.status,
        updatedAt: crmOportunidades.updatedAt,
      })
      .from(crmOportunidades)
      .where(
        and(
          eq(crmOportunidades.arquivado, false),
          inArray(crmOportunidades.status, [...statusAlvo, "GANHO"])
        )
      )

    const agora = new Date()
    const ids = (candidatas as { id: number; status: string | null; updatedAt: Date | null }[])
      .filter((oportunidade) => podeArquivarOportunidade(oportunidade, agora))
      .map((oportunidade) => oportunidade.id)

    if (ids.length === 0) {
      return NextResponse.json({ arquivados: 0 })
    }

    await db
      .update(crmOportunidades)
      .set({
        arquivado: true,
        arquivadoEm: agora,
        arquivadoPor: auth.userId,
        arquivadoPorNome: auth.session.user?.name ?? null,
      })
      .where(inArray(crmOportunidades.id, ids))

    await registrarLog({
      tipo: "CADASTRO",
      acao: "arquivar",
      descricao: `${ids.length} oportunidade(s) fechada(s) arquivada(s)`,
      entidade: "CrmOportunidade",
      usuarioId: auth.userId,
      usuarioNome: auth.session.user?.name,
    })

    return NextResponse.json({ arquivados: ids.length })
  } catch (error) {
    return handleApiError(error, "POST /api/crm/oportunidades/arquivar-todos")
  }
}
