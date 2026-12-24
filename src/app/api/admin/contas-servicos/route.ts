import { NextRequest, NextResponse } from "next/server"
import { desc } from "drizzle-orm"
import { db } from "@/lib/db"
import { contasServicos } from "@/lib/db/schema/contas-servicos"
import { encrypt } from "@/lib/crypto"
import { handleApiError } from "@/lib/api-error"
import { validateRequest } from "@/lib/validation"
import { contaServicoSchema, serializarConta } from "@/lib/contas-servicos"
import { autorizarCofre, logCofre } from "@/lib/contas-servicos-server"

export const dynamic = "force-dynamic"

export async function GET() {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const lista = await db.select().from(contasServicos).orderBy(desc(contasServicos.createdAt))
    return NextResponse.json(lista.map(serializarConta))
  } catch (error) {
    return handleApiError(error, "GET /api/admin/contas-servicos")
  }
}

export async function POST(req: NextRequest) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const body = await req.json()
    const parsed = validateRequest(contaServicoSchema, body)
    if ("error" in parsed) return parsed.error

    const d = parsed.data
    const [criada] = await db
      .insert(contasServicos)
      .values({
        tipo: d.tipo,
        nome: d.nome,
        descricao: d.descricao || null,
        observacao: d.observacao || null,
        usuario: d.usuario || null,
        senha: d.senha ? encrypt(d.senha) : null,
        secret: d.secret ? encrypt(d.secret) : null,
        url: d.url || null,
        porta: d.porta ?? null,
        ativo: d.ativo,
        criadoPorId: Number(auth.session.user.id) || null,
        criadoPorNome: auth.session.user.name ?? null,
      })
      .returning()

    await logCofre({
      acao: "criar",
      descricao: `Conta de serviço criada: ${criada.nome} (${criada.tipo})`,
      entidadeId: criada.id,
      session: auth.session,
    })

    return NextResponse.json(serializarConta(criada), { status: 201 })
  } catch (error) {
    return handleApiError(error, "POST /api/admin/contas-servicos")
  }
}
