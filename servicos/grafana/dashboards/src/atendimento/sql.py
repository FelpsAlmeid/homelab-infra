"""Consultas SQL dos painéis de atendimento (v3). Uma por refId; o JS de cada página lê pelo refId."""

TZ = "'America/Fortaleza'"
BOT = "'Agentes Virtuais'"
DUR = "EXTRACT(EPOCH FROM (a.data_encerramento - a.data_abertura)) / 60"
HUMANO = f"a.setor IS DISTINCT FROM {BOT}"
INI = "$__timeFrom()::timestamptz"
FIM = "$__timeTo()::timestamptz"


def loc(col):
    return f"({col} AT TIME ZONE {TZ})"


def fv(var, col):
    """Filtro de variável com 'todos' = '__all' (allValue das variáveis ocultas)."""
    return f"('__all' IN (${var}) OR {col} IN (${var}))"


def fturno(col="a.data_abertura"):
    t = f"{loc(col)}::time"
    return (f"('__all' IN ($turno) OR ('T1' IN ($turno) AND {t} >= '07:00' AND {t} < '13:00') "
            f"OR ('T2' IN ($turno) AND {t} >= '13:00' AND {t} < '19:00') "
            f"OR ('T3' IN ($turno) AND {t} >= '16:00' AND {t} < '21:50'))")


def filtros(sem=(), a="a"):
    mapa = [("setor", f"{a}.setor"), ("atendente", f"{a}.atendente"), ("motivo", f"{a}.motivo"),
            ("canal", f"{a}.canal"), ("status", f"{a}.status")]
    partes = [fv(v, c) for v, c in mapa if v not in sem]
    if "turno" not in sem:
        partes.append(fturno(f"{a}.data_abertura"))
    return "\n  AND ".join(partes)


PESSOA = fv("atendente", "a.atendente")

# Cruzamentos por EXISTS (usam os índices por cliente/data; as views v_atendimento_os/v_atendimento_retorno
# ficam no banco para consultas avulsas, mas recalculam a tabela inteira e são lentas para o painel)
def OS_EXISTE(a="a"):
    return (f"EXISTS (SELECT 1 FROM opa_clientes_ref c2 JOIN ixc_clientes_ref r2 ON r2.doc_ref = c2.doc_ref "
            f"JOIN ixc_os o2 ON o2.ixc_ref = r2.ixc_ref WHERE c2.cliente_ref = {a}.cliente_ref AND c2.doc_ref IS NOT NULL "
            f"AND o2.data_abertura >= {a}.data_abertura - interval '10 minutes' "
            f"AND o2.data_abertura <= coalesce({a}.data_encerramento, {a}.data_abertura) + interval '2 hours')")


def OS_ASSUNTO(a="a"):
    return (f"(SELECT o2.assunto FROM opa_clientes_ref c2 JOIN ixc_clientes_ref r2 ON r2.doc_ref = c2.doc_ref "
            f"JOIN ixc_os o2 ON o2.ixc_ref = r2.ixc_ref WHERE c2.cliente_ref = {a}.cliente_ref AND c2.doc_ref IS NOT NULL "
            f"AND o2.data_abertura >= {a}.data_abertura - interval '10 minutes' "
            f"AND o2.data_abertura <= coalesce({a}.data_encerramento, {a}.data_abertura) + interval '2 hours' "
            f"ORDER BY o2.data_abertura LIMIT 1)")


def REINC(horas, a="a"):
    """Mesmo cliente abriu outro atendimento com o mesmo motivo até N horas depois do encerramento."""
    return (f"EXISTS (SELECT 1 FROM opa_atendimentos b2 WHERE b2.cliente_ref = {a}.cliente_ref AND b2.id <> {a}.id "
            f"AND b2.data_abertura > {a}.data_abertura AND b2.motivo = {a}.motivo "
            f"AND b2.data_abertura <= coalesce({a}.data_encerramento, {a}.data_abertura) + interval '{horas} hours')")


def REABERTO(a="a"):
    """Mesmo cliente voltou para a equipe (qualquer motivo) em até 2 h depois do encerramento."""
    return (f"EXISTS (SELECT 1 FROM opa_atendimentos b2 WHERE b2.cliente_ref = {a}.cliente_ref AND b2.id <> {a}.id "
            f"AND b2.data_abertura > {a}.data_abertura AND b2.setor IS DISTINCT FROM 'Agentes Virtuais' "
            f"AND b2.data_abertura <= coalesce({a}.data_encerramento, {a}.data_abertura) + interval '2 hours')")


