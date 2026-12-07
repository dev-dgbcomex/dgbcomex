import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { crmOportunidades } from "@/lib/db/schema/crm-oportunidades"
import { eq } from "drizzle-orm"
import { handleApiError } from "@/lib/api-error"
import { registrarLog } from "@/lib/log"
import { motivoNaoArquivavel } from "@/lib/crm/arquivamento-oportunidade"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth

    const { id } = await params
    const oportunidadeId = parseInt(id)
    if (!Number.isFinite(oportunidadeId)) {
      return NextResponse.json({ error: "Oportunidade inválida" }, { status: 400 })
    }

    const body = await req.json().catch(() => null)
    if (!body || typeof body.arquivado !== "boolean") {
      return NextResponse.json(
        { error: "Informe arquivado: true ou false" },
        { status: 400 }
      )
    }

    const [oportunidade] = await db
      .select({
        id: crmOportunidades.id,
        titulo: crmOportunidades.titulo,
        status: crmOportunidades.status,
        updatedAt: crmOportunidades.updatedAt,
      })
      .from(crmOportunidades)
      .where(eq(crmOportunidades.id, oportunidadeId))
      .limit(1)

    if (!oportunidade) {
      return NextResponse.json({ error: "Oportunidade não encontrada" }, { status: 404 })
    }

    if (body.arquivado) {
      const motivo = motivoNaoArquivavel(oportunidade)
      if (motivo) {
        return NextResponse.json({ error: motivo }, { status: 409 })
      }
    }

    const agora = new Date()
    const [atualizada] = await db
      .update(crmOportunidades)
      .set({
        arquivado: body.arquivado,
        arquivadoEm: body.arquivado ? agora : null,
        arquivadoPor: body.arquivado ? auth.userId : null,
        arquivadoPorNome: body.arquivado ? auth.session.user?.name ?? null : null,
      })
      .where(eq(crmOportunidades.id, oportunidadeId))
      .returning()

    await registrarLog({
      tipo: "CADASTRO",
      acao: body.arquivado ? "arquivar" : "desarquivar",
      descricao: `${body.arquivado ? "Oportunidade arquivada" : "Oportunidade desarquivada"}: ${oportunidade.titulo}`,
      entidade: "CrmOportunidade",
      entidadeId: oportunidadeId,
      usuarioId: auth.userId,
      usuarioNome: auth.session.user?.name,
    })

    return NextResponse.json(atualizada)
  } catch (error) {
    return handleApiError(error, "PATCH /api/crm/oportunidades/[id]/arquivar")
  }
}
