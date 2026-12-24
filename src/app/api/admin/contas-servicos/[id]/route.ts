import { NextRequest, NextResponse } from "next/server"
import { asc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import {
  contasServicos,
  contasServicosLinks,
  type NewContaServico,
} from "@/lib/db/schema/contas-servicos"
import { encrypt } from "@/lib/crypto"
import { handleApiError } from "@/lib/api-error"
import { validateRequest } from "@/lib/validation"
import { contaServicoUpdateSchema, serializarConta } from "@/lib/contas-servicos"
import { autorizarCofre, logCofre } from "@/lib/contas-servicos-server"

export const dynamic = "force-dynamic"

function idValido(valor: string): number | null {
  const id = Number(valor)
  return Number.isInteger(id) && id > 0 ? id : null
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const { id } = await params
    const contaId = idValido(id)
    if (!contaId) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const [conta] = await db.select().from(contasServicos).where(eq(contasServicos.id, contaId))
    if (!conta) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

    const links = await db
      .select()
      .from(contasServicosLinks)
      .where(eq(contasServicosLinks.contaId, contaId))
      .orderBy(asc(contasServicosLinks.createdAt))

    return NextResponse.json({ ...serializarConta(conta), links })
  } catch (error) {
    return handleApiError(error, "GET /api/admin/contas-servicos/[id]")
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const { id } = await params
    const contaId = idValido(id)
    if (!contaId) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const body = await req.json()
    const parsed = validateRequest(contaServicoUpdateSchema, body)
    if ("error" in parsed) return parsed.error

    const d = parsed.data
    const valores: NewContaServico = { updatedAt: new Date() }
    if (d.tipo !== undefined) valores.tipo = d.tipo
    if (d.nome !== undefined) valores.nome = d.nome
    if (d.descricao !== undefined) valores.descricao = d.descricao || null
    if (d.observacao !== undefined) valores.observacao = d.observacao || null
    if (d.usuario !== undefined) valores.usuario = d.usuario || null
    if (d.url !== undefined) valores.url = d.url || null
    if (d.porta !== undefined) valores.porta = d.porta ?? null
    if (d.ativo !== undefined) valores.ativo = d.ativo
    if ("senha" in d) valores.senha = d.senha ? encrypt(d.senha) : null
    if ("secret" in d) valores.secret = d.secret ? encrypt(d.secret) : null
    valores.atualizadoPorId = Number(auth.session.user.id) || null
    valores.atualizadoPorNome = auth.session.user.name ?? null

    const [atualizada] = await db
      .update(contasServicos)
      .set(valores)
      .where(eq(contasServicos.id, contaId))
      .returning()

    if (!atualizada) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

    await logCofre({
      acao: "editar",
      descricao: `Conta de serviço atualizada: ${atualizada.nome}`,
      entidadeId: contaId,
      session: auth.session,
    })

    return NextResponse.json(serializarConta(atualizada))
  } catch (error) {
    return handleApiError(error, "PUT /api/admin/contas-servicos/[id]")
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const { id } = await params
    const contaId = idValido(id)
    if (!contaId) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const [removida] = await db
      .delete(contasServicos)
      .where(eq(contasServicos.id, contaId))
      .returning()

    if (!removida) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

    await logCofre({
      acao: "excluir",
      descricao: `Conta de serviço excluída: ${removida.nome}`,
      entidadeId: contaId,
      session: auth.session,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error, "DELETE /api/admin/contas-servicos/[id]")
  }
}
