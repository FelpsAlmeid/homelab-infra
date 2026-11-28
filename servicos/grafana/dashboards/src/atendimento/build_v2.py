"""Atendimento ao Cliente (Opa Suite) — v2 no mesmo modelo visual dos painéis do NOC.

Um único painel Business Text (marcusolsson-dynamictext-panel) com as consultas SQL no próprio painel
(uma por refId). O JavaScript (at.js) lê os resultados, monta o layout (at.css) e controla período/setor
pela URL do dashboard. O logo entra como data URI no lugar de __LOGO__ no momento do envio.

Saídas:
  atendimento-opa-suite.json  -> exportável (datasource ${DS_POSTGRESQL-NOC}, logo vazio)
"""
import json, pathlib

AQUI = pathlib.Path(__file__).parent
DS = {"type": "grafana-postgresql-datasource", "uid": "${DS_POSTGRESQL-NOC}"}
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


def build():
    css = (AQUI / "at.css").read_text(encoding="utf-8")
    js = (AQUI / "at.js").read_text(encoding="utf-8").replace("'__LOGO__'", "''")  # logo só no envio
    targets = [{"refId": k, "datasource": DS, "format": "table", "rawQuery": True, "editorMode": "code", "rawSql": v}
               for k, v in SQL.items()]
    painel = {
        "id": 1, "type": "marcusolsson-dynamictext-panel", "title": "", "transparent": True,
        "gridPos": {"x": 0, "y": 0, "w": 24, "h": 46}, "datasource": DS, "targets": targets,
        "options": {
            "renderMode": "data", "editors": ["styles", "afterRender"], "editor": {"format": "auto", "language": "html"},
            "content": '<div id="at-root"></div>', "defaultContent": '<div id="at-root"></div>',
            "contentPartials": [], "externalStyles": [], "helpers": "", "wrap": False,
            "styles": css, "afterRender": js,
        },
    }
    return {
        "__inputs": [{"name": "DS_POSTGRESQL-NOC", "label": "Postgres - noc", "type": "datasource",
                      "pluginId": "grafana-postgresql-datasource", "pluginName": "PostgreSQL"}],
        "__requires": [{"type": "grafana", "id": "grafana", "name": "Grafana", "version": "13.0.0"},
                       {"type": "panel", "id": "marcusolsson-dynamictext-panel", "name": "Business Text", "version": "6.3.1"},
                       {"type": "datasource", "id": "grafana-postgresql-datasource", "name": "PostgreSQL", "version": "1.0.0"}],
        "uid": "noc-atendimento-opa",
        "title": "Atendimento ao Cliente — Opa Suite",
        "description": "Painel executivo de atendimento (Opa Suite → n8n → Postgres noc), no modelo visual do NOC.",
        "tags": ["atendimento", "opa-suite", "diretoria", "conecta"],
        "timezone": "America/Fortaleza", "refresh": "5m", "graphTooltip": 0, "editable": True,
        "time": {"from": "now-30d", "to": "now"}, "timepicker": {"refresh_intervals": ["5m", "15m", "1h"]},
        "schemaVersion": 41, "panels": [painel],
        "templating": {"list": [{
            "name": "setor", "label": "Setor", "type": "query", "datasource": DS, "hide": 2,
            "query": "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1",
            "definition": "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1",
            "refresh": 2, "multi": True, "includeAll": True,
            "current": {"selected": True, "text": ["All"], "value": ["$__all"]}, "sort": 1}]},
        "annotations": {"list": []}, "links": [],
    }


if __name__ == "__main__":
    out = AQUI.parent.parent / "atendimento-opa-suite.json"
    out.write_text(json.dumps(build(), ensure_ascii=False, indent=2), encoding="utf-8")
    print("ok", out, out.stat().st_size, "bytes")
