  /* =================== página: Resolutividade =================== */
  var S = frame('S')[0] || {}, Kr = frame('K'), E = frame('E'), A = frame('A'), M = frame('M'), X = frame('X');
  var ant = {}, at = {}; Kr.forEach(function (r) { if (+r.ord === 1) at = r; else ant = r; });
  var temOS = (num(S.os_n) || 0) > 0 && (num(S.clientes_n) || 0) > 0;
  var perTxt = periodoTxt(S.desde);
  var taxa = function (r, k) { return pct(r[k], r.ident); };
  var cobertura = pct(at.ident, at.fin);

  var kpis = [
    kpi('chat', 'Finalizados', fmtN(at.fin), COR.lima, delta(at.fin, ant.fin, 'neutro') + '<br>atendimentos humanos no período'),
    kpi('os', 'Geraram OS', temOS ? fmtP(taxa(at, 'os')) : '—', COR.alerta,
      temOS ? delta(taxa(at, 'os'), taxa(ant, 'os'), 'bom-descer', true) + '<br><b>' + fmtN(at.os) + '</b> atendimentos com OS aberta no IXC' : 'aguardando os fluxos do <b>IXC</b>'),
    kpi('casa', 'Resolvido remotamente', temOS ? fmtP(taxa(at, 'remoto')) : '—', COR.verde,
      temOS ? delta(taxa(at, 'remoto'), taxa(ant, 'remoto'), 'bom-subir', true) + '<br>sem OS e sem retorno pelo mesmo motivo em 48h' : 'depende do cruzamento com as OS'),
    kpi('volta', 'Reincidência 48h', temOS || (num(S.com_cliente_n) || 0) > 0 ? fmtP(taxa(at, 'reinc')) : '—', COR.erro,
      delta(taxa(at, 'reinc'), taxa(ant, 'reinc'), 'bom-descer', true) + '<br>cliente voltou pelo mesmo motivo'),
    kpi('alvo', 'OS por 100 atendimentos', temOS ? fmtN(100 * num(at.os) / (num(at.ident) || NaN), 1) : '—', COR.azul,
      temOS ? '<b>' + fmtN(at.os_ixc) + '</b> OS abertas no IXC no período (todas as origens)' : 'aguardando os fluxos do <b>IXC</b>'),
    kpi('lupa', 'Cobertura do cruzamento', fmtP(cobertura, 0), COR.azul2,
      'atendimentos com cliente identificado<br>(<b>' + fmtN(at.ident) + '</b> de ' + fmtN(at.fin) + ')')
  ].join('');

  /* evolução semanal / mensal */
  var gran = st.ui.gran || 'semana';
  var evolucao = function () {
    var rows = E.filter(function (r) { return r.gran === gran; });
    if (!rows.length) return vazio();
    var cats = rows.map(function (r) { var d = new Date(r.per + 'T12:00:00'); return gran === 'mes' ? ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][d.getMonth()] + '/' + String(d.getFullYear()).slice(2) : dmy(d); });
    return combo({
      cats: cats, altura: 260, y2Max: 100, y2Fmt: function (v) { return Math.round(v) + '%'; },
      bars: [{nome: 'Finalizados', cor: '#2F6E1A', values: rows.map(function (r) { return r.fin; })}],
      lines: [{nome: '% geraram OS', cor: COR.alerta, values: rows.map(function (r) { return taxa(r, 'os'); }), fmt: function (v) { return Math.round(v) + '%'; }},
              {nome: '% resolvido remoto', cor: COR.lima, values: rows.map(function (r) { return taxa(r, 'remoto'); }), fmt: function (v) { return Math.round(v) + '%'; }},
              {nome: '% reincidência 48h', cor: COR.erro, values: rows.map(function (r) { return taxa(r, 'reinc'); }), fmt: function (v) { return Math.round(v) + '%'; }, rotulo: false}],
      tip: function (i) { var r = rows[i]; return cats[i] + ' · ' + fmtN(r.fin) + ' finalizados\nOS: ' + fmtP(taxa(r, 'os')) + ' · remoto: ' + fmtP(taxa(r, 'remoto')) + ' · reincidência: ' + fmtP(taxa(r, 'reinc')); }
    });
  };
  var toggle = '<span class="at-tg"><button class="at-f' + (gran === 'semana' ? ' at-on' : '') + '" data-ui="gran" data-val="semana">Semanal (12 sem.)</button>' +
    '<button class="at-f' + (gran === 'mes' ? ' at-on' : '') + '" data-ui="gran" data-val="mes">Mensal (6 meses)</button></span>';

  /* por atendente */
  var porAtendente = function () {
    if (!A.length) return vazio();
    var tot = A.reduce(function (s, r) { ['fin', 'ident', 'os', 'remoto', 'reinc'].forEach(function (k) { s[k] = (s[k] || 0) + (num(r[k]) || 0); }); return s; }, {});
    var mOS = taxa(tot, 'os'), mRem = taxa(tot, 'remoto'), mx = Math.max.apply(null, A.map(function (r) { return num(r.fin) || 0; }));
    var corVs = function (v, m, bomSubir) { if (v == null || m == null) return COR.cinza; return (bomSubir ? v >= m : v <= m) ? COR.lima : (Math.abs(v - m) > 10 ? COR.erro : COR.alerta); };
    return tabela([
      {t: 'Atendente', l: true, f: function (r) { return '<span class="at-link" data-pessoa="' + esc(r.atendente) + '">' + esc(r.atendente) + '</span>'; }},
      {t: 'Finalizados', f: function (r) { return '<div class="at-tbar"><u style="width:' + Math.round(60 * (num(r.fin) || 0) / (mx || 1)) + 'px"></u>' + fmtN(r.fin) + '</div>'; }},
      {t: 'Geraram OS', f: function (r) { return temOS ? fmtN(r.os) : '—'; }},
      {t: '% OS', f: function (r) { var v = taxa(r, 'os'); return temOS && v != null ? badge(fmtP(v, 0), corVs(v, mOS, false)) : '—'; }},
      {t: '% remoto', f: function (r) { var v = taxa(r, 'remoto'); return temOS && v != null ? badge(fmtP(v, 0), corVs(v, mRem, true)) : '—'; }},
      {t: 'Reinc. 48h', f: function (r) { return fmtP(taxa(r, 'reinc'), 0); }},
      {t: 'TMA', f: function (r) { return fmtH(r.tma); }}
    ], A, {rodape: '<tr class="at-media"><td>Média do setor</td><td>' + fmtN(tot.fin / A.length, 0) + '/atendente</td><td>' + (temOS ? fmtN(tot.os) : '—') + '</td><td>' + (temOS ? fmtP(mOS, 0) : '—') + '</td><td>' + (temOS ? fmtP(mRem, 0) : '—') + '</td><td>' + fmtP(taxa(tot, 'reinc'), 0) + '</td><td></td></tr>'}) +
      '<div class="at-cmp">Selo verde = melhor que a média do setor; vermelho = mais de 10 p.p. pior. Clique no nome para abrir o desempenho individual.</div>';
  };

  var porMotivo = function () {
    if (!temOS) return aviso('Quando os fluxos <b>ixc_sync_catalogos</b>, <b>ixc_sync_os</b> e <b>opa_sync_clientes</b> rodarem, aqui aparecem as OS por motivo de atendimento.');
    return lista(M, 'motivo', 'os', COR.alerta, function (r) { return '<small>' + fmtP(taxa(r, 'os'), 0) + ' de ' + fmtN(r.ident) + '</small>'; });
  };
  var porAssunto = function () { return temOS ? lista(X, 'assunto', 'qtd', COR.azul) : vazio('Sem OS cruzadas ainda'); };

  desenhar = function () {
    montar(cabecalho(S.sync_min) + barraFiltros(perTxt) +
      (temOS ? '' : aviso('Os indicadores de <b>OS</b> e <b>resolução remota</b> dependem do cruzamento com o IXC (fluxos <b>ixc_sync_catalogos</b>, <b>ixc_sync_os</b> e <b>opa_sync_clientes</b>). A reincidência depende do código do cliente, gravado pelo <b>opa_sync_atendimentos</b> a partir desta versão.')) +
      '<div class="at-kpis">' + kpis + '</div>' +
      '<div class="at-row at-full">' + box('dia', 'Evolução da resolutividade', toggle, evolucao()) + '</div>' +
      '<div class="at-row at-r21">' + box('equipe', 'Resolutividade por atendente', 'comparado com a média do setor', porAtendente()) +
        '<div style="display:flex;flex-direction:column;gap:12px">' + box('motivo', 'OS por motivo de atendimento', 'top 12', porMotivo()) + box('os', 'Assunto das OS geradas', 'IXC · top 10', porAssunto()) + '</div></div>' +
      rodape('<b>Gerou OS</b> = OS aberta no IXC para o mesmo CPF/CNPJ entre 10 min antes da abertura e 2 h depois do encerramento do atendimento. ' +
        '<b>Resolvido remotamente</b> = finalizado sem OS e sem novo atendimento do mesmo cliente pelo mesmo motivo em 48 h. ' +
        'As taxas usam só atendimentos com cliente identificado (cobertura). Cliente e CPF/CNPJ ficam só como código (LGPD).'));
  };
  desenhar();