# listas para os seletores (dependem só do setor escolhido)
LISTAS = f"""SELECT 'setor' AS k, setor AS v FROM (SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL) s
UNION ALL SELECT 'atendente', atendente FROM (SELECT DISTINCT atendente FROM opa_atendimentos a
  WHERE atendente IS NOT NULL AND {HUMANO} AND {fv('setor', 'a.setor')} AND data_abertura > now() - interval '120 days') s
UNION ALL SELECT 'motivo', motivo FROM (SELECT DISTINCT motivo FROM opa_atendimentos a
  WHERE motivo IS NOT NULL AND {fv('setor', 'a.setor')}) s
UNION ALL SELECT 'canal', canal FROM (SELECT DISTINCT canal FROM opa_atendimentos WHERE canal IS NOT NULL) s
ORDER BY 1, 2"""

SAUDE = f"""SELECT (SELECT EXTRACT(EPOCH FROM (now() - max(executado_em))) / 60 FROM opa_sync_log
         WHERE fluxo = 'opa_sync_atendimentos') AS sync_min,
  (SELECT min(data_abertura) FROM opa_atendimentos) AS desde,
  (SELECT count(*) FROM opa_atendimento_metricas) AS metricas_n,
  (SELECT count(*) FROM ixc_os) AS os_n,
  (SELECT count(*) FROM opa_clientes_ref WHERE doc_ref IS NOT NULL) AS clientes_n,
  (SELECT count(*) FROM escala_atribuicoes) AS escala_n,
  (SELECT count(*) FROM opa_atendimentos WHERE cliente_ref IS NOT NULL) AS com_cliente_n"""

DIAS = f"(SELECT greatest(1, ceil(EXTRACT(EPOCH FROM ({FIM} - {INI})) / 86400))::numeric)"

# ===================================================================================== turnos
T_BASE = f"""f AS (
  SELECT a.id, a.status, a.setor, a.atendente_id, a.atendente, a.rating, a.data_abertura, a.data_encerramento,
    {DUR} AS dur, m.tme_seg, m.tmr_seg, m.entrou_fila_em
  FROM opa_atendimentos a LEFT JOIN opa_atendimento_metricas m ON m.id = a.id
  WHERE {filtros()}
  AND $__timeFilter(a.data_abertura)),
atv AS (
  SELECT x.dia, x.hora, x.atendente_id FROM opa_atividade_hora x JOIN opa_usuarios u ON u.id = x.atendente_id
  WHERE x.dia BETWEEN {loc(INI)}::date AND {loc(FIM)}::date
    AND {fv('atendente', 'u.nome')}
    AND x.atendente_id IN (SELECT DISTINCT a.atendente_id FROM opa_atendimentos a
                           WHERE {fv('setor', 'a.setor')} AND $__timeFilter(a.data_abertura))),
tur(turno, ini, fim, hi, hf, ord) AS (VALUES ('T1', TIME '07:00', TIME '13:00', 7, 12, 1),
  ('T2', TIME '13:00', TIME '19:00', 13, 18, 2), ('T3', TIME '16:00', TIME '21:50', 16, 21, 3))"""

