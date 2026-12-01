(function atApp(context){
  var PAGE = {"uid": "noc-atend-turnos", "titulo": "TURNOS E DEMANDA", "sub": "Suporte · quando o cliente chega, quanto espera e <span>se a equipe dá conta</span>", "filtros": ["setor", "atendente", "turno", "motivo", "canal", "status"], "padrao": {"setor": "Suporte"}};
  /* =================== núcleo comum dos painéis de atendimento =================== */
  var el = context.element; var root = el.querySelector('#at-root');
  if (!root) { el.innerHTML = '<div id="at-root"></div>'; root = el.querySelector('#at-root'); }
  var W = window; if (W.__at && W.__at.timers) W.__at.timers.forEach(clearInterval);
  var st = W.__at = W.__at || {}; st.timers = []; st.ui = st.ui || {};
  var G = context.grafana || {}, LS = G.locationService;
  var LOGO = '';
  var BOT = 'Agentes Virtuais';
  var COR = {lima:'#94C800', verde:'#A9DB1E', azul:'#18A8E4', azul2:'#5CC6F2', alerta:'#F0B05A', erro:'#FF8A7A', cinza:'#6F8574', ouro:'#E9C46A', txt:'#EAF3E4', txt2:'#A6B8A9'};
  var TURNO = {T1: {nome: '1º turno', h: '07h–13h', cor: '#A9DB1E', ini: 7, fim: 13}, T2: {nome: '2º turno', h: '13h–19h', cor: '#18A8E4', ini: 13, fim: 19},
               T3: {nome: '3º turno', h: '16h–21h50', cor: '#7EB8DA', ini: 16, fim: 21.833}, Fora: {nome: 'Fora dos turnos', h: '21h50–07h', cor: '#6F8574'},
               Integral: {nome: 'Integral', h: 'escala integral', cor: '#C7D96E'}};
  var CANAL = {'Whatsapp':'#94C800', 'Web Chat':'#18A8E4', 'Instagram':'#F0B05A', 'Messenger':'#5CC6F2', 'Telegram':'#7EB8DA', 'Telefonia':'#C7D96E'};
  var corCanal = function (c) { return CANAL[c] || COR.cinza; };

  /* ---------- dados ---------- */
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
  st.refs = series.map(function (s) { return s.refId; }); st.erros = ((context.panelData && context.panelData.errors) || []).map(function (e) { return (e.refId || '') + ': ' + (e.message || ''); });
  var erroQuery = (context.panelData && context.panelData.errors && context.panelData.errors[0]) || (context.panelData && context.panelData.error) || null;

  /* ---------- formatação ---------- */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
  var num = function (v) { return (v == null || v === '' || isNaN(+v)) ? null : +v; };
  var fmtN = function (v, d) { v = num(v); return v == null ? '—' : v.toLocaleString('pt-BR', {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0}); };
  var fmtP = function (v, d) { v = num(v); d = d == null ? 1 : d; return v == null ? '—' : v.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d}) + '%'; };
  var pct = function (a, b) { a = num(a); b = num(b); return (a == null || !b) ? null : 100 * a / b; };
  var dois = function (n) { return (n < 10 ? '0' : '') + n; };
  var hm = function (min) { min = num(min); if (min == null) return null; var t = Math.round(min);
    if (t >= 2880) return [Math.floor(t / 1440), 'd', dois(Math.floor((t % 1440) / 60)), 'h'];
    return [Math.floor(t / 60), 'h', dois(t % 60), 'm']; };
  var fmtH = function (min) { var p = hm(min); return p ? p[0] + p[1] + ' ' + p[2] + p[3] : '—'; };
  var fmtHh = function (min) { var p = hm(min); return p ? p[0] + '<i>' + p[1] + '</i>' + p[2] + '<i>' + p[3] + '</i>' : '—'; };
  // tempos curtos (TME/TMR): "45s", "12m", "1h 05m"
  var fmtCurto = function (min) { min = num(min); if (min == null) return '—'; if (min < 1) return Math.round(min * 60) + 's'; if (min < 60) return Math.round(min) + 'm'; return fmtH(min); };
  var fmtCurtoH = function (min) { min = num(min); if (min == null) return '—'; if (min < 1) return Math.round(min * 60) + '<i>s</i>'; if (min < 60) return Math.round(min) + '<i>m</i>'; return fmtHh(min); };
  var dmy = function (d) { return dois(d.getDate()) + '/' + dois(d.getMonth() + 1); };

  /* ---------- ícones (mesmo traço dos painéis do NOC) ---------- */
  var IC = {
    chat: '<path d="M4 4.5h16v11.5H10l-5 4v-4H4z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="12.5" x2="13" y2="12.5"/>',
    bot: '<rect x="4.5" y="8" width="15" height="11.5" rx="3"/><line x1="12" y1="4.5" x2="12" y2="8"/><circle cx="12" cy="3.6" r="1.1"/><circle cx="9.3" cy="13.3" r="1.3"/><circle cx="14.7" cy="13.3" r="1.3"/>',
    tma: '<circle cx="12" cy="13.5" r="8"/><line x1="12" y1="13.5" x2="12" y2="9"/><line x1="12" y1="13.5" x2="15" y2="15.5"/><line x1="9.5" y1="2.5" x2="14.5" y2="2.5"/><line x1="19" y1="6" x2="20.5" y2="4.5"/>',
    tme: '<line x1="5" y1="2.5" x2="19" y2="2.5"/><line x1="5" y1="21.5" x2="19" y2="21.5"/><path d="M7 2.5c0 5 10 5.5 10 9.5s-10 4.5-10 9.5M17 2.5c0 5-10 5.5-10 9.5s10 4.5 10 9.5"/>',
    star: '<polygon points="12,2.8 14.8,8.9 21.3,9.6 16.4,14 17.8,20.5 12,17.2 6.2,20.5 7.6,14 2.7,9.6 9.2,8.9"/>',
    fila: '<path d="M3 13.5l3-8.5h12l3 8.5V20H3z"/><path d="M3 13.5h5.2l1.6 2.6h4.4l1.6-2.6H21"/>',
    dia: '<rect x="3" y="12" width="3.5" height="9"/><rect x="8.5" y="7" width="3.5" height="14"/><rect x="14" y="10" width="3.5" height="11"/><rect x="19.5" y="4" width="3" height="17"/>',
    canal: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>',
    setor: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="9" x2="9" y2="20"/>',
    heat: '<rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5"/><rect x="17" y="3" width="4" height="5"/><rect x="3" y="10" width="5" height="5"/><rect x="10" y="10" width="5" height="5"/><rect x="3" y="17" width="5" height="4"/>',
    equipe: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.3c2.6.2 4.4 1.9 5 4.7"/>',
    motivo: '<path d="M4 4h12l4 4v12H4z"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="16" y2="14"/><line x1="8" y1="18" x2="12" y2="18"/>',
    pico: '<polyline points="2,19 7,13 11,16 16,6 22,11"/><circle cx="16" cy="6" r="1.6"/>',
    os: '<path d="M14.5 6.5l3-3 3 3-3 3"/><path d="M17.5 6.5L8 16"/><path d="M5 21l-2-2 4-1 1 4z"/><path d="M3.5 3.5h7v7"/>',
    casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M9.5 20v-5.5h5V20"/>',
    volta: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><polyline points="3,3 4,8 9,7"/>',
    pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.5 4-7 8-7s7.2 2.5 8 7"/>',
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    alerta: '<path d="M12 3l9.5 17h-19z"/><line x1="12" y1="10" x2="12" y2="14"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    seta: '<polyline points="5,12 12,5 19,12"/><line x1="12" y1="5" x2="12" y2="20"/>',
    turno: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/><path d="M3.5 12h2M18.5 12h2"/>',
    lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/>'
  };
  var svgIc = function (k, cor, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="' + (cor || COR.lima) + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || '') + '</svg>'; };
  var HDR = '<svg class="at-hdrart" viewBox="0 0 800 120" preserveAspectRatio="none"><defs><linearGradient id="atG" x1="0" x2="1"><stop offset="0" stop-color="#94C800" stop-opacity="0"/><stop offset=".55" stop-color="#94C800" stop-opacity=".55"/><stop offset="1" stop-color="#18A8E4" stop-opacity=".15"/></linearGradient></defs>' +
    [0,1,2,3,4,5,6,7,8,9].map(function (i) { return '<path d="M0 ' + (96 - i * 3) + ' C 220 ' + (120 - i * 9) + ', 420 ' + (10 + i * 7) + ', 800 ' + (30 + i * 5) + '" stroke="url(#atG)" stroke-width="' + (i % 3 === 0 ? 1.6 : 0.8) + '" fill="none"/>'; }).join('') + '</svg>';

  /* ---------- blocos ---------- */
  var kpi = function (ic, titulo, valor, cor, sub) {
    return '<div class="at-kpi" style="--k:' + cor + '">' + svgIc(ic, cor, 'at-wm') + '<div class="at-kt">' + titulo + '</div>' +
      '<div class="at-kv" style="color:' + cor + '">' + valor + '</div><div class="at-ks">' + sub + '</div></div>';
  };
  var box = function (ic, titulo, extra, corpo, cls) {
    return '<div class="at-box ' + (cls || '') + '"><div class="at-bh">' + svgIc(ic, '#A6B8A9') + titulo + (extra ? '<small>' + extra + '</small>' : '') + '</div>' + corpo + '</div>';
  };
  var vazio = function (t) { return '<div class="at-vazio">' + (t || 'Sem dados no período selecionado') + '</div>'; };
  var aviso = function (t) { return '<div class="at-aviso">' + svgIc('alerta', COR.alerta) + '<div>' + t + '</div></div>'; };
  var badge = function (txt, cor) { return '<span class="at-badge" style="--c:' + cor + '">' + txt + '</span>'; };
  // variação: modo 'bom-subir' | 'bom-descer' | 'neutro'; pp = pontos percentuais
  var comparavel = true;
  var delta = function (cur, prev, modo, pp) {
    if (!comparavel) return '<span class="at-dn">sem histórico do período anterior</span>';
    cur = num(cur); prev = num(prev);
    if (cur == null || prev == null || (!pp && prev === 0)) return '<span class="at-dn">sem base no período anterior</span>';
    var d = pp ? cur - prev : (cur - prev) / prev * 100;
    if (Math.abs(d) < 0.05) return '<span class="at-dn">igual ao período anterior</span>';
    var up = d > 0, cor = modo === 'neutro' ? COR.azul2 : ((modo === 'bom-descer' ? !up : up) ? COR.lima : COR.erro);
    return '<span class="at-d" style="color:' + cor + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(d).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + (pp ? ' p.p.' : '%') + '</span> <span class="at-dn">vs anterior</span>';
  };
  // comparação com a média do setor (para o painel individual)
  var vsMedia = function (v, media, modo, fmt) {
    v = num(v); media = num(media); if (v == null || media == null) return '<span class="at-dn">setor: ' + (media == null ? '—' : fmt(media)) + '</span>';
    var bom = modo === 'bom-descer' ? v <= media : v >= media;
    return '<span class="at-d" style="color:' + (bom ? COR.lima : COR.erro) + '">' + (bom ? '●' : '●') + '</span> <span class="at-dn">setor: ' + fmt(media) + '</span>';
  };

  /* ---------- gráfico combinado: barras (eixo esquerdo) + linhas (eixo direito) ---------- */
  var nice = function (mx, partes) { partes = partes || 4; if (!(mx > 0)) return {top: 1, passo: 1};
    var p = Math.pow(10, Math.floor(Math.log10(mx / partes))), s = [1, 2, 2.5, 5, 10].map(function (m) { return m * p; }).filter(function (x) { return mx / x <= partes + 0.5; })[0] || p * 10;
    return {top: Math.ceil(mx / s) * s, passo: s}; };
  var combo = function (o) {
    var n = o.cats.length; if (!n) return vazio();
    var Wd = 1000, H = o.altura || 280, L = 48, R = o.r != null ? o.r : (o.lines && o.lines.length ? 52 : 12), T = o.bands ? 30 : 16, B = 28;
    var bars = o.bars || [], lines = o.lines || [];
    var somas = o.cats.map(function (c, i) { return bars.reduce(function (s, b) { return o.stack ? s + (num(b.values[i]) || 0) : Math.max(s, num(b.values[i]) || 0); }, 0); });
    var e1 = nice(Math.max.apply(null, somas.concat([0])));
    var lmax = Math.max.apply(null, lines.reduce(function (a, l) { return a.concat(l.values.map(function (v) { return num(v) || 0; })); }, [0]));
    var e2 = o.y2Max ? {top: o.y2Max, passo: o.y2Max / 4} : nice(lmax);
    var bw = (Wd - L - R) / n, sy = function (v) { return T + (H - T - B) * (1 - v / e1.top); }, sy2 = function (v) { return T + (H - T - B) * (1 - v / e2.top); };
    var cx = function (i) { return L + (i + 0.5) * bw; }, g = '';
    (o.bands || []).forEach(function (b, k) {
      var x0 = L + b.de * bw, x1 = L + b.ate * bw, y = 4 + (k % 2) * 0;
      g += '<rect x="' + x0.toFixed(1) + '" y="' + T + '" width="' + (x1 - x0).toFixed(1) + '" height="' + (H - T - B) + '" fill="' + b.cor + '" opacity=".05"/>' +
        '<rect x="' + (x0 + 1).toFixed(1) + '" y="' + (b.linha ? 15 : 3) + '" width="' + (x1 - x0 - 2).toFixed(1) + '" height="10" rx="3" fill="' + b.cor + '" opacity=".85"/>' +
        '<text class="at-band" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (b.linha ? 23.5 : 11.5) + '" text-anchor="middle" fill="#0F1A12">' + esc(b.label) + '</text>';
    });
    for (var v = 0; v <= e1.top + 1e-9; v += e1.passo) g += '<line class="at-grid" x1="' + L + '" x2="' + (Wd - R) + '" y1="' + sy(v).toFixed(1) + '" y2="' + sy(v).toFixed(1) + '"/><text class="at-ax" x="' + (L - 8) + '" y="' + (sy(v) + 4).toFixed(1) + '" text-anchor="end">' + (o.yFmt ? o.yFmt(v) : Math.round(v).toLocaleString('pt-BR')) + '</text>';
    if (lines.length) for (var v2 = 0; v2 <= e2.top + 1e-9; v2 += e2.passo) g += '<text class="at-ax" x="' + (Wd - R + 8) + '" y="' + (sy2(v2) + 4).toFixed(1) + '" style="fill:' + (lines[0].cor) + '">' + (o.y2Fmt ? o.y2Fmt(v2) : Math.round(v2)) + '</text>';
    var cada = Math.ceil(n / (o.maxLabels || 24));
    o.cats.forEach(function (c, i) {
      var w = Math.max(bw * (bars.length > 1 && !o.stack ? 0.8 / bars.length : 0.66), 1.5), base = 0, tip = o.tip ? o.tip(i) : c;
      bars.forEach(function (b, k) {
        var val = num(b.values[i]) || 0, x = o.stack || bars.length === 1 ? cx(i) - w / 2 : cx(i) - (w * bars.length) / 2 + k * w;
        var y1 = o.stack ? sy(base + val) : sy(val), y0 = o.stack ? sy(base) : sy(0);
        if (val > 0) g += '<rect x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(y0 - y1, 0.5).toFixed(1) + '" fill="' + b.cor + '" rx="3"' + (b.op ? ' opacity="' + b.op + '"' : '') + '><title>' + esc(tip) + '</title></rect>';
        if (o.stack) base += val;
      });
      if (o.barLabels && somas[i] > 0) g += '<text class="at-ax" x="' + cx(i).toFixed(1) + '" y="' + (sy(somas[i]) - 5).toFixed(1) + '" text-anchor="middle" style="fill:#C9D6CB">' + o.barLabels(i) + '</text>';
      if (i % cada === 0) g += '<text class="at-ax" x="' + cx(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(c) + '</text>';
      g += '<rect x="' + (L + i * bw).toFixed(1) + '" y="' + T + '" width="' + bw.toFixed(1) + '" height="' + (H - T - B) + '" fill="transparent"><title>' + esc(tip) + '</title></rect>';
    });
    lines.forEach(function (l) {
      var seg = [], segs = [];
      l.values.forEach(function (v, i) { v = num(v); if (v == null) { if (seg.length) segs.push(seg); seg = []; } else seg.push([cx(i), sy2(v), v, i]); });
      if (seg.length) segs.push(seg);
      /* horas sem dado suficiente: liga os trechos com um tracejado fino em vez de quebrar a linha */
      if (l.ponte !== false) for (var k = 1; k < segs.length; k++) { var pa = segs[k - 1][segs[k - 1].length - 1], pb = segs[k][0];
        g += '<line x1="' + pa[0].toFixed(1) + '" y1="' + pa[1].toFixed(1) + '" x2="' + pb[0].toFixed(1) + '" y2="' + pb[1].toFixed(1) + '" stroke="' + l.cor + '" stroke-width="2" stroke-dasharray="3 6" stroke-linecap="round" opacity=".55"/>'; }
      segs.forEach(function (s) { g += '<polyline points="' + s.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" fill="none" stroke="' + l.cor + '" stroke-width="' + (l.dash ? 2 : 3) + '"' + (l.dash ? ' stroke-dasharray="6 5"' : '') + ' stroke-linejoin="round" stroke-linecap="round"/>'; });
      if (!l.dash) segs.forEach(function (s) { s.forEach(function (p) {
        g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4.5" fill="' + l.cor + '" stroke="#16241A" stroke-width="2"><title>' + esc((o.tip ? o.tip(p[3]) : '') ) + '</title></circle>';
        if (l.rotulo !== false && (!l.rotuloSe || l.rotuloSe(p[3]))) g += '<text class="at-lbl" x="' + p[0].toFixed(1) + '" y="' + (p[1] - 10).toFixed(1) + '" text-anchor="middle" fill="' + l.cor + '">' + (l.fmt ? l.fmt(p[2]) : p[2]) + '</text>';
      }); });
    });
    var leg = bars.map(function (b) { return '<span style="--c:' + b.cor + '"><i></i>' + esc(b.nome) + '</span>'; }).concat(lines.map(function (l) { return '<span style="--c:' + l.cor + '"><i style="height:3px;border-radius:2px"></i>' + esc(l.nome) + '</span>'; })).join('');
    return '<svg class="at-svg" viewBox="0 0 ' + Wd + ' ' + H + '">' + g + '</svg>' + (o.semLegenda ? '' : '<div class="at-lg">' + leg + '</div>');
  };

  /* ---------- lista de barras, tabela, mapa de calor ---------- */
  var lista = function (rows, nome, valor, cor, extra, fmtV) {
    if (!rows.length) return vazio();
    var mx = Math.max.apply(null, rows.map(function (r) { return num(r[valor]) || 0; }));
    return '<div class="at-bars">' + rows.map(function (r) { var c = typeof cor === 'function' ? cor(r) : cor;
      return '<div class="at-br" style="--c:' + c + '"><span class="n">' + esc(r[nome]) + (extra ? extra(r) : '') + '</span><span class="v">' + (fmtV ? fmtV(r) : fmtN(r[valor])) + '</span><span class="t"><u style="width:' + (100 * (num(r[valor]) || 0) / (mx || 1)).toFixed(1) + '%"></u></span></div>'; }).join('') + '</div>';
  };
  // cols: [{t:'Título', f: function(row) -> html, l: true (alinhar à esquerda)}]
  var tabela = function (cols, rows, opt) {
    opt = opt || {};
    if (!rows.length) return vazio(opt.vazio);
    var th = cols.map(function (c) { return '<th' + (c.l ? ' style="text-align:left"' : '') + '>' + c.t + '</th>'; }).join('');
    var tr = rows.map(function (r) { return '<tr' + (opt.cls ? ' class="' + opt.cls(r) + '"' : '') + ' style="--c:' + (opt.cor ? opt.cor(r) : COR.lima) + '">' + cols.map(function (c) { return '<td' + (c.l ? ' style="text-align:left"' : '') + '>' + c.f(r) + '</td>'; }).join('') + '</tr>'; }).join('');
    return '<table><thead><tr>' + th + '</tr></thead><tbody>' + tr + (opt.rodape || '') + '</tbody></table>';
  };
  var calorCor = function (v, mx) { return 'rgba(148,200,0,' + (0.06 + 0.9 * (v || 0) / (mx || 1)).toFixed(3) + ')'; };

  /* ---------- filtros (variáveis do dashboard pela URL) ---------- */
  var q = (LS && LS.getSearchObject) ? LS.getSearchObject() : {};
  var raw = (G.timeRange && G.timeRange.raw) || {};
  var rFrom = String(q.from || raw.from || ''), rTo = String(q.to || raw.to || '');
  var PER = [['Hoje', 'now/d', 'now'], ['7 dias', 'now-7d', 'now'], ['30 dias', 'now-30d', 'now'], ['Este mês', 'now/M', 'now'], ['Mês anterior', 'now-1M/M', 'now-1M/M']];
  var valorVar = function (nome) { var v = q['var-' + nome]; if (Array.isArray(v)) v = v[0]; if (v == null || v === '') v = (PAGE.padrao || {})[nome]; if (!v || v === 'All' || v === '$__all') v = '$__all'; return String(v); };
  var listas = {}; frame('F').forEach(function (r) { (listas[r.k] = listas[r.k] || []).push(r.v); });
  listas.turno = ['T1', 'T2', 'T3']; listas.status = ['F', 'EA', 'AG'];
  var ROT = {setor: 'Setor', atendente: 'Atendente', turno: 'Turno', motivo: 'Motivo', canal: 'Canal', status: 'Status'};
  var rotVal = function (nome, v) { if (nome === 'turno') return TURNO[v] ? TURNO[v].nome + ' (' + TURNO[v].h + ')' : v; if (nome === 'status') return {F: 'Finalizado', EA: 'Em atendimento', AG: 'Na fila'}[v] || v; return v; };
  var seletor = function (nome) {
    var atual = valorVar(nome), ops = (listas[nome] || []).slice();
    if (atual !== '$__all' && ops.indexOf(atual) < 0) ops.unshift(atual);
    return '<select class="at-sel' + (atual !== '$__all' ? ' at-ativo' : '') + '" data-var="' + nome + '" title="' + ROT[nome] + '">' +
      '<option value="$__all">' + ROT[nome] + ': todos</option>' + ops.map(function (v) { return '<option value="' + esc(v) + '"' + (v === atual ? ' selected' : '') + '>' + esc(rotVal(nome, v)) + '</option>'; }).join('') + '</select>';
  };
  var barraFiltros = function (extraDir) {
    var fs = PAGE.filtros || [];
    var algum = fs.some(function (f) { return valorVar(f) !== '$__all' && valorVar(f) !== (PAGE.padrao || {})[f]; });
    return '<div class="at-bar"><div class="at-grp"><span class="at-bl">PERÍODO</span>' + PER.map(function (p) { return '<button class="at-f' + (rFrom === p[1] && rTo === p[2] ? ' at-on' : '') + '" data-from="' + p[1] + '" data-to="' + p[2] + '">' + p[0] + '</button>'; }).join('') + '</div>' +
      (fs.length ? '<div class="at-grp"><span class="at-bl">FILTROS</span>' + fs.map(seletor).join('') + (algum ? '<button class="at-limpar" data-limpar="1">limpar</button>' : '') + '</div>' : '') +
      '<div class="at-per">' + (extraDir || '') + '</div></div>';
  };

  /* ---------- período exibido ---------- */
  var tf = G.timeRange && G.timeRange.from ? new Date(G.timeRange.from.valueOf()) : null;
  var tt = G.timeRange && G.timeRange.to ? new Date(G.timeRange.to.valueOf()) : null;
  var periodoTxt = function (desde) {
    if (!tf || !tt) return '';
    var pf = new Date(tf.getTime() - (tt - tf)); desde = num(desde);
    comparavel = desde != null && desde <= pf.getTime() + 864e5;
    return '<b>' + dmy(tf) + ' → ' + dmy(tt) + '</b> · ' + (comparavel ? 'comparado com ' + dmy(pf) + ' → ' + dmy(tf) : 'sem comparação: histórico desde ' + (desde ? dmy(new Date(desde)) : '—'));
  };

  /* ---------- cabeçalho com abas ---------- */
  var ABAS = [['noc-atendimento-opa', 'Visão geral', 'casa'], ['noc-atend-turnos', 'Turnos e demanda', 'turno'], ['noc-atend-resolutividade', 'Resolutividade', 'os'],
              ['noc-atend-individual', 'Desempenho individual', 'pessoa'], ['noc-atend-qualidade', 'Qualidade e gargalos', 'lupa']];
  var cabecalho = function (syncMin) {
    syncMin = num(syncMin);
    var cor = syncMin == null ? COR.erro : syncMin <= 10 ? COR.lima : syncMin <= 30 ? COR.alerta : COR.erro;
    var txt = syncMin == null ? 'Sem sincronização' : 'Sincronizado há ' + (syncMin < 1 ? 'menos de 1 min' : Math.round(syncMin) + ' min');
    var agora = new Date();
    return '<div class="at-hdr">' + HDR + '<img src="' + LOGO + '" alt="Conecta Fibra" onerror="this.style.display=\'none\'"><div class="at-sep"></div>' +
      '<div class="at-hd"><div class="at-tit">' + PAGE.titulo + '</div><div class="at-sub">' + PAGE.sub + '</div></div>' +
      '<div class="at-sync"><i class="at-dot" style="--c:' + cor + '"></i>' + txt + '</div>' +
      '<div class="at-clock"><b id="at-hora">' + agora.toLocaleTimeString('pt-BR') + '</b><span>' + agora.toLocaleDateString('pt-BR', {weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'}) + '</span></div></div>' +
      '<div class="at-tabs">' + ABAS.map(function (a) { return '<button class="at-tab' + (a[0] === PAGE.uid ? ' at-on' : '') + '" data-aba="' + a[0] + '">' + svgIc(a[2], a[0] === PAGE.uid ? COR.lima : '#A6B8A9') + a[1] + '</button>'; }).join('') + '</div>';
  };

  /* ---------- montagem e interações ---------- */
  var montar = function (html) {
    root.innerHTML = '<div class="at">' + html + '</div>';
    var ir = function (params) { if (LS) LS.partial(params, true); };
    root.querySelectorAll('[data-from]').forEach(function (b) { b.onclick = function () { ir({from: b.getAttribute('data-from'), to: b.getAttribute('data-to')}); }; });
    root.querySelectorAll('[data-setor]').forEach(function (b) { b.onclick = function () { ir({'var-setor': b.getAttribute('data-setor')}); }; });
    root.querySelectorAll('select[data-var]').forEach(function (s) { s.onchange = function () { var o = {}; o['var-' + s.getAttribute('data-var')] = s.value; ir(o); }; });
    root.querySelectorAll('[data-pessoa]').forEach(function (b) { b.onclick = function () { ir({'var-atendente': b.getAttribute('data-pessoa')}); }; });
    var lp = root.querySelector('[data-limpar]'); if (lp) lp.onclick = function () { var o = {}; (PAGE.filtros || []).forEach(function (f) { o['var-' + f] = (PAGE.padrao || {})[f] || '$__all'; }); ir(o); };
    root.querySelectorAll('[data-aba]').forEach(function (b) { b.onclick = function () {
      var alvo = b.getAttribute('data-aba'); if (alvo === PAGE.uid) return;
      var p = new URLSearchParams(); if (q.from) p.set('from', q.from); if (q.to) p.set('to', q.to);
      // filtros de atendente/turno/motivo/canal/status seguem entre as abas; o setor só entre as abas do suporte
      ['atendente', 'turno', 'motivo', 'canal', 'status'].concat(alvo === 'noc-atendimento-opa' || PAGE.uid === 'noc-atendimento-opa' ? [] : ['setor']).forEach(function (f) {
        var v = q['var-' + f]; if (Array.isArray(v)) v = v[0]; if (v) p.set('var-' + f, v); });
      var url = '/d/' + alvo + (p.toString() ? '?' + p.toString() : '');
      if (LS && LS.push) LS.push(url); else W.location.href = url;
    }; });
    root.querySelectorAll('[data-ui]').forEach(function (b) { b.onclick = function () { st.ui[b.getAttribute('data-ui')] = b.getAttribute('data-val'); desenhar(); }; });
    var hora = root.querySelector('#at-hora');
    st.timers.push(setInterval(function () { if (hora && hora.isConnected) hora.textContent = new Date().toLocaleTimeString('pt-BR'); }, 1000));
  };
  var rodape = function (t) { return '<div class="at-foot">' + t + (erroQuery ? '<br><b style="color:#FF8A7A">Erro em uma consulta:</b> ' + esc(erroQuery.message || erroQuery) : '') + '</div>'; };
  var desenhar = function () {};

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
})(context);
