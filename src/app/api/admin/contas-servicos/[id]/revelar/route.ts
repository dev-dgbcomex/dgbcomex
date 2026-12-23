import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { contasServicos } from "@/lib/db/schema/contas-servicos"
import { usuarios } from "@/lib/db/schema/usuarios"
import { decrypt } from "@/lib/crypto"
import { handleApiError } from "@/lib/api-error"
import { validateRequest } from "@/lib/validation"
import { revelarCampoSchema } from "@/lib/contas-servicos"
import { autorizarCofre, logCofre } from "@/lib/contas-servicos-server"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autorizarCofre()
  if ("error" in auth) return auth.error

  try {
    const { id } = await params
    const contaId = Number(id)
    if (!Number.isInteger(contaId) || contaId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }

    const body = await req.json()
    const parsed = validateRequest(revelarCampoSchema, body)
    if ("error" in parsed) return parsed.error

    const [conta] = await db.select().from(contasServicos).where(eq(contasServicos.id, contaId))
    if (!conta) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

    const adminId = Number(auth.session.user.id)
    const [admin] = Number.isFinite(adminId) && adminId > 0
      ? await db.select().from(usuarios).where(eq(usuarios.id, adminId)).limit(1)
      : []

    const senhaValida = Boolean(admin?.password && (await bcrypt.compare(parsed.data.senhaAdmin, admin.password)))
    if (!senhaValida) {
      await logCofre({
        acao: "revelar_falha",
        descricao: `Tentativa de revelação negada (${parsed.data.campo}) na conta ${conta.nome}`,
        entidadeId: contaId,
        session: auth.session,
      })
      return NextResponse.json({ error: "Senha do administrador incorreta" }, { status: 401 })
    }

    const valorCriptografado = parsed.data.campo === "senha" ? conta.senha : conta.secret
    if (!valorCriptografado) {
      return NextResponse.json({ error: "Campo sem valor cadastrado" }, { status: 404 })
    }

    await logCofre({
      acao: parsed.data.campo === "senha" ? "revelar_senha" : "revelar_secret",
      descricao: `Segredo revelado (${parsed.data.campo}) na conta ${conta.nome}`,
      entidadeId: contaId,
      session: auth.session,
    })

    return NextResponse.json(
      { valor: decrypt(valorCriptografado) },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    return handleApiError(error, "POST /api/admin/contas-servicos/[id]/revelar")
  }
}
