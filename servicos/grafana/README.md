# Grafana (CT 114)

Grafana OSS 13 (repositório apt oficial) num LXC leve, com fontes de dados **somente leitura**:

| Fonte | Plugin | Usuário |
|---|---|---|
| Zabbix (CT 104) | `alexanderzobnin-zabbix-app` | Usuário de API próprio, role com lista de permissões só `.get` |
| Postgres `noc` ([CT 115](../postgres-noc/README.md)) | `grafana-postgresql-datasource` (nativo) | `grafana_ro`, só `SELECT` |

Configuração por variáveis em `/etc/default/grafana-server` (o `grafana.ini` fica intacto). Os dashboards do NOC (visão geral, topologia e imagens para as TVs) ainda **não foram exportados** para cá.

## Dashboards ([`dashboards/`](dashboards))

### Atendimento ao Cliente — Opa Suite

[`atendimento-opa-suite.json`](dashboards/atendimento-opa-suite.json) é o painel executivo para a diretoria, com dados do [fluxo Opa Suite → n8n → Postgres](../n8n/opa-suite/README.md). Desde a v2 (28/11/2026) segue **o mesmo modelo visual dos painéis do NOC**: um único painel *Business Text* (`marcusolsson-dynamictext-panel`) com HTML/CSS/JS próprios, cabeçalho verde com logo e relógio, cards com ícone em marca d'água e caixas com título em caixa alta.

| Bloco | Conteúdo |
|---|---|
| Cabeçalho | Logo, título, **"sincronizado há X min"** (verde até 10, amarelo até 30, vermelho depois) e relógio |
| Filtros | Botões de período (hoje, 7 dias, 30 dias, este mês, mês anterior) e de setor; mudam o seletor de tempo e a variável `setor` (oculta) pela URL |
| 6 cards | Atendimentos (e % fora do horário) · resolvidos pelo bot · **TMA** em horas (`11h 23m`, com a mediana) · **TME** da fila agora · CSAT (nota média) · em aberto agora (em atendimento / fila / +24h) |
| Atendimentos por dia | Barras empilhadas por canal (cores da marca) com linha da média diária |
| Participação por canal | Rosca com total e lista de volume e % |
| Indicadores por setor | Volume com barra, % do total, TMA, mediana, nota, CSAT em selo colorido e fora do horário |
| Quando o cliente procura | Mapa de calor dia × hora e o horário de pico |
| Equipe, motivos, em aberto | Top 8 da equipe humana (com TMA), top 8 motivos e os 7 atendimentos abertos há mais tempo |

Fonte em [`dashboards/src/atendimento/`](dashboards/src/atendimento): `core.css`/`core.js` (cabeçalho, abas, filtros, cards, gráfico combinado, tabelas), um JS por aba, `sql.py` e `build.py`, que gera os cinco JSON com as consultas SQL (uma por `refId` no próprio painel; o JS lê `context.panelData.series`).

Decisões de leitura:
- **Tempos em horas.** `2h 04m` até 48 h; acima disso, `3d 05h`.
- **TMA = média** da abertura ao encerramento dos atendimentos humanos finalizados; a **mediana** aparece junto porque conversas abertas por dias puxam a média (no 1º mês: média ~11 h, mediana ~2 h).
- **TME = espera de quem está na fila agora** (status diferente de "em atendimento" e "finalizado"), contada desde a abertura. A API de listagem da Opa Suite não traz o momento em que o atendente assumiu, então não existe TME histórico só com ela (ver [opa-suite](../n8n/opa-suite/README.md)).
- **Variação vs período anterior** só aparece quando o banco já tem dados de todo o período anterior; antes disso o card diz "sem histórico do período anterior", em vez de mostrar um +6.000% enganoso.
- **O bot fica fora** do TMA e do ranking da equipe. O percentual resolvido pelo bot considera todos os setores, de propósito.
- **Dia local** (`America/Fortaleza`) nas barras diárias e no mapa de calor.

### Abas de gestão do suporte (v3, 01/12/2026)

O cabeçalho ganhou **abas** que trocam de dashboard levando o período e os filtros. As quatro novas usam o setor **Suporte** como padrão e têm filtros por período, setor, atendente, turno, motivo, canal e status (variáveis ocultas, controladas pelos seletores do painel).

| Aba (uid) | Conteúdo |
|---|---|
| Turnos e demanda (`noc-atend-turnos`) | Gráfico de 24 h com **barras de atendimentos e linha de TME** e as faixas dos turnos (07–13h, 13–19h, 16–21h50); atendentes por hora e carga por atendente; cartões por turno (volume, média/dia, pico, TMA, TME, CSAT, atendentes, carga); turno × dia da semana; desempenho pelo turno da **escala do Frappe** |
| Resolutividade (`noc-atend-resolutividade`) | % que gerou OS, % resolvido remotamente, reincidência 48 h, OS por 100 atendimentos, cobertura; evolução semanal (12) e mensal (6); tabela por atendente contra a média; OS por motivo e por assunto do IXC |
| Desempenho individual (`noc-atend-individual`) | Sem atendente: tabela da equipe com cores contra a média. Com atendente: recebidos/finalizados e conclusão, TMA, TMR e 1ª resposta, OS e resolução remota, CSAT, transferidos, evolução diária e por hora comparada ao setor |
| Qualidade e gargalos (`noc-atend-qualidade`) | Reincidência 24 h/48 h/7 dias, acima de 1/2/4 h, abandonos, reabertos, transferidos; faixas de duração; TMA por motivo; fila × atendimento × aguardando o cliente; avaliações negativas por motivo; abandonos por hora |

Detalhes que pegaram:
- **Variável com aspas:** com `multi: false`, o Grafana 13 interpola o valor **sem aspas** (`setor IN (Suporte)`). Todas ficam `multi: true` (a interface só escolhe um) e o "todos" é o `allValue` `'__all'`: `('__all' IN ($x) OR coluna IN ($x))`.
- **Cruzamentos por `EXISTS`** (OS e reincidência), usando os índices por cliente e data. As views `v_atendimento_os` e `v_atendimento_retorno` existem para consultas avulsas, mas recalculam tudo e deixavam o painel lento.
- Enquanto um fluxo não rodou, o card mostra "aguardando o fluxo …" em vez de zero.

### Ao importar

- Escolher o data source Postgres `noc` em `DS_POSTGRESQL-NOC` e ter o plugin **Business Text** instalado.
- **Logo:** o JSON versionado vai com o logo vazio. No envio, o `data:` URI do logo é o mesmo dos outros painéis do NOC (`var LOGO = ''` no `afterRender`). No Business Text a imagem `data:` funciona; no painel de texto nativo, não.

## Acesso da diretoria

- Contas nominais com papel **Viewer**, ou um time com leitura só na pasta do painel.
- Publicação externa pelo proxy (NPM + Access List) ainda pendente.
