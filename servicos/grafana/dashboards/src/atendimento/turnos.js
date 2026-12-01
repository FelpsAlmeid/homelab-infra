  /* =================== página: Turnos e demanda =================== */
  var S = frame('S')[0] || {}, K = frame('K')[0] || {}, Hr = frame('H'), Tt = frame('T'), Wd = frame('W'), Es = frame('E');
  var temMsg = (num(S.metricas_n) || 0) > 0, temEscala = (num(S.escala_n) || 0) > 0, temAtiv = Hr.some(function (r) { return num(r.atend) > 0; });
  var dias = num(K.dias) || 1;
  var atendHora = function (r) { return temAtiv ? num(r.atend) : num(r.atend_fin); };
  var pico = Hr.reduce(function (m, r) { return (num(r.qtd) || 0) > (num(m.qtd) || 0) ? r : m; }, {});
  var piorTme = Hr.reduce(function (m, r) { return (num(r.tme) || -1) > (num(m.tme) || -1) && (num(r.tme_n) || 0) >= 3 ? r : m; }, {});
  var porTurno = {}; Tt.forEach(function (r) { porTurno[r.turno] = r; });
  var totalT = ['T1', 'T2', 'T3', 'Fora'].reduce(function (s, k) { return s + (num((porTurno[k] || {}).qtd) || 0); }, 0);
  var maisDem = ['T1', 'T2', 'T3'].reduce(function (m, k) { return (num((porTurno[k] || {}).qtd) || 0) > (num((porTurno[m] || {}).qtd) || 0) ? k : m; }, 'T1');
  var cargaT = function (r) { var a = temAtiv ? num(r.atend) : num(r.atend_fin); return a ? (num(r.qtd) / dias) / a : null; };

  var kpis = [
    kpi('chat', 'Atendimentos', fmtN(K.qtd), COR.lima, '<b>' + fmtN(num(K.qtd) / dias, 1) + '</b> por dia em média<br>abertos no período, com os filtros'),
    kpi('pico', 'Pico de demanda', pico.h != null ? dois(+pico.h) + '<i>h</i>' : '—', COR.verde,
      pico.h != null ? '<b>' + fmtN(num(pico.qtd) / dias, 1) + '</b> atendimentos/dia nessa hora<br>' + fmtN(pico.qtd) + ' no período' : 'sem dados'),
    kpi('tme', 'TME · espera na fila', temMsg ? fmtCurtoH(K.tme) : '—', COR.alerta,
      temMsg ? (piorTme.h != null ? 'pior hora: <b>' + dois(+piorTme.h) + 'h</b> (' + fmtCurto(piorTme.tme) + ')' : '') + '<br>' + fmtN(K.com_msg) + ' atendimentos com mensagens lidas'
             : 'aguardando o fluxo <b>opa_sync_mensagens</b>'),
    kpi('tma', 'TMA · tempo médio', fmtHh(K.tma), COR.azul, 'mediana <b>' + fmtH(K.tmd) + '</b><br>' + fmtN(K.fin_h) + ' finalizados pela equipe'),
    kpi('equipe', 'Atendentes por dia', fmtN(temAtiv ? K.atend_dia : K.atend_dia_fin, 1), COR.azul2,
      (temAtiv ? 'escreveram em atendimentos' : 'finalizaram atendimentos') + '<br><b>' + fmtN((num(K.qtd) / dias) / (num(temAtiv ? K.atend_dia : K.atend_dia_fin) || NaN), 1) + '</b> atendimentos por atendente/dia'),
    kpi('turno', 'Turno mais demandado', totalT ? TURNO[maisDem].nome.replace(' turno', '') : '—', TURNO[maisDem].cor,
      totalT ? '<b>' + fmtP(pct((porTurno[maisDem] || {}).qtd, K.qtd), 0) + '</b> dos atendimentos · ' + TURNO[maisDem].h + '<br>16h–19h conta no 2º e no 3º turno' : 'sem dados')
  ].join('');

  /* gráfico de 24 horas: barras = atendimentos, linha = TME */
  var grafico = function () {
    if (!Hr.length) return vazio();
    var cats = Hr.map(function (r) { return dois(+r.h) + 'h'; });
    var bands = [{de: 7, ate: 13, label: '1º TURNO 07–13h', cor: TURNO.T1.cor}, {de: 13, ate: 19, label: '2º TURNO 13–19h', cor: TURNO.T2.cor},
                 {de: 16, ate: 21 + 50 / 60, label: '3º TURNO 16–21h50', cor: TURNO.T3.cor, linha: true}];
    var html = combo({
      cats: cats, altura: 300, bands: bands, r: 52,
      bars: [{nome: 'Atendimentos no período (por hora de abertura)', cor: COR.lima, values: Hr.map(function (r) { return r.qtd; })}],
      lines: temMsg ? [{nome: 'TME — tempo médio de espera na fila', cor: COR.alerta, values: Hr.map(function (r) { return (num(r.tme_n) || 0) >= 3 ? r.tme : null; }), fmt: fmtCurto}] : [],
      y2Fmt: function (v) { return Math.round(v) + 'm'; },
      tip: function (i) { var r = Hr[i]; return cats[i] + ' · ' + fmtN(r.qtd) + ' atendimentos (' + fmtN(num(r.qtd) / dias, 1) + '/dia)' +
        (temMsg ? '\nTME: ' + fmtCurto(r.tme) + ' (' + fmtN(r.tme_n) + ' atend.)' : '') + '\nAtendentes/dia nessa hora: ' + fmtN(atendHora(r), 1); }
    });
    // faixa de atendentes por hora e carga (atendimentos por atendente/hora)
    var cargas = Hr.map(function (r) { var a = atendHora(r); return a ? (num(r.qtd) / dias) / a : null; });
    var mx = Math.max.apply(null, cargas.map(function (c) { return c || 0; }));
    var linhaA = '<span class="h">Atendentes</span>' + Hr.map(function (r) { var a = atendHora(r); return '<span>' + (a ? fmtN(a, 1) : '·') + '</span>'; }).join('');
    var linhaC = '<span class="h">Atend./atendente</span>' + cargas.map(function (c) { return '<span style="background:' + (c ? 'rgba(240,176,90,' + (0.08 + 0.7 * c / (mx || 1)).toFixed(2) + ')' : 'transparent') + ';color:' + (c && c / (mx || 1) > 0.6 ? '#0F1A12' : '#C9D6CB') + '">' + (c ? fmtN(c, 1) : '·') + '</span>'; }).join('');
    // alinhar com as barras: 48/1000 e 52/1000 de margem no SVG
    return html + '<div class="at-strip" style="grid-template-columns:4.8% repeat(24,1fr) 5.2%;">' + linhaA + '<span></span></div>' +
      '<div class="at-strip" style="grid-template-columns:4.8% repeat(24,1fr) 5.2%;">' + linhaC + '<span></span></div>' +
      '<div class="at-cmp">' + (temAtiv ? 'Atendentes = média por dia de atendentes que escreveram em atendimentos naquela hora (mensagens da Opa).' : 'Atendentes = média por dia de quem finalizou atendimentos naquela hora (estimativa até o fluxo de mensagens rodar).') +
      ' Atend./atendente = atendimentos por hora ÷ atendentes; quanto mais laranja, maior a carga.</div>';
  };

  /* cartões por turno */
  var cartoes = function () {
    if (!Tt.length) return vazio();
    var cargas = ['T1', 'T2', 'T3'].map(function (k) { return porTurno[k] ? cargaT(porTurno[k]) : null; });
    var maxC = Math.max.apply(null, cargas.map(function (c) { return c || 0; }));
    return '<div class="at-turnos">' + ['T1', 'T2', 'T3', 'Fora'].map(function (k) {
      var r = porTurno[k] || {}, t = TURNO[k], c = k === 'Fora' ? null : cargaT(r), critico = c && c === maxC;
      var at = temAtiv ? num(r.atend) : num(r.atend_fin);
      return '<div class="at-turno" style="--c:' + t.cor + '"><h4>' + t.nome.toUpperCase() + '</h4><div class="hh">' + t.h + '</div>' +
        '<div class="big">' + fmtN(r.qtd) + '</div><div class="at-cmp">' + fmtP(pct(r.qtd, K.qtd), 0) + ' do total · ' + fmtN(num(r.qtd) / dias, 1) + '/dia</div><dl>' +
        '<dt>Pico</dt><dd>' + (r.pico_h != null ? dois(+r.pico_h) + 'h (' + fmtN(num(r.pico_n) / dias, 1) + '/dia)' : '—') + '</dd>' +
        '<dt>TMA</dt><dd>' + fmtH(r.tma) + '</dd>' +
        '<dt>TME</dt><dd>' + (temMsg ? fmtCurto(r.tme) : '—') + '</dd>' +
        '<dt>CSAT</dt><dd>' + fmtP(r.csat, 0) + '</dd>' +
        (k === 'Fora' ? '' : '<dt>Atendentes/dia</dt><dd>' + fmtN(at, 1) + '</dd>' +
          '<dt>Atend. por atendente</dt><dd' + (critico ? ' class="at-alerta"' : '') + '>' + (c ? fmtN(c, 1) + '/dia' : '—') + (critico ? ' ▲' : '') + '</dd>') +
        '</dl></div>';
    }).join('') + '</div><div class="at-cmp">▲ maior carga por atendente. O horário de 16h às 19h aparece no 2º e no 3º turno (sobreposição).</div>';
  };

  /* demanda média por turno e dia da semana */
  var semana = function () {
    if (!Wd.length) return vazio();
    var NOM = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], m = {}, mx = 0;
    Wd.forEach(function (r) { m[r.turno + '-' + r.dow] = num(r.media); mx = Math.max(mx, num(r.media) || 0); });
    var cols = [{t: 'Turno', l: true, f: function (k) { return '<span style="color:' + TURNO[k].cor + '">' + TURNO[k].nome + '</span>'; }}].concat(
      [1, 2, 3, 4, 5, 6, 7].map(function (d) { return {t: NOM[d], f: function (k) { var v = m[k + '-' + d]; return v == null ? '<span class="at-dn">—</span>' :
        '<span style="display:inline-block;min-width:44px;padding:3px 6px;border-radius:6px;background:' + calorCor(v, mx) + ';color:' + (v / mx > 0.55 ? '#0F1A12' : '#EAF3E4') + '">' + fmtN(v, 0) + '</span>'; }}; }));
    return tabela(cols, ['T1', 'T2', 'T3'], {cor: function (k) { return TURNO[k].cor; }}) + '<div class="at-cmp">Média de atendimentos por dia em cada turno e dia da semana.</div>';
  };

  /* desempenho por escala (Frappe) */
  var escala = function () {
    if (!temEscala) return aviso('A escala do Frappe HR ainda não foi sincronizada. Quando o fluxo <b>frappe_sync_escala</b> rodar, esta tabela mostra o desempenho de cada atendente no turno da escala dele — resolvendo a sobreposição das 16h às 19h.');
    if (!Es.length) return aviso('A escala foi sincronizada, mas nenhum atendente da Opa foi ligado a um colaborador do Frappe no período. Se o nome não bater, cadastre em <b>opa_atendente_colaborador</b>.');
    var ordem = {T1: 1, T2: 2, T3: 3, Integral: 4};
    Es.sort(function (a, b) { return (ordem[a.turno] || 9) - (ordem[b.turno] || 9) || (num(b.fin) - num(a.fin)); });
    return tabela([
      {t: 'Atendente', l: true, f: function (r) { return '<span class="at-link" data-pessoa="' + esc(r.atendente) + '">' + esc(r.atendente) + '</span>'; }},
      {t: 'Turno (escala)', l: true, f: function (r) { var t = TURNO[r.turno] || {nome: r.turno, cor: COR.cinza}; return badge(t.nome, t.cor) + ' <span class="at-dn">' + String(r.entrada || '').slice(0, 5) + '–' + String(r.saida || '').slice(0, 5) + '</span>'; }},
      {t: 'Finalizados', f: function (r) { return fmtN(r.fin); }},
      {t: 'TMA', f: function (r) { return fmtH(r.tma); }},
      {t: 'TME', f: function (r) { return temMsg ? fmtCurto(r.tme) : '—'; }},
      {t: 'TMR', f: function (r) { return temMsg ? fmtCurto(r.tmr) : '—'; }},
      {t: 'CSAT', f: function (r) { var c = num(r.csat); return c == null ? '—' : badge(fmtP(c, 0), c >= 85 ? COR.lima : c >= 75 ? COR.alerta : COR.erro); }}
    ], Es, {cor: function (r) { return (TURNO[r.turno] || {}).cor || COR.cinza; }});
  };

  desenhar = function () {
    montar(cabecalho(S.sync_min) + barraFiltros(periodoTxt(S.desde).split(' · ')[0]) +
      (temMsg ? '' : aviso('O <b>TME por hora</b> (linha laranja) e os atendentes ativos dependem do fluxo <b>opa_sync_mensagens</b>. Até ele rodar, o gráfico mostra só o volume e os atendentes são estimados por quem finalizou atendimentos.')) +
      '<div class="at-kpis">' + kpis + '</div>' +
      '<div class="at-row at-full">' + box('pico', 'Demanda e espera por hora', 'barras: atendimentos · linha: TME · faixas: turnos', grafico()) + '</div>' +
      '<div class="at-row at-full">' + box('turno', 'Comparativo entre turnos', 'quantidade, média e tempos por turno', cartoes()) + '</div>' +
      '<div class="at-row at-r11">' + box('heat', 'Demanda média por turno e dia da semana', '', semana()) + box('equipe', 'Desempenho por turno da escala', 'Frappe HR', escala()) + '</div>' +
      rodape('<b>Turnos</b>: 1º 07h–13h · 2º 13h–19h · 3º 16h–21h50 (pela hora de abertura do atendimento). <b>TME</b> = da última mensagem do bot até a 1ª mensagem do atendente (fila). ' +
        '<b>TMA</b> = abertura → encerramento, só atendimentos humanos finalizados. Fonte: Opa Suite → n8n → Postgres; escala: Frappe HR.'));
  };
  desenhar();