TURNOS = {
    "K": f"""WITH {T_BASE}
SELECT (SELECT count(*) FROM f) AS qtd, {DIAS} AS dias,
  (SELECT avg(dur) FROM f WHERE status = 'F' AND setor IS DISTINCT FROM {BOT}) AS tma,
  (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY dur) FROM f WHERE status = 'F' AND setor IS DISTINCT FROM {BOT}) AS tmd,
  (SELECT avg(tme_seg) / 60 FROM f WHERE tme_seg IS NOT NULL) AS tme,
  (SELECT count(*) FROM f WHERE tme_seg IS NOT NULL) AS com_msg,
  (SELECT count(*) FROM f WHERE status = 'F' AND setor IS DISTINCT FROM {BOT}) AS fin_h,
  (SELECT count(DISTINCT (dia, atendente_id)) FROM atv) / {DIAS} AS atend_dia,
  (SELECT count(DISTINCT ({loc('data_encerramento')}::date, atendente_id)) FROM f
     WHERE status = 'F' AND setor IS DISTINCT FROM {BOT}) / {DIAS} AS atend_dia_fin""",
    "H": f"""WITH {T_BASE},
vol AS (SELECT EXTRACT(HOUR FROM {loc('data_abertura')})::int AS h, count(*) AS qtd FROM f GROUP BY 1),
tme AS (SELECT EXTRACT(HOUR FROM {loc('entrou_fila_em')})::int AS h, avg(tme_seg) / 60 AS tme, count(*) AS n
        FROM f WHERE tme_seg IS NOT NULL GROUP BY 1),
at1 AS (SELECT hora AS h, count(DISTINCT (dia, atendente_id)) AS pares FROM atv GROUP BY 1),
at2 AS (SELECT EXTRACT(HOUR FROM {loc('data_encerramento')})::int AS h,
          count(DISTINCT ({loc('data_encerramento')}::date, atendente_id)) AS pares
        FROM f WHERE status = 'F' AND setor IS DISTINCT FROM {BOT} GROUP BY 1)
SELECT g.h, coalesce(vol.qtd, 0) AS qtd, {DIAS} AS dias, tme.tme, tme.n AS tme_n,
  at1.pares / {DIAS} AS atend, at2.pares / {DIAS} AS atend_fin
FROM generate_series(0, 23) g(h)
LEFT JOIN vol ON vol.h = g.h LEFT JOIN tme ON tme.h = g.h LEFT JOIN at1 ON at1.h = g.h LEFT JOIN at2 ON at2.h = g.h
ORDER BY g.h""",
    "T": f"""WITH {T_BASE},
ft AS (
  SELECT tur.turno, tur.ord, f.* FROM f JOIN tur ON {loc('f.data_abertura')}::time >= tur.ini AND {loc('f.data_abertura')}::time < tur.fim
  UNION ALL
  SELECT 'Fora', 4, f.* FROM f WHERE {loc('f.data_abertura')}::time < TIME '07:00' OR {loc('f.data_abertura')}::time >= TIME '21:50'),
pico AS (
  SELECT DISTINCT ON (turno) turno, h AS pico_h, n AS pico_n FROM (
    SELECT turno, EXTRACT(HOUR FROM {loc('data_abertura')})::int AS h, count(*) AS n FROM ft GROUP BY 1, 2) x
  ORDER BY turno, n DESC),
at1 AS (SELECT tur.turno, count(DISTINCT (atv.dia, atv.atendente_id)) AS pares FROM atv JOIN tur ON atv.hora BETWEEN tur.hi AND tur.hf GROUP BY 1)
SELECT ft.turno, ft.ord, count(*) AS qtd, {DIAS} AS dias,
  avg(ft.dur) FILTER (WHERE ft.status = 'F' AND ft.setor IS DISTINCT FROM {BOT}) AS tma,
  avg(ft.tme_seg) / 60 AS tme, avg(ft.tmr_seg) / 60 AS tmr,
  100.0 * count(*) FILTER (WHERE ft.rating >= 4) / nullif(count(ft.rating), 0) AS csat,
  max(at1.pares) / {DIAS} AS atend,
  count(DISTINCT ({loc('ft.data_encerramento')}::date, ft.atendente_id)) FILTER (WHERE ft.status = 'F' AND ft.setor IS DISTINCT FROM {BOT}) / {DIAS} AS atend_fin,
  max(pico.pico_h) AS pico_h, max(pico.pico_n) AS pico_n
FROM ft LEFT JOIN pico ON pico.turno = ft.turno LEFT JOIN at1 ON at1.turno = ft.turno
GROUP BY ft.turno, ft.ord ORDER BY ft.ord""",
    "W": f"""WITH {T_BASE},
dd AS (SELECT EXTRACT(ISODOW FROM g)::int AS dow, count(*) AS n
       FROM generate_series({loc(INI)}::date, {loc(FIM)}::date, interval '1 day') g GROUP BY 1),
ft AS (
  SELECT tur.turno, EXTRACT(ISODOW FROM {loc('f.data_abertura')})::int AS dow FROM f
  JOIN tur ON {loc('f.data_abertura')}::time >= tur.ini AND {loc('f.data_abertura')}::time < tur.fim)
SELECT ft.turno, ft.dow, count(*) AS qtd, max(dd.n) AS dias, count(*)::numeric / max(dd.n) AS media
FROM ft JOIN dd ON dd.dow = ft.dow GROUP BY 1, 2 ORDER BY 1, 2""",
    "E": f"""WITH {T_BASE}
SELECT e.turno, f.atendente, count(*) AS fin, avg(f.dur) AS tma, avg(f.tme_seg) / 60 AS tme, avg(f.tmr_seg) / 60 AS tmr,
  100.0 * count(*) FILTER (WHERE f.rating >= 4) / nullif(count(f.rating), 0) AS csat,
  min(e.hora_inicio)::text AS entrada, max(e.hora_fim)::text AS saida
FROM f JOIN v_escala e ON e.atendente_id = f.atendente_id
  AND {loc('f.data_abertura')}::date BETWEEN e.data_inicio AND e.data_fim
WHERE f.status = 'F' AND f.setor IS DISTINCT FROM {BOT}
GROUP BY 1, 2 ORDER BY 1, 3 DESC""",
}

