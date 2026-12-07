import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { ilike, or, desc, eq, sql } from "drizzle-orm"
import { getTableColumns } from "drizzle-orm/utils"
import { contadoresCliente } from "@/lib/crm/contadores-listagem"
import { registrarLog } from "@/lib/notificar"
import { digitosDocumento, formatarDocumento, validarDocumento } from "@/lib/documento"

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth

    const { searchParams } = new URL(req.url)
    const q = searchParams.get("q")?.trim() || ""
    const todos = searchParams.get("todos") === "1"

    let resultados

    if (q.length >= 2) {
      resultados = await db
        .select({ ...getTableColumns(clientes), ...contadoresCliente() })
        .from(clientes)
        .where(
          or(
            ilike(clientes.nome, `%${q}%`),
            ilike(clientes.cnpj, `%${q}%`),
            ilike(clientes.razaoSocial, `%${q}%`)
          )
        )
        .orderBy(desc(clientes.createdAt))
        .limit(todos ? 10000 : 20)
    } else {
      resultados = await db
        .select({ ...getTableColumns(clientes), ...contadoresCliente() })
        .from(clientes)
        .orderBy(desc(clientes.createdAt))
        .limit(todos ? 10000 : 20)
    }

    return NextResponse.json(resultados)
  } catch (error) {
    console.error("[GET /api/clientes]", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth

    let body
    try {
      body = await req.json()
    } catch {
      body = {}
    }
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
    const existente = await db
      .select()
      .from(clientes)
      .where(sql`regexp_replace(${clientes.cnpj}, '\\D', '', 'g') = ${digitosDocumento(cnpjFormatado)}`)
      .limit(1)

    if (existente[0]) {
      return NextResponse.json({ error: "CNPJ já cadastrado" }, { status: 409 })
    }

    const [novoCliente] = await db
      .insert(clientes)
      .values({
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
        status: status?.trim() || "ATIVO",
        idIntegracao: idIntegracao || null,
      })
      .returning()

    await registrarLog({
      tipo: "CADASTRO",
      acao: "criar",
      descricao: `Cliente criado: ${novoCliente.nome}`,
      entidade: "CrmCliente",
      entidadeId: novoCliente.id,
      usuarioNome: auth.session.user?.name,
    })

    return NextResponse.json(novoCliente, { status: 201 })
  } catch (error: unknown) {
    console.error("[POST /api/clientes]", error)
    if ((error as { code?: string })?.code === "23505") {
      return NextResponse.json({ error: "CNPJ já cadastrado" }, { status: 409 })
    }
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
