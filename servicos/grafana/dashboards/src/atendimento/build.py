"""Painéis de atendimento (v3): Visão geral + Turnos, Resolutividade, Desempenho individual e Qualidade.

Cada dashboard = um painel Business Text (mesmo modelo visual do NOC). O JS final de cada um é
core.js + página, dentro de uma IIFE; as consultas SQL ficam no próprio painel (uma por refId).
Saída: ../dashboards/*.json exportáveis (datasource ${DS_POSTGRESQL-NOC}, logo vazio).
"""
import json, pathlib, sys
import sql as Q

AQUI = pathlib.Path(__file__).parent
SAIDA = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / "saida"
DS = {"type": "grafana-postgresql-datasource", "uid": "${DS_POSTGRESQL-NOC}"}

# visão geral: mesmas consultas da v2
sys.path.insert(0, str(AQUI))
v2 = {}
exec(compile((AQUI / "visao_sql.py").read_text(encoding="utf-8"), "visao_sql.py", "exec"), v2)
VISAO_SQL = v2["SQL"]


def var_query(nome, rotulo, sql, padrao=None):
    cur = {"selected": True, "text": [padrao], "value": [padrao]} if padrao else {"selected": True, "text": ["All"], "value": ["$__all"]}
    return {"name": nome, "label": rotulo, "type": "query", "datasource": DS, "query": sql, "definition": sql,
            "refresh": 1, "multi": True, "includeAll": True, "allValue": "'__all'", "hide": 2, "sort": 1, "current": cur}


def var_custom(nome, rotulo, valores):
    # multi = True para o Grafana sempre pôr aspas no valor (com multi = False ele interpola sem aspas)
    return {"name": nome, "label": rotulo, "type": "custom", "query": ",".join(valores), "multi": True,
            "includeAll": True, "allValue": "'__all'", "hide": 2,
            "options": [{"text": v, "value": v, "selected": False} for v in valores],
            "current": {"selected": True, "text": ["All"], "value": ["$__all"]}}


VARS_SUPORTE = [
    var_query("setor", "Setor", "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1", "Suporte"),
    var_query("atendente", "Atendente", "SELECT DISTINCT atendente FROM opa_atendimentos WHERE atendente IS NOT NULL "
              "AND setor IS DISTINCT FROM 'Agentes Virtuais' ORDER BY 1"),
    var_custom("turno", "Turno", ["T1", "T2", "T3"]),
    var_query("motivo", "Motivo", "SELECT DISTINCT motivo FROM opa_atendimentos WHERE motivo IS NOT NULL ORDER BY 1"),
    var_query("canal", "Canal", "SELECT DISTINCT canal FROM opa_atendimentos WHERE canal IS NOT NULL ORDER BY 1"),
    var_custom("status", "Status", ["F", "EA", "AG"]),
]
VAR_SETOR_VISAO = [{
    "name": "setor", "label": "Setor", "type": "query", "datasource": DS, "hide": 2,
    "query": "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1",
    "definition": "SELECT DISTINCT setor FROM opa_atendimentos WHERE setor IS NOT NULL ORDER BY 1",
    "refresh": 2, "multi": True, "includeAll": True,
    "current": {"selected": True, "text": ["All"], "value": ["$__all"]}, "sort": 1}]

