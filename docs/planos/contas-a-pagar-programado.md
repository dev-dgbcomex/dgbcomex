# Plano - Contas a Pagar Programado (tela de detalhe)

## Objetivo

Criar a tela de detalhe do card **Contas a Pagar Programado**, aberta pelo ícone verde no painel `/bi/integracoes`, espelhando a experiência de `contas-pagas` e usando dados ao vivo do ERP via `api-microdata`.

## Decisões e achados

- O card usa `DBProDash.dbo.vwFinanceiroContasPagar`, definida como `Documento AS QtdeDoc`, `Valor_Parcela AS ValorTotal`, `Vencimento`, filtrando `Empresa IN ('13','14')` sobre `DBMicrodata_DGB.dbo.VW_Pag_Titulo_Aberto`.
- O total do card é o **valor bruto da parcela** (`Valor_Parcela`), não o saldo. A tela deve bater 1:1 com o card e mostrar o saldo em aberto separadamente.
- `marts.financeiro_pagar_programado.valor_total` usa `valor_saldo`; não usar essa tabela para os KPIs, pois ela diverge do card em títulos parcialmente pagos. Correção do mart fica fora deste escopo.
- O card conta documentos distintos apenas por `Documento`, não por empresa/série. No mês corrente, por exemplo, 44 parcelas podem representar 42 documentos. A tabela lista parcelas; o KPI conta documentos.
- `VW_Pag_Titulo_Aberto.Dias` é `DateDiff(dd, Vencimento, GetDate())`, positivo quando vencido. A API calculará a situação e os dias a partir de `vencimento` e `data_referencia`.
- Não há migration, ETL, Neon ou warehouse neste escopo. A leitura é ao vivo do ERP.
- Referência conferida no ERP em 02/12/2026: 98 documentos / R$ 3.732.007,45; mês 42 documentos / R$ 519.088,38; vencidos no mês 4 documentos / R$ 8.227,85. Valores mudam diariamente e não devem ser fixados em teste de UI.

## API (`M:\dev\api-microdata`)

Criar `app/src/api/routers/contas_pagar_programado_detalhe.py`.

- `GET /contas-pagar-programado-detalhe`, com `?data=YYYY-MM-DD` opcional; padrão é hoje.
- Exigir `ESCOPO_FINANCEIRO`.
- Consultar `DBMicrodata_DGB.dbo.VW_Pag_Titulo_Aberto` com `Empresa IN ('13','14')`.
- Fazer `LEFT JOIN Clientes_Principal` por `Codigo` + `Tipo` para obter `Razao_Nome_Cliente`; aplicar `RTRIM` nos campos `char`.
- Janela: do primeiro dia do mês de referência até `2050-12-31`.
- Trazer: empresa, documento, série, parcela, emissão, vencimento, fornecedor, tipo, razão social, total do documento, valor da parcela, valor baixado, saldo e referência.
- Calcular no Python: `documentos` (distintos por `documento`), `valor` (soma de `valor_parcela`), totais do mês, vencidos do mês, `parcelas` e situação (`VENCIDO`, `VENCE_HOJE`, `VENCE_NO_MES`, `A_VENCER`).
- Agrupar por fornecedor, mês de vencimento, empresa e situação. Grupos expõem parcelas e valor; não somar contagens de documentos de grupos como se fossem o total global.
- Registrar o router em `main.py`.
- Adicionar a rota ao mapa financeiro de `test_escopos_empresa.py` e à validação de totais em `validar_api`.

Contrato:

```json
{
  "referencia": {
    "hoje": "2026-12-02",
    "inicio_mes": "2026-12-01",
    "fim_mes": "2027-01-01",
    "limite": "2050-12-31"
  },
  "totais": {
    "documentos": 98,
    "valor": 3732007.45,
    "documentos_mes": 42,
    "valor_mes": 519088.38,
    "documentos_vencidos_mes": 4,
    "valor_vencidos_mes": 8227.85,
    "parcelas": 107
  },
  "itens": [],
  "por_fornecedor": [],
  "por_mes": [],
  "por_empresa": [],
  "por_situacao": []
}
```

## dgbcomex

- Adicionar em `src/lib/bi/integracao-bi.ts`:
  `"Contas a Pagar Programado": "/bi/integracoes/contas-a-pagar-programado"`.
- Criar `src/lib/bi/contas-pagar-programado-detalhe.ts` com tipos, agrupamentos, filtros e CSV.
- Criar a página em `src/app/(dashboard)/bi/integracoes/contas-a-pagar-programado/page.tsx`.
- Resolver a integração pelo nome exato **Contas a Pagar Programado** e chamar `/api/integracao/{id}/detalhe/contas-pagar-programado-detalhe`.
- Não criar novo cadastro de integração: a existente já aponta para `/contas-pagar-programado`.

Tela:

- Header com título, botão de informação, importar via API e atualizar.
- Quatro KPIs idênticos ao card e um KPI de vencidos no mês.
- Cards por fornecedor, expansíveis, com parcelas, valor, vencimento e situação.
- Gráficos de mês de vencimento, top fornecedores, empresa e situação.
- Filtros locais por busca, fornecedor, empresa, situação e mês.
- Exportação CSV do recorte.
- Indicar que o total do card é o valor bruto das parcelas e que o saldo em aberto aparece separado.

## Informação e testes

- Adicionar entrada em `src/lib/info-content/bi.ts` para a nova rota; atualizar a regra de `/bi/integracoes` e os testes de info-content.
- API: teste do router cobrindo documento com duas parcelas, título parcialmente pago, janela do mês, vencidos, `char` com espaços, lista vazia e escopo financeiro.
- dgbcomex: teste do link do card, teste customizado da página (integração id 5), filtros, agrupamento, CSV e estado vazio.
- Rodar testes direcionados, suíte completa, `tsc`, build e lint. Commitar e dar push nos dois repositórios somente com tudo verde.
