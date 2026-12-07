import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { crmOportunidades } from "@/lib/db/schema/crm-oportunidades"
import { crmPedidosVenda } from "@/lib/db/schema/crm-pedidos-venda"
import { crmFaturamentos } from "@/lib/db/schema/crm-faturamentos"
import { crmFaturamentoItens } from "@/lib/db/schema/crm-faturamento-itens"
import { crmPessoas } from "@/lib/db/schema/crm-pessoas"
import { crmVisitantes } from "@/lib/db/schema/crm-visitantes"
import { crmContatos } from "@/lib/db/schema/crm-contatos"
import { clientes } from "@/lib/db/schema/clientes"
import { usuarios } from "@/lib/db/schema/usuarios"
import { eq, desc, like, or, sql, inArray } from "drizzle-orm"
import { registrarLog, notificar } from "@/lib/notificar"
import { notificarAtividadeComercial } from "@/lib/crm/notificar-atividade"
import { inserirTimelineEvento } from "@/lib/crm-timeline"
import { idsPessoasDoCliente, clienteIdDaPessoa } from "@/lib/crm/cliente-relacionamentos"
import { processarAutomacaoCRM } from "@/lib/crm/automacoes-crm"
import { validarCamposObrigatoriosOportunidade } from "@/lib/crm/validacao-oportunidade"

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search")
    const status = searchParams.get("status")
    const empresaId = searchParams.get("empresaId")
    const clienteId = searchParams.get("clienteId")
    const mine = searchParams.get("mine")
    const arquivado = searchParams.get("arquivado")

    let conditions = []
    if (status) conditions.push(eq(crmOportunidades.status, status))
    if (arquivado === "true") conditions.push(eq(crmOportunidades.arquivado, true))
    else if (arquivado !== "todos") conditions.push(eq(crmOportunidades.arquivado, false))
    if (empresaId) conditions.push(eq(crmOportunidades.empresaId, parseInt(empresaId)))
    if (clienteId) {
      // Negocio do cliente: o que foi lancado direto no cliente + o que veio
      // das pessoas do CRM que viraram este cliente.
      const cliente = parseInt(clienteId)
      const pessoas = await idsPessoasDoCliente(cliente)
      const partes: any[] = [eq(crmOportunidades.clienteId, cliente)]
      if (pessoas.length > 0) partes.push(inArray(crmOportunidades.empresaId, pessoas))
      conditions.push(or(...partes))
    }
    if (
      mine === "true" &&
      (auth.session.user?.role ?? "") !== "ADMIN" &&
      (auth.session.user?.role ?? "") !== "SUDO"
    ) {
      conditions.push(eq(crmOportunidades.responsavelId, auth.userId))
    }
    if (search) {
      conditions.push(
        or(
          like(crmOportunidades.titulo, `%${search}%`),
          like(crmPessoas.razaoSocial, `%${search}%`),
          like(crmPessoas.nomeFantasia, `%${search}%`)
        )
      )
    }

    const where =
      conditions.length > 0
        ? sql`${conditions.reduce((a: any, b: any) => sql`${a} AND ${b}`)}`
        : undefined

    const lista = await db
      .select({
        id: crmOportunidades.id,
        titulo: crmOportunidades.titulo,
        descricao: crmOportunidades.descricao,
        valorEstimado: crmOportunidades.valorEstimado,
        temPedidoVenda: sql<boolean>`exists (
          select 1
          from ${crmPedidosVenda}
          where ${crmPedidosVenda.oportunidadeId} = ${crmOportunidades.id}
        )`,
        statusPedidoVenda: sql<string | null>`(
          select case
            when count(*) filter (where upper(${crmPedidosVenda.status}) = 'FATURADO') > 0 then 'FATURADO'
            when count(*) filter (where upper(${crmPedidosVenda.status}) = 'PARCIAL') > 0 then 'PARCIAL'
            when count(*) filter (where upper(${crmPedidosVenda.status}) = 'CANCELADO') > 0 then 'CANCELADO'
            when count(*) > 0 then 'ABERTO'
            else null
          end
          from ${crmPedidosVenda}
          where ${crmPedidosVenda.oportunidadeId} = ${crmOportunidades.id}
        )`,
        valorFaturado: sql<string>`coalesce((
          select sum(${crmFaturamentoItens.valorTotal})
          from ${crmFaturamentoItens}
          inner join ${crmFaturamentos}
            on ${crmFaturamentoItens.faturamentoId} = ${crmFaturamentos.id}
          where ${crmFaturamentos.oportunidadeId} = ${crmOportunidades.id}
            and upper(${crmFaturamentos.status}) <> 'CANCELADO'
        ), 0)`,
        status: crmOportunidades.status,
        leadId: crmOportunidades.leadId,
        empresaId: crmOportunidades.empresaId,
        empresaNome: crmPessoas.razaoSocial,
        clienteId: crmOportunidades.clienteId,
        clienteNome: clientes.nome,
        contatoId: crmOportunidades.contatoId,
        responsavelId: crmOportunidades.responsavelId,
        responsavelNome: usuarios.name,
        dataFechamentoPrevista: crmOportunidades.dataFechamentoPrevista,
        probabilidade: crmOportunidades.probabilidade,
        motivoPerda: crmOportunidades.motivoPerda,
        arquivado: crmOportunidades.arquivado,
        arquivadoEm: crmOportunidades.arquivadoEm,
        arquivadoPorNome: crmOportunidades.arquivadoPorNome,
        createdAt: crmOportunidades.createdAt,
        updatedAt: crmOportunidades.updatedAt,
      })
      .from(crmOportunidades)
      .leftJoin(crmPessoas, eq(crmOportunidades.empresaId, crmPessoas.id))
      .leftJoin(clientes, eq(crmOportunidades.clienteId, clientes.id))
      .leftJoin(usuarios, eq(crmOportunidades.responsavelId, usuarios.id))
      .where(where)
      .orderBy(desc(crmOportunidades.createdAt))

    return NextResponse.json(lista)
  } catch (error) {
    console.error("[GET /api/crm/oportunidades]", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth
    const session = auth.session
    const userId = auth.userId

    const body = await req.json()

    // Negocio lancado em uma pessoa ja promovida fica vinculado ao cliente.
    const clienteId = body.clienteId || (await clienteIdDaPessoa(body.empresaId))
    const statusInicial = String(body.status || "NOVO").toUpperCase()
    if (statusInicial === "FECHADO_GANHO" || statusInicial === "GANHO") {
      return NextResponse.json(
        { error: "Crie a oportunidade como NOVO e marque como ganha após vincular um pedido do ERP" },
        { status: 400 }
      )
    }

    const validacaoCriacao = validarCamposObrigatoriosOportunidade({
      status: statusInicial,
      valorEstimado: body.valorEstimado,
      probabilidade: body.probabilidade,
    })

    if (!validacaoCriacao.valido) {
      return NextResponse.json(
        {
          error: validacaoCriacao.mensagem,
          validacaoObrigatoria: validacaoCriacao,
        },
        { status: 409 }
      )
    }

    const [nova] = await db
      .insert(crmOportunidades)
      .values({
        titulo: body.titulo,
        descricao: body.descricao || null,
        valorEstimado: body.valorEstimado || null,
        leadId: body.leadId || null,
        empresaId: body.empresaId || null,
        clienteId: clienteId || null,
        contatoId: body.contatoId || null,
        responsavelId: body.responsavelId || userId,
        dataFechamentoPrevista: body.dataFechamentoPrevista || null,
        probabilidade: body.probabilidade || 0,
        status: statusInicial,
      })
      .returning()

    const automacao = await processarAutomacaoCRM({
      entidade: "OPORTUNIDADE",
      entidadeId: nova.id,
      acao: "CRIAR",
      statusNovo: statusInicial,
      autor: { id: userId, nome: session.user.name },
      origem: "API",
      contexto: { empresaId: nova.empresaId, clienteId: nova.clienteId },
    })

    await registrarLog({
      tipo: "CADASTRO",
      acao: "criar",
      descricao: `Oportunidade criada: ${nova.titulo}`,
      entidade: "CrmOportunidade",
      entidadeId: nova.id,
      usuarioNome: session.user.name,
    })

    if (nova.empresaId || nova.clienteId) {
      await inserirTimelineEvento({
        empresaId: nova.empresaId,
        clienteId: nova.clienteId,
        tipo: "OPORTUNIDADE",
        descricao: `Oportunidade "${nova.titulo}" criada`,
        metadados: { oportunidadeId: nova.id },
      })
    }

    await notificar(
      "OPORTUNIDADE_CRIADA",
      `Oportunidade criada: ${nova.titulo}`,
      `/comercial/crm/oportunidades/${nova.id}`,
      session.user.name
    )

    await notificarAtividadeComercial({
      acao: "criou a oportunidade",
      entidade: "Oportunidade",
      registro: nova.titulo,
      link: `/comercial/crm/oportunidades/${nova.id}`,
      usuarioNome: session.user.name,
      usuarioId: userId,
    })

    return NextResponse.json({ ...nova, automacao }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/crm/oportunidades]", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
