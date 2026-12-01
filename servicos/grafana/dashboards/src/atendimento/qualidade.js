  /* =================== página: Qualidade e gargalos =================== */
  var S = frame('S')[0] || {}, K = frame('K')[0] || {}, Bk = frame('B'), Mq = frame('M'), N = frame('N'), Tq = frame('T'), Ab = frame('A');
  var temMsg = (num(S.metricas_n) || 0) > 0, temCli = (num(K.com_cliente) || 0) > 0;
  var perTxt = periodoTxt(S.desde).split(' · ')[0];
  var rp = function (k) { return pct(K[k], K.com_cliente); };

  var kpis = [
    kpi('volta', 'Reincidência', temCli ? fmtP(rp('r48')) : '—', COR.erro,
      temCli ? '48h · <b>24h ' + fmtP(rp('r24')) + '</b> · <b>7 dias ' + fmtP(rp('r7d')) + '</b><br>mesmo cliente e mesmo motivo' : 'aguardando o código do cliente (<b>opa_sync_atendimentos</b>)'),
    kpi('tma', 'Acima de 1h', fmtN(K.acima1h), COR.alerta,
      '<b>' + fmtP(pct(K.acima1h, K.fin), 0) + '</b> dos finalizados<br>2h: <b>' + fmtN(K.acima2h) + '</b> · 4h: <b>' + fmtN(K.acima4h) + '</b> (' + fmtP(pct(K.acima4h, K.fin), 0) + ')'),
    kpi('fila', 'Abandonados na fila', temMsg ? fmtN(K.abandonados) : '—', COR.erro,
      temMsg ? '<b>' + fmtP(pct(K.abandonados, K.com_msg)) + '</b> dos atendimentos com mensagens<br>cliente escreveu e ninguém respondeu' : 'aguardando o fluxo <b>opa_sync_mensagens</b>'),
    kpi('seta', 'Reabertos', temCli ? fmtN(K.reabertos) : '—', COR.azul2,
      temCli ? '<b>' + fmtP(rp('reabertos')) + '</b> voltaram em até 2h<br>para a equipe (qualquer motivo)' : 'aguardando o código do cliente'),
    kpi('equipe', 'Transferidos', temMsg ? fmtP(pct(K.transferidos, K.com_msg)) : '—', COR.azul,
      temMsg ? '<b>' + fmtN(K.transferidos) + '</b> passaram por 2+ atendentes' : 'aguardando o fluxo <b>opa_sync_mensagens</b>'),
    kpi('chat', 'Finalizados', fmtN(K.fin), COR.lima, 'atendimentos humanos encerrados no período<br>base dos indicadores desta aba')
  ].join('');

  var duracao = function () {
    if (!Bk.length) return vazio();
    var cores = ['#94C800', '#A9DB1E', '#C7D96E', '#E9C46A', '#F0B05A', '#FF8A7A', '#E0607A'], tot = Bk.reduce(function (s, r) { return s + (num(r.qtd) || 0); }, 0);
    return lista(Bk, 'faixa', 'qtd', function (r) { return cores[(+r.ord || 1) - 1]; }, null, function (r) { return fmtN(r.qtd) + ' <span class="at-dn">' + fmtP(pct(r.qtd, tot), 0) + '</span>'; });
  };
  var tmaMotivo = function () {
    return tabela([
      {t: 'Motivo', l: true, f: function (r) { return esc(r.motivo); }},
      {t: 'Qtd', f: function (r) { return fmtN(r.qtd); }},
      {t: 'TMA', f: function (r) { return fmtH(r.tma); }},
      {t: 'Mediana', f: function (r) { return fmtH(r.tmd); }},
      {t: '> 4h', f: function (r) { var v = num(r.pct4h); return v == null ? '—' : '<span style="color:' + (v >= 20 ? COR.erro : v >= 10 ? COR.alerta : COR.txt) + '">' + fmtP(v, 0) + '</span>'; }},
      {t: 'Reinc. 48h', f: function (r) { return temCli ? fmtP(r.r48, 0) : '—'; }},
      {t: 'CSAT', f: function (r) { var v = num(r.csat); return v == null ? '—' : badge(fmtP(v, 0), v >= 85 ? COR.lima : v >= 75 ? COR.alerta : COR.erro); }}
    ], Mq);
  };
  var negativas = function () {
    return lista(N, 'motivo', 'neg', COR.erro, function (r) { return '<small>' + fmtP(pct(r.neg, r.aval), 0) + ' das ' + fmtN(r.aval) + ' avaliações</small>'; });
  };
  var tempos = function () {
    if (!temMsg) return aviso('A separação entre <b>tempo de fila</b>, <b>tempo em atendimento</b> e <b>tempo aguardando o cliente</b> vem das mensagens (fluxo <b>opa_sync_mensagens</b>).');
    if (!Tq.length) return vazio();
    var mx = Math.max.apply(null, Tq.map(function (r) { return (num(r.fila) || 0) + (num(r.ativo) || 0) + (num(r.cliente) || 0); }));
    var seg = function (v, c, rot) { var w = 100 * (num(v) || 0) / (mx || 1); return w > 0 ? '<u title="' + rot + ': ' + fmtCurto(v) + '" style="display:block;height:100%;width:' + w.toFixed(1) + '%;background:' + c + '"></u>' : ''; };
    return '<div class="at-bars">' + Tq.map(function (r) {
      return '<div class="at-br"><span class="n">' + esc(r.motivo) + ' <small>fila ' + fmtCurto(r.fila) + ' · atendimento ' + fmtCurto(r.ativo) + ' · cliente ' + fmtCurto(r.cliente) + '</small></span><span class="v">' + fmtN(r.qtd) + '</span>' +
        '<span class="t" style="display:flex;height:10px">' + seg(r.fila, COR.alerta, 'Fila') + seg(r.ativo, COR.azul, 'Em atendimento') + seg(r.cliente, '#5F7A63', 'Aguardando o cliente') + '</span></div>';
    }).join('') + '</div><div class="at-lg"><span style="--c:' + COR.alerta + '"><i></i>Fila (TME)</span><span style="--c:' + COR.azul + '"><i></i>Em atendimento</span><span style="--c:#5F7A63"><i></i>Aguardando o cliente</span></div>';
  };
  var abandonos = function () {
    if (!temMsg) return vazio('Aguardando o fluxo opa_sync_mensagens');
    var m = {}; Ab.forEach(function (r) { m[+r.h] = num(r.abandonos); });
    var hs = []; for (var h = 0; h < 24; h++) hs.push(h);
    return combo({cats: hs.map(function (h) { return dois(h) + 'h'; }), altura: 190, maxLabels: 12, semLegenda: true,
      bars: [{nome: 'Abandonos', cor: COR.erro, values: hs.map(function (h) { return m[h] || 0; })}],
      barLabels: function (i) { return m[i] ? fmtN(m[i]) : ''; },
      tip: function (i) { return dois(i) + 'h · ' + fmtN(m[i] || 0) + ' abandonos'; }});
  };

  desenhar = function () {
    montar(cabecalho(S.sync_min) + barraFiltros(perTxt) +
      '<div class="at-kpis">' + kpis + '</div>' +
      '<div class="at-row at-r12">' + box('tma', 'Duração dos atendimentos', 'finalizados pela equipe', duracao()) + box('motivo', 'TMA por motivo', 'top 15 por volume', tmaMotivo()) + '</div>' +
      '<div class="at-row at-r11">' + box('tme', 'Onde o tempo vai', 'fila · atendimento · aguardando o cliente (média por motivo)', tempos()) + box('star', 'Avaliações negativas por motivo', 'notas 1 e 2', negativas()) + '</div>' +
      '<div class="at-row at-full">' + box('fila', 'Abandonos na fila por hora', 'hora de abertura', abandonos()) + '</div>' +
      rodape('<b>Reincidência</b> = o mesmo cliente abriu outro atendimento com o mesmo motivo até 24 h, 48 h ou 7 dias depois do encerramento (cliente só como código, LGPD). ' +
        '<b>Reaberto</b> = novo atendimento do mesmo cliente com a equipe em até 2 h. <b>Abandonado</b> = cliente escreveu e nenhum atendente respondeu. ' +
        '<b>Aguardando o cliente</b> = soma dos intervalos entre a última mensagem do atendente e a resposta do cliente.'));
  };
  desenhar();