# ===================================================================================== resolutividade
R_BASE = f"""r AS (
  SELECT a.id, a.atendente, a.data_abertura, coalesce(a.motivo, 'Sem motivo') AS motivo, {DUR} AS dur, a.data_encerramento,
    (a.cliente_ref IS NOT NULL AND c.doc_ref IS NOT NULL) AS ident,
    {OS_EXISTE()} AS gerou_os, a.cliente_ref,
    {REINC(48)} AS reinc48
  FROM opa_atendimentos a
  LEFT JOIN opa_clientes_ref c ON c.cliente_ref = a.cliente_ref
  WHERE a.status = 'F' AND {HUMANO}
  AND {filtros(sem=('status',))}
  AND a.data_encerramento >= {{ini}} AND a.data_encerramento < {FIM})"""
AGG_R = """count(*) AS fin, count(*) FILTER (WHERE ident) AS ident,
  count(*) FILTER (WHERE ident AND gerou_os) AS os,
  count(*) FILTER (WHERE ident AND NOT gerou_os AND NOT reinc48) AS remoto,
  count(*) FILTER (WHERE ident AND reinc48) AS reinc, avg(dur) AS tma"""

RESOLUT = {
    "K": f"""WITH p AS (SELECT {INI} AS ini, {FIM} AS fim),
{R_BASE.format(ini=f"({INI} - ({FIM} - {INI}))")}
SELECT CASE WHEN r.data_encerramento >= (SELECT ini FROM p) THEN 1 ELSE 0 END AS ord, {AGG_R},
  (SELECT count(*) FROM ixc_os o WHERE o.data_abertura >= (SELECT ini FROM p) AND o.data_abertura < (SELECT fim FROM p)) AS os_ixc
FROM r GROUP BY 1 ORDER BY 1""",
    "E": f"""WITH {R_BASE.format(ini=f"(date_trunc('month', {loc(FIM)}) - interval '5 months') AT TIME ZONE {TZ}")}
SELECT 'semana' AS gran, to_char(date_trunc('week', {loc('data_encerramento')}), 'YYYY-MM-DD') AS per, {AGG_R}
FROM r WHERE data_encerramento >= {FIM} - interval '12 weeks' GROUP BY 2
UNION ALL
SELECT 'mes', to_char(date_trunc('month', {loc('data_encerramento')}), 'YYYY-MM-DD'), {AGG_R} FROM r GROUP BY 2
ORDER BY 1, 2""",
    "A": f"""WITH {R_BASE.format(ini=INI)}
SELECT coalesce(atendente, 'Sem atendente') AS atendente, {AGG_R} FROM r GROUP BY 1 ORDER BY fin DESC""",
    "M": f"""WITH {R_BASE.format(ini=INI)}
SELECT motivo, {AGG_R} FROM r GROUP BY 1 HAVING count(*) >= 3 ORDER BY os DESC, fin DESC LIMIT 12""",
    "X": f"""WITH {R_BASE.format(ini=INI)}
SELECT coalesce({OS_ASSUNTO('r')}, 'Sem assunto') AS assunto, count(*) AS qtd FROM r WHERE gerou_os GROUP BY 1 ORDER BY 2 DESC LIMIT 10""",
}

