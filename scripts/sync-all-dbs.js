const { Pool } = require("pg")
require("dotenv").config({ path: ".env.local" })

const MIGRATION_SQL = `
-- ============================================
-- Sincronizar o warehouse local com o Neon (principal)
-- ============================================

-- status: flag de exibicao no kanban (coluna do board)
DO $$ BEGIN
  ALTER TABLE status ADD COLUMN IF NOT EXISTS exibir_kanban boolean DEFAULT true;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- status_acoes: gatilhos (acoes) executados ao mover para o status
CREATE TABLE IF NOT EXISTS status_acoes (
  id SERIAL PRIMARY KEY,
  status_id INTEGER NOT NULL REFERENCES status(id) ON DELETE CASCADE,
  acao VARCHAR(50) NOT NULL,
  parametros JSONB DEFAULT '{}'::jsonb,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_status_acoes_status_id ON status_acoes (status_id);

-- status: fluxo padrao de propostas
INSERT INTO status (nome, rotulo, tipo, cor, ordem, ativo, exibir_kanban) VALUES
  ('ENVIADA', 'Enviada', 'PROPOSTA', '#3b82f6', 1, true, true),
  ('ACEITA', 'Aceita', 'PROPOSTA', '#22c55e', 2, true, true),
  ('RECUSADA', 'Recusada', 'PROPOSTA', '#ef4444', 3, true, true),
  ('REVISAO', 'Em Revisão', 'PROPOSTA', '#f59e0b', 4, true, true)
ON CONFLICT DO NOTHING;

-- clientes: status cadastral usado pelo cadastro de Lead/Cliente
DO $$ BEGIN
  ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS status varchar(30) DEFAULT 'ATIVO';
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
UPDATE public.clientes SET status = 'ATIVO' WHERE status IS NULL;
DO $$ BEGIN
  ALTER TABLE public.clientes ALTER COLUMN status SET NOT NULL;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

INSERT INTO status (nome, rotulo, tipo, cor, ordem, ativo, exibir_kanban) VALUES
  ('NOVO', 'Novo', 'LEAD', '#3b82f6', 1, true, false),
  ('QUALIFICADO', 'Qualificado', 'LEAD', '#10b981', 2, true, false),
  ('CONVERTIDO_CLIENTE', 'Cliente', 'LEAD', '#22c55e', 3, true, false),
  ('PERDIDO', 'Perdido', 'LEAD', '#ef4444', 4, true, false),
  ('INATIVO', 'Inativo', 'LEAD', '#94a3b8', 5, true, false),
  ('ATIVO', 'Ativo', 'CLIENTE', '#22c55e', 1, true, false),
  ('INATIVO', 'Inativo', 'CLIENTE', '#94a3b8', 2, true, false)
ON CONFLICT (nome, tipo) DO NOTHING;

-- notificacao_regras: atividade comercial entre contas (in-app + e-mail)
INSERT INTO notificacao_regras (tipo, roles) VALUES ('ATIVIDADE_COMERCIAL', '["COMERCIAL","CRM"]'::jsonb)
ON CONFLICT (tipo) DO NOTHING;

-- notificacao_regras: perfis que recebem TODAS as notificacoes (administradores)
INSERT INTO notificacao_regras (tipo, roles) VALUES ('TODOS', '["ADMIN","SUDO"]'::jsonb)
ON CONFLICT (tipo) DO NOTHING;

CREATE TABLE IF NOT EXISTS campo_visibilidade (
  id SERIAL PRIMARY KEY,
  cadastro VARCHAR(80) NOT NULL,
  campo VARCHAR(80) NOT NULL,
  roles_ocultos JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now(),
  CONSTRAINT campo_visibilidade_cadastro_campo_key UNIQUE (cadastro, campo)
);
INSERT INTO campo_visibilidade (cadastro, campo, roles_ocultos) VALUES ('CRM_VISITA_DETALHE', 'proposta_vinculada', '["COMERCIAL"]'::jsonb)
ON CONFLICT (cadastro, campo) DO NOTHING;

-- crm_leads: tarja de promocao para cliente
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS promovida_cliente boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS promovido_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS promovido_por integer REFERENCES usuarios(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS promovido_por_nome varchar(255);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_leads_promovida_cliente ON crm_leads (promovida_cliente);
UPDATE crm_leads p
SET promovida_cliente = true,
    promovido_em = COALESCE(c.created_at, p.updated_at, p.created_at)
FROM clientes c
WHERE p.cliente_id = c.id AND p.promovida_cliente = false;

-- crm_leads: arquivamento e status Possível Cliente
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS arquivado boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS arquivado_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS arquivado_por integer REFERENCES usuarios(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS arquivado_por_nome varchar(255);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_leads_arquivado ON crm_leads (arquivado);

-- crm_oportunidades: arquivamento de negócios fechados (não muda o status)
DO $$ BEGIN
  ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado boolean NOT NULL DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_por integer REFERENCES usuarios(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS arquivado_por_nome varchar(255);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_oportunidades_arquivado ON crm_oportunidades (arquivado);
INSERT INTO status (nome, rotulo, tipo, cor, ordem, ativo, exibir_kanban)
VALUES ('POSSIVEL_CLIENTE', 'Possível Cliente', 'LEAD', '#8b5cf6', 3, true, true)
ON CONFLICT (nome, tipo) DO NOTHING;
UPDATE status SET exibir_kanban = true, ativo = true
WHERE tipo = 'LEAD' AND nome IN ('NOVO', 'QUALIFICADO', 'POSSIVEL_CLIENTE', 'PERDIDO', 'INATIVO');
UPDATE status SET exibir_kanban = false, rotulo = 'Cliente', ordem = 6
WHERE tipo = 'LEAD' AND nome = 'CONVERTIDO_CLIENTE';

-- crm_contatos: adicionar cliente_id
DO $$ BEGIN
  ALTER TABLE crm_contatos ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
-- crm_contatos: empresa_id deixa de ser obrigatorio (contato de cliente ou avulso)
DO $$ BEGIN
  ALTER TABLE crm_contatos ALTER COLUMN lead_id DROP NOT NULL;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- crm_timeline_eventos: timeline tambem do cliente (empresa_id deixa de ser obrigatorio)
DO $$ BEGIN
  ALTER TABLE crm_timeline_eventos ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_timeline_eventos ALTER COLUMN lead_id DROP NOT NULL;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_timeline_eventos_cliente_id ON crm_timeline_eventos (cliente_id);

-- crm_whatsapp_mensagens: conversa tambem do cliente
DO $$ BEGIN
  ALTER TABLE crm_whatsapp_mensagens ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_whatsapp_mensagens_cliente_id ON crm_whatsapp_mensagens (cliente_id);

-- Negocio da pessoa promovida passa a apontar para o cliente
UPDATE crm_oportunidades o SET cliente_id = p.cliente_id
FROM crm_leads p
WHERE o.lead_id = p.id AND p.cliente_id IS NOT NULL AND o.cliente_id IS NULL;
UPDATE crm_propostas pr SET cliente_id = p.cliente_id
FROM crm_leads p
WHERE pr.lead_id = p.id AND p.cliente_id IS NOT NULL AND pr.cliente_id IS NULL;
UPDATE crm_visitas v SET cliente_id = p.cliente_id
FROM crm_leads p
WHERE v.lead_id = p.id AND p.cliente_id IS NOT NULL AND v.cliente_id IS NULL;

-- usuarios: celular whatsapp do representante
DO $$ BEGIN
  ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS cel_whatsapp varchar(20);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_visitas: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS hora varchar(5);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_in_time timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_out_time timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_in_lat double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_in_lng double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_out_lat double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS check_out_lng double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS duracao_estimada integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS endereco_lat double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS endereco_lng double precision;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
-- crm_visitas: empresa_id deixa de ser obrigatorio (visita de cliente ou avulsa)
DO $$ BEGIN
  ALTER TABLE crm_visitas ALTER COLUMN lead_id DROP NOT NULL;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

-- crm_visitas_localizacoes: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE crm_visitas_localizacoes ADD COLUMN IF NOT EXISTS observacao text;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas_localizacoes ADD COLUMN IF NOT EXISTS foto_url varchar(500);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas_localizacoes ADD COLUMN IF NOT EXISTS tipo varchar(50);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas_localizacoes ADD COLUMN IF NOT EXISTS criado_por integer REFERENCES usuarios(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitas_localizacoes ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now();
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_notificacoes: adicionar metadados
DO $$ BEGIN
  ALTER TABLE crm_notificacoes ADD COLUMN IF NOT EXISTS metadados jsonb;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_leads: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS tipo_pessoa varchar(10);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS cpf varchar(14);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- requisicoes_corte: quem pediu, para quem e quando (o codigo ja lia; o banco nao tinha).
-- Mesma classe de bug do crm_leads: o schema declara, o banco ficou para tras.
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS data_solicitacao date;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS data_entrega date;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS cliente_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS cliente_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS fornecedor_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS fornecedor_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS representante_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte ADD COLUMN IF NOT EXISTS representante_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- requisicoes_corte_itens: os mesmos quatro pares, agora no item
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS cliente_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS cliente_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS fornecedor_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS fornecedor_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS representante_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE requisicoes_corte_itens ADD COLUMN IF NOT EXISTS representante_nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- Tabelas que o schema declara e o banco nao tinha. Mesmo SQL do
-- criar-tabelas-faltantes.js, que aplicou no banco principal.
DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS email_agendados (
    id serial PRIMARY KEY, nome varchar(255) NOT NULL DEFAULT '', para varchar(50) NOT NULL,
    assunto varchar(500) NOT NULL DEFAULT '', preheader varchar(255) DEFAULT '',
    html text NOT NULL DEFAULT '', listas json, modo_envio varchar(20) DEFAULT 'bcc',
    remetente varchar(20) DEFAULT 'sistema', agendado_para timestamp,
    status varchar(20) NOT NULL DEFAULT 'rascunho', enviado_em timestamp, erro text,
    criado_por integer REFERENCES usuarios(id), created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_email_agendados_status ON email_agendados (status);

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS crm_email_config (
    id serial PRIMARY KEY, host varchar(255) NOT NULL DEFAULT 'smtp.gmail.com',
    port integer NOT NULL DEFAULT 587, "user" varchar(255) NOT NULL, pass varchar(255) NOT NULL,
    from_name varchar(255) DEFAULT 'PDM PRO TEXTIL - CRM', reply_to varchar(255),
    ativo boolean DEFAULT true, created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS crm_notificacoes (
    id serial PRIMARY KEY, titulo varchar(255) NOT NULL, mensagem text,
    tipo varchar(50) NOT NULL DEFAULT 'lead_nuevo', lida boolean NOT NULL DEFAULT false,
    link varchar(500), metadados jsonb DEFAULT '{}'::jsonb, created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_crm_notificacoes_lida ON crm_notificacoes (lida);

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS crm_visitas_localizacoes (
    id serial PRIMARY KEY, visita_id integer NOT NULL REFERENCES crm_visitas(id) ON DELETE CASCADE,
    latitude double precision NOT NULL, longitude double precision NOT NULL,
    endereco varchar(500), observacao text, foto_url varchar(500),
    tipo varchar(20) NOT NULL DEFAULT 'LOCAL', criado_por integer REFERENCES usuarios(id),
    created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS crm_pesquisas_satisfacao (
    id serial PRIMARY KEY, visita_id integer NOT NULL REFERENCES crm_visitas(id) ON DELETE CASCADE,
    email varchar(255) NOT NULL, nome varchar(255), token varchar(64) NOT NULL UNIQUE,
    enviado_em timestamp, aberto_em timestamp, respondido_em timestamp,
    status varchar(20) NOT NULL DEFAULT 'PENDENTE', criado_por integer REFERENCES usuarios(id),
    created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS crm_pesquisas_respostas (
    id serial PRIMARY KEY,
    pesquisa_id integer NOT NULL REFERENCES crm_pesquisas_satisfacao(id) ON DELETE CASCADE,
    pergunta varchar(200) NOT NULL, tipo varchar(20) NOT NULL DEFAULT 'ALTERNATIVA',
    resposta text, created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS logs (
    id serial PRIMARY KEY, tipo varchar(50) NOT NULL, acao varchar(100) NOT NULL,
    descricao text, entidade varchar(100), entidade_id integer, dados jsonb, erro text,
    usuario_id integer REFERENCES usuarios(id), usuario_nome varchar(255),
    created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_logs_created_at ON logs (created_at);

DO $$ BEGIN
  CREATE TABLE IF NOT EXISTS accounts (
    id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    type varchar(50) NOT NULL, provider varchar(50) NOT NULL,
    provider_account_id varchar(100) NOT NULL, refresh_token text, access_token text,
    expires_at integer, token_type varchar(50), scope text, id_token text, session_state text,
    created_at timestamp DEFAULT now()
  );
EXCEPTION WHEN undefined_table THEN NULL; WHEN duplicate_table THEN NULL;
END $$;

-- neon does not have crm_leads (migrated to crm_leads); skip for neon
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS endereco varchar(300);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS numero varchar(20);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS complemento varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS bairro varchar(150);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS cidade varchar(150);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS uf varchar(2);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS cep varchar(10);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS tipo_pessoa varchar(10);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS cpf varchar(14);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_leads ADD COLUMN IF NOT EXISTS nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_visitantes: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE crm_visitantes ADD COLUMN IF NOT EXISTS pagina_inicial varchar(100);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitantes ADD COLUMN IF NOT EXISTS pessoa_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_pesquisas_respostas: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_respostas ADD COLUMN IF NOT EXISTS tipo varchar(50);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_pesquisas_satisfacao: adicionar colunas faltantes (nova estrutura visitas)
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS visita_id integer REFERENCES crm_visitas(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS email varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS nome varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS token varchar(100);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS enviado_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_pesquisas_satisfacao ADD COLUMN IF NOT EXISTS aberto_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

DO $$
DECLARE
  fk_nome text;
  coluna_visita smallint;
BEGIN
  SELECT attnum INTO coluna_visita
  FROM pg_attribute
  WHERE attrelid = 'crm_pesquisas_satisfacao'::regclass AND attname = 'visita_id';

  SELECT conname INTO fk_nome
  FROM pg_constraint
  WHERE conrelid = 'crm_pesquisas_satisfacao'::regclass
    AND contype = 'f'
    AND conkey = ARRAY[coluna_visita]::smallint[]
  LIMIT 1;

  IF fk_nome IS NULL THEN
    ALTER TABLE crm_pesquisas_satisfacao
      ADD CONSTRAINT crm_pesquisas_satisfacao_visita_id_fkey
      FOREIGN KEY (visita_id) REFERENCES crm_visitas(id) ON DELETE CASCADE;
  ELSIF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = fk_nome AND confdeltype <> 'c'
  ) THEN
    EXECUTE format('ALTER TABLE crm_pesquisas_satisfacao DROP CONSTRAINT %I', fk_nome);
    ALTER TABLE crm_pesquisas_satisfacao
      ADD CONSTRAINT crm_pesquisas_satisfacao_visita_id_fkey
      FOREIGN KEY (visita_id) REFERENCES crm_visitas(id) ON DELETE CASCADE;
  END IF;
END $$;

-- crm_email_config: adicionar colunas faltantes (nova estrutura)
DO $$ BEGIN
  ALTER TABLE crm_email_config ADD COLUMN IF NOT EXISTS host varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_email_config ADD COLUMN IF NOT EXISTS port integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_email_config ADD COLUMN IF NOT EXISTS "user" varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_email_config ADD COLUMN IF NOT EXISTS pass varchar(500);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_email_config ADD COLUMN IF NOT EXISTS reply_to varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- fios: adicionar fornecedor
DO $$ BEGIN
  ALTER TABLE fios ADD COLUMN IF NOT EXISTS fornecedor varchar(200);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- logs: adicionar colunas faltantes
DO $$ BEGIN
  ALTER TABLE logs ADD COLUMN IF NOT EXISTS acao varchar(100);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE logs ADD COLUMN IF NOT EXISTS dados jsonb;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE logs ADD COLUMN IF NOT EXISTS erro text;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- produto_cru_acabamento_amostra: adicionar dados
DO $$ BEGIN
  ALTER TABLE produto_cru_acabamento_amostra ADD COLUMN IF NOT EXISTS dados jsonb;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- produto_cru_amostra: adicionar dados
DO $$ BEGIN
  ALTER TABLE produto_cru_amostra ADD COLUMN IF NOT EXISTS dados jsonb;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_whatsapp_flow_logs: criar tabela de logs do fluxo WhatsApp
CREATE TABLE IF NOT EXISTS crm_whatsapp_flow_logs (
  id SERIAL PRIMARY KEY,
  execution_id VARCHAR(36) NOT NULL,
  remote_jid VARCHAR(255),
  push_name VARCHAR(255),
  step VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'success',
  input JSONB DEFAULT '{}',
  output JSONB DEFAULT '{}',
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_flow_logs_execution_id ON crm_whatsapp_flow_logs(execution_id);
CREATE INDEX IF NOT EXISTS idx_flow_logs_created_at ON crm_whatsapp_flow_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_logs_status ON crm_whatsapp_flow_logs(status);

-- crm_whatsapp_destinatarios: usuarios que recebem o contato dos leads do bot (PF/PJ)
CREATE TABLE IF NOT EXISTS crm_whatsapp_destinatarios (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo_pessoa VARCHAR(2) NOT NULL,
  created_at TIMESTAMP DEFAULT now(),
  CONSTRAINT crm_whatsapp_destinatarios_usuario_tipo_uq UNIQUE (usuario_id, tipo_pessoa)
);

-- crm_whatsapp_bot_logs: registro operacional de tudo que acontece com o bot
CREATE TABLE IF NOT EXISTS crm_whatsapp_bot_logs (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(20) NOT NULL,
  origem VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL,
  detalhe JSONB DEFAULT '{}',
  erro TEXT,
  created_at TIMESTAMP DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bot_logs_created_at ON crm_whatsapp_bot_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_logs_tipo ON crm_whatsapp_bot_logs(tipo);
CREATE INDEX IF NOT EXISTS idx_bot_logs_status ON crm_whatsapp_bot_logs(status);

-- crm_whatsapp_retry_queue: fila de retry para mensagens WhatsApp
CREATE TABLE IF NOT EXISTS crm_whatsapp_retry_queue (
  id SERIAL PRIMARY KEY,
  remote_jid VARCHAR(255) NOT NULL,
  mensagem TEXT NOT NULL,
  tentativas INTEGER NOT NULL DEFAULT 0,
  max_tentativas INTEGER NOT NULL DEFAULT 3,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
  ultimo_erro TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  proximo_retry_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_retry_queue_status ON crm_whatsapp_retry_queue(status);
CREATE INDEX IF NOT EXISTS idx_retry_queue_proximo ON crm_whatsapp_retry_queue(proximo_retry_at) WHERE status = 'PENDENTE';

-- crm_visitantes: adicionar score e prioridade
DO $$ BEGIN
  ALTER TABLE crm_visitantes ADD COLUMN IF NOT EXISTS score integer DEFAULT 0;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_visitantes ADD COLUMN IF NOT EXISTS prioridade varchar(20) DEFAULT 'BAIXA';
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- ai_chaves: tabela de chaves de IA com fallback
CREATE TABLE IF NOT EXISTS ai_chaves (
  id serial PRIMARY KEY,
  provedor varchar(30) NOT NULL DEFAULT 'groq',
  nome varchar(100) NOT NULL,
  chave_api varchar(500) NOT NULL,
  url_base varchar(500),
  modelo varchar(200),
  ordem integer NOT NULL DEFAULT 1,
  ativo boolean NOT NULL DEFAULT true,
  fail_count integer NOT NULL DEFAULT 0,
  ultima_falha timestamp,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);

-- bi_sheets: cache compartilhado de planilhas do BI
CREATE TABLE IF NOT EXISTS bi_sheets (
  id varchar(64) PRIMARY KEY,
  url text NOT NULL,
  title varchar(255),
  data jsonb NOT NULL,
  loaded_at timestamp,
  updated_at timestamp DEFAULT now()
);

-- config_geral: configuracoes chave/valor
CREATE TABLE IF NOT EXISTS config_geral (
  chave varchar(100) PRIMARY KEY,
  valor text,
  updated_at timestamp DEFAULT now()
);
INSERT INTO config_geral (chave, valor) VALUES ('bi_ttl_minutos', '10')
ON CONFLICT (chave) DO NOTHING;

-- email_disparos: fila de disparos de email em massa
CREATE TABLE IF NOT EXISTS email_disparos (
  id serial PRIMARY KEY,
  nome varchar(255) NOT NULL DEFAULT '',
  para varchar(50) NOT NULL,
  listas json,
  assunto varchar(500) NOT NULL DEFAULT '',
  preheader varchar(255),
  html text NOT NULL DEFAULT '',
  modo_envio varchar(20) DEFAULT 'bcc',
  remetente varchar(20) DEFAULT 'sistema',
  remessa_id varchar(36) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'fila',
  total integer DEFAULT 0,
  enviados integer DEFAULT 0,
  falhas integer DEFAULT 0,
  erro text,
  criado_por integer REFERENCES usuarios(id),
  criado_em timestamp DEFAULT now(),
  iniciado_em timestamp,
  concluido_em timestamp
);
CREATE INDEX IF NOT EXISTS idx_email_disparos_status ON email_disparos(status);
DO $$ BEGIN
  ALTER TABLE email_enviados ADD COLUMN IF NOT EXISTS disparo_id integer REFERENCES email_disparos(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_email_enviados_disparo_id ON email_enviados(disparo_id);

-- user_email_config: limite diario por remetente
DO $$ BEGIN
  ALTER TABLE user_email_config ADD COLUMN IF NOT EXISTS limite_diario integer NOT NULL DEFAULT 1500;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- email_optouts: descadastros em massa
CREATE TABLE IF NOT EXISTS email_optouts (
  id serial PRIMARY KEY,
  email varchar(255) NOT NULL UNIQUE,
  criado_em timestamp DEFAULT now()
);

-- email_enviados: registro do momento do envio
DO $$ BEGIN
  ALTER TABLE email_enviados ADD COLUMN IF NOT EXISTS enviado_em timestamp;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_email_enviados_enviado_em ON email_enviados(enviado_em);

-- crm_segmentos: tabela de segmentos CRM
CREATE TABLE IF NOT EXISTS crm_segmentos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL UNIQUE,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- clientes: adicionar segmento
DO $$ BEGIN
  ALTER TABLE clientes ADD COLUMN IF NOT EXISTS segmento varchar(100);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_propostas: adicionar cliente_id e liberar empresa_id
DO $$ BEGIN
  ALTER TABLE crm_propostas ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE crm_propostas ALTER COLUMN lead_id DROP NOT NULL;
EXCEPTION WHEN undefined_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_oportunidades: adicionar cliente_id
DO $$ BEGIN
  ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS cliente_id integer REFERENCES clientes(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_viagens: tabela de viagens CRM
CREATE TABLE IF NOT EXISTS crm_viagens (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(300) NOT NULL,
  descricao TEXT,
  destino_cidade VARCHAR(150),
  destino_uf VARCHAR(2),
  data_inicio DATE,
  data_fim DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'PLANEJADA',
  criado_por INTEGER REFERENCES usuarios(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- crm_viagens_investimentos: despesas/investimentos da viagem
CREATE TABLE IF NOT EXISTS crm_viagens_investimentos (
  id SERIAL PRIMARY KEY,
  viagem_id INTEGER NOT NULL REFERENCES crm_viagens(id) ON DELETE CASCADE,
  tipo VARCHAR(30) NOT NULL,
  valor NUMERIC(12,2),
  observacao TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- crm_visitas: vínculo com viagem
DO $$ BEGIN
  ALTER TABLE crm_visitas ADD COLUMN IF NOT EXISTS viagem_id integer REFERENCES crm_viagens(id);
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- crm_faturamentos: faturamento (retorno real) da oportunidade
CREATE TABLE IF NOT EXISTS crm_faturamentos (
  id SERIAL PRIMARY KEY,
  oportunidade_id INTEGER NOT NULL REFERENCES crm_oportunidades(id) ON DELETE CASCADE,
  numero VARCHAR(100),
  data_emissao DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'EMITIDO',
  observacao TEXT,
  origem VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
  referencia_externa VARCHAR(200),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_faturamento_itens (
  id SERIAL PRIMARY KEY,
  faturamento_id INTEGER NOT NULL REFERENCES crm_faturamentos(id) ON DELETE CASCADE,
  produto VARCHAR(300) NOT NULL,
  codigo VARCHAR(100),
  unidade VARCHAR(20) NOT NULL DEFAULT 'METROS',
  unidade_outra VARCHAR(50),
  quantidade NUMERIC(14,3),
  valor_unitario NUMERIC(12,2),
  valor_total NUMERIC(12,2),
  created_at TIMESTAMP DEFAULT NOW()
);

-- crm_pedidos_venda: pedidos de venda (vendas geradas) da oportunidade
CREATE TABLE IF NOT EXISTS crm_pedidos_venda (
  id SERIAL PRIMARY KEY,
  oportunidade_id INTEGER NOT NULL REFERENCES crm_oportunidades(id) ON DELETE CASCADE,
  numero VARCHAR(100),
  data_emissao DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'ABERTO',
  observacao TEXT,
  origem VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
  referencia_externa VARCHAR(200),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE crm_pedidos_venda ADD COLUMN IF NOT EXISTS status_erp VARCHAR(30);
ALTER TABLE crm_pedidos_venda ADD COLUMN IF NOT EXISTS status_erp_codigo VARCHAR(10);
ALTER TABLE crm_pedidos_venda ADD COLUMN IF NOT EXISTS status_erp_atualizado_em TIMESTAMP;

CREATE TABLE IF NOT EXISTS crm_pedido_venda_itens (
  id SERIAL PRIMARY KEY,
  pedido_venda_id INTEGER NOT NULL REFERENCES crm_pedidos_venda(id) ON DELETE CASCADE,
  produto VARCHAR(300) NOT NULL,
  codigo VARCHAR(100),
  unidade VARCHAR(20) NOT NULL DEFAULT 'METROS',
  unidade_outra VARCHAR(50),
  quantidade NUMERIC(14,3),
  valor_unitario NUMERIC(12,2),
  valor_total NUMERIC(12,2),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Faturamento e pedido são documentos distintos: uma nota pode faturar vários pedidos.
DO $$ BEGIN
  ALTER TABLE crm_faturamentos ADD COLUMN IF NOT EXISTS pedido_venda_id INTEGER;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'crm_faturamentos_pedido_venda_id_fkey'
  ) THEN
    ALTER TABLE crm_faturamentos
      ADD CONSTRAINT crm_faturamentos_pedido_venda_id_fkey
      FOREIGN KEY (pedido_venda_id) REFERENCES crm_pedidos_venda(id) ON DELETE SET NULL;
  END IF;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS crm_faturamento_pedidos (
  faturamento_id INTEGER NOT NULL,
  pedido_venda_id INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (faturamento_id, pedido_venda_id)
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'crm_faturamento_pedidos_faturamento_id_fkey'
  ) THEN
    ALTER TABLE crm_faturamento_pedidos
      ADD CONSTRAINT crm_faturamento_pedidos_faturamento_id_fkey
      FOREIGN KEY (faturamento_id) REFERENCES crm_faturamentos(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'crm_faturamento_pedidos_pedido_venda_id_fkey'
  ) THEN
    ALTER TABLE crm_faturamento_pedidos
      ADD CONSTRAINT crm_faturamento_pedidos_pedido_venda_id_fkey
      FOREIGN KEY (pedido_venda_id) REFERENCES crm_pedidos_venda(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS crm_faturamento_pedidos_pedido_venda_id_idx
  ON crm_faturamento_pedidos(pedido_venda_id);

INSERT INTO crm_faturamento_pedidos (faturamento_id, pedido_venda_id)
SELECT id, pedido_venda_id FROM crm_faturamentos WHERE pedido_venda_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- Engenharia de Processos: ontologia (Empresa → Site → Área → Processo → Subprocesso → Atividade)
CREATE TABLE IF NOT EXISTS proc_empresas (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(200) NOT NULL,
  cnpj VARCHAR(18),
  segmento VARCHAR(100),
  observacoes TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_sites (
  id SERIAL PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES proc_empresas(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  cidade VARCHAR(100),
  uf VARCHAR(2),
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_areas (
  id SERIAL PRIMARY KEY,
  site_id INTEGER NOT NULL REFERENCES proc_sites(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  descricao TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_processos (
  id SERIAL PRIMARY KEY,
  area_id INTEGER NOT NULL REFERENCES proc_areas(id) ON DELETE CASCADE,
  codigo VARCHAR(30),
  nome VARCHAR(200) NOT NULL,
  objetivo TEXT,
  responsavel VARCHAR(150),
  status VARCHAR(30) NOT NULL DEFAULT 'RASCUNHO',
  versao INTEGER DEFAULT 0,
  entradas JSONB DEFAULT '[]'::jsonb,
  saidas JSONB DEFAULT '[]'::jsonb,
  fornecedores JSONB DEFAULT '[]'::jsonb,
  clientes JSONB DEFAULT '[]'::jsonb,
  recursos JSONB DEFAULT '[]'::jsonb,
  sistemas JSONB DEFAULT '[]'::jsonb,
  equipamentos JSONB DEFAULT '[]'::jsonb,
  indicadores JSONB DEFAULT '[]'::jsonb,
  riscos JSONB DEFAULT '[]'::jsonb,
  controles JSONB DEFAULT '[]'::jsonb,
  observacoes TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_subprocessos (
  id SERIAL PRIMARY KEY,
  processo_id INTEGER NOT NULL REFERENCES proc_processos(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  descricao TEXT,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_atividades (
  id SERIAL PRIMARY KEY,
  subprocesso_id INTEGER NOT NULL REFERENCES proc_subprocessos(id) ON DELETE CASCADE,
  nome VARCHAR(200) NOT NULL,
  tipo VARCHAR(30) DEFAULT 'MANUAL',
  responsavel VARCHAR(150),
  ordem INTEGER DEFAULT 0,
  observacoes TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Links (URL + descrição) em Processos, Subprocessos e Atividades
ALTER TABLE proc_processos ADD COLUMN IF NOT EXISTS links JSONB DEFAULT '[]'::jsonb;
ALTER TABLE proc_subprocessos ADD COLUMN IF NOT EXISTS links JSONB DEFAULT '[]'::jsonb;
ALTER TABLE proc_atividades ADD COLUMN IF NOT EXISTS links JSONB DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS proc_diagramas (
  id SERIAL PRIMARY KEY,
  area_id INTEGER REFERENCES proc_areas(id) ON DELETE SET NULL,
  nome VARCHAR(200) NOT NULL,
  tipo VARCHAR(30) NOT NULL DEFAULT 'FLUXOGRAMA',
  descricao TEXT,
  modelo JSONB,
  bpmn_xml TEXT,
  canvas JSONB,
  mermaid TEXT,
  markdown TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- area_id (FK proc_areas) em proc_diagramas (bases existentes)
ALTER TABLE proc_diagramas ADD COLUMN IF NOT EXISTS area_id INTEGER REFERENCES proc_areas(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_proc_diagramas_area_id ON proc_diagramas (area_id);

CREATE TABLE IF NOT EXISTS proc_treino_modulos (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  descricao TEXT,
  icone VARCHAR(50) DEFAULT 'GraduationCap',
  cor VARCHAR(7) DEFAULT '#0ea5e9',
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proc_treino_licoes (
  id SERIAL PRIMARY KEY,
  modulo_id INTEGER NOT NULL REFERENCES proc_treino_modulos(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  conteudo_md TEXT NOT NULL DEFAULT '',
  pre_requisitos TEXT,
  links_pop JSONB DEFAULT '[]',
  links_video JSONB DEFAULT '[]',
  pathname_relacionado VARCHAR(255),
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Reuniões: repositório/histórico de reuniões (pauta, ata, participantes, encaminhamentos, links)
CREATE TABLE IF NOT EXISTS reunioes (
  id SERIAL PRIMARY KEY,
  titulo TEXT NOT NULL,
  projeto VARCHAR(20) NOT NULL DEFAULT 'INTERNA',
  data TIMESTAMP NOT NULL,
  local TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'AGENDADA',
  resumo_curto TEXT,
  resumo_detalhado TEXT,
  resumo_itens_acao TEXT,
  transcricao TEXT,
  video_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reunioes_data ON reunioes (data);
-- Índice da coluna projeto só existe enquanto a coluna existir (removida na migração de projetos)
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reunioes' AND column_name = 'projeto'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_reunioes_projeto ON reunioes (projeto)';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS reuniao_atas (
  id SERIAL PRIMARY KEY,
  reuniao_id INTEGER NOT NULL UNIQUE REFERENCES reunioes(id) ON DELETE CASCADE,
  conteudo TEXT NOT NULL,
  criado_por TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reuniao_pautas (
  id SERIAL PRIMARY KEY,
  reuniao_id INTEGER NOT NULL REFERENCES reunioes(id) ON DELETE CASCADE,
  ordem INTEGER NOT NULL DEFAULT 0,
  descricao TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reuniao_pautas_reuniao_id ON reuniao_pautas (reuniao_id);

CREATE TABLE IF NOT EXISTS reuniao_participantes (
  id SERIAL PRIMARY KEY,
  reuniao_id INTEGER NOT NULL REFERENCES reunioes(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  empresa TEXT,
  papel TEXT
);

CREATE INDEX IF NOT EXISTS idx_reuniao_participantes_reuniao_id ON reuniao_participantes (reuniao_id);

CREATE TABLE IF NOT EXISTS reuniao_encaminhamentos (
  id SERIAL PRIMARY KEY,
  reuniao_id INTEGER NOT NULL REFERENCES reunioes(id) ON DELETE CASCADE,
  descricao TEXT NOT NULL,
  responsavel TEXT,
  prazo TIMESTAMP,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE'
);

CREATE INDEX IF NOT EXISTS idx_reuniao_encaminhamentos_reuniao_id ON reuniao_encaminhamentos (reuniao_id);

CREATE TABLE IF NOT EXISTS reuniao_links (
  id SERIAL PRIMARY KEY,
  reuniao_id INTEGER NOT NULL REFERENCES reunioes(id) ON DELETE CASCADE,
  rotulo TEXT NOT NULL,
  url TEXT NOT NULL,
  descricao TEXT,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reuniao_links_reuniao_id ON reuniao_links (reuniao_id);

-- Reuniões — Projetos (CRUD) e FK projeto_id nas reuniões
CREATE TABLE IF NOT EXISTS reunioes_projetos (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL UNIQUE,
  descricao TEXT,
  data_inicio DATE,
  data_fim DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'EM_ANDAMENTO',
  cor VARCHAR(7),
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reunioes_projetos_status ON reunioes_projetos (status);

INSERT INTO reunioes_projetos (nome, descricao, status, cor)
VALUES
  ('Interna', 'Reuniões internas (equipe, planejamento e gestão)', 'EM_ANDAMENTO', '#64748b'),
  ('Systêxtil', 'Projeto de integração com o ERP Systêxtil', 'EM_ANDAMENTO', '#6366f1'),
  ('Bling', 'Projeto de integração com o ERP Bling', 'EM_ANDAMENTO', '#0ea5e9'),
  ('Outros', 'Demais assuntos e projetos', 'EM_ANDAMENTO', '#f59e0b')
ON CONFLICT (nome) DO NOTHING;

DO $$ BEGIN
  ALTER TABLE reunioes ADD COLUMN IF NOT EXISTS projeto_id integer;
EXCEPTION WHEN duplicate_column THEN NULL; WHEN undefined_table THEN NULL;
END $$;

-- backfill só corre enquanto a coluna legada existe (o drizzle 0050 já remove em pro/ibirapuera)
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'reunioes' AND column_name = 'projeto'
  ) THEN
    EXECUTE $q$
      UPDATE reunioes r SET projeto_id = p.id
      FROM reunioes_projetos p
      WHERE upper(btrim(r.projeto)) = upper(p.nome)
        AND r.projeto_id IS NULL
    $q$;
  END IF;
END $$;

UPDATE reunioes
SET projeto_id = (SELECT id FROM reunioes_projetos WHERE nome = 'Interna' LIMIT 1)
WHERE projeto_id IS NULL;

-- FK projeto_id (idempotente; a coluna já pode ter FK de execução anterior/outro script)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'reunioes_projeto_id_fkey'
  ) THEN
    ALTER TABLE reunioes ADD CONSTRAINT reunioes_projeto_id_fkey
      FOREIGN KEY (projeto_id) REFERENCES reunioes_projetos(id);
  END IF;
END $$;

DO $$ BEGIN
  ALTER TABLE reunioes ALTER COLUMN projeto_id SET NOT NULL;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE reunioes ALTER COLUMN projeto_id SET DEFAULT 1;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

ALTER TABLE reunioes DROP COLUMN IF EXISTS projeto;
DROP INDEX IF EXISTS idx_reunioes_projeto;

-- Projetos no menu Reuniões (role-based ou usuários específicos)
INSERT INTO user_menu_itens (user_menu_id, titulo, url, ordem)
SELECT um.id, 'Projetos', '/reunioes/projetos', 1
FROM user_menus um
WHERE um.titulo = 'Reuniões'
  AND NOT EXISTS (
    SELECT 1 FROM user_menu_itens umi
    WHERE umi.user_menu_id = um.id AND umi.url = '/reunioes/projetos'
  );

INSERT INTO user_menu_itens (user_menu_id, titulo, url, ordem)
SELECT um.id, v.titulo, v.url,
  COALESCE((SELECT MAX(umi.ordem) FROM user_menu_itens umi WHERE umi.user_menu_id = um.id), -1)
    + ROW_NUMBER() OVER (PARTITION BY um.id ORDER BY v.ordem)
FROM user_menus um
CROSS JOIN (
  VALUES
    ('Clientes', '/comercial/clientes', 1),
    ('Representantes', '/cadastros/representantes', 2)
) AS v(titulo, url, ordem)
WHERE um.titulo = 'CRM'
  AND (
    (um.usuario_id IS NULL AND um.role IN ('CRM', 'COMERCIAL'))
    OR um.usuario_id IS NOT NULL
  )
  AND NOT EXISTS (
    SELECT 1 FROM user_menu_itens umi
    WHERE umi.user_menu_id = um.id AND umi.url = v.url
  );

-- ==================== Ativos e Vistorias ====================
CREATE TABLE IF NOT EXISTS ativos_categorias (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  area_id INTEGER NOT NULL REFERENCES proc_areas(id) ON DELETE NO ACTION,
  descricao TEXT,
  cor VARCHAR(20),
  icone VARCHAR(50),
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ativos (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(40) NOT NULL,
  nome VARCHAR(200) NOT NULL,
  categoria_id INTEGER NOT NULL REFERENCES ativos_categorias(id) ON DELETE CASCADE,
  localizacao VARCHAR(200),
  fabricante VARCHAR(150),
  modelo VARCHAR(150),
  num_serie VARCHAR(100),
  ano_fabricacao INTEGER,
  data_aquisicao DATE,
  valor_aquisicao NUMERIC(12, 2),
  valor_residual NUMERIC(12, 2),
  vida_util_anos INTEGER,
  status VARCHAR(30) NOT NULL DEFAULT 'ATIVO',
  maquina_id INTEGER REFERENCES maquinas(id) ON DELETE SET NULL,
  responsavel_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  observacoes TEXT,
  anexos JSONB DEFAULT '[]'::jsonb,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ativos_codigo_unique') THEN
    ALTER TABLE ativos ADD CONSTRAINT ativos_codigo_unique UNIQUE(codigo);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ativos_categoria_id ON ativos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_ativos_status ON ativos (status);

CREATE TABLE IF NOT EXISTS ativos_tipos_vistoria (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(200) NOT NULL,
  categoria_id INTEGER REFERENCES ativos_categorias(id) ON DELETE SET NULL,
  area_id INTEGER NOT NULL REFERENCES proc_areas(id) ON DELETE NO ACTION,
  procedimento TEXT,
  checklist JSONB DEFAULT '[]'::jsonb,
  periodicidade VARCHAR(20) NOT NULL,
  dias_intervalo INTEGER,
  base_legal VARCHAR(200),
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ativos_tipos_vistoria_categoria_id ON ativos_tipos_vistoria (categoria_id);
CREATE INDEX IF NOT EXISTS idx_ativos_tipos_vistoria_periodicidade ON ativos_tipos_vistoria (periodicidade);

CREATE TABLE IF NOT EXISTS ativos_planos_vistoria (
  id SERIAL PRIMARY KEY,
  ativo_id INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  tipo_vistoria_id INTEGER NOT NULL REFERENCES ativos_tipos_vistoria(id) ON DELETE CASCADE,
  responsavel_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  dias_intervalo INTEGER,
  proxima_data DATE,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ativos_planos_ativo_tipo_unique ON ativos_planos_vistoria (ativo_id, tipo_vistoria_id);
CREATE INDEX IF NOT EXISTS idx_ativos_planos_vistoria_proxima_data ON ativos_planos_vistoria (proxima_data);

CREATE TABLE IF NOT EXISTS ativos_vistorias (
  id SERIAL PRIMARY KEY,
  plano_id INTEGER REFERENCES ativos_planos_vistoria(id) ON DELETE SET NULL,
  ativo_id INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  tipo_vistoria_id INTEGER NOT NULL REFERENCES ativos_tipos_vistoria(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
  data_programada DATE NOT NULL,
  data_realizada DATE,
  executado_por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  resultado VARCHAR(20),
  checklist_resposta JSONB DEFAULT '[]'::jsonb,
  observacoes TEXT,
  custo NUMERIC(12, 2),
  anexos JSONB DEFAULT '[]'::jsonb,
  created_by_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ativos_vistorias_status ON ativos_vistorias (status);
CREATE INDEX IF NOT EXISTS idx_ativos_vistorias_data_programada ON ativos_vistorias (data_programada);
CREATE INDEX IF NOT EXISTS idx_ativos_vistorias_ativo_id ON ativos_vistorias (ativo_id);

CREATE TABLE IF NOT EXISTS ativos_reformas (
  id SERIAL PRIMARY KEY,
  ativo_id INTEGER NOT NULL REFERENCES ativos(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  valor NUMERIC(12, 2),
  extensao_vida_util_anos INTEGER,
  motivo VARCHAR(200),
  descricao TEXT,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ativos_reformas_ativo_id ON ativos_reformas (ativo_id);

-- setor -> area_id (FK proc_areas) em ativos_categorias/ativos_tipos_vistoria (bases existentes)
ALTER TABLE ativos_categorias ADD COLUMN IF NOT EXISTS area_id INTEGER REFERENCES proc_areas(id) ON DELETE NO ACTION;
ALTER TABLE ativos_tipos_vistoria ADD COLUMN IF NOT EXISTS area_id INTEGER REFERENCES proc_areas(id) ON DELETE NO ACTION;
CREATE INDEX IF NOT EXISTS idx_ativos_categorias_area_id ON ativos_categorias (area_id);
CREATE INDEX IF NOT EXISTS idx_ativos_tipos_vistoria_area_id ON ativos_tipos_vistoria (area_id);

-- ==================== Chamados (Tickets de T.I./Manutenção) ====================
CREATE TABLE IF NOT EXISTS tickets (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(200) NOT NULL,
  descricao TEXT NOT NULL,
  categoria VARCHAR(30) NOT NULL DEFAULT 'SOLICITACAO',
  status VARCHAR(30) NOT NULL DEFAULT 'ABERTO',
  prioridade VARCHAR(20) NOT NULL DEFAULT 'MEDIA',
  area_id INTEGER NOT NULL REFERENCES proc_areas(id),
  solicitante_id INTEGER NOT NULL REFERENCES usuarios(id),
  responsavel_id INTEGER REFERENCES usuarios(id),
  ativo_id INTEGER REFERENCES ativos(id) ON DELETE SET NULL,
  processo_id INTEGER REFERENCES proc_processos(id) ON DELETE SET NULL,
  sla_primeira_resposta_prazo TIMESTAMP,
  sla_resolucao_prazo TIMESTAMP,
  primeira_resposta_em TIMESTAMP,
  resolvido_em TIMESTAMP,
  fechado_em TIMESTAMP,
  anexos JSONB DEFAULT '[]'::jsonb,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status);
CREATE INDEX IF NOT EXISTS idx_tickets_prioridade ON tickets (prioridade);
CREATE INDEX IF NOT EXISTS idx_tickets_area_id ON tickets (area_id);
CREATE INDEX IF NOT EXISTS idx_tickets_solicitante_id ON tickets (solicitante_id);
CREATE INDEX IF NOT EXISTS idx_tickets_responsavel_id ON tickets (responsavel_id);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets (created_at);

CREATE TABLE IF NOT EXISTS ticket_mensagens (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  autor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo VARCHAR(20) NOT NULL DEFAULT 'RESPOSTA',
  mensagem TEXT NOT NULL,
  anexos JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ticket_mensagens_ticket_id ON ticket_mensagens (ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_mensagens_created_at ON ticket_mensagens (created_at);

ALTER TABLE ticket_mensagens ADD COLUMN IF NOT EXISTS resposta_a_id INTEGER REFERENCES ticket_mensagens(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_mensagens_resposta_a_id ON ticket_mensagens (resposta_a_id);

-- BI: ordem dos cards por usuário (lista de ids de integração da tela bi)
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bi_ordem_cards JSONB DEFAULT '[]'::jsonb;

-- BI: ordem dos gráficos do detalhe de faturamento (lista de ids: mes/clientes/produtos/participacao)
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bi_ordem_graficos JSONB DEFAULT '[]'::jsonb;

-- Ações de Prospecção (clone do módulo Visitas)
CREATE TABLE IF NOT EXISTS crm_acoes_prospeccao (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES crm_leads(id),
  cliente_id INTEGER REFERENCES clientes(id),
  oportunidade_id INTEGER REFERENCES crm_oportunidades(id),
  contato_id INTEGER REFERENCES crm_contatos(id),
  viagem_id INTEGER REFERENCES crm_viagens(id),
  representante_id INTEGER REFERENCES representantes(id),
  representante_nome VARCHAR(300),
  proposta_id INTEGER REFERENCES crm_propostas(id),
  data_acao DATE NOT NULL,
  hora VARCHAR(5),
  tipo VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL',
  status VARCHAR(20) NOT NULL DEFAULT 'AGENDADA',
  endereco VARCHAR(300),
  numero VARCHAR(20),
  complemento VARCHAR(200),
  bairro VARCHAR(150),
  cidade VARCHAR(150),
  uf VARCHAR(2),
  cep VARCHAR(10),
  endereco_lat DOUBLE PRECISION,
  endereco_lng DOUBLE PRECISION,
  motivo_cancelamento TEXT,
  nome_avulso VARCHAR(300),
  relato TEXT,
  fotos JSONB DEFAULT '[]'::jsonb,
  check_in_time TIMESTAMP,
  check_out_time TIMESTAMP,
  check_in_lat DOUBLE PRECISION,
  check_in_lng DOUBLE PRECISION,
  check_out_lat DOUBLE PRECISION,
  check_out_lng DOUBLE PRECISION,
  criado_por INTEGER REFERENCES usuarios(id),
  duracao_estimada INTEGER,
  google_event_id VARCHAR(500),
  lembrete_dia_anterior_enviado BOOLEAN NOT NULL DEFAULT false,
  lembrete_dia_acao_enviado BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE crm_acoes_prospeccao ADD COLUMN IF NOT EXISTS origem_visita_id INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_origem_visita_id ON crm_acoes_prospeccao (origem_visita_id) WHERE origem_visita_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS crm_acoes_prospeccao_localizacoes (
  id SERIAL PRIMARY KEY,
  acao_id INTEGER NOT NULL REFERENCES crm_acoes_prospeccao(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  endereco VARCHAR(500),
  observacao TEXT,
  foto_url VARCHAR(500),
  tipo VARCHAR(20) NOT NULL DEFAULT 'LOCAL',
  criado_por INTEGER REFERENCES usuarios(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_acoes_prospeccao_pesquisas (
  id SERIAL PRIMARY KEY,
  acao_id INTEGER NOT NULL REFERENCES crm_acoes_prospeccao(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  nome VARCHAR(255),
  token VARCHAR(64) NOT NULL UNIQUE,
  enviado_em TIMESTAMP,
  aberto_em TIMESTAMP,
  respondido_em TIMESTAMP,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
  criado_por INTEGER REFERENCES usuarios(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_acoes_prospeccao_pesquisas_respostas (
  id SERIAL PRIMARY KEY,
  pesquisa_id INTEGER NOT NULL REFERENCES crm_acoes_prospeccao_pesquisas(id) ON DELETE CASCADE,
  pergunta VARCHAR(200) NOT NULL,
  tipo VARCHAR(20) NOT NULL DEFAULT 'ALTERNATIVA',
  resposta TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_lead_id ON crm_acoes_prospeccao(lead_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_cliente_id ON crm_acoes_prospeccao(cliente_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_oportunidade_id ON crm_acoes_prospeccao(oportunidade_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_contato_id ON crm_acoes_prospeccao(contato_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_criado_por ON crm_acoes_prospeccao(criado_por);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_localizacoes_acao_id ON crm_acoes_prospeccao_localizacoes(acao_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_localizacoes_criado_por ON crm_acoes_prospeccao_localizacoes(criado_por);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_pesquisas_acao_id ON crm_acoes_prospeccao_pesquisas(acao_id);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_pesquisas_criado_por ON crm_acoes_prospeccao_pesquisas(criado_por);
CREATE INDEX IF NOT EXISTS idx_crm_acoes_prospeccao_pesquisas_respostas_pesquisa_id ON crm_acoes_prospeccao_pesquisas_respostas(pesquisa_id);

INSERT INTO status (nome, rotulo, tipo, cor, ordem, ativo, exibir_kanban) VALUES
  ('AGENDADA', 'Agendada', 'ACAO_PROSPECCAO', '#3b82f6', 1, true, true),
  ('REALIZADA', 'Realizada', 'ACAO_PROSPECCAO', '#22c55e', 2, true, true),
  ('CANCELADA', 'Cancelada', 'ACAO_PROSPECCAO', '#ef4444', 3, true, true),
  ('EM_ANDAMENTO', 'Em Andamento', 'ACAO_PROSPECCAO', '#6366f1', 4, true, true)
ON CONFLICT DO NOTHING;

INSERT INTO campo_visibilidade (cadastro, campo, roles_ocultos) VALUES ('CRM_ACAO_PROSPECCAO_DETALHE', 'proposta_vinculada', '["COMERCIAL"]'::jsonb)
ON CONFLICT (cadastro, campo) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS clientes_cnpj_normalizado_unique
  ON public.clientes (regexp_replace(cnpj, '\\D', '', 'g'));
CREATE UNIQUE INDEX IF NOT EXISTS crm_leads_cnpj_normalizado_unique
  ON public.crm_leads (regexp_replace(cnpj, '\\D', '', 'g'))
  WHERE cnpj IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS crm_leads_cpf_normalizado_unique
  ON public.crm_leads (regexp_replace(cpf, '\\D', '', 'g'))
  WHERE cpf IS NOT NULL;

UPDATE public.crm_timeline_eventos
   SET descricao = regexp_replace(descricao, '^Visita ', 'Ação de prospecção ')
 WHERE tipo = 'ACAO_PROSPECCAO'
   AND descricao LIKE 'Visita %';

CREATE TABLE IF NOT EXISTS public.crm_resumos_ia (
  id serial PRIMARY KEY,
  entidade_tipo varchar(10) NOT NULL,
  entidade_id integer NOT NULL,
  resumo text NOT NULL,
  insights text,
  sugestoes text,
  classificacao varchar(10) NOT NULL,
  motivo_classificacao text,
  contexto jsonb DEFAULT '{}'::jsonb,
  provedor varchar(40),
  modelo varchar(120),
  tentativas integer DEFAULT 0,
  criado_por integer REFERENCES public.usuarios(id),
  criado_por_nome varchar(255),
  created_at timestamp DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_crm_resumos_ia_entidade
  ON public.crm_resumos_ia (entidade_tipo, entidade_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.contas_servicos (
  id serial PRIMARY KEY,
  tipo varchar(40) NOT NULL DEFAULT 'outro',
  nome varchar(120) NOT NULL,
  descricao text,
  observacao text,
  usuario varchar(255),
  senha text,
  secret text,
  url varchar(500),
  porta integer,
  ativo boolean NOT NULL DEFAULT true,
  criado_por_id integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  criado_por_nome varchar(255),
  atualizado_por_id integer REFERENCES public.usuarios(id) ON DELETE SET NULL,
  atualizado_por_nome varchar(255),
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contas_servicos_tipo ON public.contas_servicos (tipo);

CREATE TABLE IF NOT EXISTS public.contas_servicos_links (
  id serial PRIMARY KEY,
  conta_id integer NOT NULL REFERENCES public.contas_servicos(id) ON DELETE CASCADE,
  titulo varchar(150) NOT NULL,
  url text NOT NULL,
  tipo varchar(30) NOT NULL DEFAULT 'link',
  observacao text,
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contas_servicos_links_conta ON public.contas_servicos_links (conta_id);
`

async function migrateDb(name, url) {
  const pool = new Pool({ connectionString: url })
  try {
    await pool.query(MIGRATION_SQL)
    console.log(`${name}: OK`)
  } catch (e) {
    console.error(`${name}: ERROR - ${e.message}`)
  } finally {
    await pool.end()
  }
}

async function main() {
  // Setup de 2 bancos: Neon (DATABASE_URL, principal) e warehouse local (DATABASE_URL_LOCAL).
  // O SQL abaixo e aplicado no warehouse local; no Neon ele e aplicado pelo
  // `scripts/sync-principal.js` (le o MESMO arquivo, entao os dois nunca divergem).
  const targets = [{ name: "warehouse_local", url: process.env.DATABASE_URL_LOCAL }]

  for (const t of targets) {
    if (t.url) await migrateDb(t.name, t.url)
    else console.log(`${t.name}: URL not set`)
  }
  console.log("Done!")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
