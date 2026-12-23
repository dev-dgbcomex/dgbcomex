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
