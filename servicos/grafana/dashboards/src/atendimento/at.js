(function atApp(context){
  var el = context.element; var root = el.querySelector('#at-root');
  if (!root) { el.innerHTML = '<div id="at-root"></div>'; root = el.querySelector('#at-root'); }
  var W = window; if (W.__at && W.__at.timers) W.__at.timers.forEach(clearInterval);
  var st = W.__at = W.__at || {}; st.timers = [];
  var G = context.grafana || {};
  var LOGO = '__LOGO__';
  var BOT = 'Agentes Virtuais';
  var COR = {lima:'#94C800', verde:'#A9DB1E', azul:'#18A8E4', azul2:'#5CC6F2', alerta:'#F0B05A', erro:'#FF8A7A', cinza:'#6F8574'};
  var CANAL = {'Whatsapp':'#94C800', 'Web Chat':'#18A8E4', 'Instagram':'#F0B05A', 'Messenger':'#5CC6F2', 'Telegram':'#7EB8DA', 'Telefonia':'#C7D96E'};
  var corCanal = function (c) { return CANAL[c] || COR.cinza; };

  /* ---------------- dados (uma query por refId no próprio painel) ---------------- */
  var series = (context.panelData && context.panelData.series) || [];
  var vals = function (f) { var v = f.values; if (!v) return []; if (Array.isArray(v)) return v; if (v.toArray) return v.toArray(); var o = []; for (var i = 0; i < v.length; i++) o.push(v.get ? v.get(i) : v[i]); return o; };
  var frame = function (ref) {
    var fr = null; for (var i = 0; i < series.length; i++) if (series[i].refId === ref) { fr = series[i]; break; }
    if (!fr) return [];
    var cols = fr.fields.map(function (f) { return {n: f.name, v: vals(f)}; });
    var n = cols.length ? cols[0].v.length : 0, rows = [];
    for (var r = 0; r < n; r++) { var o = {}; cols.forEach(function (c) { o[c.n] = c.v[r]; }); rows.push(o); }
    return rows;
  };

  /* ---------------- formatação ---------------- */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  var num = function (v) { return (v == null || v === '' || isNaN(+v)) ? null : +v; };
  var fmtN = function (v) { v = num(v); return v == null ? '—' : Math.round(v).toLocaleString('pt-BR'); };
  var fmtP = function (v, d) { v = num(v); d = d == null ? 1 : d; return v == null ? '—' : v.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d}) + '%'; };
  var dois = function (n) { return (n < 10 ? '0' : '') + n; };
  // minutos -> "2h 04m" (até 48h) ou "3d 05h"
  var hm = function (min) { min = num(min); if (min == null) return null; var t = Math.round(min);
    if (t >= 2880) return [Math.floor(t / 1440), 'd', dois(Math.floor((t % 1440) / 60)), 'h'];
    return [Math.floor(t / 60), 'h', dois(t % 60), 'm']; };
  var fmtH = function (min) { var p = hm(min); return p ? p[0] + p[1] + ' ' + p[2] + p[3] : '—'; };
  var fmtHh = function (min) { var p = hm(min); return p ? p[0] + '<i>' + p[1] + '</i>' + p[2] + '<i>' + p[3] + '</i>' : '—'; };
  var dmy = function (d) { return dois(d.getDate()) + '/' + dois(d.getMonth() + 1); };

  /* ---------------- ícones (marca d'água dos cards, mesmo traço dos demais painéis) ---------------- */
  var IC = {
    chat: '<path d="M4 4.5h16v11.5H10l-5 4v-4H4z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="12.5" x2="13" y2="12.5"/>',
    bot: '<rect x="4.5" y="8" width="15" height="11.5" rx="3"/><line x1="12" y1="4.5" x2="12" y2="8"/><circle cx="12" cy="3.6" r="1.1"/><circle cx="9.3" cy="13.3" r="1.3"/><circle cx="14.7" cy="13.3" r="1.3"/><line x1="2.5" y1="12" x2="2.5" y2="15.5"/><line x1="21.5" y1="12" x2="21.5" y2="15.5"/>',
    tma: '<circle cx="12" cy="13.5" r="8"/><line x1="12" y1="13.5" x2="12" y2="9"/><line x1="12" y1="13.5" x2="15" y2="15.5"/><line x1="9.5" y1="2.5" x2="14.5" y2="2.5"/><line x1="19" y1="6" x2="20.5" y2="4.5"/>',
    tme: '<line x1="5" y1="2.5" x2="19" y2="2.5"/><line x1="5" y1="21.5" x2="19" y2="21.5"/><path d="M7 2.5c0 5 10 5.5 10 9.5s-10 4.5-10 9.5M17 2.5c0 5-10 5.5-10 9.5s10 4.5 10 9.5"/>',
    star: '<polygon points="12,2.8 14.8,8.9 21.3,9.6 16.4,14 17.8,20.5 12,17.2 6.2,20.5 7.6,14 2.7,9.6 9.2,8.9"/>',
    fila: '<path d="M3 13.5l3-8.5h12l3 8.5V20H3z"/><path d="M3 13.5h5.2l1.6 2.6h4.4l1.6-2.6H21"/>',
    dia: '<rect x="3" y="12" width="3.5" height="9"/><rect x="8.5" y="7" width="3.5" height="14"/><rect x="14" y="10" width="3.5" height="11"/><rect x="19.5" y="4" width="3" height="17"/>',
    canal: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>',
    setor: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="9" x2="9" y2="20"/>',
    heat: '<rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5"/><rect x="17" y="3" width="4" height="5"/><rect x="3" y="10" width="5" height="5"/><rect x="10" y="10" width="5" height="5"/><rect x="3" y="17" width="5" height="4"/>',
    equipe: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.3c2.6.2 4.4 1.9 5 4.7"/>',
    motivo: '<path d="M4 4h12l4 4v12H4z"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/><line x1="8" y1="18" x2="12" y2="18"/>'
  };
  var svgIc = function (k, cor, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="' + (cor || COR.lima) + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || '') + '</svg>'; };
  var HDR = '<svg class="at-hdrart" viewBox="0 0 800 120" preserveAspectRatio="none"><defs><linearGradient id="atG" x1="0" x2="1"><stop offset="0" stop-color="#94C800" stop-opacity="0"/><stop offset=".55" stop-color="#94C800" stop-opacity=".55"/><stop offset="1" stop-color="#18A8E4" stop-opacity=".15"/></linearGradient></defs>' +
    [0,1,2,3,4,5,6,7,8,9].map(function (i) { return '<path d="M0 ' + (96 - i * 3) + ' C 220 ' + (120 - i * 9) + ', 420 ' + (10 + i * 7) + ', 800 ' + (30 + i * 5) + '" stroke="url(#atG)" stroke-width="' + (i % 3 === 0 ? 1.6 : 0.8) + '" fill="none"/>'; }).join('') + '</svg>';

  var kpi = function (ic, titulo, valor, cor, sub) {
    return '<div class="at-kpi" style="--k:' + cor + '">' + svgIc(ic, cor, 'at-wm') + '<div class="at-kt">' + titulo + '</div>' +
      '<div class="at-kv" style="color:' + cor + '">' + valor + '</div><div class="at-ks">' + sub + '</div></div>';
  };
  var box = function (ic, titulo, extra, corpo, cls) {
    return '<div class="at-box ' + (cls || '') + '"><div class="at-bh">' + svgIc(ic, '#A6B8A9') + titulo + (extra ? '<small>' + extra + '</small>' : '') + '</div>' + corpo + '</div>';
  };
  var vazio = function (t) { return '<div class="at-vazio">' + (t || 'Sem dados no período selecionado') + '</div>'; };
  // variação vs período anterior. modo: 'bom-subir' | 'bom-descer' | 'neutro'; pp = diferença em pontos percentuais
  var comparavel = true; // definido depois de ler o histórico disponível
  var delta = function (cur, prev, modo, pp) {
    if (!comparavel) return '<span class="at-dn">sem histórico do período anterior</span>';
    cur = num(cur); prev = num(prev);
    if (cur == null || prev == null || (!pp && prev === 0)) return '<span class="at-dn">sem base no período anterior</span>';
    var d = pp ? cur - prev : (cur - prev) / prev * 100;
    if (Math.abs(d) < 0.05) return '<span class="at-dn">igual ao período anterior</span>';
    var up = d > 0, cor = modo === 'neutro' ? COR.azul2 : ((modo === 'bom-descer' ? !up : up) ? COR.lima : COR.erro);
    return '<span class="at-d" style="color:' + cor + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(d).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + (pp ? ' p.p.' : '%') + '</span> <span class="at-dn">vs anterior</span>';
  };

  /* ---------------- filtros (mudam o período e a variável "setor" do dashboard) ---------------- */
  var LS = G.locationService;
  var q = (LS && LS.getSearchObject) ? LS.getSearchObject() : {};
  var raw = (G.timeRange && G.timeRange.raw) || {};
  var rFrom = String(q.from || raw.from || ''), rTo = String(q.to || raw.to || '');
  var PER = [['Hoje', 'now/d', 'now'], ['7 dias', 'now-7d', 'now'], ['30 dias', 'now-30d', 'now'], ['Este mês', 'now/M', 'now'], ['Mês anterior', 'now-1M/M', 'now-1M/M']];
  var setorSel = q['var-setor']; if (Array.isArray(setorSel)) setorSel = setorSel.length === 1 ? setorSel[0] : '__multi';
  if (!setorSel || setorSel === '$__all' || setorSel === 'All') setorSel = '$__all';
  var setores = frame('L').map(function (r) { return r.setor; }).filter(Boolean);

  /* ---------------- período exibido ---------------- */
  var tf = G.timeRange && G.timeRange.from ? new Date(G.timeRange.from.valueOf()) : null;
  var tt = G.timeRange && G.timeRange.to ? new Date(G.timeRange.to.valueOf()) : null;
  var perTxt = '';
  var S = frame('S')[0] || {}, desde = num(S.desde);
  if (tf && tt) { var pf = new Date(tf.getTime() - (tt - tf));
    // só compara se o banco já tem dados de todo o período anterior (tolerância de 1 dia)
    comparavel = desde != null && desde <= pf.getTime() + 864e5;
    perTxt = '<b>' + dmy(tf) + ' → ' + dmy(tt) + '</b> · ' + (comparavel ? 'comparado com ' + dmy(pf) + ' → ' + dmy(tf)
      : 'sem comparação: histórico desde ' + (desde ? dmy(new Date(desde)) : '—')); }

  /* ---------------- KPIs ---------------- */
  var K = frame('K'), ant = K[0] || {}, at = K[1] || {};
  var pct = function (r, a, b) { return num(r[b]) ? 100 * num(r[a]) / num(r[b]) : null; };
  var syncMin = num(S.sync_min);
  var syncCor = syncMin == null ? COR.erro : syncMin <= 10 ? COR.lima : syncMin <= 30 ? COR.alerta : COR.erro;
  var syncTxt = syncMin == null ? 'Sem sincronização' : 'Sincronizado há ' + (syncMin < 1 ? 'menos de 1 min' : Math.round(syncMin) + ' min');

  var kpis = [
    kpi('chat', 'Atendimentos', fmtN(at.qtd), COR.lima,
      delta(at.qtd, ant.qtd, 'neutro') + '<br><b>' + fmtP(pct(at, 'fora', 'qtd'), 0) + '</b> fora do horário comercial'),
    kpi('bot', 'Resolvidos pelo bot', fmtP(pct(at, 'bot', 'fin')), COR.azul,
      delta(pct(at, 'bot', 'fin'), pct(ant, 'bot', 'fin'), 'bom-subir', true) + '<br>dos finalizados (todos os setores)'),
    kpi('tma', 'TMA · tempo médio', fmtHh(at.tma), COR.verde,
      delta(at.tma, ant.tma, 'bom-descer') + '<br>mediana <b>' + fmtH(at.tmd) + '</b> · abertura → encerramento'),
    kpi('tme', 'TME · espera na fila', fmtHh(S.espera_media), COR.alerta,
      (num(S.fila) ? '<b>' + fmtN(S.fila) + '</b> aguardando agora · maior espera <b>' + fmtH(S.espera_max) + '</b>' : 'ninguém aguardando agora') +
      '<br><span class="at-dn">situação atual (não depende do período)</span>'),
    kpi('star', 'Satisfação · CSAT', fmtP(pct(at, 'boas', 'aval')), '#E9C46A',
      delta(pct(at, 'boas', 'aval'), pct(ant, 'boas', 'aval'), 'bom-subir', true) + '<br>nota média <b>' + (num(at.nota) == null ? '—' : num(at.nota).toLocaleString('pt-BR', {maximumFractionDigits: 2})) + '</b> · ' + fmtN(at.aval) + ' avaliações'),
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
  var tabela = function () {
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
  var lista = function (rows, nome, cor, extra) {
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

  /* ---------------- montagem ---------------- */
  var chips = '<div class="at-grp"><span class="at-bl">PERÍODO</span>' + PER.map(function (p) { return '<button class="at-f' + (rFrom === p[1] && rTo === p[2] ? ' at-on' : '') + '" data-from="' + p[1] + '" data-to="' + p[2] + '">' + p[0] + '</button>'; }).join('') + '</div>' +
    '<div class="at-grp"><span class="at-bl">SETOR</span><button class="at-f' + (setorSel === '$__all' ? ' at-on' : '') + '" data-setor="$__all">Todos</button>' +
    setores.map(function (s) { return '<button class="at-f' + (setorSel === s ? ' at-on' : '') + '" data-setor="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>';
  var agora = new Date();
  root.innerHTML =
    '<div class="at"><div class="at-hdr">' + HDR + '<img src="' + LOGO + '" alt="Conecta Fibra" onerror="this.style.display=\'none\'"><div class="at-sep"></div>' +
    '<div class="at-hd"><div class="at-tit">ATENDIMENTO AO CLIENTE</div><div class="at-sub">Opa Suite · quanto o cliente procura, quanto tempo leva e <span>o que ele achou</span></div></div>' +
    '<div class="at-sync"><i class="at-dot" style="--c:' + syncCor + '"></i>' + syncTxt + '</div>' +
    '<div class="at-clock"><b id="at-hora">' + agora.toLocaleTimeString('pt-BR') + '</b><span>' + agora.toLocaleDateString('pt-BR', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'}) + '</span></div></div>' +
    '<div class="at-bar">' + chips + '<div class="at-per">' + perTxt + '</div></div>' +
    '<div class="at-kpis">' + kpis + '</div>' +
    '<div class="at-row at-r1">' + box('dia', 'Atendimentos por dia', 'empilhado por canal · horário de Fortaleza', barras()) + box('canal', 'Participação por canal', '', rosca()) + '</div>' +
    '<div class="at-row at-r2">' + box('setor', 'Indicadores por setor', 'TMA e mediana: só finalizados', tabela()) + box('heat', 'Quando o cliente procura', 'dia da semana × hora', calor()) + '</div>' +
    '<div class="at-row at-r3">' +
      box('equipe', 'Equipe · finalizados', 'top 8 · sem o bot', lista(A, 'atendente', COR.lima, function (r) { return '<small>TMA ' + fmtH(r.tma) + '</small>'; })) +
      box('motivo', 'Motivos mais frequentes', 'top 8', lista(M, 'motivo', COR.azul)) +
      box('fila', 'Em aberto há mais tempo', 'agora · mais antigos primeiro', abertos()) + '</div>' +
    '<div class="at-foot"><b>TMA</b> = tempo médio da abertura ao encerramento dos atendimentos humanos (o bot não entra). ' +
    '<b>TME</b> = tempo de espera de quem está na fila agora, contado desde a abertura do atendimento. ' +
    '<b>CSAT</b> = % de notas 4 e 5. Fora do horário = fora de seg–sex 8h–18h e sáb 8h–12h. Fonte: Opa Suite → n8n (5 min) → Postgres.</div></div>';

  /* ---------------- interações ---------------- */
  root.querySelectorAll('[data-from]').forEach(function (b) { b.onclick = function () { if (LS) LS.partial({from: b.getAttribute('data-from'), to: b.getAttribute('data-to')}, true); }; });
  root.querySelectorAll('[data-setor]').forEach(function (b) { b.onclick = function () { if (LS) LS.partial({'var-setor': b.getAttribute('data-setor')}, true); }; });
  var hora = root.querySelector('#at-hora');
  st.timers.push(setInterval(function () { if (hora && hora.isConnected) hora.textContent = new Date().toLocaleTimeString('pt-BR'); }, 1000));
})(context);
