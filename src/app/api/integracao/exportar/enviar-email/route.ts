import { NextRequest, NextResponse } from "next/server"
import { requireAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { emailConfig } from "@/lib/db/schema/email-config"
import { usuarios } from "@/lib/db/schema/usuarios"
import { eq } from "drizzle-orm"
import { decrypt } from "@/lib/crypto"
import nodemailer from "nodemailer"

export const dynamic = "force-dynamic"

interface ArquivoAnexo {
  nome: string
  mime: string
  conteudoBase64: string
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth instanceof NextResponse) return auth
    const { userId } = auth

    const { assunto, html, arquivos } = await req.json()
    if (!assunto || !html || !Array.isArray(arquivos) || arquivos.length === 0) {
      return NextResponse.json(
        { error: "assunto, html e arquivos são obrigatórios" },
        { status: 400 }
      )
    }

    // E-mail do próprio usuário logado (destinatário).
    const [user] = await db.select().from(usuarios).where(eq(usuarios.id, userId)).limit(1)
    const destinatario = (user as any)?.email
    if (!destinatario) {
      return NextResponse.json({ error: "Usuário sem e-mail cadastrado" }, { status: 400 })
    }

    const configs = await db
      .select()
      .from(emailConfig)
      .where(eq(emailConfig.ativo, true))
      .limit(1)
    if (configs.length === 0) {
      return NextResponse.json({ error: "Sem config de e-mail ativa" }, { status: 400 })
    }
    const cfg = configs[0]

    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: decrypt(cfg.pass) },
    })

    const anexos = arquivos.map((a: ArquivoAnexo) => ({
      filename: a.nome,
      contentType: a.mime,
      content: Buffer.from(a.conteudoBase64, "base64"),
    }))

    await transport.sendMail({
      from: `"${cfg.fromName || "PDM Têxtil"}" <${cfg.user}>`,
      to: destinatario,
      subject: assunto,
      html,
      attachments: anexos,
    })
    transport.close()

    return NextResponse.json({ sent: 1, para: destinatario, anexos: arquivos.length })
  } catch (error: any) {
    console.error("[POST /api/integracao/exportar/enviar-email]", error)
    return NextResponse.json(
      { error: "Erro ao enviar e-mail com a exportação" },
      { status: 500 }
    )
  }
}
