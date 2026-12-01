  /* =================== página: Visão geral =================== */
  var setorSel = q['var-setor']; if (Array.isArray(setorSel)) setorSel = setorSel.length === 1 ? setorSel[0] : '__multi';
  if (!setorSel || setorSel === '$__all' || setorSel === 'All') setorSel = '$__all';
  var setores = frame('L').map(function (r) { return r.setor; }).filter(Boolean);
  var S = frame('S')[0] || {}, perTxt = periodoTxt(S.desde);
  var K = frame('K'), ant = K[0] || {}, at = K[1] || {};
  var pctR = function (r, a, b) { return num(r[b]) ? 100 * num(r[a]) / num(r[b]) : null; };

  var kpis = [
    kpi('chat', 'Atendimentos', fmtN(at.qtd), COR.lima,
      delta(at.qtd, ant.qtd, 'neutro') + '<br><b>' + fmtP(pctR(at, 'fora', 'qtd'), 0) + '</b> fora do horário comercial'),
    kpi('bot', 'Resolvidos pelo bot', fmtP(pctR(at, 'bot', 'fin')), COR.azul,
      delta(pctR(at, 'bot', 'fin'), pctR(ant, 'bot', 'fin'), 'bom-subir', true) + '<br>dos finalizados (todos os setores)'),
    kpi('tma', 'TMA · tempo médio', fmtHh(at.tma), COR.verde,
      delta(at.tma, ant.tma, 'bom-descer') + '<br>mediana <b>' + fmtH(at.tmd) + '</b> · abertura → encerramento'),
    kpi('tme', 'TME · espera na fila', fmtHh(S.espera_media), COR.alerta,
      (num(S.fila) ? '<b>' + fmtN(S.fila) + '</b> aguardando agora · maior espera <b>' + fmtH(S.espera_max) + '</b>' : 'ninguém aguardando agora') +
      '<br><span class="at-dn">situação atual (não depende do período)</span>'),
    kpi('star', 'Satisfação · CSAT', fmtP(pctR(at, 'boas', 'aval')), '#E9C46A',
      delta(pctR(at, 'boas', 'aval'), pctR(ant, 'boas', 'aval'), 'bom-subir', true) + '<br>nota média <b>' + (num(at.nota) == null ? '—' : num(at.nota).toLocaleString('pt-BR', {maximumFractionDigits: 2})) + '</b> · ' + fmtN(at.aval) + ' avaliações'),
    kpi('fila', 'Em aberto agora', fmtN(num(S.ea) + num(S.fila)), COR.azul2,
      '<b>' + fmtN(S.ea) + '</b> em atendimento · <b>' + fmtN(S.fila) + '</b> na fila<br><b>' + fmtN(S.velhos) + '</b> abertos há mais de 24h')
  ].join('');

  /* ---------------- atendimentos por dia (barras empilhadas por canal) ---------------- */
  var D = frame('D'), dias = [], mapa = {}, totCanal = {};
  D.forEach(function (r) { var d = String(r.dia), c = r.canal || 'Outros', v = num(r.qtd) || 0;
    if (!mapa[d]) { mapa[d] = {}; dias.push(d); } mapa[d][c] = (mapa[d][c] || 0) + v; totCanal[c] = (totCanal[c] || 0) + v; });
  dias.sort();
  var canais = Object.keys(totCanal).sort(function (a, b) { return totCanal[b] - totCanal[a]; });
  var totalCanais = canais.reduce(function (s, c) { return s + totCanal[c]; }, 0);
  var barras = function () {
    if (!dias.length) return vazio();
    var Wd = 1000, H = 250, L = 44, R = 8, T = 12, B = 26, tot = dias.map(function (d) { return canais.reduce(function (s, c) { return s + (mapa[d][c] || 0); }, 0); });
    var mx = Math.max.apply(null, tot), passo = Math.pow(10, Math.floor(Math.log10(Math.max(mx, 1) / 4))), nice = [1, 2, 2.5, 5, 10].map(function (m) { return m * passo; }).filter(function (s) { return mx / s <= 5; })[0] || passo * 10;
    var top = Math.max(nice, Math.ceil(mx / nice) * nice), sy = function (v) { return T + (H - T - B) * (1 - v / top); };
    var bw = (Wd - L - R) / dias.length, g = '';
    for (var v = 0; v <= top + 0.001; v += nice) g += '<line class="at-grid" x1="' + L + '" x2="' + (Wd - R) + '" y1="' + sy(v) + '" y2="' + sy(v) + '"/><text class="at-ax" x="' + (L - 8) + '" y="' + (sy(v) + 4) + '" text-anchor="end">' + Math.round(v).toLocaleString('pt-BR') + '</text>';
    var media = tot.reduce(function (s, x) { return s + x; }, 0) / tot.length;
    var cada = Math.ceil(dias.length / 15);
    dias.forEach(function (d, i) {
      var x = L + i * bw + bw * 0.14, w = Math.max(bw * 0.72, 1.5), base = 0, dt = new Date(d + 'T12:00:00'), tip = dmy(dt) + ' · ' + tot[i].toLocaleString('pt-BR') + ' atendimentos';
      canais.forEach(function (c) { var val = mapa[d][c] || 0; if (!val) return; var y1 = sy(base + val), y0 = sy(base);
        g += '<rect x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(y0 - y1, 0.5).toFixed(1) + '" fill="' + corCanal(c) + '" rx="1.5"><title>' + esc(tip + '\n' + c + ': ' + val.toLocaleString('pt-BR')) + '</title></rect>'; base += val; });
      if (i % cada === 0) g += '<text class="at-ax" x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle"' + (dt.getDay() === 0 ? ' style="fill:#7F927F"' : '') + '>' + dmy(dt) + '</text>';
    });
    g += '<line x1="' + L + '" x2="' + (Wd - R) + '" y1="' + sy(media) + '" y2="' + sy(media) + '" stroke="#EAF3E4" stroke-opacity=".55" stroke-dasharray="5 5"/><text class="at-ax" x="' + (Wd - R) + '" y="' + (sy(media) - 6) + '" text-anchor="end" style="fill:#EAF3E4">média ' + Math.round(media).toLocaleString('pt-BR') + '/dia</text>';
    return '<svg class="at-svg" viewBox="0 0 ' + Wd + ' ' + H + '">' + g + '</svg>' +
      '<div class="at-lg">' + canais.map(function (c) { return '<span style="--c:' + corCanal(c) + '"><i></i>' + esc(c) + '</span>'; }).join('') + '</div>';
  };

  /* ---------------- participação por canal (rosca) ---------------- */
  var rosca = function () {
    if (!totalCanais) return vazio();
    var r = 62, cx = 85, cy = 85, circ = 2 * Math.PI * r, acc = 0, seg = '';
    canais.forEach(function (c) { var f = totCanal[c] / totalCanais, len = f * circ;
      seg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + corCanal(c) + '" stroke-width="20" stroke-dasharray="' + Math.max(len - 2, 0.1).toFixed(2) + ' ' + (circ - Math.max(len - 2, 0.1)).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>' + esc(c) + ': ' + fmtP(100 * f) + '</title></circle>'; acc += len; });
    var lista = canais.map(function (c) { return '<div style="--c:' + corCanal(c) + '"><i></i><span>' + esc(c) + '</span><b>' + fmtN(totCanal[c]) + '</b><em>' + fmtP(100 * totCanal[c] / totalCanais) + '</em></div>'; }).join('');
    return '<div class="at-donut"><svg viewBox="0 0 170 170"><circle cx="85" cy="85" r="62" fill="none" stroke="#1B2A1F" stroke-width="20"/>' + seg +
      '<text class="at-dn1" x="85" y="88" text-anchor="middle">' + fmtN(totalCanais) + '</text><text class="at-dn2" x="85" y="106" text-anchor="middle">ATENDIMENTOS</text></svg><div class="at-cl">' + lista + '</div></div>';
  };

  /* ---------------- indicadores por setor ---------------- */
  var T = frame('T');
  var tabelaSetor = function () {
    if (!T.length) return vazio();
    var mx = Math.max.apply(null, T.map(function (r) { return num(r.qtd) || 0; })), tot = T.reduce(function (s, r) { return s + (num(r.qtd) || 0); }, 0);
    var linhas = T.map(function (r) {
      var csat = num(r.aval) ? 100 * num(r.boas) / num(r.aval) : null;
      var cc = csat == null ? COR.cinza : csat >= 85 ? COR.lima : csat >= 75 ? COR.alerta : COR.erro;
      var bot = r.setor === BOT;
      return '<tr class="' + (bot ? 'at-bot' : '') + '" style="--c:' + (bot ? COR.azul2 : COR.lima) + '"><td>' + esc(r.setor) + (bot ? ' <span class="at-dn">(bot)</span>' : '') + '</td>' +
        '<td><div class="at-tbar"><u style="width:' + Math.round(70 * (num(r.qtd) || 0) / (mx || 1)) + 'px"></u>' + fmtN(r.qtd) + '</div></td>' +
        '<td>' + fmtP(100 * (num(r.qtd) || 0) / (tot || 1)) + '</td>' +
        '<td>' + (bot ? '—' : fmtH(r.tma)) + '</td><td>' + (bot ? '—' : fmtH(r.tmd)) + '</td>' +
        '<td>' + (num(r.nota) == null ? '—' : num(r.nota).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})) + '</td>' +
        '<td>' + (csat == null ? '—' : '<span class="at-badge" style="--c:' + cc + '">' + fmtP(csat, 0) + '</span>') + '</td>' +
        '<td>' + fmtP(100 * (num(r.fora) || 0) / (num(r.qtd) || 1), 0) + '</td></tr>';
    }).join('');
    return '<table><thead><tr><th>Setor</th><th>Atendimentos</th><th>% total</th><th>TMA</th><th>Mediana</th><th>Nota</th><th>CSAT</th><th>Fora hor.</th></tr></thead><tbody>' + linhas + '</tbody></table>';
  };

  /* ---------------- demanda dia x hora ---------------- */
  var Hm = frame('H');
  var calor = function () {
    if (!Hm.length) return vazio();
    var m = {}, mx = 0, pico = null; Hm.forEach(function (r) { var k = r.d + '-' + r.h, v = num(r.qtd) || 0; m[k] = v; if (v > mx) { mx = v; pico = r; } });
    var NOM = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], g = '<span></span>';
    for (var h = 0; h < 24; h++) g += '<span>' + (h % 3 === 0 ? dois(h) : '') + '</span>';
    for (var d = 1; d <= 7; d++) { g += '<span class="d">' + NOM[d] + '</span>';
      for (var h2 = 0; h2 < 24; h2++) { var v = m[d + '-' + h2] || 0; g += '<b style="--a:' + (0.05 + 0.91 * v / (mx || 1)).toFixed(3) + '" title="' + NOM[d] + ' ' + dois(h2) + 'h · ' + v.toLocaleString('pt-BR') + ' atendimentos"></b>'; } }
    return '<div class="at-heat">' + g + '</div><div class="at-hl">menos<u></u>mais</div>' +
      (pico ? '<div class="at-pico">Pico: <b>' + NOM[pico.d] + ' às ' + dois(+pico.h) + 'h</b> · ' + fmtN(mx) + ' atendimentos no período</div>' : '');
  };

  /* ---------------- equipe / motivos ---------------- */
  var listaQtd = function (rows, nome, cor, extra) {
    if (!rows.length) return vazio();
    var mx = Math.max.apply(null, rows.map(function (r) { return num(r.qtd) || 0; }));
    return '<div class="at-bars">' + rows.map(function (r) { return '<div class="at-br" style="--c:' + cor + '"><span class="n">' + esc(r[nome]) + (extra ? extra(r) : '') + '</span><span class="v">' + fmtN(r.qtd) + '</span><span class="t"><u style="width:' + (100 * (num(r.qtd) || 0) / (mx || 1)).toFixed(1) + '%"></u></span></div>'; }).join('') + '</div>';
  };
  var A = frame('A'), M = frame('M'), O = frame('O');
  var abertos = function () {
    if (!O.length) return vazio('Nenhum atendimento em aberto');
    return '<div class="at-op">' + O.map(function (r) { var mn = num(r.minutos) || 0, c = mn >= 4320 ? COR.erro : mn >= 1440 ? COR.alerta : COR.lima;
      return '<div class="at-oi" style="--c:' + c + '"><span class="p">' + esc(r.protocolo || '—') + '</span><span class="at-badge" style="--c:' + c + '">' + fmtH(mn) + '</span><span class="m">' + esc(r.setor || '—') + ' · ' + esc(r.canal || '—') + ' · ' + (r.status === 'EA' ? esc(r.atendente || 'em atendimento') : 'aguardando na fila') + '</span></div>'; }).join('') + '</div>';
  };

  desenhar = function () {
    var chips = '<div class="at-grp"><span class="at-bl">PERÍODO</span>' + PER.map(function (p) { return '<button class="at-f' + (rFrom === p[1] && rTo === p[2] ? ' at-on' : '') + '" data-from="' + p[1] + '" data-to="' + p[2] + '">' + p[0] + '</button>'; }).join('') + '</div>' +
      '<div class="at-grp"><span class="at-bl">SETOR</span><button class="at-f' + (setorSel === '$__all' ? ' at-on' : '') + '" data-setor="$__all">Todos</button>' +
      setores.map(function (s) { return '<button class="at-f' + (setorSel === s ? ' at-on' : '') + '" data-setor="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>';
    montar(cabecalho(S.sync_min) + '<div class="at-bar">' + chips + '<div class="at-per">' + perTxt + '</div></div>' +
      '<div class="at-kpis">' + kpis + '</div>' +
      '<div class="at-row at-r1">' + box('dia', 'Atendimentos por dia', 'empilhado por canal · horário de Fortaleza', barras()) + box('canal', 'Participação por canal', '', rosca()) + '</div>' +
      '<div class="at-row at-r2">' + box('setor', 'Indicadores por setor', 'TMA e mediana: só finalizados', tabelaSetor()) + box('heat', 'Quando o cliente procura', 'dia da semana × hora', calor()) + '</div>' +
      '<div class="at-row at-r3">' +
        box('equipe', 'Equipe · finalizados', 'top 8 · sem o bot', listaQtd(A, 'atendente', COR.lima, function (r) { return '<small>TMA ' + fmtH(r.tma) + '</small>'; })) +
        box('motivo', 'Motivos mais frequentes', 'top 8', listaQtd(M, 'motivo', COR.azul)) +
        box('fila', 'Em aberto há mais tempo', 'agora · mais antigos primeiro', abertos()) + '</div>' +
      rodape('<b>TMA</b> = tempo médio da abertura ao encerramento dos atendimentos humanos (o bot não entra). ' +
        '<b>TME</b> = tempo de espera de quem está na fila agora, contado desde a abertura do atendimento. ' +
        '<b>CSAT</b> = % de notas 4 e 5. Fora do horário = fora de seg–sex 8h–18h e sáb 8h–12h. Fonte: Opa Suite → n8n (5 min) → Postgres.'));
  };
  desenhar();
