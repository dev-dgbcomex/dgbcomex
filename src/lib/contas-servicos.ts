import { z } from "zod"
import type { ContaServico } from "@/lib/db/schema/contas-servicos"

export type CategoriaConta =
  | "servico"
  | "social"
  | "equipamento"
  | "fabricante"
  | "outro"

export interface EntradaServico {
  label: string
  slug: string | null
  categoria: CategoriaConta
  icone?: string
  logoUrl?: string
}

export const CATEGORIAS_CONTA: { id: CategoriaConta; label: string }[] = [
  { id: "servico", label: "Serviços online" },
  { id: "social", label: "Redes sociais" },
  { id: "equipamento", label: "Equipamentos" },
  { id: "fabricante", label: "Fabricantes de equipamentos" },
  { id: "outro", label: "Outros" },
]

/** Serviços, redes sociais e equipamentos com logo oficial ou ícone próprio. */
export const SERVICOS: Record<string, EntradaServico> = {
  google: { label: "Google", slug: "google", categoria: "servico" },
  microsoft: { label: "Microsoft", slug: "microsoft", categoria: "servico" },
  github: { label: "GitHub", slug: "github", categoria: "servico" },
  vercel: { label: "Vercel", slug: "vercel", categoria: "servico" },
  aws: { label: "AWS", slug: "amazonwebservices", categoria: "servico" },
  azure: { label: "Azure", slug: "microsoftazure", categoria: "servico" },
  cloudflare: { label: "Cloudflare", slug: "cloudflare", categoria: "servico" },
  digitalocean: { label: "DigitalOcean", slug: "digitalocean", categoria: "servico" },
  openai: { label: "OpenAI", slug: "openai", categoria: "servico" },
  meta: { label: "Meta", slug: "meta", categoria: "servico" },
  locaweb: {
    label: "Locaweb",
    slug: null,
    categoria: "servico",
    icone: "Globe",
    logoUrl:
      "https://cdn.brandfetch.io/domain/locaweb.com.br/fallback/lettermark/theme/dark/h/400/w/400/logo?c=1bfwsmEH20zzEfSNTed",
  },
  registrobr: {
    label: "Registro.br",
    slug: null,
    categoria: "servico",
    icone: "Globe",
    logoUrl: "https://cdn.brandfetch.io/domain/registro.br/logo/icon?c=1bfwsmEH20zzEfSNTed",
  },
  ftp: { label: "FTP", slug: null, categoria: "servico", icone: "FolderOpen" },

  instagram: { label: "Instagram", slug: "instagram", categoria: "social" },
  facebook: { label: "Facebook", slug: "facebook", categoria: "social" },
  linkedin: {
    label: "LinkedIn",
    slug: null,
    categoria: "social",
    icone: "BriefcaseBusiness",
    logoUrl: "https://cdn.jsdelivr.net/npm/simple-icons@13/icons/linkedin.svg",
  },
  x: { label: "X (Twitter)", slug: "x", categoria: "social" },
  youtube: { label: "YouTube", slug: "youtube", categoria: "social" },
  tiktok: { label: "TikTok", slug: "tiktok", categoria: "social" },
  whatsapp: { label: "WhatsApp", slug: "whatsapp", categoria: "social" },
  telegram: { label: "Telegram", slug: "telegram", categoria: "social" },
  threads: { label: "Threads", slug: "threads", categoria: "social" },
  pinterest: { label: "Pinterest", slug: "pinterest", categoria: "social" },
  bluesky: { label: "Bluesky", slug: "bluesky", categoria: "social" },

  router: { label: "Router", slug: null, categoria: "equipamento", icone: "Router" },
  servidor: { label: "Servidor", slug: null, categoria: "equipamento", icone: "Server" },
  dvd: { label: "DVD", slug: null, categoria: "equipamento", icone: "Disc3" },
  switch: { label: "Switch", slug: null, categoria: "equipamento", icone: "Network" },
  firewall: { label: "Firewall", slug: null, categoria: "equipamento", icone: "Shield" },
  nas: { label: "NAS / Armazenamento", slug: null, categoria: "equipamento", icone: "HardDrive" },
  modem: { label: "Modem / ONU", slug: null, categoria: "equipamento", icone: "Wifi" },
  nobreak: { label: "Nobreak / UPS", slug: null, categoria: "equipamento", icone: "BatteryCharging" },
  impressora: { label: "Impressora", slug: null, categoria: "equipamento", icone: "Printer" },
  camera: { label: "Câmera / CFTV", slug: null, categoria: "equipamento", icone: "Camera" },
  computador: { label: "Computador / PC", slug: null, categoria: "equipamento", icone: "Monitor" },
  notebook: { label: "Notebook", slug: null, categoria: "equipamento", icone: "Laptop" },
  celular: { label: "Celular", slug: null, categoria: "equipamento", icone: "Smartphone" },
  telefone: { label: "Telefone / PABX", slug: null, categoria: "equipamento", icone: "Phone" },
  tv: { label: "TV / Monitor", slug: null, categoria: "equipamento", icone: "Tv" },
  projetor: { label: "Projetor", slug: null, categoria: "equipamento", icone: "Projector" },

  mikrotik: { label: "MikroTik", slug: "mikrotik", categoria: "fabricante" },
  cisco: { label: "Cisco", slug: "cisco", categoria: "fabricante" },
  ubiquiti: { label: "Ubiquiti", slug: "ubiquiti", categoria: "fabricante" },
  synology: { label: "Synology", slug: "synology", categoria: "fabricante" },
  dell: { label: "Dell", slug: "dell", categoria: "fabricante" },
  hp: { label: "HP", slug: "hp", categoria: "fabricante" },

  outro: { label: "Outro", slug: null, categoria: "outro", icone: "KeyRound" },
}

