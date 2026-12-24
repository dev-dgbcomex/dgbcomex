import type { InfoContent } from "./types"

export const adminContent: Record<string, InfoContent> = {
  "/admin/usuarios": {
    title: "Usuários",
    description: "Gerenciamento de usuários do sistema. Controle de acesso, perfis e permissões.",
    rules: [
      "Apenas usuários ADMIN e SUDO podem gerenciar usuários.",
      "O perfil (role) define as permissões de acesso no sistema.",
      "Usuários podem ser ativados ou desativados sem perder o histórico.",
      "O email deve ser único no sistema.",
    ],
  },
  "/admin/roles": {
    title: "Perfis (Roles)",
    description:
      "Gerenciamento dos perfis de acesso do sistema. Crie e configure permissões para cada perfil.",
    rules: [
      "Cada perfil define um conjunto de permissões (CRUD) por entidade.",
      "Perfis não podem ser excluídos se houver usuários vinculados.",
      "Alterações em perfis afetam todos os usuários daquele perfil imediatamente.",
    ],
  },
  "/admin/email-massa": {
    title: "Email em Massa",
    description:
      "Ferramenta de disparo, gestão de modelos e listas, histórico e dashboard de campanhas de email.",
    rules: [
      "Os destinatários podem ser: todos (clientes + utilizadores), apenas clientes, apenas utilizadores do sistema, ou listas personalizadas.",
      "O modo de envio define se o email vai como Cópia Oculta (BCC), Para (TO), ou Individual com placeholder [NOME].",
      "O remetente pode ser o SMTP padrão do sistema, uma configuração de email pessoal do utilizador (Meu Email) ou o SMTP do CRM.",
      "O editor WYSIWYG suporta formatação de texto (negrito, itálico, sublinhado, tachado), alinhamento, listas, fontes, cores, links e imagens com posicionamento (inline, flutuante, livre, z-index).",
      "O conteúdo do editor é convertido automaticamente para um formato estruturado de blocos JSON ao guardar modelos, preservando headings, alinhamento, fontes e cores.",
      "Modelos de email podem ser salvos, editados, visualizados e reutilizados. O formato estruturado garante compatibilidade com o editor.",
      "Listas de destinatários permitem gestão de contactos com importação CSV/JSON e importação via API de sistemas externos.",
      "O histórico regista cada envio com status (enviado, lido, falhou), data/hora e cliques em links.",
      "O dashboard exibe relatórios por remessa com taxa de abertura, cliques por link e percentagens.",
      "É possível exportar relatório PDF do histórico com estatísticas e tabela detalhada.",
      "O tracking de abertura e cliques é feito por pixel invisível e redirecionamento de links.",
      "Os perfis Administrador e Gestão de Relacionamento com o Cliente têm acesso total a todas as funcionalidades.",
    ],
    fields: [
      {
        name: "Enviar para",
        desc: "Destinatários: Todos, Clientes, Utilizadores ou Lista personalizada",
      },
      { name: "Assunto", desc: "Linha de assunto do email" },
      {
        name: "Selecionar Listas",
        desc: "Escolha uma ou mais listas de contactos (visível apenas com destino Lista)",
      },
      {
        name: "Remetente",
        desc: "SMTP do sistema, configuração de email pessoal (Meu Email) ou SMTP do CRM",
      },
      {
        name: "Modo de Envio",
        desc: "BCC (oculto), TO (visível) ou Individual com personalização [NOME]",
      },
      {
        name: "Modelos Rápidos",
        desc: "Atalhos para carregar modelos salvos diretamente no editor",
      },
      {
        name: "Editor WYSIWYG",
        desc: "Editor de conteúdo rico: formatação, alinhamento, fontes, cores, links, imagens",
      },
      { name: "Modelos", desc: "Gestão de modelos: guardar, editar, visualizar e apagar" },
      { name: "Listas", desc: "Gestão de listas de contactos com importação CSV/JSON e API" },
      {
        name: "Histórico",
        desc: "Registo de envios com status, tracking de abertura e cliques, busca e relatório PDF",
      },
      { name: "Dashboard", desc: "Relatório de remessas com taxas de abertura e cliques por link" },
    ],
  },
  "/admin/configuracoes/status": {
    title: "Status",
    description:
      "O cadastro de status foi movido para Perfil › Menu de Navegação (seção Status), que também concentra os gatilhos de cada status. Esta tela redireciona para lá.",
    rules: [
      "Use o parâmetro statusTipo na URL para abrir o cadastro já filtrado (ex: /perfil/menus?statusTipo=OPORTUNIDADE).",
      "O nome é o valor interno gravado nos registros (ex: QUALIFICACAO) e não pode se repetir dentro do mesmo tipo.",
      "A cor (hex) pinta a coluna do Kanban e o badge do status na listagem.",
      "A ordem define a posição da coluna no Kanban (menor primeiro).",
      "Status inativos ficam ocultos: somem do Kanban e das listas de seleção.",
      "A flag 'Exibir no Kanban' permite cadastrar um status selecionável que não vira coluna do quadro.",
      "Gatilhos configurados por status disparam ações automáticas ao mover um registro (virar cliente, criar pedido de venda, notificar responsável, registrar na timeline).",
      "Apenas usuários ADMIN e SUDO podem criar, editar ou excluir status.",
    ],
    fields: [
      { name: "Nome", desc: "Valor interno do status (ex: PENDENTE)" },
      { name: "Rótulo", desc: "Texto exibido nas telas (ex: Pendente)" },
      { name: "Tipo", desc: "Módulo que usa o status (ex: Oportunidade)" },
      { name: "Cor", desc: "Cor hexadecimal da coluna do Kanban e do badge" },
      { name: "Ordem", desc: "Posição da coluna no Kanban" },
      { name: "Ativo", desc: "Desmarcar oculta o status das listas e do Kanban" },
      {
        name: "Exibir no Kanban",
        desc: "Cria ou não a coluna no quadro de oportunidades e propostas",
      },
      { name: "Gatilhos", desc: "Ações automáticas executadas ao mover um registro para o status" },
    ],
  },
  "/admin/configuracoes": {
    title: "Configurações",
    description:
      "Configurações gerais do sistema como integrações, emails e parâmetros operacionais.",
    rules: [
      "Alterações em configurações de integração podem afetar a comunicação com sistemas externos.",
      "Configurações de email afetam o envio de notificações.",
      "A tela Campos Visíveis define quais campos ficam ocultos por cadastro e perfil.",
      "Apenas usuários ADMIN podem alterar configurações.",
    ],
  },
  "/admin/configuracoes/campos-visiveis": {
    title: "Campos Visíveis",
    description:
      "Defina quais campos de cada cadastro ficam ocultos para determinados perfis de acesso.",
    rules: [
      "Marque Oculto para impedir que o perfil veja o campo na tela e também na API.",
      "Quando nenhum perfil está marcado, o campo fica visível para todos.",
      "ADMIN e SUDO sempre enxergam todos os campos, independentemente das regras.",
      "As alterações passam a valer imediatamente após salvar, inclusive para sessões já abertas.",
      "No catálogo inicial é possível ocultar a Proposta Vinculada no detalhe da visita.",
    ],
    columns: [
      { name: "Campo", desc: "Nome do campo do cadastro selecionado" },
      { name: "Perfis", desc: "Cada coluna representa um perfil que pode ter o campo oculto" },
    ],
    fields: [
      { name: "Cadastro", desc: "Tela/cadastro cujos campos serão configurados" },
      { name: "Oculto", desc: "Caixa por campo e perfil; marcada significa que o perfil não vê o campo" },
    ],
    examples: [
      {
        title: "Ocultar proposta do comercial",
        desc: "Em Detalhe da Visita, marque Oculto na coluna COMERCIAL da linha Proposta Vinculada e salve.",
      },
    ],
  },
  "/admin/configuracoes/banco-dados": {
    title: "Banco de Dados",
    description:
      "Gerenciamento de servidores PostgreSQL: criação, clonagem e redundância de bancos de dados.",
    rules: [
      "A string de conexão deve apontar para o servidor (ex: postgresql://user:pass@host:5432/postgres).",
      "Apenas conexões ativas podem ser usadas nas operações de criar/clonar/redundância.",
      "Clone no mesmo servidor usa CREATE DATABASE WITH TEMPLATE — requer que a origem não tenha conexões ativas.",
      "Redundância usa replicação lógica (PUBLICATION + SUBSCRIPTION).",
    ],
  },
  "/admin/configuracoes/empresa": {
    title: "Empresa",
    description:
      "Dados cadastrais da empresa e configuração de logo para relatórios e exportações PDF.",
    rules: [
      "Os dados da empresa são utilizados em relatórios e exportações (PDF, CSV, JSON).",
      "O logo deve ser uma URL pública acessível (Google Drive, imagens da web).",
      "A empresa marcada como padrão é usada automaticamente nas exportações.",
      "Apenas usuários ADMIN podem gerenciar empresas.",
    ],
  },
  "/admin/configuracoes/integracoes": {
    title: "Integrações",
    description:
      "Configuração de conexões com sistemas externos (ERP, APIs, WMS). Cada integração define como o sistema se autentica e comunica com serviços externos.",
    rules: [
      "O campo Base URL define o endpoint base para todas as requisições.",
      "O tipo de autenticação define como o sistema se identifica (Bearer, Basic, OAuth2, API Key).",
      "O campo auth_config é um JSON dinâmico que varia conforme o tipo de autenticação.",
      "Integrações inativas não podem ser utilizadas nas operações do sistema.",
      "Apenas usuários ADMIN podem gerenciar integrações.",
    ],
  },
  "/admin/configuracoes/email": {
    title: "Configuração de Email",
    description:
      "Unificação do SMTP do sistema, email por usuário e email do CRM em uma única tela.",
    rules: [
      "A aba SMTP Sistema define o servidor usado por notificações do sistema, menções no chat e envio em massa com remetente sistema.",
      "A aba Email por Usuário configura o SMTP pessoal de cada usuário, usado no envio em massa quando o remetente é o usuário.",
      "A aba SMTP CRM define o servidor usado pelo envio automático de pesquisas de satisfação do CRM e pelo envio em massa quando o remetente é o CRM; se não configurado, usa o SMTP do sistema.",
      "Recomenda-se utilizar portas 587 (STARTTLS) ou 465 (SSL/TLS).",
      "Teste o envio após configurar para validar as credenciais.",
      "Apenas usuários ADMIN podem alterar configurações.",
    ],
  },
  "/admin/notificacoes": {
    title: "Notificações por Tipo",
    description:
      "Configure quais perfis (roles) recebem notificações para cada tipo de evento do sistema e defina os perfis que recebem todas as notificações.",
    rules: [
      "Cada tipo de notificação pode ser atribuído a um ou mais perfis.",
      "As notificações são exibidas no ícone de sino no cabeçalho.",
      "Alterações são aplicadas imediatamente após salvar.",
      "Perfis que recebem todas as notificações: os perfis marcados no quadro azul (por padrão ADMIN e SUDO) recebem TODAS as notificações do sistema, inclusive as que não têm regra por tipo, no sino do cabeçalho e por e-mail.",
      "Para desligar o recebimento global, desmarque todos os perfis no quadro azul e salve — os administradores deixam de receber as notificações dos tipos sem regra.",
      "O botão Enviar teste para os administradores dispara na hora uma notificação (sino + e-mail) para os perfis globais, útil para conferir a configuração do SMTP.",
      "O tipo ATIVIDADE_COMERCIAL avisa as outras contas comerciais sobre cada atividade do CRM (pessoa, oportunidade, proposta, visita, lead, contato e tarefa), no sistema e por e-mail.",
      "Quem executou a ação não recebe a própria notificação.",
      "As notificações de atividade comercial também são enviadas por e-mail para os perfis configurados.",
    ],
    fields: [
      { name: "Tipo", desc: "Categoria do evento que gera a notificação" },
      { name: "Perfis", desc: "Selecione um ou mais perfis que devem receber a notificação" },
      {
        name: "Perfis que recebem todas as notificações",
        desc: "Perfis que recebem qualquer notificação do sistema, mesmo as que não têm regra por tipo",
      },
    ],
  },
  "/admin/bot-config": {
    title: "Config Bot WhatsApp",
    description:
      "Define quais usuários recebem o contato quando o bot de atendimento do WhatsApp identifica um novo lead (pessoa física ou jurídica) e acompanha a saúde do bot (conexão com a instância da Evolution API). Utilizado pelo bot no momento do encaminhamento e na notificação por e-mail.",
    rules: [
      "Apenas usuários ADMIN e SUDO podem alterar a configuração.",
      "A seleção é separada por tipo de pessoa: PF e PJ.",
      "Quando não há ninguém configurado, o bot mantém o comportamento anterior (notifica todos os usuários ativos com celular WhatsApp).",
      "O e-mail é enviado para o e-mail cadastrado dos usuários configurados.",
      "O monitoramento roda 1x ao dia no cron da Vercel e pode ser acionado manualmente em Verificar agora.",
      "O alerta de instância fora do ar é enviado por e-mail e/ou notificação no PDM apenas para ADMIN e SUDO, e só é reenviado quando o bot volta e cai de novo (sem spam).",
      "O log guarda o histórico de tudo que acontece com o bot: monitoramento, alertas, fila, retry e leads criados.",
    ],
  },
  "/admin/logs": {
    title: "Logs de Auditoria",
    description:
      "Trilha de auditoria do sistema (tabela 'logs'): toda ação sensível — criação, edição, exclusão, login, alterações de permissões/cadastros e erros de API — é registrada com tipo, entidade, usuário e descrição. Visualização somente leitura.",
    rules: [
      "Apenas usuários ADMIN e SUDO podem visualizar os logs.",
      "Os logs são somente leitura: não há como editar ou excluir um registro.",
      "O viewer lista os registros mais recentes primeiro (ordem decrescente por data).",
      "É possível buscar por ação, descrição, entidade, entidade ID ou usuário, e filtrar por tipo (Erro, Info, Aviso, Cofre).",
    ],
  },
  "/admin/configuracoes/permissoes": {
    title: "Permissões",
    description:
      "Configuração detalhada de permissões de acesso por entidade e ação para cada perfil.",
    rules: [
      "As permissões são do tipo CRUD (Criar, Ler, Atualizar, Deletar) por entidade.",
      "Permissões são aplicadas imediatamente após salvas.",
      "Apenas usuários SUDO podem configurar permissões.",
    ],
  },
  "/admin/configuracoes/contas": {
    title: "Contas de Serviços",
    description:
      "Cofre administrativo para cadastrar contas de serviços externos (Google, Microsoft, GitHub, Vercel, Cloudflare, Locaweb, Registro.br, FTP, AWS, OpenAI e outros), redes sociais (Instagram, Facebook, LinkedIn, X, YouTube, TikTok, WhatsApp etc.) e equipamentos (Router, Servidor, DVD, Switch, Impressora etc.) com credenciais, descrição, observação, links para arquivos e trilha de auditoria.",
    rules: [
      "Apenas usuários ADMIN e SUDO têm acesso ao módulo; todas as rotas de API validam a sessão e o perfil.",
      "Senhas e secrets são criptografados em repouso (AES-256-GCM) e nunca são retornados nas listagens ou no detalhe da conta.",
      "Para revelar uma senha ou secret, o administrador precisa digitar a própria senha em um modal; o valor fica visível apenas até fechar o modal e não é gravado em cache.",
      "Toda criação, edição, exclusão, revelação (sucesso ou falha) e alteração de links fica registrada nos logs do cofre (tipo COFRE), sem gravar o valor do segredo.",
      "O tipo agrupa Serviços online, Redes sociais, Equipamentos, Fabricantes de equipamentos e Outros; o filtro da listagem segue os mesmos grupos.",
      "O logo oficial é exibido para serviços, redes sociais e fabricantes com marca (Simple Icons, Locaweb, Registro.br e LinkedIn); tipos sem marca usam um ícone próprio (FTP, Router, Servidor, DVD etc.) ou genérico.",
      "O campo de usuário/email, o endereço de acesso e a porta são visíveis; apenas senha, secret/token e códigos 2FA são protegidos.",
      "O endereço de acesso aceita host, IP ou URL com qualquer esquema (https://, mqtt://, ftp://, ssh:// etc.) sem exigir http://; apenas endereços http(s) ou ftp(s) viram link clicável.",
    ],
    fields: [
      { name: "Serviço ou equipamento", desc: "Tipo agrupado em Serviços online (Google, Microsoft, GitHub, Vercel, AWS, Azure, Cloudflare, DigitalOcean, OpenAI, Meta, Locaweb, Registro.br, FTP), Redes sociais (Instagram, Facebook, LinkedIn, X (Twitter), YouTube, TikTok, WhatsApp, Telegram, Threads, Pinterest, Bluesky), Equipamentos (Router, Servidor, DVD, Switch, Firewall, NAS, Modem/ONU, Nobreak/UPS, Impressora, Câmera/CFTV, Computador/PC, Notebook, Celular, Telefone/PABX, TV/Monitor, Projetor), Fabricantes (MikroTik, Cisco, Ubiquiti, Synology, Dell, HP) e Outro" },
      { name: "Nome da conta", desc: "Identificador amigável da conta ou do equipamento (obrigatório)" },
      { name: "Usuário / Email", desc: "Login ou email usado para acessar o serviço ou equipamento" },
      { name: "Senha", desc: "Senha da conta ou do equipamento, criptografada e revelada somente após confirmar a senha do administrador" },
      { name: "Secret / Token / 2FA", desc: "Chave API, token ou código 2FA, protegido da mesma forma que a senha" },
      { name: "URL / Endereço de acesso", desc: "Endereço do serviço, broker ou painel do equipamento, sem exigir esquema (ex.: 192.168.1.1, mqtt://broker.local, ftp://ftp.empresa.com.br, ssh://servidor, https://accounts.google.com)" },
      { name: "Porta", desc: "Porta de conexão opcional, de 1 a 65535 (ex.: 1883 para MQTT, 21 para FTP, 22 para SSH, 80/443 para web)" },
      { name: "Descrição", desc: "Finalidade da conta ou localização/função do equipamento" },
      { name: "Observação", desc: "Notas internas, titular, recuperação, número de série e cuidados" },
      { name: "Ativo", desc: "Indica se a conta ou equipamento está em uso" },
      { name: "Buscar contas", desc: "Filtra por nome, usuário, descrição, observação, tipo ou rótulo do serviço/equipamento" },
      { name: "Filtrar por serviço ou equipamento", desc: "Seleciona um único tipo, agrupado por categoria" },
      { name: "Links e Arquivos", desc: "Referências para pastas, documentos, repositórios, manuais ou arquivos vinculados" },
    ],
  },
  "/admin/configuracoes/contas/nova": {
    title: "Nova Conta de Serviço",
    description: "Cadastro de uma nova conta de serviço ou equipamento no cofre administrativo.",
    rules: [
      "O nome da conta é obrigatório; os demais campos são opcionais.",
      "Escolha o tipo entre serviços online (inclui Locaweb, Registro.br, FTP e Cloudflare), redes sociais, equipamentos (Router, Servidor, DVD etc.) ou fabricantes com logo oficial.",
      "Senha e secret são criptografados antes de gravar no banco.",
      "O cadastro é registrado nos logs do cofre com o nome do administrador responsável.",
    ],
  },
  "/admin/configuracoes/contas/[id]": {
    title: "Detalhe da Conta de Serviço",
    description:
      "Consulta e edição dos dados da conta ou equipamento, revelação protegida de credenciais, gestão de links e histórico de auditoria.",
    rules: [
      "Senha e secret aparecem mascarados; para revelar, digite sua própria senha de administrador no modal.",
      "Ao editar, deixe senha e secret em branco para manter os valores atuais; use 'Remover senha salva' ou 'Remover secret salvo' para apagá-los.",
      "Cada revelação (permitida ou negada) é registrada nos logs do cofre, sem incluir o valor revelado.",
      "Links vinculados à conta podem ser criados, editados e excluídos; excluir a conta remove também seus links.",
    ],
  },
}
