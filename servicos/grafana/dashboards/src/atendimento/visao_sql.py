"""Consultas da Visão geral (mesmas da v2)."""
BOT = "'Agentes Virtuais'"
DUR = "EXTRACT(EPOCH FROM (a.data_encerramento - a.data_abertura)) / 60"
ABERTO = "a.status NOT IN ('EA', 'F')"  # na fila / aguardando

SQL = {
    # período atual (ord 1) e anterior de mesmo tamanho (ord 0)
    "K": f"""WITH p AS (SELECT $__timeFrom()::timestamptz AS ini, $__timeTo()::timestamptz AS fim),
j AS (SELECT p.ini - (p.fim - p.ini) AS ini, p.ini AS fim, 0 AS ord FROM p
      UNION ALL SELECT p.ini, p.fim, 1 FROM p)
SELECT j.ord, ab.qtd, ab.fora, ab.aval, ab.boas, ab.nota, en.fin, en.bot, en.tma, en.tmd
FROM j
CROSS JOIN LATERAL (
  SELECT count(*) AS qtd, count(*) FILTER (WHERE a.fora_horario) AS fora,
         count(a.rating) AS aval, count(*) FILTER (WHERE a.rating >= 4) AS boas, avg(a.rating) AS nota
  FROM opa_atendimentos a
  WHERE a.data_abertura >= j.ini AND a.data_abertura < j.fim AND a.setor IN ($setor)) ab
CROSS JOIN LATERAL (
  SELECT count(*) AS fin, count(*) FILTER (WHERE a.setor = {BOT}) AS bot,
         avg({DUR}) FILTER (WHERE a.setor <> {BOT} AND a.setor IN ($setor)) AS tma,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY {DUR}) FILTER (WHERE a.setor <> {BOT} AND a.setor IN ($setor)) AS tmd
  FROM opa_atendimentos a
  WHERE a.status = 'F' AND a.data_encerramento >= j.ini AND a.data_encerramento < j.fim) en
ORDER BY j.ord""",
    # situação agora + saúde da sincronização
    "S": f"""SELECT (SELECT EXTRACT(EPOCH FROM (now() - max(executado_em))) / 60 FROM opa_sync_log
         WHERE fluxo = 'opa_sync_atendimentos') AS sync_min,
  (SELECT min(data_abertura) FROM opa_atendimentos) AS desde,
  count(*) FILTER (WHERE a.status = 'EA') AS ea,
  count(*) FILTER (WHERE {ABERTO}) AS fila,
  count(*) FILTER (WHERE a.status <> 'F' AND a.data_abertura < now() - interval '24 hours') AS velhos,
  avg(EXTRACT(EPOCH FROM (now() - a.data_abertura)) / 60) FILTER (WHERE {ABERTO}) AS espera_media,
  max(EXTRACT(EPOCH FROM (now() - a.data_abertura)) / 60) FILTER (WHERE {ABERTO}) AS espera_max
FROM opa_atendimentos a WHERE a.status <> 'F' AND a.setor IN ($setor)""",
    "D": """SELECT to_char(a.data_abertura AT TIME ZONE 'America/Fortaleza', 'YYYY-MM-DD') AS dia,
  coalesce(a.canal, 'Outros') AS canal, count(*) AS qtd
FROM opa_atendimentos a WHERE a.setor IN ($setor) AND $__timeFilter(a.data_abertura)
GROUP BY 1, 2 ORDER BY 1""",
    "T": f"""SELECT a.setor, count(*) AS qtd,
  avg({DUR}) FILTER (WHERE a.status = 'F' AND a.data_encerramento IS NOT NULL) AS tma,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY {DUR}) FILTER (WHERE a.status = 'F' AND a.data_encerramento IS NOT NULL) AS tmd,
  avg(a.rating) AS nota, count(a.rating) AS aval, count(*) FILTER (WHERE a.rating >= 4) AS boas,
  count(*) FILTER (WHERE a.fora_horario) AS fora
FROM opa_atendimentos a WHERE a.setor IN ($setor) AND $__timeFilter(a.data_abertura)
GROUP BY a.setor ORDER BY qtd DESC""",
    "H": """SELECT EXTRACT(ISODOW FROM a.data_abertura AT TIME ZONE 'America/Fortaleza')::int AS d,
  EXTRACT(HOUR FROM a.data_abertura AT TIME ZONE 'America/Fortaleza')::int AS h, count(*) AS qtd
FROM opa_atendimentos a WHERE a.setor IN ($setor) AND $__timeFilter(a.data_abertura)
GROUP BY 1, 2""",
    "A": f"""SELECT a.atendente, count(*) AS qtd, avg({DUR}) AS tma
FROM opa_atendimentos a
WHERE a.status = 'F' AND a.atendente IS NOT NULL AND a.setor <> {BOT} AND a.setor IN ($setor)
  AND $__timeFilter(a.data_encerramento)
GROUP BY a.atendente ORDER BY qtd DESC LIMIT 8""",
    "M": """SELECT a.motivo, count(*) AS qtd
FROM opa_atendimentos a WHERE a.motivo IS NOT NULL AND a.setor IN ($setor) AND $__timeFilter(a.data_abertura)
GROUP BY a.motivo ORDER BY qtd DESC LIMIT 8""",
    "O": """SELECT a.protocolo, a.setor, a.canal, a.atendente, a.status,
  EXTRACT(EPOCH FROM (now() - a.data_abertura)) / 60 AS minutos
FROM opa_atendimentos a WHERE a.status <> 'F' AND a.setor IN ($setor)
ORDER BY a.data_abertura ASC LIMIT 7""",
    # lista de setores para os botões de filtro (não depende do filtro atual)
    "L": "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1",
}
