import { NextRequest, NextResponse } from "next/server"
import { asc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { contasServicos, contasServicosLinks } from "@/lib/db/schema/contas-servicos"
import { handleApiError } from "@/lib/api-error"
import { validateRequest } from "@/lib/validation"
import { contaServicoLinkSchema } from "@/lib/contas-servicos"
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

    const links = await db
      .select()
      .from(contasServicosLinks)
      .where(eq(contasServicosLinks.contaId, contaId))
      .orderBy(asc(contasServicosLinks.createdAt))

    return NextResponse.json(links)
  } catch (error) {
    return handleApiError(error, "GET /api/admin/contas-servicos/[id]/links")
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const { id } = await params
    const contaId = idValido(id)
    if (!contaId) return NextResponse.json({ error: "ID inválido" }, { status: 400 })

    const [conta] = await db.select().from(contasServicos).where(eq(contasServicos.id, contaId))
    if (!conta) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

    const body = await req.json()
    const parsed = validateRequest(contaServicoLinkSchema, body)
    if ("error" in parsed) return parsed.error

    const d = parsed.data
    const [link] = await db
      .insert(contasServicosLinks)
      .values({
        contaId,
        titulo: d.titulo,
        url: d.url,
        tipo: d.tipo,
        observacao: d.observacao || null,
      })
      .returning()

    await logCofre({
      acao: "criar_link",
      descricao: `Link "${d.titulo}" adicionado à conta ${conta.nome}`,
      entidade: "ContaServicoLink",
      entidadeId: link.id,
      session: auth.session,
    })

    return NextResponse.json(link, { status: 201 })
  } catch (error) {
    return handleApiError(error, "POST /api/admin/contas-servicos/[id]/links")
  }
}
