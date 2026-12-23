import { NextRequest, NextResponse } from "next/server"
import { and, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { contasServicos, contasServicosLinks, type NewContaServicoLink } from "@/lib/db/schema/contas-servicos"
import { handleApiError } from "@/lib/api-error"
import { validateRequest } from "@/lib/validation"
import { contaServicoLinkUpdateSchema } from "@/lib/contas-servicos"
import { autorizarCofre, logCofre } from "@/lib/contas-servicos-server"

export const dynamic = "force-dynamic"

function idsValidos(conta: string, link: string): { contaId: number; linkId: number } | null {
  const contaId = Number(conta)
  const linkId = Number(link)
  return Number.isInteger(contaId) && contaId > 0 && Number.isInteger(linkId) && linkId > 0
    ? { contaId, linkId }
    : null
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; linkId: string }> }
) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const p = await params
    const ids = idsValidos(p.id, p.linkId)
    if (!ids) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const body = await req.json()
    const parsed = validateRequest(contaServicoLinkUpdateSchema, body)
    if ("error" in parsed) return parsed.error

    const d = parsed.data
    const valores: NewContaServicoLink = { updatedAt: new Date() }
    if (d.titulo !== undefined) valores.titulo = d.titulo
    if (d.url !== undefined) valores.url = d.url
    if (d.tipo !== undefined) valores.tipo = d.tipo
    if (d.observacao !== undefined) valores.observacao = d.observacao || null

    const [atualizado] = await db
      .update(contasServicosLinks)
      .set(valores)
      .where(and(eq(contasServicosLinks.id, ids.linkId), eq(contasServicosLinks.contaId, ids.contaId)))
      .returning()

    if (!atualizado) return NextResponse.json({ error: "Link não encontrado" }, { status: 404 })

    await logCofre({
      acao: "editar_link",
      descricao: `Link "${atualizado.titulo}" atualizado`,
      entidade: "ContaServicoLink",
      entidadeId: atualizado.id,
      session: auth.session,
    })

    return NextResponse.json(atualizado)
  } catch (error) {
    return handleApiError(error, "PUT /api/admin/contas-servicos/[id]/links/[linkId]")
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; linkId: string }> }
) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const p = await params
    const ids = idsValidos(p.id, p.linkId)
    if (!ids) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const [removido] = await db
      .delete(contasServicosLinks)
      .where(and(eq(contasServicosLinks.id, ids.linkId), eq(contasServicosLinks.contaId, ids.contaId)))
      .returning()

    if (!removido) return NextResponse.json({ error: "Link não encontrado" }, { status: 404 })

    const [conta] = await db.select().from(contasServicos).where(eq(contasServicos.id, ids.contaId))
    await logCofre({
      acao: "excluir_link",
      descricao: `Link "${removido.titulo}" removido${conta ? ` da conta ${conta.nome}` : ""}`,
      entidade: "ContaServicoLink",
      entidadeId: removido.id,
      session: auth.session,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error, "DELETE /api/admin/contas-servicos/[id]/links/[linkId]")
  }
}
