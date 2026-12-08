import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { eq, sql } from "drizzle-orm"
import { excluirClienteCascade } from "@/lib/cliente-cascade"
import { registrarLog } from "@/lib/notificar"
import { podeGerenciarTudo } from "@/lib/permissoes"
import { digitosDocumento, formatarDocumento, validarDocumento } from "@/lib/documento"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth

    const { id } = await params

    const resultado = await db
      .select()
      .from(clientes)
      .where(eq(clientes.id, parseInt(id)))
      .limit(1)

    if (!resultado[0]) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 })
    }

    return NextResponse.json(resultado[0])
  } catch (error) {
    console.error("[GET /api/clientes/[id]]", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth
    const { id } = await params
    const body = await req.json()

    const {
      nome,
      cnpj,
      razaoSocial,
      email,
      emailNf,
      telefone,
      celular,
      contato,
      segmento,
      endereco,
      cidade,
      uf,
      inscricaoEstadual,
      status,
      idIntegracao,
    } = body

    if (!nome?.trim()) {
      return NextResponse.json({ error: "Nome é obrigatório" }, { status: 400 })
    }
    if (!cnpj?.trim()) {
      return NextResponse.json({ error: "CNPJ é obrigatório" }, { status: 400 })
    }

    const erroCnpj = validarDocumento(cnpj, "CNPJ")
    if (erroCnpj) return NextResponse.json({ error: erroCnpj }, { status: 400 })

    const cnpjFormatado = formatarDocumento(cnpj, "CNPJ")!
    const existenteCNPJ = await db
      .select()
      .from(clientes)
      .where(sql`regexp_replace(${clientes.cnpj}, '\\D', '', 'g') = ${digitosDocumento(cnpjFormatado)}`)
      .limit(1)

    if (existenteCNPJ[0] && existenteCNPJ[0].id !== parseInt(id)) {
      return NextResponse.json({ error: "CNPJ já cadastrado em outro cliente" }, { status: 409 })
    }

    if (idIntegracao) {
      const existenteIdInt = await db
        .select()
        .from(clientes)
        .where(eq(clientes.idIntegracao, idIntegracao))
        .limit(1)

      if (existenteIdInt[0] && existenteIdInt[0].id !== parseInt(id)) {
        return NextResponse.json(
          { error: "ID Integração já cadastrado em outro cliente" },
          { status: 409 }
        )
      }
    }

    const [clienteAtualizado] = await db
      .update(clientes)
      .set({
        nome: nome.trim(),
        cnpj: cnpjFormatado,
        razaoSocial: razaoSocial?.trim() || null,
        email: email?.trim() || null,
        emailNf: emailNf?.trim() || null,
        telefone: telefone?.trim() || null,
        celular: celular?.trim() || null,
        contato: contato?.trim() || null,
        segmento: segmento?.trim() || null,
        endereco: endereco?.trim() || null,
        cidade: cidade?.trim() || null,
        uf: uf?.trim() || null,
        inscricaoEstadual: inscricaoEstadual?.trim() || null,
        status: status?.trim() || "ATIVO",
        idIntegracao: idIntegracao || null,
        updatedAt: new Date(),
      })
      .where(eq(clientes.id, parseInt(id)))
      .returning()

    if (!clienteAtualizado) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 })
    }

    await registrarLog({
      tipo: "ATUALIZACAO",
      acao: "editar",
      descricao: `Cliente atualizado: ${clienteAtualizado.nome}`,
      entidade: "CrmCliente",
      entidadeId: clienteAtualizado.id,
      usuarioNome: auth.session.user?.name,
    })

    return NextResponse.json(clienteAtualizado)
  } catch (error: any) {
    console.error("[PUT /api/clientes/[id]]", error)
    if (error.code === "23505") {
      return NextResponse.json({ error: "CNPJ já cadastrado" }, { status: 409 })
    }
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth
    if (!podeGerenciarTudo(auth.session.user?.role)) {
      return NextResponse.json({ error: "Sem permissão para excluir" }, { status: 403 })
    }

    const { id } = await params

    const [cliente] = await db
      .select({ nome: clientes.nome })
      .from(clientes)
      .where(eq(clientes.id, parseInt(id)))
      .limit(1)

    await db.transaction((tx: any) => excluirClienteCascade(tx, parseInt(id)))

    await registrarLog({
      tipo: "ATUALIZACAO",
      acao: "excluir",
      descricao: `Cliente excluído: ${cliente?.nome || `cliente ${id}`}`,
      entidade: "CrmCliente",
      entidadeId: parseInt(id),
      usuarioNome: auth.session.user?.name,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[DELETE /api/clientes/[id]]", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
