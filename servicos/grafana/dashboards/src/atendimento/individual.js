  /* =================== página: Desempenho individual =================== */
  var S = frame('S')[0] || {}, R = frame('R'), Xt = frame('X'), D = frame('D'), Mo = frame('M'), Hh = frame('H');
  var temMsg = (num(S.metricas_n) || 0) > 0, temOS = (num(S.os_n) || 0) > 0 && (num(S.clientes_n) || 0) > 0;
  var quem = valorVar('atendente'), todos = quem === '$__all';
  var setor = R.filter(function (r) { return r.atendente === '__setor'; })[0] || {};
  var pessoas = R.filter(function (r) { return r.atendente !== '__setor'; });
  var transf = {}; Xt.forEach(function (r) { transf[r.atendente] = num(r.transf); });
  var transfSetor = Xt.reduce(function (s, r) { return s + (num(r.transf) || 0); }, 0);
  var eu = pessoas.filter(function (r) { return r.atendente === quem; })[0] || null;
  var csat = function (r) { return pct(r.boas, r.aval); };
  var conc = function (r) { return pct(r.fin, r.rec); };
  var porPessoa = function (v) { return num(v) == null ? null : num(v) / (num(setor.pessoas) || 1); };
  var perTxt = periodoTxt(S.desde).split(' · ')[0];

  var ranking = function () {
    if (!pessoas.length) return vazio();
    var mx = Math.max.apply(null, pessoas.map(function (r) { return num(r.fin) || 0; }));
    var c = function (v, m, bomSubir) { v = num(v); m = num(m); if (v == null || m == null) return ''; return ' style="color:' + ((bomSubir ? v >= m : v <= m) ? COR.lima : COR.erro) + '"'; };
    return tabela([
      {t: 'Atendente', l: true, f: function (r) { return '<span class="at-link" data-pessoa="' + esc(r.atendente) + '">' + esc(r.atendente) + '</span>'; }},
      {t: 'Recebidos', f: function (r) { return fmtN(r.rec); }},
      {t: 'Finalizados', f: function (r) { return '<div class="at-tbar"><u style="width:' + Math.round(60 * (num(r.fin) || 0) / (mx || 1)) + 'px"></u>' + fmtN(r.fin) + '</div>'; }},
      {t: 'Conclusão', f: function (r) { return '<span' + c(conc(r), conc(setor), true) + '>' + fmtP(conc(r), 0) + '</span>'; }},
      {t: 'TMA', f: function (r) { return '<span' + c(r.tma, setor.tma, false) + '>' + fmtH(r.tma) + '</span>'; }},
      {t: 'TMR', f: function (r) { return temMsg ? '<span' + c(r.tmr, setor.tmr, false) + '>' + fmtCurto(r.tmr) + '</span>' : '—'; }},
      {t: '1ª resposta', f: function (r) { return temMsg ? fmtCurto(r.tpr) : '—'; }},
      {t: '% OS', f: function (r) { return temOS ? fmtP(pct(r.os, r.ident), 0) : '—'; }},
      {t: '% remoto', f: function (r) { return temOS ? fmtP(pct(r.remoto, r.ident), 0) : '—'; }},
      {t: 'Nota', f: function (r) { return num(r.nota) == null ? '—' : fmtN(r.nota, 2); }},
      {t: 'CSAT', f: function (r) { var v = csat(r); return v == null ? '—' : badge(fmtP(v, 0), v >= 85 ? COR.lima : v >= 75 ? COR.alerta : COR.erro); }},
      {t: 'Aval.', f: function (r) { return fmtN(r.aval); }},
      {t: 'Transf.', f: function (r) { return temMsg ? fmtN(transf[r.atendente] || 0) : '—'; }}
    ], pessoas, {rodape: '<tr class="at-media"><td>Setor (média)</td><td>' + fmtN(porPessoa(setor.rec), 0) + '</td><td>' + fmtN(porPessoa(setor.fin), 0) + '</td><td>' + fmtP(conc(setor), 0) + '</td><td>' + fmtH(setor.tma) + '</td><td>' + (temMsg ? fmtCurto(setor.tmr) : '—') + '</td><td>' + (temMsg ? fmtCurto(setor.tpr) : '—') + '</td><td>' + (temOS ? fmtP(pct(setor.os, setor.ident), 0) : '—') + '</td><td>' + (temOS ? fmtP(pct(setor.remoto, setor.ident), 0) : '—') + '</td><td>' + (num(setor.nota) == null ? '—' : fmtN(setor.nota, 2)) + '</td><td>' + fmtP(csat(setor), 0) + '</td><td>' + fmtN(porPessoa(setor.aval), 0) + '</td><td>' + (temMsg ? fmtN(transfSetor / (num(setor.pessoas) || 1), 0) : '—') + '</td></tr>'});
  };

  var painelPessoa = function () {
    if (!eu) return aviso('Sem atendimentos de <b>' + esc(quem) + '</b> no período e filtros selecionados.');
    var tr = transf[quem] || 0;
    var k = [
      kpi('chat', 'Recebidos / finalizados', fmtN(eu.rec) + '<i> / </i>' + fmtN(eu.fin), COR.lima,
        'conclusão <b>' + fmtP(conc(eu), 0) + '</b> ' + vsMedia(conc(eu), conc(setor), 'bom-subir', function (v) { return fmtP(v, 0); }) + '<br>média do setor: ' + fmtN(porPessoa(setor.fin), 0) + ' finalizados/atendente'),
      kpi('tma', 'TMA · tempo médio', fmtHh(eu.tma), COR.azul, vsMedia(eu.tma, setor.tma, 'bom-descer', fmtH) + '<br>abertura → encerramento'),
      kpi('tme', 'TMR · resposta', temMsg ? fmtCurtoH(eu.tmr) : '—', COR.alerta,
        temMsg ? vsMedia(eu.tmr, setor.tmr, 'bom-descer', fmtCurto) + '<br>1ª resposta: <b>' + fmtCurto(eu.tpr) + '</b> (setor ' + fmtCurto(setor.tpr) + ')' : 'aguardando o fluxo <b>opa_sync_mensagens</b>'),
      kpi('os', 'Geraram OS', temOS ? fmtP(pct(eu.os, eu.ident), 0) : '—', COR.verde,
        temOS ? '<b>' + fmtN(eu.os) + '</b> OS · ' + vsMedia(pct(eu.os, eu.ident), pct(setor.os, setor.ident), 'bom-descer', function (v) { return fmtP(v, 0); }) + '<br>resolução remota <b>' + fmtP(pct(eu.remoto, eu.ident), 0) + '</b> (setor ' + fmtP(pct(setor.remoto, setor.ident), 0) + ')' : 'aguardando os fluxos do <b>IXC</b>'),
      kpi('star', 'Satisfação · CSAT', fmtP(csat(eu), 0), COR.ouro,
        vsMedia(csat(eu), csat(setor), 'bom-subir', function (v) { return fmtP(v, 0); }) + '<br>nota <b>' + (num(eu.nota) == null ? '—' : fmtN(eu.nota, 2)) + '</b> · ' + fmtN(eu.aval) + ' avaliações'),
      kpi('volta', 'Transferidos', temMsg ? fmtN(tr) : '—', COR.azul2,
        temMsg ? '<b>' + fmtP(pct(tr, eu.com_msg), 0) + '</b> dos atendimentos com mensagens<br>passou para outro atendente' : 'aguardando o fluxo <b>opa_sync_mensagens</b>')
    ].join('');
    var cats = D.map(function (r) { return dmy(new Date(r.dia + 'T12:00:00')); });
    var evol = combo({
      cats: cats, altura: 250, maxLabels: 16,
      bars: [{nome: 'Finalizados por ' + quem, cor: COR.lima, values: D.map(function (r) { return r.fin; })},
             {nome: 'Média do setor por atendente', cor: '#2F6E1A', values: D.map(function (r) { return r.fin_setor; })}],
      lines: [{nome: 'TMA de ' + quem + ' (h)', cor: COR.azul, values: D.map(function (r) { return num(r.tma) == null ? null : num(r.tma) / 60; }), fmt: function (v) { return fmtCurto(v * 60); }, rotuloSe: function (i) { return D.length <= 16; }},
              {nome: 'TMA do setor (h)', cor: '#7EB8DA', dash: true, values: D.map(function (r) { return num(r.tma_setor) == null ? null : num(r.tma_setor) / 60; })}],
      y2Fmt: function (v) { return fmtN(v, v < 10 ? 1 : 0) + 'h'; },
      tip: function (i) { var r = D[i]; return cats[i] + ' · ' + fmtN(r.fin) + ' finalizados (setor ' + fmtN(r.fin_setor, 1) + '/atendente)\nTMA ' + fmtH(r.tma) + ' (setor ' + fmtH(r.tma_setor) + ')' + (temMsg ? '\nTMR ' + fmtCurto(r.tmr) : '') + '\nCSAT ' + fmtP(r.csat, 0); }
    });
    var horas = combo({
      cats: Hh.map(function (r) { return dois(+r.h) + 'h'; }), altura: 200, maxLabels: 12,
      bars: [{nome: quem, cor: COR.lima, values: Hh.map(function (r) { return r.qtd; })}],
      lines: [{nome: 'Média do setor por atendente', cor: '#7EB8DA', dash: true, values: Hh.map(function (r) { return r.media_setor; })}],
      tip: function (i) { var r = Hh[i]; return dois(+r.h) + 'h · ' + fmtN(r.qtd) + ' atendimentos (setor ' + fmtN(r.media_setor, 1) + '/atendente)'; }
    });
    return '<div class="at-kpis">' + k + '</div>' +
      '<div class="at-row at-full">' + box('dia', 'Evolução no período', 'finalizados por dia e TMA, comparados ao setor', evol) + '</div>' +
      '<div class="at-row at-r11">' + box('motivo', 'Motivos atendidos', 'top 8 · com TMA', lista(Mo, 'motivo', 'qtd', COR.azul, function (r) { return '<small>TMA ' + fmtH(r.tma) + '</small>'; })) +
        box('turno', 'Atendimentos por hora', 'hora de abertura', horas) + '</div>';
  };

  desenhar = function () {
    var cab = todos ? aviso('Escolha um atendente no filtro <b>Atendente</b> (ou clique num nome da tabela) para ver o painel individual com a comparação com a média do setor.') : '';
    montar(cabecalho(S.sync_min) + barraFiltros(perTxt) + cab +
      (todos ? '' : painelPessoa()) +
      '<div class="at-row at-full">' + box('equipe', todos ? 'Equipe · indicadores por atendente' : 'Comparativo com a equipe', 'verde = melhor que a média · vermelho = pior', ranking()) + '</div>' +
      rodape('<b>Recebidos</b> = atendimentos abertos no período em que a pessoa foi a última atendente; <b>conclusão</b> = quantos desses foram finalizados. ' +
        '<b>TMR</b> = tempo médio entre a mensagem do cliente e a resposta do atendente. <b>1ª resposta</b> = abertura até a 1ª mensagem humana. ' +
        '<b>Transferidos</b> = atendimentos que a pessoa começou e outro atendente terminou. OS e resolução remota usam só atendimentos com cliente identificado.'));
  };
  desenhar();