COMUNS = {"F": Q.LISTAS, "S": Q.SAUDE}
PAGINAS = [
    {"uid": "noc-atendimento-opa", "arquivo": "atendimento-opa-suite.json", "js": "visao.js", "h": 46,
     "nome": "Atendimento ao Cliente — Opa Suite", "titulo": "ATENDIMENTO AO CLIENTE",
     "sub": "Opa Suite · quanto o cliente procura, quanto tempo leva e <span>o que ele achou</span>",
     "filtros": [], "padrao": {}, "sql": VISAO_SQL, "vars": VAR_SETOR_VISAO, "tags": ["diretoria"]},
    {"uid": "noc-atend-turnos", "arquivo": "atendimento-turnos.json", "js": "turnos.js", "h": 56,
     "nome": "Atendimento — Turnos e demanda", "titulo": "TURNOS E DEMANDA",
     "sub": "Suporte · quando o cliente chega, quanto espera e <span>se a equipe dá conta</span>",
     "filtros": ["setor", "atendente", "turno", "motivo", "canal", "status"], "padrao": {"setor": "Suporte"},
     "sql": dict(COMUNS, **Q.TURNOS), "vars": VARS_SUPORTE, "tags": ["suporte", "gestão"]},
    {"uid": "noc-atend-resolutividade", "arquivo": "atendimento-resolutividade.json", "js": "resolutividade.js", "h": 46,
     "nome": "Atendimento — Resolutividade", "titulo": "RESOLUTIVIDADE",
     "sub": "Suporte N1 · quanto se resolve remoto e <span>quanto vira visita técnica</span>",
     "filtros": ["setor", "atendente", "turno", "motivo", "canal"], "padrao": {"setor": "Suporte"},
     "sql": dict(COMUNS, **Q.RESOLUT), "vars": VARS_SUPORTE, "tags": ["suporte", "gestão"]},
    {"uid": "noc-atend-individual", "arquivo": "atendimento-individual.json", "js": "individual.js", "h": 54,
     "nome": "Atendimento — Desempenho individual", "titulo": "DESEMPENHO INDIVIDUAL",
     "sub": "Suporte · indicadores por atendente <span>comparados com a média do setor</span>",
     "filtros": ["setor", "atendente", "turno", "motivo", "canal", "status"], "padrao": {"setor": "Suporte"},
     "sql": dict(COMUNS, **Q.INDIVIDUAL), "vars": VARS_SUPORTE, "tags": ["suporte", "gestão"]},
    {"uid": "noc-atend-qualidade", "arquivo": "atendimento-qualidade.json", "js": "qualidade.js", "h": 46,
     "nome": "Atendimento — Qualidade e gargalos", "titulo": "QUALIDADE E GARGALOS",
     "sub": "Suporte · reincidência, demora, abandono e <span>onde o tempo vai</span>",
     "filtros": ["setor", "atendente", "turno", "motivo", "canal"], "padrao": {"setor": "Suporte"},
     "sql": dict(COMUNS, **Q.QUALIDADE), "vars": VARS_SUPORTE, "tags": ["suporte", "gestão"]},
]


def js_da_pagina(p):
    cfg = {"uid": p["uid"], "titulo": p["titulo"], "sub": p["sub"], "filtros": p["filtros"], "padrao": p["padrao"]}
    core = (AQUI / "core.js").read_text(encoding="utf-8").replace("'__LOGO__'", "''")
    pag = (AQUI / p["js"]).read_text(encoding="utf-8")
    return ("(function atApp(context){\n  var PAGE = " + json.dumps(cfg, ensure_ascii=False) + ";\n" + core + "\n" + pag + "})(context);\n")


def dashboard(p):
    css = (AQUI / "core.css").read_text(encoding="utf-8")
    alvos = [{"refId": k, "datasource": DS, "format": "table", "rawQuery": True, "editorMode": "code", "rawSql": v}
             for k, v in p["sql"].items()]
    painel = {
        "id": 1, "type": "marcusolsson-dynamictext-panel", "title": "", "transparent": True,
        "gridPos": {"x": 0, "y": 0, "w": 24, "h": p["h"]}, "datasource": DS, "targets": alvos,
        "options": {"renderMode": "data", "editors": ["styles", "afterRender"], "editor": {"format": "auto", "language": "html"},
                    "content": '<div id="at-root"></div>', "defaultContent": '<div id="at-root"></div>',
                    "contentPartials": [], "externalStyles": [], "helpers": "", "wrap": False,
                    "styles": css, "afterRender": js_da_pagina(p)},
    }
    return {
        "__inputs": [{"name": "DS_POSTGRESQL-NOC", "label": "Postgres - noc", "type": "datasource",
                      "pluginId": "grafana-postgresql-datasource", "pluginName": "PostgreSQL"}],
        "__requires": [{"type": "grafana", "id": "grafana", "name": "Grafana", "version": "13.0.0"},
                       {"type": "panel", "id": "marcusolsson-dynamictext-panel", "name": "Business Text", "version": "6.3.1"},
                       {"type": "datasource", "id": "grafana-postgresql-datasource", "name": "PostgreSQL", "version": "1.0.0"}],
        "uid": p["uid"], "title": p["nome"],
        "description": "Atendimento (Opa Suite → n8n → Postgres noc), no modelo visual do NOC. Abas no cabeçalho.",
        "tags": ["atendimento", "opa-suite", "conecta"] + p["tags"],
        "timezone": "America/Fortaleza", "refresh": "5m", "graphTooltip": 0, "editable": True,
        "time": {"from": "now-30d", "to": "now"}, "timepicker": {"refresh_intervals": ["5m", "15m", "1h"]},
        "schemaVersion": 41, "panels": [painel], "templating": {"list": p["vars"]},
        "annotations": {"list": []}, "links": [],
    }


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    for p in PAGINAS:
        d = dashboard(p)
        (SAIDA / p["arquivo"]).write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")
        (SAIDA / (p["arquivo"] + ".js")).write_text(d["panels"][0]["options"]["afterRender"], encoding="utf-8")
        print("ok", p["arquivo"], len(d["panels"][0]["targets"]), "consultas")
