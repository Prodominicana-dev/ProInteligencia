/*
 * ProMarket · portal público
 * Datos: window.PMP (datos/promarket_publico.js, generado por codigo_extra/promarket_publico.py).
 * Solicitudes: POST /api/publico/solicitudes · Seguimiento: GET /api/publico/seguimiento
 *
 * Se puede montar dentro de otra aplicación (ProInteligencia): window.PMPortal.iniciar() devuelve
 * una función para desmontarlo. Opciones globales: window.PMP_API (ruta de la API pública),
 * window.PMP_TITULO (sufijo del título de la pestaña).
 */
(function () {
  'use strict';
  window.PMPortal = {iniciar: iniciar};
  if (document.getElementById('sb') && document.getElementById('v-inicio')) iniciar();   // portal independiente

  function iniciar() {
  var ctl = new AbortController(), SIG = {signal: ctl.signal};

  // ── utilidades ─────────────────────────────────────────────────────────
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var f0 = d3.format(',.0f'), f1 = d3.format(',.1f');
  var usd = function (v) {
    if (v == null || isNaN(v)) return '—';
    if (v >= 1) return 'US$ ' + (v >= 100 ? f0(v) : f1(v)) + ' M';
    if (v > 0) return 'US$ ' + f0(Math.max(1, v * 1000)) + ' mil';
    return 'US$ 0';
  };
  var pc = function (v, dec) { return v == null || isNaN(v) ? '—' : d3.format('.' + (dec == null ? 1 : dec) + '%')(v).replace('-', '−'); };
  var pp = function (v) { return v == null || isNaN(v) ? '—' : (v > 0 ? '+' : '') + f1(v * 100).replace('-', '−') + ' pp'; };
  var fecha = function (s) { if (!s) return ''; var d = new Date(s); return isNaN(d) ? s : d.toLocaleDateString('es-DO', {day: 'numeric', month: 'long', year: 'numeric'}); };
  var API = window.PMP_API || ((window.PMP_API_BASE || '') + '/api/publico');
  var SUFIJO = window.PMP_TITULO || ' · ProMarket · ProDominicana';
  var guardarLS = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
  var leerLS = function (k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } };

  // ── datos ──────────────────────────────────────────────────────────────
  var D = window.PMP || {productos: []};
  var GEO = window.PM_GEO || {};
  var SECTORES = [
    [1, 5, 'Animales vivos y sus productos'], [6, 14, 'Productos vegetales'], [15, 15, 'Grasas y aceites'], [16, 24, 'Alimentos, bebidas y tabaco'],
    [25, 27, 'Minerales'], [28, 38, 'Químicos'], [39, 40, 'Plásticos y caucho'], [41, 43, 'Cueros'],
    [44, 46, 'Madera'], [47, 49, 'Papel y cartón'], [50, 63, 'Textiles y confección'], [64, 67, 'Calzado'],
    [68, 70, 'Cerámica y vidrio'], [71, 71, 'Joyería y metales preciosos'], [72, 83, 'Metales'],
    [84, 85, 'Maquinaria y equipos eléctricos'], [86, 89, 'Transporte'], [90, 92, 'Instrumentos médicos y de precisión'],
    [93, 93, 'Armas'], [94, 96, 'Manufacturas diversas'], [97, 99, 'Otros'],
  ];
  var sector = function (cap) { var n = parseInt(cap, 10); for (var i = 0; i < SECTORES.length; i++) if (n >= SECTORES[i][0] && n <= SECTORES[i][1]) return SECTORES[i][2]; return 'Otros'; };

  var P = D.productos.map(function (a) {
    return {
      hs6: a[0], d: a[1], cap: a[2], serie: a[3], crec: a[4], vcr: a[5],
      top: (a[6] || []).map(function (m, i) { return {pos: i + 1, m: m[0], ac: m[1], p: m[2], imp: m[3], cr: m[4], ar: m[5]}; }),
      q: norm(a[0] + ' ' + a[1] + ' ' + ((D.sinonimos || {})[a[0]] || '')),
    };
  });
  // Resto del Arancel de Aduanas (DGA): productos que no están en la base de ProMarket
  (D.catalogo || []).forEach(function (c) {
    var partida = (D.partidas || [])[c[2]] || '';
    P.push({hs6: c[0], d: c[1], partida: partida, cap: c[0].slice(0, 2), cat: true, top: [], serie: null, q: norm(c[0] + ' ' + c[1] + ' ' + partida + ' ' + c[3])});
  });
  var BY = new Map(P.map(function (p) { return [p.hs6, p]; }));
  var CON = P.filter(function (p) { return p.top.length; });
  var MERC = new Map();          // mercado -> {m, ac, items:[{p, t}]}
  CON.forEach(function (p) {
    p.top.forEach(function (t) {
      if (!MERC.has(t.m)) MERC.set(t.m, {m: t.m, ac: t.ac, items: []});
      MERC.get(t.m).items.push({p: p, t: t});
    });
  });
  MERC.forEach(function (v) { v.items.sort(function (a, b) { return b.t.p - a.t.p; }); });
  var MERCADOS_TODOS = Object.keys(GEO).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  var acuerdoTxt = function (ac) { return !ac || ac === 'Sin acuerdo' ? 'Sin acuerdo comercial' : ac; };

  function buscar(q, solo, max) {
    var t = norm(q).trim().split(/\s+/).filter(Boolean);
    var base = solo ? CON : P;
    if (!t.length) return base.slice(0, max || 80);
    var out = [], tope = solo ? (max || 80) : 600;
    for (var i = 0; i < base.length && out.length < tope; i++) {
      var p = base[i];
      if (t.every(function (w) { return /^\d+$/.test(w) ? p.hs6.indexOf(w) === 0 : p.q.indexOf(w) >= 0; })) out.push(p);
    }
    if (!solo) {
      // primero los que tienen mercados, luego los de ProMarket con perfil, luego el resto del Arancel;
      // dentro de cada grupo, primero los que tienen la palabra en el nombre
      var nivel = function (p) { return p.top.length ? 0 : p.cat ? 2 : 1; };
      var enNombre = function (p) { var d = norm(p.hs6 + ' ' + p.d); return t.every(function (w) { return d.indexOf(w) >= 0; }) ? 0 : 1; };
      out.sort(function (a, b) { return nivel(a) - nivel(b) || enNombre(a) - enNombre(b); });
    }
    return out.slice(0, max || 80);
  }

  // ── solicitud en curso (se guarda en el navegador) ─────────────────────
  var SOL = leerLS('pmp_sol', {productos: [], mercados: []});
  if (!Array.isArray(SOL.productos)) SOL = {productos: [], mercados: []};
  function solGuardar() {
    guardarLS('pmp_sol', SOL);
    var n = SOL.productos.length;
    $$('[data-n]').forEach(function (b) { b.textContent = n; b.hidden = !n; });
  }
  var enSol = function (hs6) { return SOL.productos.indexOf(hs6) >= 0; };
  var mercEnSol = function (m) { return SOL.mercados.indexOf(m) >= 0; };
  function alternarProducto(hs6) { if (enSol(hs6)) SOL.productos = SOL.productos.filter(function (x) { return x !== hs6; }); else if (SOL.productos.length < 20) SOL.productos.push(hs6); solGuardar(); }
  function alternarMercado(m) { if (mercEnSol(m)) SOL.mercados = SOL.mercados.filter(function (x) { return x !== m; }); else if (SOL.mercados.length < 20) SOL.mercados.push(m); solGuardar(); }

  // ── autocompletar ──────────────────────────────────────────────────────
  function autocompletar(input, ul, alElegir, opciones) {
    opciones = opciones || {};
    var items = [], sel = -1;
    function pintar() {
      var q = input.value.trim();
      if (!q) { ul.hidden = true; return; }
      items = buscar(q, false, 12);
      ul.innerHTML = items.length ? items.map(function (p, i) {
        return '<li role="option" data-i="' + i + '"' + (i === sel ? ' aria-selected="true"' : '') + '><span class="cod">' + p.hs6 + '</span><span class="d">' + esc(p.d) + '</span>' + (p.top.length ? '<span class="t5">5 mercados</span>' : p.cat ? '<span class="t5 sol">a solicitud</span>' : '') + '</li>';
      }).join('') : '<li class="vacio">No encontramos ese producto. ' + (opciones.vacio || 'Prueba con otra palabra o con el código arancelario.') + '</li>';
      ul.hidden = false;
    }
    input.addEventListener('input', function () { sel = -1; pintar(); });
    input.addEventListener('focus', pintar);
    input.addEventListener('keydown', function (e) {
      if (ul.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); pintar(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
      else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); elegir(items[sel]); }
      else if (e.key === 'Escape') { ul.hidden = true; }
    });
    ul.addEventListener('mousedown', function (e) { var li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); elegir(items[+li.dataset.i]); } });
    document.addEventListener('click', function (e) { if (!ul.contains(e.target) && e.target !== input) ul.hidden = true; }, SIG);
    function elegir(p) { ul.hidden = true; sel = -1; alElegir(p); }
    return {primero: function () { return items[0] || buscar(input.value, false, 1)[0]; }};
  }

  // ── tooltip ────────────────────────────────────────────────────────────
  var tip = $('#tip');
  function tipVer(e, html) { tip.innerHTML = html; tip.hidden = false; tipMover(e); }
  function tipMover(e) { var x = e.clientX + 14, y = e.clientY + 14, w = tip.offsetWidth, h = tip.offsetHeight; if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
  function tipOcultar() { tip.hidden = true; }

  // ── navegación ─────────────────────────────────────────────────────────
  var VISTAS = ['inicio', 'productos', 'mapa', 'solicitud', 'enviada', 'seguimiento', 'como'];
  var ruta = function () {
    var h = (location.hash || '#/inicio').replace(/^#\/?/, '').split('/');
    return {vista: VISTAS.indexOf(h[0]) >= 0 ? h[0] : 'inicio', arg: h[1] ? decodeURIComponent(h[1]) : ''};
  };
  var sb = $('#sb'), velo = $('#velo'), movil = matchMedia('(max-width: 900px)');
  function menu(abrir) {
    if (!sb) return;
    sb.classList.toggle('abierta', abrir);
    velo.hidden = !(abrir && movil.matches);
    if (!movil.matches) guardarLS('pmp_sb', abrir);
  }
  if (sb) {
    $('#tb-menu').addEventListener('click', function () { menu(!sb.classList.contains('abierta')); });
    velo.addEventListener('click', function () { menu(false); });
    if (!movil.matches && leerLS('pmp_sb', false)) menu(true);
  }
  // contenedor con barra de desplazamiento (en ProInteligencia es el panel principal, no la ventana)
  var desplazador = function () { var m = $('#main'); if (m) return m; var el = $('#v-inicio'); while (el && el !== document.body) { var o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el; el = el.parentElement; } return document.scrollingElement; };

  var vistaPrevia = '';
  function render() {
    tipOcultar();
    var r = ruta();
    VISTAS.forEach(function (v) { $('#v-' + v).hidden = v !== r.vista; });
    $$('.sb-nav a, .pm-subnav a').forEach(function (a) { if (a.dataset.v === r.vista) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (movil.matches) menu(false);
    if (vistaPrevia !== r.vista && vistaPrevia) desplazador().scrollTop = 0;
    vistaPrevia = r.vista;
    if (r.vista === 'inicio') renderInicio();
    if (r.vista === 'productos') renderProductos(r.arg);
    if (r.vista === 'mapa') renderMapa(r.arg);
    if (r.vista === 'solicitud') renderSolicitud();
    if (r.vista === 'enviada') { $('#e-folio').textContent = r.arg || ''; $('#e-seg').href = '#/seguimiento/' + encodeURIComponent(r.arg || ''); }
    if (r.vista === 'seguimiento') renderSeguimiento(r.arg);
    document.title = r.vista === 'inicio' ? 'ProMarket' + SUFIJO.replace(' · ProMarket', '') : {productos: 'Mercados por producto', mapa: 'Mapa de oportunidades', solicitud: 'Solicitar estrategia', enviada: 'Solicitud recibida', seguimiento: 'Seguimiento', como: 'Cómo funciona'}[r.vista] + SUFIJO;
  }
  window.addEventListener('hashchange', render, SIG);

  // ── INICIO ─────────────────────────────────────────────────────────────
  var heroAc = autocompletar($('#hero-in'), $('#hero-sug'), function (p) { location.hash = '#/productos/' + p.hs6; });
  $('#hero-q').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('#hero-in').value.trim(); if (!q) { $('#hero-in').focus(); return; }
    var lista = buscar(q, false, 2);
    if (lista.length === 1 || /^\d{6}$/.test(q)) { var p = lista[0]; if (p) { location.hash = '#/productos/' + p.hs6; return; } }
    P_Q = q; location.hash = '#/productos';
  });
  var videosListos = false;
  function renderInicio() {
    var cif = $('#cifras');
    if (!cif.innerHTML) {
      var nAc = MERCADOS_TODOS.filter(function (m) { var x = MERC.get(m); return x && x.ac && x.ac !== 'Sin acuerdo'; }).length;
      cif.innerHTML = [
        [f0(CON.length), 'productos con mercados recomendados'], [f0(MERCADOS_TODOS.length), 'mercados evaluados en el mundo'],
        [f0(P.length), 'productos de exportación con perfil'], [f0(nAc), 'mercados recomendados con acuerdo comercial'],
      ].map(function (c) { return '<div class="cifra"><div class="v">' + c[0] + '</div><div class="l">' + c[1] + '</div></div>'; }).join('');
    }
    if (videosListos) return; videosListos = true;
    var tactil = matchMedia('(hover: none)').matches;
    $$('.vcard').forEach(function (a) {
      var v = $('video', a);
      if (tactil) { v.autoplay = true; v.play().catch(function () {}); return; }
      a.addEventListener('mouseenter', function () { v.play().catch(function () {}); });
      a.addEventListener('mouseleave', function () { v.pause(); });
      a.addEventListener('focus', function () { v.play().catch(function () {}); });
      a.addEventListener('blur', function () { v.pause(); });
    });
  }

  // ── PRODUCTOS ──────────────────────────────────────────────────────────
  var P_Q = '';
  $('#p-q').addEventListener('input', function () { P_Q = this.value; pintarLista(); });
  $('#p-solo').addEventListener('change', pintarLista);
  function pintarLista() {
    var solo = $('#p-solo').checked, lista = buscar(P_Q, solo, 150), actual = ruta().arg;
    var total = P_Q.trim() ? lista.length : (solo ? CON.length : P.length);
    $('#p-n').textContent = (P_Q.trim() && lista.length >= 150 ? 'Más de 150' : f0(total)) + (total === 1 ? ' producto' : ' productos') + (P_Q.trim() ? ' encontrados' : solo ? ' con mercados recomendados' : '');
    var aviso = '';
    if (!lista.length && solo && P_Q.trim()) {
      lista = buscar(P_Q, false, 150);
      aviso = lista.length ? '<li class="msg" style="padding:8px 10px">«' + esc(P_Q.trim()) + '» todavía no tiene mercados recomendados publicados. Puedes verlo y pedir el análisis:</li>' : '';
      $('#p-n').textContent = f0(lista.length) + (lista.length === 1 ? ' producto encontrado' : ' productos encontrados');
    }
    if (!lista.length && P_Q.trim()) {
      $('#p-lista').innerHTML = '<li class="msg" style="padding:10px">No encontramos «' + esc(P_Q.trim()) + '». Prueba con otra palabra o con el código arancelario, o <a href="#/solicitud">descríbelo en tu solicitud</a>.</li>';
      return;
    }
    var elegido = BY.get(actual);
    if (elegido && lista.indexOf(elegido) < 0 && !P_Q.trim()) lista = [elegido].concat(lista);
    $('#p-lista').innerHTML = aviso + lista.map(function (p) {
      return '<li><button type="button" data-hs="' + p.hs6 + '"' + (p.hs6 === actual ? ' aria-current="true"' : '') + '><span class="punto' + (p.top.length ? '' : ' no') + '" title="' + (p.top.length ? 'Con mercados recomendados' : 'Sin análisis publicado') + '"></span><span class="cod">' + p.hs6 + '</span><span class="d">' + esc(p.d) + '</span></button></li>';
    }).join('');
    var cur = $('#p-lista [aria-current="true"]');
    if (cur) { var ul = $('#p-lista'); var top = cur.offsetTop - ul.offsetTop; if (top < ul.scrollTop || top > ul.scrollTop + ul.clientHeight - 60) ul.scrollTop = top - 40; }
  }
  $('#p-lista').addEventListener('click', function (e) { var b = e.target.closest('button[data-hs]'); if (b) location.hash = '#/productos/' + b.dataset.hs; });

  function renderProductos(hs6) {
    if ($('#p-q').value !== P_Q) $('#p-q').value = P_Q;
    var p = BY.get(hs6);
    if (p && !p.top.length) $('#p-solo').checked = false;
    pintarLista();
    var det = $('#p-det');
    if (p && p.cat) {
      det.innerHTML = '<div class="card phead"><div style="flex:1;min-width:240px"><div class="etqs"><span class="etq">SA ' + p.hs6 + '</span><span class="etq gris">' + esc(sector(p.cap)) + '</span><span class="etq amb">Análisis de mercados a solicitud</span></div>' +
        '<h2>' + esc(p.d) + '</h2>' + (p.partida ? '<p class="msg">' + esc(p.partida) + '</p>' : '') + '</div>' +
        '<button type="button" class="btn ' + (enSol(p.hs6) ? 'on' : 'pri') + '" id="d-add">' + (enSol(p.hs6) ? 'En mi solicitud ✓' : 'Agregar a mi solicitud') + '</button></div>' +
        '<div class="card body texto"><h3>¿Por qué no aparecen mercados recomendados?</h3><p>ProMarket publica por ahora los mercados recomendados de los productos priorizados en esta primera etapa. Este producto todavía no forma parte de ese grupo, así que su análisis se prepara a pedido.</p>' +
        '<p>Agrégalo a tu solicitud, indica los mercados que te interesan y el equipo de Inteligencia de Mercados te responde con los mercados priorizados para tu empresa.</p></div>' +
        '<div class="card cta"><div><h3>Pide el análisis de este producto</h3><p>Cuéntanos qué necesitas y te contactamos con un plan para tu empresa.</p></div><a class="btn mint" href="#/solicitud" id="d-sol">Solicitar estrategia</a></div>';
      $('#d-add').addEventListener('click', function () { alternarProducto(p.hs6); renderProductos(p.hs6); });
      $('#d-sol').addEventListener('click', function () { if (!enSol(p.hs6)) alternarProducto(p.hs6); });
      return;
    }
    if (!p && hs6) {
      det.innerHTML = '<div class="card vacio-det"><p><b>El código ' + esc(hs6) + ' no está en la base de ProMarket.</b></p><p class="msg">Puedes describir tu producto en la solicitud y el equipo de Inteligencia de Mercados lo analiza.</p><p><a class="btn pri" href="#/solicitud">Solicitar estrategia</a></p></div>';
      return;
    }
    if (!p) {
      det.innerHTML = '<div class="card vacio-det"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg><p><b>Elige un producto de la lista</b><br>o búscalo por nombre o código arancelario.</p><p class="msg">Los productos con punto verde tienen sus cinco mercados recomendados.</p></div>';
      return;
    }
    if (movil.matches) setTimeout(function () { det.scrollIntoView({behavior: 'smooth', block: 'start'}); }, 30);
    var ult = p.serie[4], ant = p.serie[3], var1 = ult != null && ant ? ult / ant - 1 : null;
    var html = '<div class="card phead"><div style="flex:1;min-width:240px"><div class="etqs"><span class="etq">SA ' + p.hs6 + '</span><span class="etq gris">' + esc(sector(p.cap)) + '</span>' +
      (p.top.length ? '<span class="etq mint">' + 'Con mercados recomendados' + '</span>' : '<span class="etq amb">Análisis de mercados a solicitud</span>') + '</div>' +
      '<h2>' + esc(p.d) + '</h2></div>' +
      '<button type="button" class="btn ' + (enSol(p.hs6) ? 'on' : 'pri') + '" id="d-add">' + (enSol(p.hs6) ? 'En mi solicitud ✓' : 'Agregar a mi solicitud') + '</button></div>';
    html += '<div class="kpis"><div class="card kpi"><div class="l">Exportaciones de RD en 2025</div><div class="v">' + usd(ult) + '</div><div class="d">' + (var1 == null ? 'Al mundo' : (var1 >= 0 ? 'Subió ' : 'Bajó ') + pc(Math.abs(var1)) + ' frente a 2024') + '</div></div>' +
      '<div class="card kpi"><div class="l">Crecimiento de la demanda mundial</div><div class="v">' + pc(p.crec) + '</div><div class="d">Promedio anual de las importaciones</div></div></div>';
    if (p.top.length) {
      html += '<div class="card"><div class="bar">Mercados recomendados<span class="x">Marca los que te interesan para tu solicitud</span></div>' +
        '<div class="mercs">' +
        p.top.map(function (t) {
          return '<div class="merc"><div class="pos">' + t.pos + '</div><div><div class="n">' + esc(t.m) + ' <span class="etq ' + (t.ac && t.ac !== 'Sin acuerdo' ? 'mint' : 'gris') + '">' + esc(acuerdoTxt(t.ac)) + '</span></div>' +
            '<div class="pbar"><span class="t"><i style="width:' + Math.max(2, t.p) + '%"></i></span><span>' + f1(t.p) + '</span></div>' +
            '<div class="hechos"><span>Importa <b>' + usd(t.imp) + '</b> al año</span><span>Demanda <b>' + (t.cr >= 0 ? 'crece ' : 'baja ') + pc(Math.abs(t.cr)) + '</b> anual</span><span>Arancel <b>' + pc(t.ar) + '</b></span></div></div>' +
            '<button type="button" class="btn sm ' + (mercEnSol(t.m) ? 'on' : '') + '" data-m="' + esc(t.m) + '">' + (mercEnSol(t.m) ? 'Me interesa ✓' : 'Me interesa') + '</button></div>';
        }).join('') + '</div></div>';
      html += '<div class="dos"><div class="card"><div class="bar">Exportaciones de RD por año<span class="x">US$ millones</span></div><div class="body barras" id="d-barras"></div></div>' +
        '<div class="card oscuro"><div class="bar" style="color:#fff;border-color:rgba(255,255,255,.1)">Rutas desde República Dominicana</div><div class="mapa mini" id="d-mapa"></div></div></div>';
    } else {
      html += '<div class="card"><div class="bar">Exportaciones de RD por año<span class="x">US$ millones</span></div><div class="body barras" id="d-barras"></div></div>' +
        '<div class="aviso">Este producto todavía no tiene mercados recomendados publicados. Agrégalo a tu solicitud y el equipo de Inteligencia de Mercados prepara el análisis para tu empresa.</div>';
    }
    html += '<div class="card cta"><div><h3>¿Quieres una estrategia para exportar este producto?</h3><p>Agrégalo a tu solicitud, elige los mercados que te interesan y nuestro equipo te contacta con un plan.</p></div><a class="btn mint" href="#/solicitud" id="d-sol">Solicitar estrategia</a></div>';
    det.innerHTML = html;
    barras($('#d-barras'), p.serie);
    if (p.top.length) dibujarMapa($('#d-mapa'), {mini: true, producto: p});
    $('#d-add').addEventListener('click', function () { alternarProducto(p.hs6); renderProductos(p.hs6); });
    $('#d-sol').addEventListener('click', function () { if (!enSol(p.hs6)) alternarProducto(p.hs6); });
    $$('.merc [data-m]', det).forEach(function (b) {
      b.addEventListener('click', function () {
        alternarMercado(b.dataset.m);
        if (mercEnSol(b.dataset.m) && !enSol(p.hs6)) alternarProducto(p.hs6);
        renderProductos(p.hs6);
      });
    });
  }

  function barras(el, serie) {
    var anios = [2021, 2022, 2023, 2024, 2025], W = 520, H = 220, m = {t: 24, r: 8, b: 26, l: 8};
    var datos = anios.map(function (a, i) { return {a: a, v: serie[i] || 0}; });
    var x = d3.scaleBand().domain(anios).range([m.l, W - m.r]).padding(.32);
    var y = d3.scaleLinear().domain([0, d3.max(datos, function (d) { return d.v; }) || 1]).nice().range([H - m.b, m.t]);
    var svg = d3.select(el).html('').append('svg').attr('viewBox', [0, 0, W, H]).attr('role', 'img').attr('aria-label', 'Exportaciones de RD por año');
    var defs = svg.append('defs').append('linearGradient').attr('id', 'gb').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    defs.append('stop').attr('offset', 0).attr('stop-color', '#08A5EC'); defs.append('stop').attr('offset', 1).attr('stop-color', '#062381');
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b).attr('stroke', '#e3e6ef');
    var g = svg.selectAll('g.b').data(datos).enter().append('g');
    g.append('rect').attr('x', function (d) { return x(d.a); }).attr('width', x.bandwidth()).attr('y', function (d) { return y(d.v); })
      .attr('height', function (d) { return Math.max(0, H - m.b - y(d.v)); }).attr('rx', 6).attr('fill', function (d, i) { return i === 4 ? 'url(#gb)' : '#c7d3f3'; });
    g.append('text').attr('x', function (d) { return x(d.a) + x.bandwidth() / 2; }).attr('y', function (d) { return y(d.v) - 7; }).attr('text-anchor', 'middle')
      .attr('font-size', 12).attr('font-weight', 700).attr('fill', '#062381').text(function (d) { return d.v >= 1 ? f1(d.v) : d.v > 0 ? f1(d.v * 1000) + ' mil' : '0'; });
    g.append('text').attr('x', function (d) { return x(d.a) + x.bandwidth() / 2; }).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 12).attr('fill', '#5d6478').text(function (d) { return d.a; });
  }

  // ── MAPA ───────────────────────────────────────────────────────────────
  var RD = [-70.16, 18.74];
  // Estados Unidos no se evalúa (es el mercado actual), pero se muestra en el mapa como principal socio comercial.
  var EEUU = {id: 840, m: 'Estados Unidos', xy: [-98, 39]};
  function dibujarMapa(el, op) {
    el.innerHTML = '';
    var W = 960, H = op.mini ? 600 : 540, fz = op.mini ? 2 : 1;
    var mundo = window.PM_MUNDO;
    if (!mundo) return;
    var svg = d3.select(el).append('svg').attr('viewBox', [0, 0, W, H]).attr('preserveAspectRatio', 'xMidYMid meet');
    var proj = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], mundo);
    if (op.mini) {
      // encuadre: RD + los cinco mercados
      var pts = [RD].concat(op.producto.top.map(function (t) { return GEO[t.m] ? [GEO[t.m][1], GEO[t.m][2]] : null; }).filter(Boolean));
      proj.fitExtent([[60, 50], [W - 60, H - 40]], {type: 'MultiPoint', coordinates: pts});
      if (proj.scale() > 900) proj.scale(900);
    }
    var path = d3.geoPath(proj), g = svg.append('g');
    var evaluados = new Set(MERCADOS_TODOS.map(function (m) { return GEO[m][0]; }));
    var marcados = new Set();
    var lista;
    if (op.producto) lista = op.producto.top.map(function (t) { return {m: t.m, n: t.pos, t: t}; });
    else lista = Array.from(MERC.values()).map(function (x) { return {m: x.m, n: x.items.length}; });
    lista = lista.filter(function (d) { return GEO[d.m]; });
    lista.forEach(function (d) { marcados.add(GEO[d.m][0]); });

    g.append('g').selectAll('path').data(mundo.features).enter().append('path').attr('d', path)
      .attr('class', function (f) { return 'pais' + (+f.id === 214 ? ' rd' : +f.id === EEUU.id ? ' eeuu' : marcados.has(+f.id) ? ' sel' : evaluados.has(+f.id) ? ' ev' : ''); })
      .on('mousemove', function (e, f) { if (op.mini) return; var n = nombrePais(f); if (n) tipVer(e, esc(n) + (evaluados.has(+f.id) ? '' : +f.id === EEUU.id ? '<br>Principal socio comercial' : '<br><span style="opacity:.7">No evaluado</span>')); })
      .on('mouseleave', tipOcultar);

    var rd = proj(RD);
    var rutas = g.append('g');
    var mostrarRutas = op.producto ? lista : (op.sel ? lista.filter(function (d) { return d.m === op.sel; }) : lista.slice().sort(function (a, b) { return b.n - a.n; }).slice(0, 12));
    var destinos = mostrarRutas.map(function (d) { return proj([GEO[d.m][1], GEO[d.m][2]]); });
    if (!op.mini && (op.producto || !op.sel)) destinos.push(proj(EEUU.xy));
    destinos.forEach(function (b) {
      if (!b) return;
      var mx = (rd[0] + b[0]) / 2, my = (rd[1] + b[1]) / 2, dx = b[0] - rd[0], dy = b[1] - rd[1], dist = Math.hypot(dx, dy);
      var cx = mx - dy * .22, cy = my + dx * .22 - dist * .12;
      rutas.append('path').attr('class', 'ruta').attr('d', 'M' + rd + 'Q' + cx + ',' + cy + ' ' + b);
    });

    var r = op.producto ? function () { return op.mini ? 16 : 10; } : d3.scaleSqrt().domain([0, d3.max(lista, function (d) { return d.n; }) || 1]).range([3, 17]);
    var mk = g.append('g').selectAll('g').data(lista.sort(function (a, b) { return b.n - a.n; })).enter().append('g')
      .attr('class', function (d) { return 'mk' + (op.sel === d.m || (op.producto && mercEnSol(d.m)) ? ' on' : ''); })
      .attr('transform', function (d) { return 'translate(' + proj([GEO[d.m][1], GEO[d.m][2]]) + ')'; });
    mk.append('circle').attr('class', 'p').attr('r', function (d) { return r(d.n); }).style('animation-delay', function (d, i) { return (i % 7) * .3 + 's'; });
    mk.append('circle').attr('class', 'b').attr('r', function (d) { return r(d.n); });
    if (op.producto) mk.append('text').attr('text-anchor', 'middle').attr('dy', '.35em').attr('fill', '#040E2C').attr('font-size', 11 * fz * .85).attr('font-weight', 800).attr('pointer-events', 'none').text(function (d) { return d.n; });
    mk.on('mousemove', function (e, d) {
      var x = MERC.get(d.m);
      tipVer(e, '<b>' + esc(d.m) + '</b><br>' + (op.producto ? 'Lugar ' + d.n + ' · puntaje ' + f1(d.t.p) + '<br>Importa ' + usd(d.t.imp) : f0(d.n) + ' productos dominicanos lo tienen entre sus cinco recomendados') + '<br><span style="opacity:.75">' + esc(acuerdoTxt(x ? x.ac : '')) + '</span>');
    }).on('mouseleave', tipOcultar).on('click', function (e, d) { tipOcultar(); if (op.alElegir) op.alElegir(d.m); });

    var us = op.mini ? null : g.append('g').attr('class', 'mk us').attr('transform', 'translate(' + proj(EEUU.xy) + ')');
    if (us) {
      us.append('circle').attr('class', 'b').attr('r', 7);
      us.on('mousemove', function (e) { tipVer(e, '<b>Estados Unidos</b><br>Principal socio comercial'); }).on('mouseleave', tipOcultar);
    }

    // etiquetas sin choques
    var et = g.append('g'), ocupados = [];
    var etiquetas = [{m: 'Rep. Dominicana', xy: rd, rd: true}].concat(op.mini ? [] : [{m: EEUU.m, xy: proj(EEUU.xy), rr: 6}]).concat(lista.map(function (d) { return {m: (op.producto ? d.n + '. ' : '') + d.m, xy: proj([GEO[d.m][1], GEO[d.m][2]]), rr: r(d.n)}; }));
    function ponerEtiquetas(k) {
      et.selectAll('*').remove(); ocupados = [];
      etiquetas.forEach(function (l) {
        var fs = 11 * fz / k, w = l.m.length * 6.2 * fz / k, h = 13 * fz / k, x = l.xy[0] + ((l.rr || 4) + 4) / k, y = l.xy[1] + 4 * fz / k;
        var caja = [x, y - h, x + w, y];
        if (ocupados.some(function (o) { return !(caja[2] < o[0] || caja[0] > o[2] || caja[3] < o[1] || caja[1] > o[3]); })) return;
        ocupados.push(caja);
        et.append('text').attr('class', 'et' + (l.rd ? ' rdn' : '')).attr('x', x).attr('y', y).attr('font-size', fs).style('stroke-width', 3 * fz / k + 'px').text(l.m);
      });
    }
    ponerEtiquetas(1);
    svg.append('circle').attr('cx', rd[0]).attr('cy', rd[1]).attr('r', 4 * fz).attr('fill', '#1AD25D').attr('pointer-events', 'none').attr('class', 'rdp');

    if (!op.mini) {
      var zoom = d3.zoom().scaleExtent([1, 10]).translateExtent([[0, 0], [W, H]]).on('zoom', function (e) {
        g.attr('transform', e.transform);
        svg.select('.rdp').attr('transform', e.transform).attr('r', 4 / e.transform.k);
        var k = e.transform.k;
        mk.attr('transform', function (d) { var p = proj([GEO[d.m][1], GEO[d.m][2]]); return 'translate(' + p + ') scale(' + 1 / Math.pow(k, .75) + ')'; });
        us.attr('transform', 'translate(' + proj(EEUU.xy) + ') scale(' + 1 / Math.pow(k, .75) + ')');
        clearTimeout(el._t); el._t = setTimeout(function () { ponerEtiquetas(Math.pow(k, .95)); }, 60);
      });
      svg.call(zoom).on('dblclick.zoom', null);
      var z = document.createElement('div'); z.className = 'zoom';
      z.innerHTML = '<button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button><button type="button" aria-label="Ver todo" style="font-size:12px">⤢</button>';
      el.appendChild(z);
      var bs = z.querySelectorAll('button');
      bs[0].onclick = function () { svg.transition().duration(300).call(zoom.scaleBy, 1.6); };
      bs[1].onclick = function () { svg.transition().duration(300).call(zoom.scaleBy, 1 / 1.6); };
      bs[2].onclick = function () { svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity); };
    }
  }
  var nombresPais = (function () { try { return new Intl.DisplayNames(['es'], {type: 'region'}); } catch (e) { return null; } })();
  var ISO_A_MERC = {}; MERCADOS_TODOS.forEach(function (m) { ISO_A_MERC[GEO[m][0]] = m; });
  function nombrePais(f) { if (ISO_A_MERC[+f.id]) return ISO_A_MERC[+f.id]; if (+f.id === 214) return 'República Dominicana'; var a2 = f.properties && f.properties.a2; try { return a2 && nombresPais ? nombresPais.of(a2) : (f.properties && f.properties.n) || ''; } catch (e) { return (f.properties && f.properties.n) || ''; } }

  var MAPA = {producto: null, sel: ''};
  autocompletar($('#m-q'), $('#m-sug'), function (p) {
    $('#m-q').value = '';
    if (!p.top.length) { location.hash = '#/productos/' + p.hs6; return; }
    location.hash = '#/mapa/' + p.hs6;
  }, {vacio: 'Prueba con otra palabra.'});
  function renderMapa(hs6) {
    var p = BY.get(hs6);
    MAPA.producto = p && p.top.length ? p : null;
    if (!MAPA.producto && MAPA.sel && !MERC.has(MAPA.sel)) MAPA.sel = '';
    pintarMapa();
  }
  function pintarMapa() {
    var p = MAPA.producto;
    $('#mapa-sub').textContent = p ? 'Rutas hacia los cinco mercados recomendados para ' + p.d.replace(/\.$/, '') + '.' : 'Mercados que más veces aparecen entre los cinco recomendados de los productos dominicanos. Toca un mercado para ver sus productos.';
    dibujarMapa($('#mapa'), {producto: p, sel: MAPA.sel, alElegir: function (m) { MAPA.sel = MAPA.sel === m && !p ? '' : m; pintarMapa(); }});
    $('#mapa-ley').innerHTML = p
      ? '<span><i style="background:#1AD25D"></i>República Dominicana</span><span><i style="background:#08A5EC"></i>Mercado recomendado (número = lugar)</span><span><i style="background:#2266e0;border-radius:3px"></i>País recomendado</span><span><i style="background:#F5B335"></i>Estados Unidos, principal socio comercial</span><a href="#/mapa" style="color:#fff;margin-left:auto">Ver todos los mercados</a>'
      : '<span><i style="background:#1AD25D"></i>República Dominicana</span><span><i style="background:#08A5EC"></i>Tamaño = productos que lo tienen entre sus cinco recomendados</span><span><i style="background:#1a49b8;border-radius:3px"></i>Mercado evaluado</span><span><i style="background:#F5B335"></i>Estados Unidos, principal socio comercial</span>';
    var panel = $('#mapa-panel'), h = '';
    if (p) {
      var t = p.top.find(function (x) { return x.m === MAPA.sel; });
      h = '<div class="bar">' + esc(p.hs6) + '<a class="btn sm" href="#/productos/' + p.hs6 + '">Ver ficha</a></div><div class="body mpanel"><h3>' + esc(p.d) + '</h3>';
      if (t) h += '<p style="margin:14px 0 4px"><b>' + t.pos + '. ' + esc(t.m) + '</b></p><p class="msg">' + esc(acuerdoTxt(t.ac)) + '</p><div class="pbar"><span class="t"><i style="width:' + t.p + '%"></i></span><span>' + f1(t.p) + '</span></div>' +
        '<div class="hechos" style="display:grid;gap:4px;margin-top:10px;font-size:13px"><span>Importa ' + usd(t.imp) + ' al año</span><span>Demanda ' + (t.cr >= 0 ? 'crece ' : 'baja ') + pc(Math.abs(t.cr)) + ' anual</span><span>Arancel ' + pc(t.ar) + '</span></div>';
      h += '<ul class="rank" style="margin-top:14px">' + p.top.map(function (x) { return '<li><button type="button" data-m="' + esc(x.m) + '"><span>' + esc(x.m) + '</span><span class="c">' + f1(x.p) + '</span></button></li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn pri" style="width:100%;margin-top:14px" id="mp-add">' + (enSol(p.hs6) ? 'En mi solicitud ✓' : 'Agregar a mi solicitud') + '</button></div>';
      panel.innerHTML = h;
      $$('.rank [data-m]', panel).forEach(function (b) { b.addEventListener('click', function () { MAPA.sel = b.dataset.m; pintarMapa(); }); });
      $('#mp-add').addEventListener('click', function () { alternarProducto(p.hs6); pintarMapa(); });
      return;
    }
    if (MAPA.sel) {
      var x = MERC.get(MAPA.sel);
      h = '<div class="bar">' + esc(x.m) + '<button type="button" class="btn sm" id="mp-x">Ver ranking</button></div><div class="body mpanel"><p class="msg" style="margin-bottom:6px">' + esc(acuerdoTxt(x.ac)) + '</p>' +
        '<p style="margin:0 0 10px"><b>' + f0(x.items.length) + '</b> productos dominicanos lo tienen entre sus cinco mercados recomendados. Los de mayor puntaje:</p>' +
        '<ul class="mlista">' + x.items.slice(0, 15).map(function (it) { return '<li><a href="#/productos/' + it.p.hs6 + '"><span class="cod">' + it.p.hs6 + '</span><span class="d">' + esc(it.p.d) + '</span><span class="s">' + f1(it.t.p) + '</span></a></li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn ' + (mercEnSol(x.m) ? 'on' : 'pri') + '" style="width:100%;margin-top:14px" id="mp-m">' + (mercEnSol(x.m) ? 'En mi solicitud ✓' : 'Me interesa este mercado') + '</button></div>';
      panel.innerHTML = h;
      $('#mp-x').addEventListener('click', function () { MAPA.sel = ''; pintarMapa(); });
      $('#mp-m').addEventListener('click', function () { alternarMercado(x.m); pintarMapa(); });
      return;
    }
    var rk = Array.from(MERC.values()).sort(function (a, b) { return b.items.length - a.items.length; }).slice(0, 15);
    panel.innerHTML = '<div class="bar">Mercados con más oportunidades<span class="x">Productos</span></div><div class="body" style="padding-top:6px"><p class="rank-us"><span>Estados Unidos</span><span>Principal socio comercial</span></p><ul class="rank">' +
      rk.map(function (x) { return '<li><button type="button" data-m="' + esc(x.m) + '"><span>' + esc(x.m) + '</span><span class="c">' + f0(x.items.length) + '</span></button></li>'; }).join('') + '</ul></div>';
    $$('.rank [data-m]', panel).forEach(function (b) { b.addEventListener('click', function () { MAPA.sel = b.dataset.m; pintarMapa(); }); });
  }

  // ── SOLICITUD ──────────────────────────────────────────────────────────
  var TIPOS = ['Estrategia de mercado para mis productos', 'Identificar mercados potenciales', 'Perfil de un mercado específico', 'Contacto con compradores', 'Asesoría en acceso a mercados'];
  var PROVINCIAS = ['Azua', 'Bahoruco', 'Barahona', 'Dajabón', 'Distrito Nacional', 'Duarte', 'El Seibo', 'Elías Piña', 'Espaillat', 'Hato Mayor', 'Hermanas Mirabal', 'Independencia', 'La Altagracia', 'La Romana', 'La Vega', 'María Trinidad Sánchez', 'Monseñor Nouel', 'Monte Cristi', 'Monte Plata', 'Pedernales', 'Peravia', 'Puerto Plata', 'Samaná', 'San Cristóbal', 'San José de Ocoa', 'San Juan', 'San Pedro de Macorís', 'Sánchez Ramírez', 'Santiago', 'Santiago Rodríguez', 'Santo Domingo', 'Valverde'];
  $('#s-tipo').innerHTML = TIPOS.map(function (t, i) { return '<label><input type="checkbox" name="tipo" value="' + esc(t) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('');
  PROVINCIAS.forEach(function (p) { $('#s-prov').appendChild(new Option(p, p)); });
  MERCADOS_TODOS.forEach(function (m) { $('#s-merc-sel').appendChild(new Option(m, m)); });
  $('#s-merc-sel').appendChild(new Option('Otro (indícalo en comentarios)', ''));
  $('#s-merc-sel').addEventListener('change', function () { if (this.value && !mercEnSol(this.value)) alternarMercado(this.value); this.value = ''; renderSolicitud(); });
  autocompletar($('#s-prod-q'), $('#s-sug'), function (p) { if (!enSol(p.hs6)) alternarProducto(p.hs6); $('#s-prod-q').value = ''; renderSolicitud(); }, {vacio: 'Descríbelo en el campo de abajo.'});
  var tInicio = 0;
  function renderSolicitud() {
    if (!tInicio) tInicio = Date.now();
    $('#s-prods').innerHTML = SOL.productos.length ? SOL.productos.map(function (h) {
      var p = BY.get(h); return '<span class="chip"><span><b>' + h + '</b> ' + esc(p ? p.d : '') + '</span><button type="button" data-qp="' + h + '" aria-label="Quitar producto">×</button></span>';
    }).join('') : '<span class="msg">Todavía no agregas productos. Búscalos arriba o desde <a href="#/productos">Mercados por producto</a>.</span>';
    $('#s-mercs').innerHTML = SOL.mercados.map(function (m) { return '<span class="chip m"><span>' + esc(m) + '</span><button type="button" data-qm="' + esc(m) + '" aria-label="Quitar mercado">×</button></span>'; }).join('');
    var sug = [];
    SOL.productos.forEach(function (h) { var p = BY.get(h); (p ? p.top : []).forEach(function (t) { if (sug.indexOf(t.m) < 0 && !mercEnSol(t.m)) sug.push(t.m); }); });
    $('#s-sugeridos').innerHTML = sug.length ? 'Recomendados para tus productos: ' + sug.slice(0, 8).map(function (m) { return '<button type="button" class="chip add" data-am="' + esc(m) + '">+ ' + esc(m) + '</button>'; }).join(' ') : '';
    $('#s-sugeridos').style.display = sug.length ? 'flex' : 'none'; $('#s-sugeridos').style.flexWrap = 'wrap'; $('#s-sugeridos').style.gap = '6px'; $('#s-sugeridos').style.alignItems = 'center'; $('#s-sugeridos').style.marginBottom = '16px';
  }
  $('#v-solicitud').addEventListener('click', function (e) {
    var b = e.target.closest('[data-qp],[data-qm],[data-am]'); if (!b) return;
    if (b.dataset.qp) alternarProducto(b.dataset.qp);
    if (b.dataset.qm) alternarMercado(b.dataset.qm);
    if (b.dataset.am) alternarMercado(b.dataset.am);
    renderSolicitud();
  });
  $('#f-sol').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('#s-msg'), btn = $('#s-env');
    var v = function (n) { return (f.elements[n] && f.elements[n].value || '').trim(); };
    var err = function (t, campo) { msg.className = 'msg err'; msg.textContent = t; if (campo && f.elements[campo]) f.elements[campo].focus(); };
    if (!SOL.productos.length && v('otros_productos').length < 3) return err('Agrega al menos un producto o descríbelo.', 'otros_productos');
    if (v('empresa').length < 2) return err('Escribe el nombre de la empresa.', 'empresa');
    if (v('contacto').length < 2) return err('Escribe el nombre de la persona de contacto.', 'contacto');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v('correo'))) return err('Escribe un correo válido.', 'correo');
    var rnc = v('rnc').replace(/\D/g, '');
    if (rnc && rnc.length !== 9 && rnc.length !== 11) return err('El RNC tiene 9 dígitos (o 11 si es cédula).', 'rnc');
    var tipos = Array.prototype.map.call(f.querySelectorAll('input[name="tipo"]:checked'), function (x) { return x.value; });
    if (!tipos.length) return err('Marca al menos una opción en «¿Qué necesitas?».');
    if (!f.elements.consentimiento.checked) return err('Debes autorizar el uso de tus datos para atender la solicitud.', 'consentimiento');
    var cuerpo = {
      tipos: tipos, tipo: tipos.join(', '),
      productos: SOL.productos.map(function (h) { var p = BY.get(h); return {hs6: h, descripcion: p ? p.d : ''}; }),
      mercados: SOL.mercados.slice(), consentimiento: true, t: Date.now() - tInicio,
    };
    ['empresa', 'rnc', 'provincia', 'contacto', 'cargo', 'correo', 'telefono', 'exporta', 'mercados_actuales', 'capacidad', 'otros_productos', 'comentarios', 'sitio_web'].forEach(function (k) { cuerpo[k] = v(k); });
    btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Enviando…';
    fetch(API + '/solicitudes', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(cuerpo)})
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return {ok: r.ok, j: j}; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) return err(res.j.error || 'No pudimos enviar la solicitud. Intenta de nuevo.');
        var mias = leerLS('pmp_mias', []); mias.unshift({folio: res.j.folio, correo: cuerpo.correo}); guardarLS('pmp_mias', mias.slice(0, 10));
        SOL = {productos: [], mercados: []}; solGuardar();
        f.reset(); $('#s-tipo input').checked = true; msg.textContent = ''; tInicio = 0;
        location.hash = '#/enviada/' + encodeURIComponent(res.j.folio);
      })
      .catch(function () { btn.disabled = false; err('Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.'); });
  });

  // ── SEGUIMIENTO ────────────────────────────────────────────────────────
  var ESTADOS = ['Recibida', 'En análisis', 'Respondida', 'Cerrada'];
  // ¿Perdiste tu número? Manda los números al correo de la solicitud (no se muestran en pantalla).
  $('#f-recup').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, msg = $('#r-msg'), btn = f.querySelector('button');
    var correo = f.elements.correo.value.trim(), rnc = f.elements.rnc.value.replace(/\D/g, '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(correo)) { msg.className = 'msg err'; msg.textContent = 'Escribe un correo válido.'; return; }
    btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Enviando…';
    fetch(API + '/recuperar', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({correo: correo, rnc: rnc})})
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'No se pudo enviar.'); return j; }); })
      .then(function (j) { msg.className = 'msg ok'; msg.textContent = j.mensaje; })
      .catch(function (e) { msg.className = 'msg err'; msg.textContent = e.message; })
      .finally(function () { btn.disabled = false; });
  });
  function renderSeguimiento(folio) {
    var mias = leerLS('pmp_mias', []), f = $('#f-seg');
    $('#g-mias').innerHTML = mias.length ? '<p class="msg" style="margin-bottom:6px">Enviadas desde este equipo:</p><div class="mias">' + mias.map(function (m, i) { return '<button type="button" class="chip add" data-i="' + i + '">' + esc(m.folio) + '</button>'; }).join('') + '</div>' : '';
    $$('#g-mias [data-i]').forEach(function (b) { b.addEventListener('click', function () { var m = mias[+b.dataset.i]; f.elements.folio.value = m.folio; f.elements.correo.value = m.correo; consultar(); }); });
    if (folio) { var m = mias.find(function (x) { return x.folio === folio; }); f.elements.folio.value = folio; if (m) { f.elements.correo.value = m.correo; consultar(); } }
    $('#e-seg').href = '#/seguimiento/' + ($('#e-folio').textContent || '');
  }
  function consultar() {
    var f = $('#f-seg'), msg = $('#g-msg'), folio = f.elements.folio.value.trim().toUpperCase(), correo = f.elements.correo.value.trim().toLowerCase();
    if (!folio || !correo) { msg.className = 'msg err'; msg.textContent = 'Escribe el número y el correo.'; return; }
    msg.className = 'msg'; msg.textContent = 'Consultando…';
    fetch(API + '/seguimiento?folio=' + encodeURIComponent(folio) + '&correo=' + encodeURIComponent(correo))
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return {ok: r.ok, j: j}; }); })
      .then(function (res) {
        if (!res.ok) { msg.className = 'msg err'; msg.textContent = res.j.error || 'No se pudo consultar.'; $('#g-res').innerHTML = ''; return; }
        msg.textContent = ''; var s = res.j, idx = ESTADOS.indexOf(s.estado);
        $('#g-res').innerHTML = '<div class="card"><div class="bar">' + esc(s.folio) + '<span class="etq ' + (idx >= 2 ? 'mint' : '') + '">' + esc(s.estado) + '</span></div><div class="body">' +
          '<p class="msg">Enviada el ' + esc(fecha(s.fecha)) + (s.actualizado && s.actualizado !== s.fecha ? ' · actualizada el ' + esc(fecha(s.actualizado)) : '') + '</p>' +
          '<div class="linea">' + ESTADOS.map(function (e, i) { return '<div class="' + (i <= idx ? 'on' : '') + '">' + e + '</div>'; }).join('') + '</div>' +
          '<p style="margin:0 0 6px"><b>' + esc(s.tipo) + '</b></p>' +
          '<div class="chips" style="margin:8px 0">' + (s.productos || []).map(function (p) { return '<span class="chip"><span><b>' + esc(p.hs6) + '</b> ' + esc(p.descripcion) + '</span></span>'; }).join('') + (s.mercados || []).map(function (m) { return '<span class="chip m"><span>' + esc(m) + '</span></span>'; }).join('') + '</div>' +
          (s.respuesta ? '<p style="margin:14px 0 0"><b>Respuesta de ProDominicana</b></p><div class="respuesta">' + esc(s.respuesta) + '</div>' : '<p class="msg">Un analista de Inteligencia de Mercados está revisando tu solicitud. Te contactaremos por correo o teléfono.</p>') +
          ((s.fichas || []).length ? '<p style="margin:14px 0 6px"><b>Fichas de mercado</b></p><div class="mias">' + s.fichas.map(function (t, i) { return '<a class="chip add" href="' + esc(API + '/ficha?folio=' + encodeURIComponent(s.folio) + '&correo=' + encodeURIComponent(correo) + '&n=' + i) + '" download>' + esc(t) + ' (PDF)</a>'; }).join('') + '</div>' : '') +
          '</div></div>';
      })
      .catch(function () { msg.className = 'msg err'; msg.textContent = 'Sin conexión con el servidor.'; });
  }
  $('#f-seg').addEventListener('submit', function (e) { e.preventDefault(); consultar(); });

  // ── arranque ───────────────────────────────────────────────────────────
  $('#c-act').textContent = D.actualizado ? fecha(D.actualizado.replace(' ', 'T')) : '';
  solGuardar();
  render();
  return function desmontar() { ctl.abort(); tipOcultar(); };
  }
})();
