import { z } from "zod"
import type { ContaServico } from "@/lib/db/schema/contas-servicos"

/** Serviços com logo oficial via Simple Icons CDN; "outro" usa ícone genérico. */
export const SERVICOS: Record<string, { label: string; slug: string | null }> = {
  google: { label: "Google", slug: "google" },
  microsoft: { label: "Microsoft", slug: "microsoft" },
  github: { label: "GitHub", slug: "github" },
  vercel: { label: "Vercel", slug: "vercel" },
  aws: { label: "AWS", slug: "amazonwebservices" },
  azure: { label: "Azure", slug: "microsoftazure" },
  cloudflare: { label: "Cloudflare", slug: "cloudflare" },
  digitalocean: { label: "DigitalOcean", slug: "digitalocean" },
  openai: { label: "OpenAI", slug: "openai" },
  meta: { label: "Meta", slug: "meta" },
  outro: { label: "Outro", slug: null },
}

export const TIPOS_SERVICO = Object.keys(SERVICOS) as [string, ...string[]]

export const TIPOS_LINK = ["link", "arquivo", "documento", "repositorio", "outro"] as const
export type TipoLink = (typeof TIPOS_LINK)[number]

export const LABEL_TIPO_LINK: Record<TipoLink, string> = {
  link: "Link",
  arquivo: "Arquivo",
  documento: "Documento",
  repositorio: "Repositório",
  outro: "Outro",
}

export function logoUrlParaTipo(tipo: string): string | null {
  const slug = SERVICOS[tipo]?.slug
  return slug ? `https://cdn.simpleicons.org/${slug}` : null
}

export const urlOpcional = z
  .string()
  .trim()
  .max(500, "URL muito longa")
  .optional()
  .nullable()
  .refine((v) => !v || /^https?:\/\//i.test(v), "URL inválida (use http:// ou https://)")

export const contaServicoSchema = z.object({
  tipo: z.enum(TIPOS_SERVICO).default("outro"),
  nome: z.string().trim().min(1, "Nome obrigatório").max(120, "Nome muito longo"),
  descricao: z.string().trim().max(2000, "Descrição muito longa").optional().nullable(),
  observacao: z.string().trim().max(5000, "Observação muito longa").optional().nullable(),
  usuario: z.string().trim().max(255, "Usuário muito longo").optional().nullable(),
  senha: z.string().max(1000, "Senha muito longa").optional().nullable(),
  secret: z.string().max(2000, "Secret muito longo").optional().nullable(),
  url: urlOpcional,
  ativo: z.boolean().default(true),
})

export const contaServicoUpdateSchema = contaServicoSchema.partial()

export const contaServicoLinkSchema = z.object({
  titulo: z.string().trim().min(1, "Título obrigatório").max(150, "Título muito longo"),
  url: z.string().trim().url("URL inválida").max(2000, "URL muito longa"),
  tipo: z.enum(TIPOS_LINK).default("link"),
  observacao: z.string().trim().max(2000, "Observação muito longa").optional().nullable(),
})

export const contaServicoLinkUpdateSchema = contaServicoLinkSchema.partial()

export const revelarCampoSchema = z.object({
  senhaAdmin: z.string().min(1, "Senha do administrador obrigatória"),
  campo: z.enum(["senha", "secret"]),
})

/** Nunca devolve o valor criptografado nem o segredo ao cliente. */
export function serializarConta(conta: ContaServico) {
  return {
    id: conta.id,
    tipo: conta.tipo,
    nome: conta.nome,
    descricao: conta.descricao,
    observacao: conta.observacao,
    usuario: conta.usuario,
    senha: null,
    secret: null,
    temSenha: Boolean(conta.senha),
    temSecret: Boolean(conta.secret),
    url: conta.url,
    ativo: conta.ativo,
    criadoPorId: conta.criadoPorId,
    criadoPorNome: conta.criadoPorNome,
    atualizadoPorId: conta.atualizadoPorId,
    atualizadoPorNome: conta.atualizadoPorNome,
    createdAt: conta.createdAt,
    updatedAt: conta.updatedAt,
    logoUrl: logoUrlParaTipo(conta.tipo),
  }
}

export type ContaServicoDTO = ReturnType<typeof serializarConta>