export const TIPOS_SERVICO = Object.keys(SERVICOS) as [string, ...string[]]

export function servicosPorCategoria(categoria: CategoriaConta): [string, EntradaServico][] {
  return Object.entries(SERVICOS).filter(([, item]) => item.categoria === categoria)
}

export function logoUrlParaTipo(tipo: string): string | null {
  const item = SERVICOS[tipo]
  if (!item) return null
  return item.logoUrl ?? (item.slug ? `https://cdn.simpleicons.org/${item.slug}` : null)
}

export function categoriaParaTipo(tipo: string): CategoriaConta {
  return SERVICOS[tipo]?.categoria ?? "outro"
}

export function iconeParaTipo(tipo: string): string {
  return SERVICOS[tipo]?.icone ?? "KeyRound"
}

export const TIPOS_LINK = ["link", "arquivo", "documento", "repositorio", "outro"] as const
export type TipoLink = (typeof TIPOS_LINK)[number]

export const LABEL_TIPO_LINK: Record<TipoLink, string> = {
  link: "Link",
  arquivo: "Arquivo",
  documento: "Documento",
  repositorio: "Repositório",
  outro: "Outro",
}

const ESQUEMAS_BLOQUEADOS = /^(javascript|data|vbscript|file|blob):/i
const ESQUEMA_CLICAVEL = /^(https?|ftps?):\/\//i

export function ehUrlClicavel(valor: string | null | undefined): boolean {
  return Boolean(valor && ESQUEMA_CLICAVEL.test(valor))
}

export const urlOpcional = z
  .string()
  .trim()
  .max(500, "Endereço muito longo")
  .optional()
  .nullable()
  .refine(
    (v) => !v || (!/[\s<>"']/.test(v) && !ESQUEMAS_BLOQUEADOS.test(v)),
    "Endereço inválido (informe host, IP ou URL como https://, mqtt://, ftp://, ssh://)"
  )

export const portaOpcional = z.preprocess(
  (v) => {
    if (v === "" || v === null || v === undefined) return null
    if (typeof v === "number") return v
    if (typeof v === "string" && /^\d+$/.test(v.trim())) return Number(v.trim())
    return v
  },
  z
    .number()
    .int("Porta inválida")
    .min(1, "Porta deve estar entre 1 e 65535")
    .max(65535, "Porta deve estar entre 1 e 65535")
    .nullable()
    .optional()
)

export const contaServicoSchema = z.object({
  tipo: z.enum(TIPOS_SERVICO).default("outro"),
  nome: z.string().trim().min(1, "Nome obrigatório").max(120, "Nome muito longo"),
  descricao: z.string().trim().max(2000, "Descrição muito longa").optional().nullable(),
  observacao: z.string().trim().max(5000, "Observação muito longa").optional().nullable(),
  usuario: z.string().trim().max(255, "Usuário muito longo").optional().nullable(),
  senha: z.string().max(1000, "Senha muito longa").optional().nullable(),
  secret: z.string().max(2000, "Secret muito longo").optional().nullable(),
  url: urlOpcional,
  porta: portaOpcional,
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
    tipoLabel: SERVICOS[conta.tipo]?.label ?? conta.tipo,
    categoria: categoriaParaTipo(conta.tipo),
    nome: conta.nome,
    descricao: conta.descricao,
    observacao: conta.observacao,
    usuario: conta.usuario,
    senha: null,
    secret: null,
    temSenha: Boolean(conta.senha),
    temSecret: Boolean(conta.secret),
    url: conta.url,
    porta: conta.porta,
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
