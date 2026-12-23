import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { registrarLog } from "@/lib/log"

export interface SessaoCofre {
  user: {
    id?: string
    name?: string | null
    email?: string | null
    role?: string
  }
}

export async function autorizarCofre(): Promise<
  { session: SessaoCofre } | { error: NextResponse }
> {
  const session = await getServerSession(authOptions)
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUDO")) {
    return { error: NextResponse.json({ error: "Não autorizado" }, { status: 401 }) }
  }
  return { session: session as SessaoCofre }
}

export async function logCofre(params: {
  acao: string
  descricao: string
  entidade?: string
  entidadeId?: number | null
  session: SessaoCofre
}) {
  const id = Number(params.session.user.id)
  await registrarLog({
    tipo: "COFRE",
    acao: params.acao,
    descricao: params.descricao,
    entidade: params.entidade ?? "ContaServico",
    entidadeId: params.entidadeId ?? null,
    usuarioId: Number.isFinite(id) && id > 0 ? id : null,
    usuarioNome: params.session.user.name ?? params.session.user.email ?? null,
  })
}
