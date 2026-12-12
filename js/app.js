// Filadelfia · web app instalable. Sin servidor: todo vive en data/contenido.json y en el teléfono de cada persona.
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const AREA_COLOR = { iglesia: '#194F90', jovenes: '#F09537', femenil: '#83AADE', alabanza: '#ECBF62', nna: '#86CC5C' };
const DEMO = new URLSearchParams(location.search).has('demo');

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 12));

// ---------- almacenamiento local ----------
const ls = {
  get(k, d) { try { const v = localStorage.getItem('fil.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('fil.' + k, JSON.stringify(v)); } catch { toast('No se pudo guardar'); } }
};
const cfg = { tema: 'auto', tam: 16, nombre: '', ...ls.get('ajustes', {}) };
function applyCfg() {
  const r = document.documentElement;
  if (cfg.tema === 'auto') r.removeAttribute('data-theme'); else r.dataset.theme = cfg.tema;
  r.style.setProperty('--fs', cfg.tam + 'px');
  const dark = cfg.tema === 'oscuro' || (cfg.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (cfg.tema === 'claro') r.dataset.theme = 'light';
  if (cfg.tema === 'oscuro') r.dataset.theme = 'dark';
  document.querySelector('meta[name=theme-color]').content = dark ? '#0A1B30' : '#194F90';
}
const saveCfg = () => { ls.set('ajustes', cfg); applyCfg(); };

// ---------- fecha y hora en Chile ----------
function cl(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
  }).formatToParts(d).map(x => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, wd, iso: `${p.year}-${p.month}-${p.day}` };
}
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
const fechaLarga = s => { const x = parseISO(s); return `${DIAS[x.wd]} ${x.d} de ${MESES[x.m - 1]}`; };
const diasHasta = iso => { const n = cl(), x = parseISO(iso); return Math.round((Date.UTC(x.y, x.m - 1, x.d) - Date.UTC(n.y, n.m - 1, n.d)) / 864e5); };
const cuando = d => d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d < 7 ? `En ${d} días` : d < 14 ? 'La próxima semana' : `En ${Math.round(d / 7)} semanas`;
const hhmm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// ---------- datos ----------
let D = null;
async function cargar() {
  const r = await fetch('data/contenido.json', { cache: 'no-cache' });
  D = await r.json();
  if (DEMO) {
    try {
      const dm = await (await fetch('data/demo.json')).json();
      D.avisos = [...(dm.avisos || []), ...D.avisos];
      for (const k of ['eventos', 'turnos', 'cumpleanos', 'alabanza', 'muro']) if (dm[k]) D[k] = dm[k];
    } catch { }
  }
}

// ---------- utilidades de interfaz ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
async function compartir(texto, titulo = 'Filadelfia') {
  try { if (navigator.share) { await navigator.share({ title: titulo, text: texto }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(texto); toast('Copiado'); } catch { toast('No se pudo copiar'); }
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const ICON = {
  inicio: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  horarios: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 3v3M16 3v3"/>',
  predicas: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l5 2.5-5 2.5z"/>',
  espacio: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  mas: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'
};
const TABS = [['inicio', 'Inicio'], ['horarios', 'Horarios'], ['predicas', 'Prédicas'], ['espacio', 'Mi espacio'], ['mas', 'Más']];
function tabbar(active) {
  $('#tabbar').innerHTML = TABS.map(([k, n]) =>
    `<a href="#/${k}" class="${k === active ? 'on' : ''}" aria-label="${n}"><svg viewBox="0 0 24 24">${ICON[k]}</svg>${n}</a>`).join('');
}
const head = (t, acento, sub, back) => `<header class="page-head">${back ? `<a class="back" href="${back}">← Volver</a><br>` : ''}<h1>${esc(t)}${acento ? ` <em>${esc(acento)}</em>` : ''}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</header>`;
const seg = (items, cur) => `<nav class="seg">${items.map(([h, n]) => `<a href="${h}" class="${h === cur ? 'on' : ''}">${n}</a>`).join('')}</nav>`;
const empty = (t, s) => `<div class="empty"><span class="serif">${esc(t)}</span>${esc(s)}</div>`;
const demoBadge = () => DEMO ? '<div class="badge-demo">DATOS DE EJEMPLO</div>' : '';

// ---------- lógica de contenido ----------
function versiculoDelDia() {
  const n = cl(); const doy = Math.floor((Date.UTC(n.y, n.m - 1, n.d) - Date.UTC(n.y, 0, 0)) / 864e5);
  return D.versiculos[(doy + n.y) % D.versiculos.length];
}
function enVivo() { const n = cl(); return n.wd === 0 && n.h * 60 + n.mi >= 11 * 60 + 45 && n.h * 60 + n.mi <= 14 * 60; }
function reunionesDe(dia) { return D.reuniones.filter(r => r.dia === dia).sort((a, b) => mins(a.hora) - mins(b.hora)); }
function eventosFuturos(area) {
  const n = cl(), hoy = n.iso, ahora = n.h * 60 + n.mi;
  return (D.eventos || []).filter(e => (e.fecha > hoy || (e.fecha === hoy && (!e.hora || mins(e.hora) + 120 > ahora))) && (!area || e.area === area)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
}
const pad2 = n => String(n).padStart(2, '0');
// inicio y fin del evento (2 h de duración; sin hora = todo el día)
function rango(e) {
  const f = e.fecha.replace(/-/g, '');
  if (!e.hora) { const x = parseISO(e.fecha); const sig = new Date(Date.UTC(x.y, x.m - 1, x.d + 1)); return { todo: true, ini: f, fin: `${sig.getUTCFullYear()}${pad2(sig.getUTCMonth() + 1)}${pad2(sig.getUTCDate())}` }; }
  const [h, m] = e.hora.split(':').map(Number); const fh = Math.min(23, h + 2);
  return { todo: false, ini: `${f}T${pad2(h)}${pad2(m)}00`, fin: `${f}T${pad2(fh)}${pad2(h + 2 > 23 ? 59 : m)}00` };
}
const AVISOS_CAL = { 0: 'Sin recordatorio', 60: '1 hora antes', 1440: '1 día antes', 2880: '2 días antes' };
function ics(e, aviso = 60) {
  const r = rango(e);
  const t = s => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const alarma = aviso > 0 ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(e.titulo)}`, `TRIGGER:-PT${aviso}M`, 'END:VALARM'] : [];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Filadelfia//ES', 'BEGIN:VEVENT', `UID:${e.id}@filadelfia`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    r.todo ? `DTSTART;VALUE=DATE:${r.ini}` : `DTSTART:${r.ini}`, r.todo ? `DTEND;VALUE=DATE:${r.fin}` : `DTEND:${r.fin}`,
    `SUMMARY:${t(e.titulo)}`, `LOCATION:${t(e.lugar || D.iglesia.direccion)}`, `DESCRIPTION:${t(e.detalle)}`, ...alarma, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
async function entregarICS(e, aviso) {
  const texto = ics(e, aviso), nombre = (e.id || 'evento') + '.ics';
  const file = new File([texto], nombre, { type: 'text/calendar' });
  // en el celular, la hoja de compartir ofrece «Calendario» y deja elegir en cuál guardarlo
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: e.titulo }); return; } } catch (err) { if (err.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'text/calendar' })); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
}
const isoLocal = s => s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3T$4:$5:$6');
function urlGoogle(e) {
  const r = rango(e);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: e.titulo, dates: `${r.ini}/${r.fin}`, details: e.detalle || '', location: e.lugar || D.iglesia.direccion, ctz: 'America/Santiago' });
}
function urlOutlook(e) {
  const r = rango(e); const q = { path: '/calendar/action/compose', rru: 'addevent', subject: e.titulo, body: e.detalle || '', location: e.lugar || D.iglesia.direccion };
  if (r.todo) { q.allday = 'true'; q.startdt = r.ini.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'); q.enddt = r.fin.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'); }
  else { q.startdt = isoLocal(r.ini); q.enddt = isoLocal(r.fin); }
  return 'https://outlook.live.com/calendar/0/deeplink/compose?' + new URLSearchParams(q);
}
function hojaCalendario(id) {
  const e = (D.eventos || []).find(x => x.id === id); if (!e) return;
  cerrarHoja();
  const x = parseISO(e.fecha);
  const h = document.createElement('div'); h.id = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Agregar al calendario');
  h.innerHTML = `<div class="velo" data-a="cerrar-hoja"></div><div class="panel"><div class="asa"></div>
    <h3>Agregar al calendario</h3><p class="muted"><b>${esc(e.titulo)}</b><br>${DIAS[x.wd]} ${x.d} de ${MESES[x.m - 1]}${e.hora ? ' · ' + e.hora : ' · todo el día'}${e.lugar ? ' · ' + esc(e.lugar) : ''}</p>
    <label for="av">Recordatorio</label><select id="av">${Object.entries(AVISOS_CAL).map(([k, v]) => `<option value="${k}"${+k === +(ls.get('aviso-cal', 60)) ? ' selected' : ''}>${v}</option>`).join('')}</select>
    <div class="opts">
      <button class="opt" data-a="cal-ics:${esc(id)}"><span class="ic">📅</span><div><b>Calendario del teléfono</b><span>Apple, Samsung u otro: eliges en cuál guardarlo</span></div></button>
      <a class="opt" href="${esc(urlGoogle(e))}" target="_blank" rel="noopener"><span class="ic">G</span><div><b>Google Calendar</b><span>Eliges tu calendario antes de guardar</span></div></a>
      <a class="opt" href="${esc(urlOutlook(e))}" target="_blank" rel="noopener"><span class="ic">O</span><div><b>Outlook</b><span>Eliges tu calendario antes de guardar</span></div></a>
      <button class="opt" data-a="cal-compartir:${esc(id)}"><span class="ic">↗</span><div><b>Compartir el evento</b><span>Enviar fecha y lugar por mensaje</span></div></button>
    </div><button class="btn full" data-a="cerrar-hoja" style="margin-top:12px">Cancelar</button></div>`;
  document.body.appendChild(h); document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => h.classList.add('on')); h.querySelector('select').focus();
}
function cerrarHoja() { const h = $('#hoja'); if (h) { h.remove(); document.body.style.overflow = ''; } }
document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarHoja(); });
const mapsApple = () => `https://maps.apple.com/?q=${encodeURIComponent('Iglesia Bautista Filadelfia')}&ll=${D.iglesia.lat},${D.iglesia.lon}`;
const mapsGoogle = () => `https://www.google.com/maps/search/?api=1&query=${D.iglesia.lat},${D.iglesia.lon}`;
const wa = txt => D.iglesia.whatsapp ? `https://wa.me/${D.iglesia.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}` : '';

// ---------- pantallas ----------
function filaReunion(r, hoyWd) {
  const col = AREA_COLOR[r.area] || AREA_COLOR.iglesia;
  return `<div class="item"><span class="dot" style="background:${col}"></span><div class="when"><b>${r.hora}</b></div>
    <div class="body"><b>${esc(r.nombre)}</b><span>${r.online ? esc(r.online) : esc(D.iglesia.direccion)}</span></div></div>`;
}

function vInicio() {
  const n = cl();
  const saludo = n.h < 12 ? 'Buenos días' : n.h < 20 ? 'Buenas tardes' : 'Buenas noches';
  const v = versiculoDelDia();
  const guardado = ls.get('versos', []).some(x => x.ref === v.ref);
  const hoy = reunionesDe(n.wd);
  const ev = eventosFuturos().slice(0, 2);
  const avisos = D.avisos.filter(a => !a.hasta || a.hasta >= n.iso);
  const TONO = { azul: ['#2260ad', 'blanco'], dorado: ['#f3cc7a', 'azul'], naranja: ['#f5a553', 'blanco'], rojo: ['#e8585a', 'blanco'] };
  const dark = cfg.tema === 'oscuro' || (cfg.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  let html = `<header class="topbar"><img src="img/${dark ? 'logo-blanco' : 'logo-azul'}.png" alt="Iglesia Bautista Filadelfia"><span>${DIAS[n.wd]} ${n.d} de ${MESES[n.m - 1]}</span></header>`;
  if (avisos.length) {
    html += `<section class="slides" id="slides" role="region" aria-roledescription="carrusel" aria-label="Avisos"><div class="track" id="track">${avisos.map(a => {
      if (a.imagen) return `<article class="slide"><img class="bgi" src="${esc(a.imagen)}" alt="" aria-hidden="true" draggable="false"><img class="fgi" src="${esc(a.imagen)}" alt="${esc(a.alt || a.titulo || 'Aviso')}" draggable="false" decoding="async"></article>`;
      const t = TONO[a.tono] || TONO.azul;
      return `<article class="slide txt ${esc(a.tono === 'azul' ? '' : a.tono)}" data-color="${t[0]}"><img class="lg" src="img/logo-${t[1] === 'azul' ? 'azul' : 'blanco'}.png" alt="Filadelfia">
        <div class="tit">${esc(a.titulo)}</div>${a.acento ? `<div class="ace">${esc(a.acento)}</div>` : ''}${a.texto ? `<div class="txt">${esc(a.texto)}</div>` : ''}</article>`;
    }).join('')}</div>
      ${avisos.length > 1 ? `<div class="dots" id="dots">${avisos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</section>`;
  }
  html += `${demoBadge()}<main style="padding-top:16px">`;
  if (enVivo()) html += `<a class="vivo" href="${esc(D.iglesia.redes.youtube_vivo)}" target="_blank" rel="noopener"><span class="pulso"></span><div><b>Estamos en vivo</b><span>Únete a la reunión de adoración por YouTube</span></div></a>`;
  html += `<div class="section-title">Versículo del día</div><div class="verso"><div class="lbl">${esc(v.ref)}</div><blockquote>«${esc(v.texto)}»</blockquote><cite>Reina-Valera 1960</cite>
    <div class="row"><button class="btn small" data-a="guardar-verso">${guardado ? '✓ Guardado' : 'Guardar'}</button><button class="btn small" data-a="compartir-verso">Compartir</button></div></div>`;
  if (hoy.length) html += `<div class="section-title">Hoy</div><div class="card list">${hoy.map(r => filaReunion(r)).join('')}</div>`;
  if (ev.length) html += `<div class="section-title">Próximos eventos</div><div class="card list">${ev.map(filaEvento).join('')}</div>`;
  html += `<div class="section-title">Tu lugar</div><div class="grid2">
    <a class="tile jov" href="#/jovenes"><span class="ic">✦</span><div><b>Jóvenes</b><small>Sábados 17:00</small></div></a>
    <a class="tile ala" href="#/alabanza"><span class="ic">♪</span><div><b>Alabanza</b><small>Ministerio</small></div></a>
    <a class="tile alt" href="#/muro"><span class="ic">🙏</span><div><b>Muro de oración</b><small>Oremos juntos</small></div></a>
    <a class="tile alt" href="#/horarios/turnos"><span class="ic">🗓</span><div><b>Turnos</b><small>Mi servicio</small></div></a></div></main>`;
  return { html, after: iniciarSlides };
}
let autoTimer = null, quitarResize = null;
function iniciarSlides() {
  const tr = $('#track'), dots = $('#dots'); if (!tr) return;
  const reales = [...tr.children], n = reales.length;
  let idx = 0, ultimo = 0, fin = null;      // idx = posición real (0..n-1)
  const W = () => tr.clientWidth;
  const pintar = i => [...(dots?.children || [])].forEach((d, k) => d.classList.toggle('on', k === i));
  // Carrusel infinito: copia del último al principio y del primero al final
  if (n > 1) {
    const cl = el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); return c; };
    tr.insertBefore(cl(reales[n - 1]), reales[0]); tr.appendChild(cl(reales[0]));
    const saltar = pos => { tr.style.scrollSnapType = 'none'; tr.scrollLeft = pos * W(); requestAnimationFrame(() => { tr.style.scrollSnapType = ''; }); };
    saltar(1);
    const reajustar = () => {
      const pos = Math.round(tr.scrollLeft / W());
      if (pos === 0) saltar(n); else if (pos === n + 1) saltar(1);
    };
    tr.addEventListener('scroll', () => {
      if (tr.scrollTop) tr.scrollTop = 0;   // nunca debe moverse en vertical
      const pos = Math.round(tr.scrollLeft / W());
      const i = (pos - 1 + n) % n; if (i !== idx) { idx = i; pintar(i); }
      clearTimeout(fin); fin = setTimeout(reajustar, 120);
    }, { passive: true });
    const alRedimensionar = () => { tr.style.scrollSnapType = 'none'; tr.scrollLeft = (idx + 1) * W(); requestAnimationFrame(() => { tr.style.scrollSnapType = ''; }); };
    window.addEventListener('resize', alRedimensionar);
    quitarResize = () => window.removeEventListener('resize', alRedimensionar);
  }
  const ir = pos => tr.scrollTo({ left: pos * W(), behavior: 'smooth' });
  ['pointerdown', 'touchstart', 'wheel'].forEach(ev => tr.addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true }));
  if (n > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) autoTimer = setInterval(() => { if (document.hidden || Date.now() - ultimo < 12000) return; ir(idx + 2); }, 6000);
}

function filaEvento(e) {
  const x = parseISO(e.fecha); const col = AREA_COLOR[e.area] || AREA_COLOR.iglesia;
  return `<div class="item"><div class="when"><b>${x.d}</b><small>${MESES[x.m - 1].slice(0, 3)}</small></div><div class="body">
    <b>${esc(e.titulo)} ${e.especial ? '<span class="tag">Especial</span>' : ''}</b><span>${diasHasta(e.fecha) < 14 ? '<b class="cuando">' + cuando(diasHasta(e.fecha)) + '</b> · ' : ''}${DIAS[x.wd]}${e.hora ? ' · ' + e.hora : ''}${e.lugar ? ' · ' + esc(e.lugar) : ''}</span>${e.detalle ? `<span style="display:block;margin-top:2px">${esc(e.detalle)}</span>` : ''}
    <div class="row" style="margin-top:8px"><button class="btn small" data-a="cal:${esc(e.id)}">+ Calendario</button></div></div><span class="dot" style="background:${col}"></span></div>`;
}

const SEG_H = [['#/horarios', 'Semana'], ['#/horarios/eventos', 'Eventos'], ['#/horarios/turnos', 'Turnos'], ['#/horarios/cumples', 'Cumpleaños']];
function vHorarios(sub) {
  const cur = '#/horarios' + (sub ? '/' + sub : '');
  let h = head('Horarios', 'y agenda', D.iglesia.direccion) + demoBadge() + `<main>${seg(SEG_H, cur)}`;
  const n = cl();
  if (!sub) {
    const orden = [0, 1, 2, 3, 4, 5, 6];
    for (const d of orden) {
      const rs = reunionesDe(d); if (!rs.length) continue;
      h += `<div class="card ${d === n.wd ? 'hoy' : ''}"><h3>${DIAS[d]} ${d === n.wd ? '<span class="tag">Hoy</span>' : ''}</h3><div class="list" style="margin-top:6px">${rs.map(filaReunion).join('')}</div></div>`;
    }
    h += `<div class="card"><h3>Cómo llegar</h3><p class="muted" style="margin:4px 0 0">${esc(D.iglesia.direccion)}</p>
      <div class="row"><a class="btn primary" href="${mapsApple()}" target="_blank" rel="noopener">Mapas de Apple</a><a class="btn" href="${mapsGoogle()}" target="_blank" rel="noopener">Google Maps</a></div></div>`;
  } else if (sub === 'eventos') {
    const ev = eventosFuturos();
    h += ev.length ? `<div class="card list">${ev.map(filaEvento).join('')}</div>` : `<div class="card">${empty('Sin eventos por ahora', 'Cuando se publiquen, aparecerán aquí.')}</div>`;
  } else if (sub === 'turnos') {
    h += `<div class="card"><label for="nom" style="margin-top:0">Mi nombre (para resaltar mis turnos)</label><input id="nom" value="${esc(cfg.nombre)}" placeholder="Como aparece en la lista" autocomplete="off"></div>`;
    const sem = (D.turnos.semanas || []).filter(s => s.fecha >= n.iso).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!sem.length) h += `<div class="card">${empty('Aún no hay turnos', 'Los publicamos aquí cada semana.')}</div>`;
    const yo = cfg.nombre.trim().toLowerCase();
    const norm = t => ' ' + String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
    const esMio = v => { const q = norm(yo).trim(); return !!q && norm(v).includes(' ' + q + ' '); };
    for (const s of sem) {
      const asg = s.asignaciones || {}; const mio = Object.values(asg).some(esMio);
      h += `<div class="card ${mio ? 'hoy' : ''}"><h3>${fechaLarga(s.fecha)} ${mio ? '<span class="tag">Te toca</span>' : ''}</h3><div class="list" style="margin-top:6px">${D.turnos.roles.map(r => {
        const v = asg[r] || '—'; const m = esMio(v);
        return `<div class="item" style="padding:9px 0"><div class="body"><span>${esc(r)}</span><b${m ? ' style="color:var(--accent)"' : ''}>${esc(v)}</b></div></div>`;
      }).join('')}</div></div>`;
    }
  } else if (sub === 'cumples') {
    const proximo = c => { const bis = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; const dia = (y) => (c.mes === 2 && c.dia === 29 && !bis(y)) ? 28 : c.dia;
      let f = Date.UTC(n.y, c.mes - 1, dia(n.y)); const hoy = Date.UTC(n.y, n.m - 1, n.d); if (f < hoy) f = Date.UTC(n.y + 1, c.mes - 1, dia(n.y + 1)); return Math.round((f - hoy) / 864e5); };
    const lista = (D.cumpleanos || []).map(c => ({ ...c, dd: proximo(c) })).sort((a, b) => a.dd - b.dd);
    h += lista.length ? `<div class="card list">${lista.map(c => `<div class="item"><div class="when"><b>${c.dia}</b><small>${MESES[c.mes - 1].slice(0, 3)}</small></div><div class="body"><b>${esc(c.nombre)}</b><span>${c.dd === 0 ? '¡Hoy! 🎉' : cuando(c.dd)}</span></div></div>`).join('')}</div>`
      : `<div class="card">${empty('Sin cumpleaños cargados', 'Se agregan con permiso de cada persona.')}</div>`;
  }
  return { html: h + '</main>', after() { const i = $('#nom'); if (i) i.addEventListener('input', () => { cfg.nombre = i.value; saveCfg(); }); i?.addEventListener('change', () => render()); } };
}

function vPredicas() {
  const ps = [...D.predicas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  let h = head('Prédicas', '', 'Vuelve a ver los cultos y toma notas') + `<main>`;
  for (const p of ps) {
    h += `<div class="card"><div class="video" data-yt="${esc(p.youtube)}"><button data-a="video:${esc(p.youtube)}" aria-label="Ver video" style="background-image:url(https://i.ytimg.com/vi/${encodeURIComponent(p.youtube)}/hqdefault.jpg)"><span>▶</span></button></div>
      <h3 style="margin-top:12px">${esc(p.titulo)}</h3><p class="muted">${fechaLarga(p.fecha)}${p.predicador ? ' · ' + esc(p.predicador) : ''}${p.pasaje ? ' · ' + esc(p.pasaje) : ''}</p>
      <div class="row"><button class="btn small primary" data-a="nota-de:${esc(p.id)}">Tomar notas</button><a class="btn small" href="https://youtu.be/${esc(p.youtube)}" target="_blank" rel="noopener">Abrir en YouTube</a></div></div>`;
  }
  h += `<a class="btn full" href="${esc(D.iglesia.redes.youtube)}" target="_blank" rel="noopener">Ver todos los cultos en YouTube</a></main>`;
  return { html: h };
}

// --- Mi espacio ---
const SEG_E = [['#/espacio', 'Oración'], ['#/espacio/notas', 'Notas'], ['#/espacio/versiculos', 'Versículos']];
const CATS = ['Por mí', 'Familia', 'Iglesia', 'Otros'];
function vEspacio(sub, arg) {
  const cur = '#/espacio' + (sub ? '/' + sub : '');
  let h = head('Mi', 'espacio', 'Privado: solo queda en tu teléfono') + `<main>`;
  if (sub === 'nota') return vNota(arg);
  h += seg(SEG_E, cur);
  if (!sub) {
    const ps = ls.get('oracion', []);
    h += `<div class="card"><form data-f="pet"><label for="pt" style="margin-top:0">Nueva petición</label><textarea id="pt" name="texto" style="min-height:76px" placeholder="¿Por qué quieres orar?" required></textarea>
      <label for="pc">Para</label><select id="pc" name="cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select><div class="row"><button class="btn primary" type="submit">Agregar</button></div></form></div>`;
    const act = ps.filter(p => !p.resp), res = ps.filter(p => p.resp);
    h += `<div class="section-title">Orando por</div>` + (act.length ? `<div class="card list">${act.map(petItem).join('')}</div>` : `<div class="card">${empty('Nada pendiente', 'Anota aquí lo que quieres presentar a Dios.')}</div>`);
    if (res.length) h += `<div class="section-title">Oraciones respondidas</div><div class="card list">${res.map(petItem).join('')}</div>`;
    h += `<a class="btn full" href="#/muro">Pedir que la iglesia ore por mí</a>`;
  } else if (sub === 'notas') {
    const ns = ls.get('notas', []).sort((a, b) => b.fecha.localeCompare(a.fecha));
    h += `<a class="btn primary full" href="#/espacio/nota/nueva">+ Nueva nota</a>`;
    h += ns.length ? `<div class="card list">${ns.map(n => `<a class="item" style="text-decoration:none" href="#/espacio/nota/${n.id}"><div class="when"><b>${parseISO(n.fecha).d}</b><small>${MESES[parseISO(n.fecha).m - 1].slice(0, 3)}</small></div><div class="body"><b>${esc(n.titulo || 'Sin título')}</b><span>${esc([n.pasaje, n.predicador].filter(Boolean).join(' · ') || (n.texto || '').slice(0, 60))}</span></div></a>`).join('')}</div>`
      : `<div class="card">${empty('Aún no tienes notas', 'Escribe lo que Dios te habla en cada culto.')}</div>`;
  } else if (sub === 'versiculos') {
    const vs = ls.get('versos', []);
    h += vs.length ? vs.map((v, i) => `<div class="verso"><div class="lbl">${esc(v.ref)}</div><blockquote style="font-size:1.25rem">«${esc(v.texto)}»</blockquote>
      <div class="row"><button class="btn small" data-a="compartir-guardado:${i}">Compartir</button><button class="btn small danger" data-a="quitar-verso:${i}">Quitar</button></div></div>`).join('')
      : `<div class="card">${empty('Sin versículos guardados', 'Toca «Guardar» en el versículo del día.')}</div>`;
  }
  return { html: h + '</main>' };
}
function petItem(p) {
  return `<div class="item petition ${p.resp ? 'done' : ''}"><button class="chk ${p.resp ? 'on' : ''}" data-a="pet-toggle:${p.id}" aria-label="Marcar como respondida">${p.resp ? '✓' : ''}</button>
    <div class="body"><b class="t">${esc(p.texto)}</b><span>${esc(p.cat)} · ${p.resp ? 'Respondida ' + fechaLarga(p.resp) : fechaLarga(p.fecha)}</span></div><button class="btn small danger" data-a="pet-del:${p.id}" aria-label="Borrar">✕</button></div>`;
}
function vNota(id) {
  const ns = ls.get('notas', []);
  const n = ns.find(x => x.id === id) || { id: uid(), fecha: cl().iso, titulo: '', predicador: '', pasaje: '', texto: '', ...(history.state?.nota || {}) };
  const pre = history.state?.nota;
  const nueva = !ns.some(x => x.id === n.id);
  const h = head(nueva ? 'Nueva' : 'Editar', 'nota', '', '#/espacio/notas') + `<main><div class="card"><form data-f="nota"><input type="hidden" name="id" value="${esc(n.id)}"><input type="hidden" name="fecha" value="${esc(n.fecha)}">
    <label for="nt" style="margin-top:0">Título</label><input id="nt" name="titulo" value="${esc(n.titulo)}">
    <label for="np">Pasaje</label><input id="np" name="pasaje" value="${esc(n.pasaje)}" placeholder="Ej: Filipenses 1:6">
    <label for="nd">Predicador</label><input id="nd" name="predicador" value="${esc(n.predicador)}">
    <label for="nx">Notas</label><textarea id="nx" name="texto" style="min-height:240px">${esc(n.texto)}</textarea>
    <div class="row"><button class="btn primary" type="submit">Guardar</button>${nueva ? '' : `<button class="btn" type="button" data-a="nota-share:${esc(n.id)}">Compartir</button><button class="btn danger" type="button" data-a="nota-del:${esc(n.id)}">Borrar</button>`}</div></form></div></main>`;
  return { html: h };
}

// --- Muro de oración (moderado: se publica lo que el equipo de oración aprueba) ---
function vMuro() {
  const items = D.muro || []; const orando = ls.get('orando', []);
  let h = head('Muro de', 'oración', 'Oremos unos por otros', '#/mas') + demoBadge() + `<main>`;
  h += items.length ? items.map(m => `<div class="card"><p>${esc(m.texto)}</p><p class="muted" style="margin-top:4px">${esc(m.autor || 'Hermano de la iglesia')} · ${fechaLarga(m.fecha)}</p>
    <div class="row"><button class="btn small ${orando.includes(m.id) ? 'primary' : ''}" data-a="orando:${esc(m.id)}">${orando.includes(m.id) ? '🙏 Estoy orando' : '🙏 Voy a orar'}</button></div></div>`).join('')
    : `<div class="card">${empty('El muro está vacío', 'Aquí se publicarán las peticiones de la iglesia.')}</div>`;
  h += `<div class="card"><h3>Pedir que oren por ti</h3><p class="muted">Se lo enviamos al equipo de oración. Ellos deciden si se publica y con qué nombre.</p>
    <form data-f="muro"><label for="mt">Tu petición</label><textarea id="mt" name="texto" required style="min-height:90px"></textarea>
    <label class="switch" style="margin:10px 0 0;font-size:.85rem;border:0"><span>Que no aparezca mi nombre</span><input type="checkbox" name="anon" style="width:auto" checked></label>
    <div class="row"><button class="btn primary" type="submit">Enviar</button></div></form></div></main>`;
  return { html: h };
}

// --- Jóvenes ---
function vJovenes() {
  const j = D.jovenes, r = D.reuniones.find(x => x.id === 'jovenes'); const ev = eventosFuturos('jovenes');
  let h = `<section class="hero" style="background:linear-gradient(160deg,#f5a553,#F09537 50%,#b8601a)"><a class="back" href="#/inicio" style="color:#fff;text-decoration:none;font-weight:600;font-size:.85rem;display:block;margin-bottom:10px">← Inicio</a>
    <img class="logo" src="img/logo-blanco.png" alt="Filadelfia"><h1>Unión de <em>Jóvenes</em></h1><p>${DIAS[r.dia]}s a las ${r.hora} · ${esc(D.iglesia.direccion)}</p></section>${demoBadge()}<main>`;
  h += `<div class="section-title">Devocional de la semana</div><div class="card"><div class="tag" style="display:inline-block">${esc(j.devocional.pasaje)}</div>
    <h2 style="font-size:1.5rem;font-weight:800;margin-top:8px">${esc(j.devocional.titulo)}</h2><p class="serif" style="font-size:1.4rem;line-height:1.1">${esc(j.devocional.acento)}</p>
    <p class="muted" style="margin-top:8px">${esc(j.devocional.resumen)}</p><div class="list" style="margin-top:8px">${j.devocional.lecturas.map(l => `<div class="item" style="padding:9px 0"><div class="body"><b>${esc(l.ref)}</b><span>${esc(l.para)}</span></div></div>`).join('')}</div></div>`;
  if (j.pregunta) h += `<div class="section-title">Para conversar</div><div class="verso"><blockquote>${esc(j.pregunta)}</blockquote></div>`;
  h += `<div class="section-title">Próximas actividades</div>` + (ev.length ? `<div class="card list">${ev.map(filaEvento).join('')}</div>` : `<div class="card">${empty('Sin actividades por ahora', 'Aquí aparecerán retiros, salidas y encuentros.')}</div>`);
  return { html: h + '</main>' };
}

// --- Alabanza ---
function vAlabanza() {
  const a = D.alabanza; const n = cl();
  let h = head('Ministerio de', 'Alabanza', 'Ensayos y lista del domingo', '#/inicio') + demoBadge() + `<main>`;
  h += `<div class="section-title">Ensayos</div><div class="card list">${a.ensayos.map(e => `<div class="item"><span class="dot" style="background:var(--dorado)"></span><div class="when"><b>${e.hora}</b></div><div class="body"><b>${esc(e.nombre)}</b><span>${DIAS[e.dia]}${e.fin ? ' · hasta las ' + e.fin : ''}</span></div></div>`).join('')}</div>`;
  const s = a.domingo;
  h += `<div class="section-title">Lista del domingo${s.fecha ? ' · ' + fechaLarga(s.fecha) : ''}</div>` + (s.canciones.length
    ? `<div class="card list">${s.canciones.map((c, i) => `<div class="item"><div class="when"><b>${i + 1}</b></div><div class="body"><b>${esc(c)}</b></div></div>`).join('')}<div class="row"><button class="btn small" data-a="compartir-lista">Compartir al grupo</button></div></div>`
    : `<div class="card">${empty('Aún no hay lista', 'Se publicará durante la semana.')}</div>`);
  const roles = (D.turnos.semanas || []).filter(x => x.fecha >= n.iso).sort((x, y) => x.fecha.localeCompare(y.fecha))[0];
  if (roles?.asignaciones?.Alabanza) h += `<div class="section-title">Turno de alabanza</div><div class="card"><b>${fechaLarga(roles.fecha)}</b><p class="muted">${esc(roles.asignaciones.Alabanza)}</p></div>`;
  h += `<div class="card" style="border:1.5px dashed var(--line);box-shadow:none"><h3>Cancionero</h3><p class="muted">Letras y acordes con tono ajustable. Próximamente.</p></div>`;
  return { html: h + '</main>' };
}

// --- Más ---
function link(ic, t, s, href, ext) { return `<a class="linkrow" href="${esc(href)}" ${ext ? 'target="_blank" rel="noopener"' : ''}><span class="ic">${ic}</span><div><b>${esc(t)}</b><span>${esc(s)}</span></div><span class="chev">›</span></a>`; }
function vMas(sub) {
  const R = D.iglesia.redes, o = D.iglesia.ofrendas; const tieneOfr = o && (o.numero || o.banco);
  if (sub === 'nosotros') {
    return { html: head('Quiénes', 'somos', '', '#/mas') + `<main><div class="card"><h3>${esc(D.iglesia.nombre)} de ${esc(D.iglesia.lugar)}</h3><p style="margin-top:8px">Somos una iglesia bautista en La Florida, Santiago. Nuestro lema: <span class="serif" style="font-size:1.25rem">${esc(D.iglesia.lema)}</span>.</p>
      <p class="muted" style="margin-top:8px">Nos reunimos en ${esc(D.iglesia.direccion)}. Este año celebramos nuestro ${new Date().getFullYear() - D.iglesia.fundacion}° aniversario.</p></div>
      <div class="section-title">Comisiones</div><div class="card list">${D.comisiones.map(c => `<div class="item"><span class="dot" style="background:${c.color}"></span><div class="body"><b>${esc(c.nombre)}</b><span>${esc(c.detalle)}</span></div></div>`).join('')}</div></main>` };
  }
  if (sub === 'ajustes') {
    return { html: head('Ajustes', '', 'Tema y tamaño de letra', '#/mas') + `<main><div class="card"><h3>Tema</h3><div class="row">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, n]) => `<button class="btn ${cfg.tema === k ? 'primary' : ''}" data-a="tema:${k}">${n}</button>`).join('')}</div></div>
      <div class="card"><h3>Tamaño de letra</h3><div class="row" style="align-items:center"><button class="btn" data-a="tam:-1" aria-label="Más chica">A−</button><b style="flex:1;text-align:center">${cfg.tam}</b><button class="btn" data-a="tam:1" aria-label="Más grande">A+</button></div>
      <p class="muted" style="margin-top:10px">Así se ve este texto con el tamaño elegido.</p></div>
      <div class="card"><h3>Mis datos</h3><p class="muted">Tus notas y peticiones están solo en este teléfono.</p><div class="row"><button class="btn danger" data-a="borrar-todo">Borrar mis datos</button></div></div></main>` };
  }
  if (sub === 'instalar') {
    const ios = esIOS();
    return { html: head('Instalar', 'la app', 'Gratis, sin tienda de aplicaciones', '#/mas') + `<main>${standalone() ? '<div class="card">✓ Ya la estás usando como app.</div>' : ''}
      <div class="card"><h3>${ios ? 'En iPhone (Safari)' : 'En Android (Chrome)'}</h3><ol class="pasos">${ios
        ? '<li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elige <b>Agregar a pantalla de inicio</b>.</li><li>Toca <b>Agregar</b>. Listo: aparece el ícono de Filadelfia.</li>'
        : '<li>Abre esta página en <b>Chrome</b>.</li><li>Toca los <b>tres puntos</b> arriba a la derecha.</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li><li>Confirma. Listo.</li>'}</ol></div>
      <div class="card" style="text-align:center"><h3>Compártela con un hermano</h3><img class="qr" src="img/qr.png" alt="Código QR de la app" onerror="this.remove()"><p class="muted">Que apunte la cámara aquí.</p></div>
      <div class="card"><h3>${ios ? 'En Android' : 'En iPhone'}</h3><p class="muted">${ios ? 'Chrome → tres puntos → Instalar app.' : 'Safari → Compartir → Agregar a pantalla de inicio.'}</p></div></main>` };
  }
  let h = head('Más', '', D.iglesia.nombre) + `<main>
    <div class="card" style="padding:4px 16px">${link('✦', 'Jóvenes', 'Unión de Jóvenes', '#/jovenes')}${link('♪', 'Ministerio de Alabanza', 'Ensayos y lista del domingo', '#/alabanza')}${link('🙏', 'Muro de oración', 'Pedir y orar', '#/muro')}</div>
    <div class="section-title">Nuestra iglesia</div><div class="card" style="padding:4px 16px">${link('⛪', 'Quiénes somos', 'Historia y comisiones', '#/mas/nosotros')}${link('📍', 'Cómo llegar', D.iglesia.direccion, mapsApple(), 1)}
      ${D.iglesia.whatsapp ? link('💬', 'Escríbenos por WhatsApp', 'Respondemos en el día', wa('Hola, escribo desde la app de Filadelfia.'), 1) : ''}${D.iglesia.correo ? link('✉️', 'Correo', D.iglesia.correo, 'mailto:' + D.iglesia.correo) : ''}</div>
    <div class="section-title">Síguenos</div><div class="card" style="padding:4px 16px">${link('▶', 'YouTube', '@ibfiladelfialf', R.youtube, 1)}${link('◎', 'Instagram', '@ibfiladelfia.lf', R.instagram, 1)}${link('f', 'Facebook', 'Iglesia Bautista Filadelfia de La Florida', R.facebook, 1)}${link('♫', 'TikTok', '@iglbautistafiladelfia', R.tiktok, 1)}${link('🔗', 'Todos nuestros horarios', 'Linktree', R.linktree, 1)}</div>`;
  if (tieneOfr) h += `<div class="section-title">Ofrendas</div><div class="card"><div class="list">${['banco', 'tipo', 'numero', 'rut', 'titular', 'correo'].filter(k => o[k]).map(k => `<div class="item" style="padding:8px 0"><div class="body"><span>${k[0].toUpperCase() + k.slice(1)}</span><b>${esc(o[k])}</b></div></div>`).join('')}</div><div class="row"><button class="btn small" data-a="copiar-ofrenda">Copiar datos</button></div></div>`;
  h += `<div class="section-title">La app</div><div class="card" style="padding:4px 16px">${link('📲', 'Instalar en mi teléfono', 'Gratis, sin tienda', '#/mas/instalar')}${link('Aa', 'Tema y tamaño de letra', 'Claro, oscuro y letra grande', '#/mas/ajustes')}
    <a class="linkrow" href="#" data-a="compartir-app"><span class="ic">↗</span><div><b>Compartir la app</b><span>Envía el enlace a un hermano</span></div><span class="chev">›</span></a></div>
    <p class="muted" style="text-align:center;margin-top:8px">Servir juntos en <span class="serif" style="font-size:1.1rem">amor a Dios</span></p></main>`;
  return { html: h };
}

// ---------- ruteo ----------
function render(irArriba = false) {
  if (!D) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/');
  const [p, s, a] = parts;
  let v, tab = p;
  switch (p) {
    case 'horarios': v = vHorarios(s); break;
    case 'predicas': v = vPredicas(); break;
    case 'espacio': v = vEspacio(s, a); break;
    case 'muro': v = vMuro(); tab = 'mas'; break;
    case 'jovenes': v = vJovenes(); tab = 'inicio'; break;
    case 'alabanza': v = vAlabanza(); tab = 'inicio'; break;
    case 'mas': v = vMas(s); break;
    default: v = vInicio(); tab = 'inicio';
  }
  cerrarHoja(); clearInterval(autoTimer); quitarResize?.(); quitarResize = null; const y = window.scrollY; document.documentElement.style.setProperty('--topc', p === 'jovenes' ? '#f5a553' : 'var(--bg)');
  $('#app').innerHTML = v.html; tabbar(tab); document.documentElement.style.setProperty('--tabh', $('#tabbar').offsetHeight + 'px'); v.after?.();
  window.scrollTo(0, irArriba === true ? 0 : y);   // solo sube al cambiar de pantalla; al tocar un botón se queda donde estaba
}
window.addEventListener('hashchange', () => render(true));

// ---------- acciones ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const [a, ...r] = el.dataset.a.split(':'); const arg = r.join(':');
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  const verso = () => versiculoDelDia();
  switch (a) {
    case 'ir': location.hash = '#' + arg; break;
    case 'guardar-verso': { const v = verso(), l = ls.get('versos', []); if (!l.some(x => x.ref === v.ref)) { l.unshift(v); ls.set('versos', l); toast('Guardado en Mi espacio'); } else toast('Ya lo tenías guardado'); render(); break; }
    case 'compartir-verso': { const v = verso(); compartir(`«${v.texto}»\n— ${v.ref} (RVR1960)\n\nIglesia Bautista Filadelfia`); break; }
    case 'compartir-guardado': { const v = ls.get('versos', [])[+arg]; if (v) compartir(`«${v.texto}»\n— ${v.ref} (RVR1960)`); break; }
    case 'quitar-verso': { const l = ls.get('versos', []); l.splice(+arg, 1); ls.set('versos', l); render(); break; }
    case 'cal': hojaCalendario(arg); break;
    case 'cerrar-hoja': cerrarHoja(); break;
    case 'cal-ics': { const ev = D.eventos.find(x => x.id === arg); const av = +($('#av')?.value ?? 60); ls.set('aviso-cal', av); cerrarHoja(); if (ev) entregarICS(ev, av); break; }
    case 'cal-compartir': { const ev = D.eventos.find(x => x.id === arg); cerrarHoja(); if (ev) compartir(`${ev.titulo}\n${fechaLarga(ev.fecha)}${ev.hora ? ' · ' + ev.hora : ''}\n${ev.lugar || D.iglesia.direccion}${ev.detalle ? '\n' + ev.detalle : ''}\n\nIglesia Bautista Filadelfia`, ev.titulo); break; }
    case 'video': { const box = el.closest('.video'); box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(arg)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video"></iframe>`; break; }
    case 'nota-de': { const p = D.predicas.find(x => x.id === arg); history.replaceState({ nota: { titulo: p.titulo, pasaje: p.pasaje, predicador: p.predicador, fecha: p.fecha } }, ''); location.hash = '#/espacio/nota/nueva'; break; }
    case 'nota-del': { if (confirm('¿Borrar esta nota?')) { ls.set('notas', ls.get('notas', []).filter(n => n.id !== arg)); location.hash = '#/espacio/notas'; } break; }
    case 'nota-share': { const n = ls.get('notas', []).find(x => x.id === arg); if (n) compartir(`${n.titulo}\n${[n.pasaje, n.predicador].filter(Boolean).join(' · ')}\n\n${n.texto}`, n.titulo); break; }
    case 'pet-toggle': { const l = ls.get('oracion', []); const p = l.find(x => x.id === arg); if (p) { p.resp = p.resp ? null : cl().iso; ls.set('oracion', l); if (p.resp) toast('¡Gloria a Dios!'); render(); } break; }
    case 'pet-del': { if (confirm('¿Borrar esta petición?')) { ls.set('oracion', ls.get('oracion', []).filter(x => x.id !== arg)); render(); } break; }
    case 'orando': { const l = ls.get('orando', []); const i = l.indexOf(arg); if (i < 0) l.push(arg); else l.splice(i, 1); ls.set('orando', l); render(); break; }
    case 'tema': cfg.tema = arg; saveCfg(); render(); break;
    case 'tam': cfg.tam = Math.max(14, Math.min(24, cfg.tam + +arg)); saveCfg(); render(); break;
    case 'borrar-todo': if (confirm('Se borrarán tus notas, peticiones y versículos de este teléfono. ¿Seguir?')) { Object.keys(localStorage).filter(k => k.startsWith('fil.') && k !== 'fil.ajustes').forEach(k => localStorage.removeItem(k)); toast('Datos borrados'); } break;
    case 'compartir-app': e.preventDefault(); compartir('Esta es la app de la Iglesia Bautista Filadelfia: ' + location.origin + location.pathname.replace(/index\.html$/, '')); break;
    case 'copiar-ofrenda': { const o = D.iglesia.ofrendas; navigator.clipboard?.writeText(Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')).then(() => toast('Copiado')); break; }
    case 'compartir-lista': { const s = D.alabanza.domingo; compartir(`Lista del domingo ${s.fecha ? fechaLarga(s.fecha) : ''}\n` + s.canciones.map((c, i) => `${i + 1}. ${c}`).join('\n'), 'Lista del domingo'); break; }
  }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(f));
  if (f.dataset.f === 'pet') { const l = ls.get('oracion', []); l.unshift({ id: uid(), texto: d.texto.trim(), cat: d.cat, fecha: cl().iso, resp: null }); ls.set('oracion', l); toast('Agregada'); render(); }
  if (f.dataset.f === 'nota') { const l = ls.get('notas', []); const i = l.findIndex(x => x.id === d.id); const n = { id: d.id, fecha: d.fecha, titulo: d.titulo, pasaje: d.pasaje, predicador: d.predicador, texto: d.texto }; if (i < 0) l.push(n); else l[i] = n; ls.set('notas', l); toast('Nota guardada'); history.replaceState(null, ''); location.hash = '#/espacio/notas'; }
  if (f.dataset.f === 'muro') {
    const txt = `Petición de oración${d.anon ? ' (sin nombre)' : ''}:\n${d.texto.trim()}`; const url = wa(txt);
    if (url) window.open(url, '_blank'); else compartir(txt, 'Petición de oración');
    f.reset();
  }
});

// ---------- arranque ----------
applyCfg();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { applyCfg(); if (D && cfg.tema === 'auto') render(); });
cargar().then(() => render()).catch(() => { $('#app').innerHTML = '<main><div class="card"><div class="empty"><span class="serif">Sin conexión</span>Abre la app una vez con internet para guardarla.</div></div></main>'; });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const tenia = !!navigator.serviceWorker.controller; let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tenia && !recargado) { recargado = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { });
}
