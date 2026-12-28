import type { InfoContent } from "./types"

export const biContent: Record<string, InfoContent> = {
  "/bi/integracoes": {
    title: "BI Integrações — painel dos KPIs",
    description:
      "Um card por integração cadastrada na tela BI (api-microdata). Cada card mostra o resumo do KPI, a data de consulta e abre o modal 'i' com a explicação de cada número.",
    rules: [
      "Cada card tem uma cor do tema Dracula e um pequeno ícone representativo: os dois são derivados do título do card, então o mesmo título mantém sempre a mesma cor e o mesmo ícone, mesmo que a ordem dos cards mude.",
      "A cor é apenas identificação visual: o valor exibido continua sendo o que a API devolveu.",
      "O seletor 'Data dos KPIs' define o período consultando as integrações que recebem {data} na URL.",
      "Cada card pode ser arrastado ou movido pelas setas, e a ordem fica salva por usuário (ela segue a pessoa entre máquinas).",
      "O botão 'Atualizar tudo' reconsulta todos os cards de uma vez.",
      "O 'i' do card abre o modal com a explicação de cada número, as regras de negócio e exemplos de leitura.",
      "O botão de seta para fora abre a tela de detalhe do indicador (faturamento, contas pagas e custos administrativos).",
    ],
    fields: [
      { name: "Título", desc: "Nome do indicador no card — define a cor e o ícone" },
      { name: "Data dos KPIs", desc: "Período consultado nas integrações que recebem {data}" },
    ],
  },
  "/bi/integracoes/contas-pagas": {
    title: "Contas Pagas — as baixas que formam o valor",
    description:
      "Detalhe do card 'Contas Pagas': cada baixa de conta a pagar (documento, fornecedor, banco, empresa, departamento e valor), as quatro janelas fixas do card — mês atual, mês anterior, ano atual e ano anterior — mais o card 'Período selecionado', e os gráficos do recorte: mês a mês, fornecedor, participação do fornecedor (% do total), banco, empresa e departamento.",
    rules: [
      "Os cards da tela (janelas do topo e indicadores) usam a cor do tema Dracula e um pequeno ícone, os dois derivados do título do card: o mesmo título mantém sempre a mesma cor e o mesmo ícone. A cor é só identificação visual — o número exibido continua sendo o que a API devolveu.",
      "O valor considera a DATA DA BAIXA, não a data de vencimento: uma conta vencida em abril e paga em maio entra em maio.",
      "O card soma a view vwContasPagas, que tem só duas colunas (Data_Baixa e valorPago) — por isso ele mostra apenas o total. A lista vem da tabela Pag_Baixas, que está por trás dessa view. As duas foram conferidas no ERP e batem com diferença R$ 0,00 em cada mês.",
      "A tela nasce com um trimestre: a Data inicial vem no 1º dia do mês três meses atrás e a Data final em hoje. Os quatro cards do topo (Mês atual, Mês anterior, Ano atual e Ano anterior) são fixos — medem sempre as janelas do mês corrente, como o card do BI. O quinto card, 'Período selecionado', acompanha as datas.",
      "O seletor 'Mês' fica fora dos filtros: ele não recorta o período, escolhe qual mês *dentro* dele olhar. 'Todos os meses do período' mostra o período inteiro das datas; escolher um mês faz a lista, os grupos e os gráficos de grupo seguirem aquele mês. O gráfico de pagamentos mês a mês é a exceção: ele mostra sempre a evolução do período inteiro, seja 'Todos' ou um mês escolhido.",
      "Os gráficos seguem o desenho do faturamento: área do valor mês a mês com a contagem de baixas em linha, barras deitadas nos grupos (fornecedor, banco, empresa) e pizza na participação por departamento. Há ainda um gráfico de barras EM PÉ com a participação do fornecedor: cada barra é o quanto o fornecedor representa do total pago no recorte, em %.",
      "Dois gráficos medem o pagamento contra o FATURAMENTO do mesmo recorte: 'Fornecedor sobre o faturamento' e 'Departamento sobre o faturamento' (barras deitadas, top 8). Cada barra é o pago do grupo ÷ o faturado no período, em %. O faturamento é o mesmo do card do BI: Σ(Vr_Total)+Σ(Acres_Desc) do vwFaturamento, pela data de emissão da nota.",
      "Todos os gráficos — inclusive o 'mês a mês' — respeitam os filtros de fornecedor, banco, empresa e departamento: escolher um fornecedor mostra a evolução só daquele fornecedor, escolher um banco só os títulos daquele banco.",
      "Quando há faturamento, cada card mostra, além das baixas, o quanto o pagamento representa dele (ex.: '42,1% do faturamento'). Passou de 65%, esse número fica VERMELHO — é o sinal de que o período está pagando mais que dois terços do que faturou.",
      "Cada card pode ser arrastado ou movido pelas setas, e a ordem fica salva por usuário (ela segue a pessoa entre máquinas). É o mesmo mechanism do faturamento, em outro painel.",
      "O 'i' de cada card abre um modal com TODOS os dados daquele gráfico, sem o corte do top 8 — é por ele que se vê o grupo que ficou fora das barras e se confere linha a linha.",
      "A lista é um card por fornecedor, e o card abre as baixas dele — como a nota abre os itens no faturamento. O checkbox do canto seleciona o fornecedor para o PDF consolidado; o botão PDF do card gera só aquele.",
      "Os dropdowns de Fornecedor, Banco, Empresa e Departamento se alimentam das baixas já carregadas, não de outra consulta: só aparece o que existe naquele recorte. Dá para digitar (o autocompleta ignora acento e caixa) ou escolher na lista; as opções vêm do relatório inteiro, então combinar um fornecedor com o banco dele continua possível.",
      "O departamento e a despesa vêm do centro de custo (a mesma origem do detalhe de custos administrativos). Uma baixa sem classificação aparece como '—' no grupo.",
      "Quando a baixa foi rateada entre mais de uma linha de centro de custo, o card marca 'rateado'. O total do grupo continua sendo o valor pago da baixa, para bater com o card.",
      "Filtros de fornecedor, banco, empresa e departamento rodam na tela: são ~130 linhas, não vale ir ao ERP a cada tecla. Só as datas vão para a API, porque elas mudam o volume mesmo.",
      "O CSV respeita o filtro ativo, sai com BOM UTF-8 (sem ele o Excel abre em latin-1) e traz o valor como número, para somar direto.",
      "Uma baixa é uma parcela. Quando a mesma fatura tem várias parcelas pagas no mês, elas aparecem como linhas separadas dentro do card do fornecedor.",
      "No topo, o rótulo 'Integração' mostra qual API está atendendo a tela — é a mesma do card no painel. O botão 'Importar via API' lista todas as APIs cadastradas para a tela BI, com a que está em uso já selecionada; ao confirmar, a tela relê as baixas do ERP.",
    ],
    columns: [
      {
        name: "Baixa",
        desc: "A data em que o pagamento foi efetivado — a data que conta, não o vencimento.",
      },
      {
        name: "Documento",
        desc: "Documento, série e parcela do título: 000007424/U 01. É uma linha por parcela.",
      },
      {
        name: "Banco",
        desc: "Banco de saída do pagamento e, abaixo, o documento do débito (D000002234). Atenção: é o banco de onde saiu o dinheiro, não o banco do fornecedor.",
      },
      {
        name: "Departamento",
        desc: "Centro de custo da baixa. 'rateado no centro de custo' avisa que o valor foi dividido entre mais de um departamento.",
      },
      {
        name: "Valor",
        desc: "Valor pago. Os grupos somam exatamente estes valores, para o total da tela bater com o card de Contas Pagas.",
      },
    ],
    fields: [
      {
        name: "Data inicial / Data final",
        desc: "O período da consulta (data final inclusiva). Nascem com o 1º dia do mês três meses atrás e hoje; só entram na API ao clicar em Aplicar filtros.",
      },
      {
        name: "Mês",
        desc: "Escolhe um mês dentro do período ou 'Todos os meses do período'. Fica fora dos filtros porque não recorta o período — só decide o que a lista e os grupos mostram. Lista os meses entre a data inicial e a final.",
      },
      {
        name: "Fornecedor",
        desc: "Dropdown com os fornecedores do relatório. Aceita digitação, e o autocompleta ignora acento e caixa.",
      },
      {
        name: "Banco",
        desc: "Nome do banco ou o código (033, BLU...). Mesmo comportamento de digitação.",
      },
      {
        name: "Empresa",
        desc: "Código da empresa que pagou (13, 14...).",
      },
      {
        name: "Departamento",
        desc: "Centro de custo da baixa (TRANSPORTE, IMPORTACAO, ADM SBO...), com o código 1.1.x.x ao lado.",
      },
      {
        name: "Buscar nas baixas",
        desc: "Um 'talvez' em todos os campos — fornecedor, documento, banco, código do banco, documento do pagamento, departamento e despesa. É instantânea e não vai ao ERP.",
      },
      {
        name: "Aplicar filtros",
        desc: "Manda o recorte de datas para a API. Os outros campos só passam a valer depois do clique.",
      },
      {
        name: "Limpar",
        desc: "Volta ao período padrão (1º dia do mês três meses atrás até hoje), seleciona 'Todos os meses do período' e limpa filtros e busca.",
      },
      {
        name: "Exportar CSV",
        desc: "Baixa as baixas do recorte atual, com departamento, despesa e valor em número.",
      },
      {
        name: "Recarregar do ERP",
        desc: "Repete a consulta do mesmo recorte. Útil depois de fechar um pagamento.",
      },
      {
        name: "Integração",
        desc: "API que está atendendo a tela, lida do cadastro de integrações (é o mesmo card do painel).",
      },
      {
        name: "Importar via API",
        desc: "Abre a lista de APIs cadastradas para a tela BI, com a que está em uso já selecionada, e relê as baixas do ERP.",
      },
    ],
    examples: [
      {
        title: "Por que o 'Mês atual' pode estar zerado",
        desc: "O card 'Mês atual' mede só o mês corrente, como o card do BI. Em outubro/2026, se nenhuma conta teve baixa com data dentro de outubro ainda, ele mostra R$ 0,00 — não é erro de carga. O 'Período selecionado' e a lista, porém, seguem o intervalo das datas; a tela abre com um trimestre (1º dia de três meses atrás até hoje).",
      },
      {
        title: "Conferindo um pagamento",
        desc: "Ao escolher setembro/2026 no seletor 'Mês', o topo mostra que as 118 baixas do mês saíram todas pelo BANCO SANTANDER, e o maior fornecedor do mês é ATUAL ASSESSORIA E DESPACHOS ADUANEIRO, com R$ 621.064,93 em 5 baixas.",
      },
      {
        title: "Baixa de folha com departamento",
        desc: "FOLHA DE PAGAMENTO 00002, documento 016092026, baixa de 16/09: R$ 2.740,01 classificados como despesa FIXOS e departamento ADM SBO (1.1.1.1). Abrindo o card do fornecedor FOLHA DE PAGAMENTO, a linha mostra o mesmo valor com o mesmo departamento — é a mesma classificação que a tela de custo administrativo mostra.",
      },
      {
        title: "Período selecionado x janelas fixas",
        desc: "Com data inicial 15/08 e data final 10/09, a faixa aparece na barra de filtros como '(recorte aplicado)' e a lista passa a ter só as baixas desse intervalo. O card 'Período selecionado' mostra o total e o nº de baixas exatamente desse intervalo, enquanto os quatro cards fixos (Mês atual, Mês anterior, Ano atual, Ano anterior) continuam sendo as janelas do mês corrente, que é o que o card do BI mede.",
      },
    ],
  },
  "/bi/integracoes/contas-a-pagar-programado": {
    title: "Contas a Pagar Programado — títulos em aberto",
    description:
      "Detalhe do card 'Contas a Pagar Programado': os títulos em aberto no ERP com vencimento do mês de referência em diante, uma linha por parcela. A tela mostra os quatro números do card, o total vencido no mês, os gráficos por mês, fornecedor, empresa e situação e um card expansível por fornecedor. O valor é sempre a parcela bruta (Valor_Parcela), como no card; o saldo aparece como informação complementar em cada título.",
    rules: [
      "O valor usa a parcela bruta (Valor_Parcela) da view VW_Pag_Titulo_Aberto, não o saldo. O saldo (Valor_Saldo) aparece só como informação complementar. É a mesma SQL do card do BI, então o total da tela fecha exatamente com ele.",
      "A janela vai do 1º dia do mês de referência até 31/12/2050 e considera as empresas 13 e 14. Títulos de meses anteriores não entram no total; por isso 'Vencidos no mês' olha só as parcelas do próprio mês que já passaram da data de hoje.",
      "A contagem de documentos é COUNT(DISTINCT Documento): um título com várias parcelas conta uma vez no card, mesmo aparecendo em mais de um fornecedor ou agrupamento.",
      "Os quatro primeiros cards repetem o card: quantidade de títulos, valor total, quantidade no mês e valor no mês. O quinto card mostra os títulos vencidos dentro do mês atual e o valor das parcelas vencidas.",
      "Os cards do topo usam a cor do tema Dracula e um pequeno ícone, derivados do título. A cor é só identificação visual; o número é o que a API devolveu.",
      "Os filtros de fornecedor, empresa, situação, mês de vencimento e a busca rodam na tela, sem nova consulta ao ERP. Eles mudam os gráficos, os cards de fornecedor e o CSV, mas não os cinco indicadores do topo — esses continuam sendo o retrato do card.",
      "Cada card de fornecedor abre as parcelas que formam o valor, com vencimento, documento, situação, referente, valor bruto e saldo. Uma parcela vencida mostra quantos dias está em atraso.",
      "Os gráficos respeitam os filtros ativos: a série mês a mês, o top 8 de fornecedores, a participação por empresa e a situação dos títulos são recalculados sobre as parcelas filtradas.",
      "O CSV respeita exatamente o filtro ativo, sai com BOM UTF-8 e traz os valores como número, para somar direto no Excel.",
      "No topo, a integração em uso é a mesma do card no painel. O botão 'Importar via API' lista as APIs da tela BI com essa integração já selecionada; ao confirmar, a tela relê os títulos do ERP.",
    ],
    columns: [
      {
        name: "Vencimento",
        desc: "Data de vencimento da parcela. É a data que define o mês e a situação do título.",
      },
      {
        name: "Documento",
        desc: "Documento, série e parcela. Quando o mesmo título tem várias parcelas, cada uma aparece em sua própria linha.",
      },
      {
        name: "Situação",
        desc: "Vencido, Vence hoje, Vence no mês ou A vencer. Vencido mostra também os dias em atraso.",
      },
      {
        name: "Referente",
        desc: "Histórico do título no ERP, quando informado.",
      },
      {
        name: "Valor da parcela",
        desc: "Valor bruto da parcela (Valor_Parcela): é ele que soma o card e os grupos.",
      },
      {
        name: "Saldo",
        desc: "Valor ainda em aberto (Valor_Saldo). É informação complementar e não entra no total do card.",
      },
    ],
    fields: [
      {
        name: "Fornecedor",
        desc: "Dropdown com os fornecedores dos títulos carregados. Aceita digitação e ignora acento e caixa.",
      },
      {
        name: "Empresa",
        desc: "Empresa do título (13 ou 14).",
      },
      {
        name: "Situação",
        desc: "Vencido, Vence hoje, Vence no mês ou A vencer.",
      },
      {
        name: "Mês de vencimento",
        desc: "Recorta os títulos pelo mês do vencimento. 'Todos os meses' mostra a janela inteira.",
      },
      {
        name: "Buscar nos títulos",
        desc: "Procura em documento, série, parcela, fornecedor, razão social, referente, empresa e situação. É instantâneo e não vai ao ERP.",
      },
      {
        name: "Limpar filtros",
        desc: "Volta para todos os fornecedores, empresas, situações e meses, e limpa a busca.",
      },
      {
        name: "Exportar CSV",
        desc: "Baixa as parcelas do filtro ativo, com valor bruto, saldo e situação.",
      },
      {
        name: "Recarregar do ERP",
        desc: "Repete a consulta do mesmo mês de referência.",
      },
      {
        name: "Integração",
        desc: "API que está atendendo a tela, lida do cadastro de integrações (é o mesmo card do painel).",
      },
      {
        name: "Importar via API",
        desc: "Abre a lista de APIs da tela BI com a integração em uso já selecionada e relê os títulos do ERP.",
      },
    ],
    examples: [
      {
        title: "Por que o total não é a soma dos saldos",
        desc: "O card de Contas a Pagar Programado usa Valor_Parcela. Um título de R$ 10.000,00 com R$ 2.000,00 já baixados entra com R$ 10.000,00 no total e mostra R$ 8.000,00 de saldo na linha. Somar saldos daria um número menor e não fecharia com o painel.",
      },
      {
        title: "Um título, várias parcelas",
        desc: "Se o documento 000123 tem três parcelas no mês, os quatro cards contam um único título, mas os gráficos e os cards de fornecedor somam as três parcelas. Expandir o fornecedor mostra as três linhas com o mesmo documento e parcelas diferentes.",
      },
      {
        title: "Vencido no mês x vencido em meses anteriores",
        desc: "A janela começa no 1º dia do mês de referência. Um título vencido em novembro não aparece em dezembro; 'Vencidos no mês' mostra só o que venceu antes de hoje dentro do próprio mês. Para conferir a carteira antiga, é preciso mudar a data de referência da consulta.",
      },
    ],
  },
  "/bi/integracoes/custos-administrativos-anual": {
    title: "Custo administrativo — 12 meses fechados",
    description:
      "Tela de detalhe do card 'Média – Custo administrativo 12 meses': mostra os 12 meses fechados mês a mês (custo, faturamento e a % entre os dois) e os lançamentos de contas pagas que formam o total, dos departamentos 1.1.1.1 e 1.1.1.2.",
    rules: [
      "Os cards da tela (mês selecionado, mês anterior, variação, departamentos e os indicadores do ano) usam a cor do tema Dracula e um pequeno ícone, os dois derivados do título do card: o mesmo título mantém sempre a mesma cor e o mesmo ícone.",
      "A janela é sempre de 12 meses fechados: do dia 1º do mês 12 meses atrás até o último dia do mês anterior. O mês selecionado no filtro só ancora a janela — o mês corrente nunca entra, porque ainda não fechou.",
      "A tela lê direto da API do ERP a cada abertura, sem cache local.",
      "O total e a média batem exatamente com o card: R$ 9.906.460,70 e R$ 825.538,39 na consulta de outubro/2026.",
      "ATENÇÃO ao ler a média: um mês sozinho pode pesar quase 30% do total de 12 meses. Use a tabela 'Os 12 meses, do maior para o menor' antes de concluir que a despesa mensal sempre foi essa.",
      "Meses em vermelho no gráfico e na tabela passaram de 50% do faturamento do próprio mês — naquele mês a administração consumiu mais que metade do que a empresa vendeu.",
      "Clicar numa linha da tabela de meses filtra a lista de lançamentos e o CSV por aquele mês. O filtro 'Filtrar por mês' faz o mesmo.",
      "O CSV respeita o filtro de mês e a busca: ele baixa exatamente as linhas que estão na lista.",
      "No topo, o rótulo 'Integração' mostra qual API está atendendo a tela — é a mesma do card no painel. O botão 'Importar via API' lista todas as APIs cadastradas para a tela BI, com a que está em uso já selecionada; ao confirmar, a tela relê os 12 meses do ERP.",
    ],
    fields: [
      {
        name: "Mês de referência",
        desc: "Ancora a janela de 12 meses. Trocar o dia não muda nada; o que importa é o mês.",
      },
      {
        name: "Filtrar por mês",
        desc: "Mostra só os lançamentos de um mês. Equivale a clicar na linha do mês na tabela de meses.",
      },
      {
        name: "Buscar nos lançamentos",
        desc: "Filtra por fornecedor, documento, despesa, departamento ou referente. É instantâneo e não vai ao ERP.",
      },
      {
        name: "Aplicar",
        desc: "Busca os 12 meses no ERP. A busca livre e a limpeza não passam por aqui.",
      },
      {
        name: "Limpar",
        desc: "Volta para a referência atual e limpa a busca e o filtro de mês.",
      },
      {
        name: "Exportar CSV",
        desc: "Baixa os lançamentos do recorte atual, com o valor em número para somar direto no Excel.",
      },
      {
        name: "Recarregar do ERP",
        desc: "Repete a consulta sem trocar a referência. Útil depois de fechar contas pagas.",
      },
      {
        name: "Integração",
        desc: "API que está atendendo a tela, lida do cadastro de integrações (é o mesmo card do painel).",
      },
      {
        name: "Importar via API",
        desc: "Abre a lista de APIs cadastradas para a tela BI, com a que está em uso já selecionada, e relê os 12 meses do ERP.",
      },
    ],
  },
  "/bi/integracoes/custos-administrativos": {
    title: "Custos Administrativos — Detalhe dos lançamentos",
    description:
      "Tela de detalhe do custo administrativo: mostra os lançamentos de contas pagas que formam o valor do card 'Custos Administrativos Mensal', do mês selecionado e do mês anterior, quebrados por departamento, tipo de despesa e fornecedor, com a lista linha a linha e exportação em CSV.",
    rules: [
      "Os cards da tela (mês selecionado, mês anterior,Departamentos e os indicadores de custo e faturamento) usam a cor do tema Dracula e um pequeno ícone, os dois derivados do título do card: o mesmo título mantém sempre a mesma cor e o mesmo ícone.",
      "A tela lê direto da API do ERP a cada abertura — não usa cache local. Por isso, o que aparece aqui é o que o ERP tem agora.",
      "A tela abre no último dia do mês anterior, com o mês fechado, do dia 1º ao último. Ao escolher um dia do mês corrente, ele vai de 1º até o dia selecionado; no início do mês, o card costuma vir zerado porque ainda não houve baixa de contas pagas.",
      "Só entram os departamentos administrativos 1.1.1.1 e 1.1.1.2 — os mesmos que o card consolida.",
      "A lista de lançamentos soma o valor absoluto das linhas, que é o que faz o total bater com o número do card. Entradas e saídas (estornos e rateios) aparecem sempre como custo positivo.",
      "As tabelas de departamento, despesa e fornecedor estão ordenadas do maior para o menor, e a % do total mostra a participação de cada um no mês.",
      "O mês anterior fica recolhido no fim da tela, com os mesmos agrupamentos e a lista completa, para você conferir a base da variação.",
      "No topo, o rótulo 'Integração' mostra qual API está atendendo a tela — é a mesma do card no painel. O botão 'Importar via API' lista todas as APIs cadastradas para a tela BI, com a que está em uso já selecionada; ao confirmar, a tela relê os lançamentos do ERP.",
    ],
    fields: [
      {
        name: "Mês de referência",
        desc: "Qualquer dia dentro do mês desejado. A tela abre no último dia do mês anterior para mostrar o mês fechado; a API monta a janela do mês escolhido de 1º até o dia informado.",
      },
      {
        name: "Buscar nos lançamentos",
        desc: "Filtra a lista de lançamentos por fornecedor, documento, despesa, departamento ou referente. É instantâneo e não precisa de Aplicar.",
      },
      {
        name: "Aplicar",
        desc: "Busca os dados do mês escolhido no ERP. A busca livre e a limpeza não passam por aqui.",
      },
      {
        name: "Limpar",
        desc: "Volta para o último dia do mês anterior e limpa a busca.",
      },
      {
        name: "Exportar CSV",
        desc: "Baixa os lançamentos do mês selecionado, um por linha, com o valor em número para somar direto no Excel.",
      },
      {
        name: "Recarregar do ERP",
        desc: "Repete a consulta sem trocar o mês. Útil depois de fechar contas pagas no ERP.",
      },
      {
        name: "Integração",
        desc: "API que está atendendo a tela, lida do cadastro de integrações (é o mesmo card do painel).",
      },
      {
        name: "Importar via API",
        desc: "Abre a lista de APIs cadastradas para a tela BI, com a que está em uso já selecionada, e relê os lançamentos do ERP.",
      },
    ],
  },
  "/bi/integracoes/faturamento": {
    title: "Faturamento — Detalhe das notas",
    description:
      "Tela de detalhe do faturamento no nível do item de nota: mostra cada nota fiscal com seus itens (pedido, produto, romaneio, cliente, representante, metros, peso e valores) dos últimos 12 meses, com filtros, gráficos e geração de PDF e CSV.",
    rules: [
      "Os cards da tela (janelas do topo e indicadores) e os gráficos usam a cor do tema Dracula e um pequeno ícone, os dois derivados do título do card/gráfico: o mesmo título mantém sempre a mesma cor e o mesmo ícone.",
      "A tela lê de um cache local (IndexedDB) do seu próprio navegador. Por isso filtrar, agrupar e gerar PDF é instantâneo e não pesa no ERP.",
      "VOCÊ NÃO PRECISA CLICAR EM NADA PARA A TELA TER DADO. Ao abrir, ela pergunta ao Neon até quando a base vai e decide sozinha: baixa o espelho, busca só as notas novas, ou recarrega os 12 meses do ERP. O que ela decidiu fica escrito numa faixa azul no topo da tela.",
      "A base vem do ERP em dois tempos: uma carga de 12 meses (que espelha no Neon) e, depois, apenas as notas novas.",
      "Se a base do Neon estiver vazia, a tela carrega os 12 meses do ERP sozinha. Antes ela parava num aviso pedindo um clique, e os botões ficavam travados.",
      "Depois que o cache está populado, basta preencher os filtros e clicar em Aplicar filtros — e só.",
      "Usar base do Neon, Atualizar e Recarregar base (12 meses) são de manutenção de dados, não de consulta. No dia a dia, ninguno deles é necessário.",
      "Os filtros (período, representante, cliente, produto e nº da nota) só têm efeito depois de clicar em Aplicar filtros. A busca livre acima da lista filtra na hora, sem clicar em nada.",
      "Exportar CSV baixa exatamente os itens do filtro aplicado, incluindo todos os produtos e notas do período — não só a página visível.",
      "A base é compartilhada: o Neon tem uma cópia única. Outro usuário que já rodou a carga inicial basta usar a base existente.",
      "No topo, o rótulo 'Integração' mostra qual API está atendendo a tela — é a mesma do card no painel. O botão 'Importar via API' lista todas as APIs cadastradas para a tela BI, com a que está em uso já selecionada; ao confirmar, a tela busca as notas no ERP (o delta quando o cache local já existe, a carga de 12 meses quando não).",
    ],
    fields: [
      {
        name: "Aplicar filtros",
        desc: "Aplica período, representante, cliente, produto e nº da nota. Roda a consulta no cache local, sem ir ao ERP. Só precisa clicar quando mudar algum desses campos.",
      },
      {
        name: "Limpar",
        desc: "Volta os filtros para o padrão (últimos 12 meses) e limpa a seleção de notas e a busca.",
      },
      {
        name: "Busca livre",
        desc: "Filtra as notas já carregadas na tela por nota, cliente, produto, representante ou romaneio. É instantâneo e não precisa de Aplicar filtros.",
      },
      {
        name: "Usar base do Neon",
        desc: "Popula o cache deste navegador com a base de 12 meses que já está no Neon, sem ler o ERP e sem reescrever o Neon. Use na primeira vez que você abre a tela, ou em um navegador novo. Se a base do Neon estiver vazia, a tela sobe para a carga do ERP sozinha — não fica esperando você clicar em nada.",
      },
      {
        name: "Atualizar",
        desc: "Busca somente as notas novas desde a última carga (lê o delta no ERP e faz merge no cache). Não substitui a base nem apaga o que já está lá. É o botão certo para pegar as notas do dia. Só fica disponível depois que o cache está populado.",
      },
      {
        name: "Recarregar base (12 meses)",
        desc: "Lê 12 meses do ERP e reescreve a base do Neon por completo. É a operação mais pesada, e a tela já a dispara sozinha quando a base está vazia ou parada há mais de 7 dias. O botão existe para quando você quer forçar agora.",
      },
      {
        name: "Exportar CSV",
        desc: "Baixa os itens do filtro em CSV, separados por ponto e vírgula, com todos os campos (data, nota, empresa, pedido, produto, romaneio, representante, metros e valores).",
      },
      {
        name: "Selecionar / PDF",
        desc: "Marque notas pelos checkbox e gere um PDF único. Use Selecionar todas do período para levar o período inteiro em um documento, ou Inverter para pegar as que você não quer.",
      },
      {
        name: "Carregar mais notas",
        desc: "A lista mostra um bloco de notas por vez para a tela não travar. Clique para carregar mais; os KPIs e os gráficos já cobrem o período inteiro, não só o que está visível.",
      },
      {
        name: "Integração",
        desc: "API que está atendendo a tela, lida do cadastro de integrações (é o mesmo card do painel).",
      },
      {
        name: "Importar via API",
        desc: "Abre a lista de APIs cadastradas para a tela BI, com a que está em uso já selecionada, e busca as notas no ERP.",
      },
    ],
    examples: [
      {
        title: "1ª vez que você abre a tela",
        desc: "Não precisa fazer nada. A tela pergunta ao Neon, e se a base estiver vazia ela lê os 12 meses do ERP sozinha e avisa que está carregando. Preencha o período, clique em Aplicar filtros e navegue pelas notas. Pronto — não precisa mais clicar em nada de dados.",
      },
      {
        title: "Do dia a dia",
        desc: "Abra a tela. Se houver notas novas no ERP, a faixa azul no topo diz que ela buscou o delta sozinha. Preencha o período e clique em Aplicar filtros. Nada mais.",
      },
      {
        title: "Mudou a janela de 12 meses",
        desc: "Se a base foi carregada com outra janela, a tela avisa que o cache foi populado com datas diferentes. Aí use Usar base do Neon para repopular, sem precisar da carga completa.",
      },
      {
        title: "Os gráficos",
        desc: "Faturamento e metragem por mês (evolução ao longo do período); por cliente e por produto (os 8 maiores, em barras e linha de metros); e Participação por representante (fatia de cada vendedor). Os cartões podem ser arrastados pela alça ou movidos pelas setas — a ordem fica salva na sua conta.",
      },
      {
        title: "Gerar o PDF de várias notas",
        desc: "Marque as notas (ou use Selecionar todas do período), escolha Retrato ou Paisagem e clique em PDF único. Uma nota por página, com cabeçalho, itens, totais e numeração. A tabela de produtos abaixo dos gráficos explica os cálculos de cada coluna.",
      },
    ],
  },
  "/bi/integracoes/pedidos-romaneio-sem-faturamento": {
    title: "Pedidos Separados Aguardando Faturamento — detalhe",
    description:
      "Detalhe do card 'Pedidos Separados Aguardando Faturamento' do painel BI Integrações: lista os pedidos de venda cujos romaneios já estão com status Separado (Car_Romaneio.Status = 'S'), mas que ainda não têm nota fiscal emitida. Cada linha mostra pedido, data do pedido, cliente (razão social), romaneio, valor das peças romaneadas, metragem e quantidade de peças; clicar na linha (ou em 'Ver peças') abre o modal com as peças daquele romaneio.",
    rules: [
      "Fonte no ERP: tabelas Car_Romaneio e Car_Itens_Romaneio consultadas diretamente (somente leitura via api-microdata), sem depender da view VW_CarPedidosRomaneioNF. A NF é procurada em Fat_Pedido pelo par (Empresa_NF, Pedido_NF) do romaneio e o cliente em Clientes_Principal.",
      "Entram apenas romaneios com cabeçalho Status = 'S', romaneio preenchido, itens com Tipo in ('V', 'F') e Pedido preenchido. Transferências internas (itens sem pedido de cliente) ficam de fora.",
      "Não faturado: o pedido entra quando não há linha em Fat_Pedido para (Empresa_NF, Pedido_NF) ou quando Nr_Nota está vazio/nulo. O Fat_Pedido.Pedido não é usado no join porque é o número do pedido de faturamento.",
      "Agrupamento por (empresa do pedido, pedido, romaneio): o mesmo pedido pode aparecer em mais de uma linha se estiver separado em mais de um romaneio (por isso a chave da linha inclui o romaneio). Ordenação: romaneio mais recente primeiro (data_romaneio decrescente).",
      "Valor é a soma de Car_Itens_Romaneio.Vr_Total, Metros é a soma de Car_Itens_Romaneio.Qtde e Peças é a contagem de linhas desses itens (qtde_rolos). Os percentuais e o valor do card vêm do resumo; esta lista vem do endpoint paginado /detalhe.",
      "A lista é paginada de 50 em 50 registros no servidor. O botão 'Atualizar' refaz a consulta da página atual sem esconder a tabela já carregada; se a consulta falhar, aparece um aviso vermelho com a mensagem e o botão 'Tentar novamente'.",
      "O modal 'Peças do Romaneio' também é paginado de 50 em 50 peças (Tipo in ('V', 'F')), com botões Anterior/Próxima quando há mais de uma página. 'Total de peças' mostra o total geral do romaneio (todas as páginas) e 'Peças na página' mostra quantas estão visíveis agora.",
      "No modal, 'Qtde (página)', 'Peso (página)', 'Valor (página)' e 'Metros (página)' somam apenas a página exibida, e 'Metragem exibida (página)' repete essa metragem da página — não o total do romaneio. 'Metragem do pedido (romaneio)' é a metragem da linha clicada.",
      "As exportações do modal (CSV, MD, PDF e E-mail) exportam as peças da página exibida e trazem no resumo tanto 'Total de peças' (geral) quanto 'Peças na página' e os totais da página.",
    ],
    columns: [
      { name: "Pedido", desc: "Número do pedido de venda (Car_Itens_Romaneio.Pedido)." },
      { name: "Data", desc: "Data do pedido (Data_Pedido do cabeçalho do pedido) no formato dd/mm/aaaa." },
      { name: "Cliente", desc: "Razão social do cliente (Clientes_Principal); quando não encontrada, mostra o código do cliente." },
      { name: "Romaneio", desc: "Número do romaneio de separação (Car_Romaneio.Romaneio) com Status 'S'." },
      { name: "Valor", desc: "Soma do valor total das peças romaneadas (Car_Itens_Romaneio.Vr_Total) ainda sem NF." },
      { name: "Metros", desc: "Soma da quantidade em metros das peças romaneadas (Car_Itens_Romaneio.Qtde)." },
      { name: "Peças", desc: "Botão 'Ver peças' que abre o modal com as peças do romaneio (também abre ao clicar na linha)." },
    ],
    fields: [
      { name: "Nº Peça / Produto / Cor / Desenho / Categoria", desc: "Identificação da peça no ERP (Car_Itens_Romaneio)." },
      { name: "Qtde / Peso / Valor Total", desc: "Quantidade (metros), peso e valor total da peça (Vr_Total)." },
      { name: "Largura / Situação", desc: "Largura e situação da peça informadas no romaneio." },
      { name: "Total de peças", desc: "Quantidade total de peças do romaneio (de todas as páginas), calculada pelo servidor." },
    ],
    examples: [
      {
        title: "Romaneio com 55 peças (50 por página)",
        desc: "Se o romaneio 017963 tem 55 peças, a página 1 mostra 50 linhas e o indicador 'Total de peças' marca 55. O rótulo ao lado mostra 'página 1 de 2' e o botão 'Próxima' leva às 5 peças restantes.",
      },
      {
        title: "Por que um romaneio não aparece",
        desc: "Um romaneio com Status diferente de 'S', sem número de romaneio, com itens sem pedido (transferência interna) ou cujo pedido já tem Nr_Nota preenchido em Fat_Pedido não entra na lista — ele já foi faturado ou não é separação de pedido de venda.",
      },
    ],
  },
}