# ===================================================================================== individual
I_BASE = f"""i AS (
  SELECT a.id, a.atendente, a.atendente_id, a.status, a.rating, coalesce(a.motivo, 'Sem motivo') AS motivo,
    a.data_abertura, a.data_encerramento, {DUR} AS dur,
    m.tmr_seg, m.tpr_seg, m.tme_seg,
    (a.cliente_ref IS NOT NULL AND c.doc_ref IS NOT NULL) AS ident,
    {OS_EXISTE()} AS gerou_os,
    {REINC(48)} AS reinc48,
    {PESSOA} AS pessoa
  FROM opa_atendimentos a
  LEFT JOIN opa_atendimento_metricas m ON m.id = a.id
  LEFT JOIN opa_clientes_ref c ON c.cliente_ref = a.cliente_ref
  WHERE {HUMANO} AND a.atendente IS NOT NULL
  AND {filtros(sem=('atendente',))}
  AND $__timeFilter(a.data_abertura))"""
AGG_I = """count(*) AS rec, count(*) FILTER (WHERE status = 'F') AS fin,
  avg(dur) FILTER (WHERE status = 'F') AS tma, avg(tmr_seg) / 60 AS tmr, avg(tpr_seg) / 60 AS tpr, avg(tme_seg) / 60 AS tme,
  count(tmr_seg) AS com_msg,
  count(*) FILTER (WHERE ident AND status = 'F') AS ident, count(*) FILTER (WHERE ident AND status = 'F' AND gerou_os) AS os,
  count(*) FILTER (WHERE ident AND status = 'F' AND NOT gerou_os AND NOT reinc48) AS remoto,
  avg(rating) AS nota, count(rating) AS aval, count(*) FILTER (WHERE rating >= 4) AS boas"""

INDIVIDUAL = {
    "R": f"""WITH {I_BASE}
SELECT coalesce(atendente, '__setor') AS atendente, {AGG_I}, count(DISTINCT atendente) AS pessoas
FROM i GROUP BY GROUPING SETS ((atendente), ()) ORDER BY (atendente IS NULL) DESC, fin DESC""",
    "X": f"""SELECT u.nome AS atendente, count(*) AS transf
FROM opa_atendimentos a JOIN opa_atendimento_metricas m ON m.id = a.id JOIN opa_usuarios u ON u.id = m.primeiro_atendente_id
WHERE m.transferido AND m.primeiro_atendente_id IS DISTINCT FROM a.atendente_id AND {HUMANO}
  AND {filtros(sem=('atendente',))}
  AND $__timeFilter(a.data_abertura)
GROUP BY 1""",
    "D": f"""WITH {I_BASE}
SELECT to_char({loc('data_abertura')}, 'YYYY-MM-DD') AS dia,
  count(*) FILTER (WHERE pessoa AND status = 'F') AS fin,
  avg(dur) FILTER (WHERE pessoa AND status = 'F') AS tma,
  avg(dur) FILTER (WHERE status = 'F') AS tma_setor,
  avg(tmr_seg) FILTER (WHERE pessoa) / 60 AS tmr,
  count(*) FILTER (WHERE status = 'F')::numeric / nullif(count(DISTINCT atendente) FILTER (WHERE status = 'F'), 0) AS fin_setor,
  100.0 * count(*) FILTER (WHERE pessoa AND rating >= 4) / nullif(count(rating) FILTER (WHERE pessoa), 0) AS csat
FROM i GROUP BY 1 ORDER BY 1""",
    "M": f"""WITH {I_BASE}
SELECT motivo, count(*) AS qtd, avg(dur) FILTER (WHERE status = 'F') AS tma FROM i WHERE pessoa
GROUP BY 1 ORDER BY 2 DESC LIMIT 8""",
    "H": f"""WITH {I_BASE}
SELECT EXTRACT(HOUR FROM {loc('data_abertura')})::int AS h, count(*) FILTER (WHERE pessoa) AS qtd,
  count(*)::numeric / nullif(count(DISTINCT atendente), 0) AS media_setor
FROM i GROUP BY 1 ORDER BY 1""",
}

# ===================================================================================== qualidade
Q_BASE = f"""qb AS (
  SELECT a.id, coalesce(a.motivo, 'Sem motivo') AS motivo, a.rating, a.data_abertura, a.data_encerramento, {DUR} AS dur,
    a.cliente_ref IS NOT NULL AS com_cliente,
    m.id IS NOT NULL AS com_msg, m.abandonado, m.transferido, m.aguardando_cliente_seg, m.tme_seg,
    EXTRACT(EPOCH FROM (a.data_encerramento - m.primeira_resposta_em)) / 60 AS pos_resposta,
    {REINC(24)} AS r24, {REINC(48)} AS r48, {REINC(168)} AS r7d, {REABERTO()} AS reaberto
  FROM opa_atendimentos a
  LEFT JOIN opa_atendimento_metricas m ON m.id = a.id
  WHERE a.status = 'F' AND {HUMANO}
  AND {filtros(sem=('status',))}
  AND $__timeFilter(a.data_encerramento))"""

QUALIDADE = {
    "K": f"""WITH {Q_BASE}
SELECT count(*) AS fin, count(*) FILTER (WHERE com_cliente) AS com_cliente,
  count(*) FILTER (WHERE com_cliente AND r24) AS r24,
  count(*) FILTER (WHERE com_cliente AND r48) AS r48,
  count(*) FILTER (WHERE com_cliente AND r7d) AS r7d,
  count(*) FILTER (WHERE com_cliente AND reaberto) AS reabertos,
  count(*) FILTER (WHERE dur > 60) AS acima1h, count(*) FILTER (WHERE dur > 120) AS acima2h, count(*) FILTER (WHERE dur > 240) AS acima4h,
  count(*) FILTER (WHERE com_msg) AS com_msg, count(*) FILTER (WHERE abandonado) AS abandonados,
  count(*) FILTER (WHERE transferido) AS transferidos
FROM qb""",
    "B": f"""WITH {Q_BASE}
SELECT faixa, ord, count(*) AS qtd FROM (
  SELECT CASE WHEN dur < 15 THEN 'até 15 min' WHEN dur < 30 THEN '15–30 min' WHEN dur < 60 THEN '30 min–1h'
              WHEN dur < 120 THEN '1–2h' WHEN dur < 240 THEN '2–4h' WHEN dur < 1440 THEN '4–24h' ELSE 'mais de 24h' END AS faixa,
         CASE WHEN dur < 15 THEN 1 WHEN dur < 30 THEN 2 WHEN dur < 60 THEN 3 WHEN dur < 120 THEN 4 WHEN dur < 240 THEN 5
              WHEN dur < 1440 THEN 6 ELSE 7 END AS ord
  FROM qb WHERE dur IS NOT NULL) x GROUP BY 1, 2 ORDER BY 2""",
    "M": f"""WITH {Q_BASE}
SELECT motivo, count(*) AS qtd, avg(dur) AS tma,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY dur) AS tmd,
  100.0 * count(*) FILTER (WHERE dur > 240) / count(*) AS pct4h,
  100.0 * count(*) FILTER (WHERE rating >= 4) / nullif(count(rating), 0) AS csat,
  100.0 * count(*) FILTER (WHERE com_cliente AND r48) / nullif(count(*) FILTER (WHERE com_cliente), 0) AS r48
FROM qb GROUP BY 1 HAVING count(*) >= 3 ORDER BY qtd DESC LIMIT 15""",
    "N": f"""SELECT coalesce(a.motivo, 'Sem motivo') AS motivo, count(*) FILTER (WHERE a.rating <= 2) AS neg, count(a.rating) AS aval
FROM opa_atendimentos a
WHERE a.rating IS NOT NULL AND {filtros(sem=('status',))} AND $__timeFilter(a.data_encerramento)
GROUP BY 1 HAVING count(*) FILTER (WHERE a.rating <= 2) > 0 ORDER BY neg DESC LIMIT 10""",
    "T": f"""WITH {Q_BASE}
SELECT motivo, count(*) AS qtd, avg(tme_seg) / 60 AS fila,
  avg(greatest(pos_resposta - aguardando_cliente_seg / 60, 0)) AS ativo, avg(aguardando_cliente_seg) / 60 AS cliente
FROM qb WHERE com_msg AND pos_resposta IS NOT NULL GROUP BY 1 ORDER BY qtd DESC LIMIT 8""",
    "A": f"""SELECT EXTRACT(HOUR FROM {loc('a.data_abertura')})::int AS h, count(*) AS abandonos
FROM opa_atendimentos a JOIN opa_atendimento_metricas m ON m.id = a.id
WHERE m.abandonado AND {HUMANO} AND {filtros(sem=('status',))} AND $__timeFilter(a.data_abertura)
GROUP BY 1 ORDER BY 1""",
}
