// Filadelfia · web app instalable. Sin servidor: todo vive en data/contenido.json y en el teléfono de cada persona.
import { PLANES, capitulos, citas } from './plan.js';
import { ESTILOS, LETRAS, COLORES, logoDe, sobra, abrirFoto, dibujar, aArchivo } from './imagen.js';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_PL = ['Domingos', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados'];
const DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// Color de cada organización: el oficial del corazón de su logo, más apagado. Los tonos de cada zona están en css/app.css ([data-zona]).
const AREA_COLOR = { iglesia: '#3F7CC4', jovenes: '#B85C0E', femenil: '#A2366F', ninez: '#438030', misiones: '#A63F40', alabanza: '#414E5C' };
const ZONAS = ['jovenes', 'femenil', 'ninez', 'misiones', 'alabanza'];
let zona = '';
const DEMO = new URLSearchParams(location.search).has('demo'), REVISAR = new URLSearchParams(location.search).has('revisar');

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 12));

// ---------- almacenamiento local ----------
const enMemoria = new Map();   // borradores que no cupieron en el teléfono: duran mientras la app siga abierta
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Lo guardado tiene que venir con la forma esperada: un dato dañado no puede dejar la app en blanco.
function conForma(k, v, d) {
  if (Array.isArray(d)) return Array.isArray(v) ? v.filter(x => k === 'orando' ? typeof x === 'string' : objeto(x)) : undefined;
  if (k === 'plan') return objeto(v) && Array.isArray(v.hechos) ? v : undefined;
  if (k === 'devocional') return objeto(v) ? Object.fromEntries(Object.entries(v).filter(([, l]) => Array.isArray(l))) : undefined;
  if (objeto(d)) return objeto(v) ? v : undefined;
  return v;
}
const ls = {
  get(k, d) {
    if (enMemoria.has(k)) return enMemoria.get(k);
    let crudo = null;
    try { crudo = localStorage.getItem('fil.' + k); if (!crudo) return d; const v = JSON.parse(crudo); if (v === null) return d; const ok = conForma(k, v, d); if (ok !== undefined) return ok; } catch { }
    // no se entiende: se aparta una copia antes de que algo nuevo lo reemplace
    try { if (crudo && !localStorage.getItem('fil.roto.' + k)) localStorage.setItem('fil.roto.' + k, crudo); } catch { }
    return d;
  },
  set(k, v) {
    try { localStorage.setItem('fil.' + k, JSON.stringify(v)); enMemoria.delete(k); return true; }
    catch (e) { if (k.startsWith('borrador.')) enMemoria.set(k, v); toast(e?.name === 'SecurityError' ? 'Tu navegador no deja guardar datos de esta app' : 'No se pudo guardar: tu teléfono no tiene espacio. Borra algo y vuelve a intentarlo'); return false; }
  },
  del(k) { enMemoria.delete(k); try { localStorage.removeItem('fil.' + k); } catch { } }
};
const cfg = { tema: 'auto', tam: 16, nombre: '', ...ls.get('ajustes', {}) };
cfg.tam = Math.max(14, Math.min(24, +cfg.tam || 16));
const esOscuro = () => cfg.tema === 'oscuro' || (cfg.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
function applyCfg() {
  const r = document.documentElement;
  r.dataset.theme = esOscuro() ? 'dark' : 'light';
  r.style.setProperty('--fs', cfg.tam + 'px');
  r.classList.toggle('letra-grande', cfg.tam >= 20);
  pintarZona();
}
// Al entrar a una organización, toda la app toma su color
function pintarZona() {
  const r = document.documentElement; if (zona) r.dataset.zona = zona; else delete r.dataset.zona;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--tira').trim() || '#194F90';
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
const cuando = d => d < 0 ? 'Empezó ayer' : d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d < 7 ? `En ${d} días` : d < 14 ? 'La próxima semana' : `En ${Math.round(d / 7)} semanas`;
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

// ---------- datos ----------
let D = null, ultimaCarga = 0;
// El JSON se edita a mano: lo que venga mal escrito se corrige o se salta, y nunca deja la app sin abrir.
// Con ?revisar en la dirección, Inicio muestra la lista de lo que se saltó.
let problemas = [];
const fechaOk = s => { const t = typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) ? new Date(s + 'T00:00Z') : null; return !!t && !isNaN(t) && t.toISOString().startsWith(s); };
// acepta 18:00, 18.00, 9:00, «18:00 hrs» y «6:00 pm»
const horaOk = v => { const m = /^\s*(\d{1,2})[:.h](\d\d)\s*(?:h|hrs?\.?|([ap])\.?\s?m\.?)?\s*$/i.exec(v ?? ''); if (!m) return ''; let h = +m[1]; if (m[3]) { if (h < 1 || h > 12) return ''; h = h % 12 + (m[3].toLowerCase() === 'p' ? 12 : 0); } return h < 24 && +m[2] < 60 ? String(h).padStart(2, '0') + ':' + m[2] : ''; };
function limpiar(d) {
  problemas = [];
  const mal = (k, x, q) => { problemas.push(`${k}: ${x?.titulo || x?.nombre || x?.reunion || x?.id || x?.fecha || 'sin nombre'} · ${q}`); return false; };
  const lista = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
  const conHora = (k, x) => { const hora = horaOk(x.hora); if (x.hora && !hora) mal(k, x, `la hora «${x.hora}» va como "18:00"`); return { ...x, hora }; };
  const conFecha = k => x => fechaOk(x.fecha) || mal(k, x, `la fecha «${x.fecha ?? ''}» va como "2026-12-24"`);
  for (const k of ['avisos', 'reuniones', 'cambios', 'eventos', 'predicas', 'muro', 'cumpleanos', 'versiculos', 'comisiones']) d[k] = lista(d[k]);
  d.iglesia = { direccion: '', ...d.iglesia, lat: Number(d.iglesia?.lat) || 0, lon: Number(d.iglesia?.lon) || 0 };
  d.iglesia.redes = Object.fromEntries(Object.entries(d.iglesia.redes || {}).filter(([k, u]) => /^https:\/\//.test(u) || (u && mal('redes', { id: k }, 'el enlace debe empezar con https://'))));
  d.comisiones = d.comisiones.map(c => ({ ...c, color: /^#[0-9a-f]{3,8}$/i.test(c.color) ? c.color : '#83AADE' }));
  d.avisos = d.avisos.filter(a => !a.hasta || fechaOk(a.hasta) || mal('avisos', a, `«hasta» va como "2026-12-24"`));
  d.reuniones = d.reuniones.map(x => ({ ...conHora('reuniones', x), dia: /^[0-6]$/.test(String(x.dia)) ? Number(x.dia) : -1 })).filter(x => (x.hora && x.dia >= 0) || mal('reuniones', x, 'falta la hora o el día'));
  d.cambios = d.cambios.filter(conFecha('cambios')).map(x => conHora('cambios', x)).filter(c => c.reunion === '*' || d.reuniones.some(r => r.id === c.reunion && r.dia === parseISO(c.fecha).wd) || mal('cambios', c, `no hay una reunión con ese id el ${fechaLarga(c.fecha)}`));
  d.eventos = d.eventos.filter(conFecha('eventos')).filter(x => x.titulo || mal('eventos', x, 'falta el título')).map((x, i) => ({ ...conHora('eventos', x), id: String(x.id || 'evento-' + i) }));
  const idVideo = v => (/(?:youtu\.be\/|[?&]v=|\/(?:live|embed|shorts)\/|^)([\w-]{11})(?![\w-])/.exec(String(v || '').trim()) || [])[1] || '';
  const videosOk = (k, v) => lista(v).map(x => ({ ...x, titulo: String(x.titulo || 'Video'), youtube: idVideo(x.youtube) })).filter(x => x.youtube || mal(k, x, 'el video de YouTube no se reconoce'));
  d.predicas = d.predicas.filter(conFecha('predicas')).map(x => {
    const youtube = idVideo(x.youtube);
    if (x.youtube && !youtube) mal('predicas', x, 'el video de YouTube no se reconoce');
    return { ...x, youtube, id: String(x.id || x.fecha), titulo: String(x.titulo || 'Culto') };
  });
  d.muro = d.muro.filter(conFecha('muro')).map((x, i) => ({ ...x, id: String(x.id || x.fecha + '-' + i) }));
  d.cumpleanos = d.cumpleanos.filter(x => (x.mes >= 1 && x.mes <= 12 && x.dia >= 1 && x.dia <= 31) || mal('cumpleanos', x, 'falta el día o el mes')).map(x => ({ ...x, mes: +x.mes, dia: +x.dia }));
  d.turnos = { roles: Array.isArray(d.turnos?.roles) ? d.turnos.roles : [], semanas: lista(d.turnos?.semanas).filter(conFecha('turnos')) };
  d.alabanza = { ...d.alabanza, videos: videosOk('alabanza', d.alabanza?.videos), listas: lista(d.alabanza?.listas).filter(x => (x.titulo && /^https:\/\//.test(x.url)) || mal('alabanza', x, 'la lista necesita título y un enlace que empiece con https://')), domingo: { ...d.alabanza?.domingo, canciones: Array.isArray(d.alabanza?.domingo?.canciones) ? d.alabanza.domingo.canciones : [] } };
  if (d.alabanza.domingo.fecha && !fechaOk(d.alabanza.domingo.fecha)) { mal('alabanza', d.alabanza.domingo, 'la fecha de la lista está mal escrita'); d.alabanza.domingo = { canciones: [] }; }
  const dv = d.jovenes?.devocional;
  d.jovenes = { ...d.jovenes, devocional: dv?.titulo ? { ...dv, lecturas: lista(dv.lecturas) } : null };
  if (d.misiones?.pasos && !Array.isArray(d.misiones.pasos)) mal('misiones', { id: 'pasos' }, 'va como una lista [ … ]');
  if (d.misiones?.versiculo && typeof d.misiones.versiculo !== 'object') mal('misiones', { id: 'versiculo' }, 'va como {"ref": "…", "texto": "…"}');
  d.misiones = { titulo: 'Avanzada', acento: 'Misionera', ...d.misiones, videos: videosOk('misiones', d.misiones?.videos), oracion: (Array.isArray(d.misiones?.oracion) ? d.misiones.oracion : []).filter(x => typeof x === 'string' && x.trim()), pasos: lista(d.misiones?.pasos).filter(conFecha('misiones')).filter(x => x.titulo || mal('misiones', x, 'falta el título')).map(x => conHora('misiones', x)).sort((a, b) => a.fecha.localeCompare(b.fecha)) };
  d.organizaciones = Object.fromEntries(['femenil', 'ninez'].map(k => { const o = d.organizaciones?.[k] || {}; return [k, { ...o, versiculo: o.versiculo?.texto ? o.versiculo : null, lecturas: { ...o.lecturas, titulo: o.lecturas?.titulo || (k === 'ninez' ? 'Para leer en familia' : 'Para leer juntas'), lista: lista(o.lecturas?.lista).filter(x => x.ref || mal(k, x, 'a la lectura le falta «ref»')) } }]; }));
  d.versiculos = d.versiculos.filter(v => v.texto && v.ref);
  if (!d.versiculos.length) d.versiculos = [{ ref: 'Salmo 23:1', texto: 'Jehová es mi pastor; nada me faltará.' }];
  return d;
}
async function cargar() {
  ultimaCarga = Date.now();
  const r = await fetch('data/contenido.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('contenido ' + r.status);
  const d = await r.json();
  if (DEMO) {
    try {
      const dm = await (await fetch('data/demo.json')).json();
      d.avisos = [...(dm.avisos || []), ...(d.avisos || [])];
      for (const k of ['eventos', 'turnos', 'cumpleanos', 'alabanza', 'muro']) if (dm[k]) d[k] = dm[k];
    } catch { }
  }
  D = limpiar(d);
}

// ---------- utilidades de interfaz ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
// devuelve 'enviado', 'copiado' o '' (cancelado o sin éxito)
async function compartir(texto, titulo = 'Filadelfia') {
  try { if (navigator.share) { await navigator.share({ title: titulo, text: texto }); return 'enviado'; } } catch (e) { if (e.name === 'AbortError') return ''; }
  try { await navigator.clipboard.writeText(texto); toast('Copiado'); return 'copiado'; } catch { toast('No se pudo copiar ni compartir. Inténtalo de nuevo'); return ''; }
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const ICON = {
  pez: '<path d="M2.500 12C7 5.500 14 6 21.500 16.500M2.500 12C7 18.500 14 18 21.500 7.500"/>',
  inicio: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  horarios: '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 3v3M16 3v3"/>',
  predicas: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l5 2.5-5 2.5z"/>',
  espacio: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  mas: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  lapiz: '<path d="M4.5 19.5l1-4.2L16 4.8l3.2 3.2L8.7 18.5z"/><path d="M13.8 7l3.2 3.2"/>',
  foto: '<path d="M4 5.5h16v13H4z"/><path d="M4 16l4.5-4.5 4 4 2.5-2.5 5 5"/><circle cx="15.5" cy="9.5" r="1.3"/>',
  marcador: '<path d="M7 4h10v16l-5-4-5 4z"/>', compartir: '<path d="M12 15V4M8 7.5L12 3.5l4 4"/><path d="M6 11v8.5h12V11"/>',
  imagen: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 3.5 2.5L16 12l4.5 4"/>',
  mapa: '<path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>',
  orar: '<path d="M4.5 5h15v11.500H12L7.500 20v-3.500h-3z"/><path d="M12 13.500s-3-1.700-3-3.800a1.600 1.600 0 0 1 3-.8 1.600 1.600 0 0 1 3 .8c0 2.100-3 3.800-3 3.800z"/>',
  libro: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.500-.3 6.500.2 8.500 1.800 2-1.600 5-2.100 8.500-1.800V4.800C17 4.500 14 5 12 6.500z"/><path d="M12 6.500V20"/>',
  mano: '<path d="M4 12c0-5 3.500-8 8-8s8 3 8 8-3.500 8-8 8c-1.400 0-2.700-.3-3.800-.9L4 20l1-3.600A8 8 0 0 1 4 12z"/>',
  personas: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19.500c.4-3.600 2.600-5.500 6-5.500s5.600 1.900 6 5.500"/><path d="M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.500 14.400c2 .7 3.200 2.400 3.500 5.100"/>',
  musica: '<circle cx="7" cy="17.500" r="2.600"/><circle cx="17" cy="15.500" r="2.600"/><path d="M9.600 17.500V6.500l10-2v11"/>',
  chispa: '<path d="M12 3.500l2 6.500 6.500 2-6.500 2-2 6.500-2-6.500-6.500-2L10 10z"/>',
  telefono: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>', letra: '<path d="M3 18L8 6l5 12M4.800 14h6.400"/><circle cx="17.500" cy="15" r="3"/><path d="M20.500 11.500V18"/>',
  enlace: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  camara: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.600"/><path d="M16.600 7.400h.01"/>',
  facebook: '<path d="M14.500 8.500H16V5.200h-2.300c-2.300 0-3.500 1.400-3.500 3.600V11H8v3.200h2.200V21h3.300v-6.800h2.300l.5-3.200h-2.800V9.500c0-.7.3-1 1-1z"/>',
  play: '<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>', lupa: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  correo: '<rect x="3.500" y="5.500" width="17" height="13" rx="3"/><path d="M4.500 8l7.500 5.500L19.500 8"/>', turnos: '<path d="M4 6.500l1.500 1.500L8 5.500M4 12.500L5.500 14 8 11.500M4 18.500L5.500 20 8 17.500M11.500 7H20M11.500 13H20M11.500 19H20"/>',
  sobre: '<path d="M4 5.500h16v11H11l-4.500 3.500v-3.500H4z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', ir: '<path d="M9 5.500l6.500 6.500L9 18.500"/>', pausa: '<path d="M9 6v12M15 6v12"/>'
};
const ic = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const TABS = [['inicio', 'Inicio'], ['horarios', 'Horarios'], ['predicas', 'Prédicas'], ['espacio', 'Mi espacio'], ['mas', 'Más']];
function tabbar(active) {
  $('#tabbar').innerHTML = TABS.map(([k, n]) =>
    `<a href="#/${k}" class="${k === active ? 'on' : ''}" ${k === active ? ' aria-current="page"' : ''}>${ic(k)}${n}</a>`).join('');
}
const head = (t, acento, sub, back) => `<header class="page-head">${back ? `<a class="back" href="${back}">← Volver</a>` : ''}<h1>${esc(t)}${acento ? ` <em>${esc(acento)}</em>` : ''}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</header>`;
const titulo = (t, enlace, texto) => `<div class="section-title"><h2>${esc(t)}</h2>${enlace ? `<a href="${enlace}">${esc(texto)}</a>` : ''}</div>`;
const seg = (items, cur) => `<nav class="seg" aria-label="Apartados">${items.map(([h, n]) => `<a href="${h}" class="${h === cur ? 'on' : ''}"${h === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
const empty = (t, s) => `<div class="empty"><span class="serif">${esc(t)}</span>${esc(s)}</div>`;
const demoBadge = () => (DEMO ? '<div class="badge-demo">DATOS DE EJEMPLO</div>' : '') + (REVISAR ? `<div class="card cambio" style="margin:16px"><h2>Revisión del contenido</h2>${problemas.length ? `<ul>${problemas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>Todo está bien escrito.</p>'}</div>` : '');

// ---------- lógica de contenido ----------
function versiculoDelDia() {
  const n = cl(); const doy = Math.floor((Date.UTC(n.y, n.m - 1, n.d) - Date.UTC(n.y, 0, 0)) / 864e5);
  return D.versiculos[(doy + n.y) % D.versiculos.length];
}
// En vivo: 15 min antes y hasta 2 h después de una reunión o evento marcado con "vivo"
function enVivo() {
  const n = cl(), t = n.h * 60 + n.mi, en = (h, dias = 0) => t >= dias * 1440 + mins(h) - 15 && t <= dias * 1440 + mins(h) + 120;
  return reunionesEn(n.iso).find(r => r.vivo && !r.suspendida && en(r.hora)) || (D.eventos || []).find(e => e.vivo && e.hora && en(e.hora, diasHasta(e.fecha)));
}
const sumar = (iso, k) => { const x = parseISO(iso); return new Date(Date.UTC(x.y, x.m - 1, x.d + k)).toISOString().slice(0, 10); };
// Reuniones de una fecha concreta, con los cambios de esa fecha (D.cambios) ya aplicados
function reunionesEn(iso) {
  const cs = (D.cambios || []).filter(c => c.fecha === iso);
  return reunionesDe(parseISO(iso).wd).map(r => { const c = cs.find(x => x.reunion === r.id || x.reunion === '*'); return c ? { ...r, hora: c.hora || r.hora, suspendida: !!c.suspendida, nota: c.nota || (c.suspendida ? 'No habrá reunión este día' : 'Cambio de horario') } : r; }).sort((a, b) => mins(a.hora) - mins(b.hora));
}
function proximoDomingo() {
  const n = cl(), hoy = n.wd === 0 && reunionesEn(n.iso).some(r => !r.suspendida && mins(r.hora) + 90 > n.h * 60 + n.mi);
  return hoy ? n.iso : sumar(n.iso, 7 - n.wd);
}
function reunionesDe(dia) { return D.reuniones.filter(r => r.dia === dia).sort((a, b) => mins(a.hora) - mins(b.hora)); }
function eventosFuturos(area) {
  const n = cl(), hoy = n.iso, ahora = n.h * 60 + n.mi;
  return (D.eventos || []).filter(e => (e.hora ? diasHasta(e.fecha) * 1440 + mins(e.hora) + 120 > ahora : e.fecha >= hoy) && (!area || e.area === area)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
}
const pad2 = n => String(n).padStart(2, '0');
// inicio y fin del evento (2 h de duración; sin hora = todo el día)
function rango(e) {
  const f = e.fecha.replace(/-/g, '');
  if (!e.hora) { const x = parseISO(e.fecha); const sig = new Date(Date.UTC(x.y, x.m - 1, x.d + 1)); return { todo: true, ini: f, fin: `${sig.getUTCFullYear()}${pad2(sig.getUTCMonth() + 1)}${pad2(sig.getUTCDate())}` }; }
  const [h, m] = e.hora.split(':').map(Number), dia = h + 2 > 23 ? sumar(e.fecha, 1).replace(/-/g, '') : f;
  if (e.diario) { const t = Math.min(h * 60 + m + 15, 1439); return { todo: false, ini: `${f}T${pad2(h)}${pad2(m)}00`, fin: `${f}T${pad2(Math.floor(t / 60))}${pad2(t % 60)}00` }; }
  return { todo: false, ini: `${f}T${pad2(h)}${pad2(m)}00`, fin: `${dia}T${pad2((h + 2) % 24)}${pad2(m)}00` };
}
const cab = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Filadelfia//ES', 'BEGIN:VEVENT'];
const tIcs = s => String(s || '').replace(/\r/g, '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
// el formato pide líneas de 75 octetos como máximo
function plegar(l) { const enc = new TextEncoder(); let out = '', n = 0; for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; } return out; }
const sello = () => `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
function ics(e) {
  const r = rango(e);
  return [...cab, `UID:${e.id}@filadelfia`, sello(),
    r.todo ? `DTSTART;VALUE=DATE:${r.ini}` : `DTSTART:${r.ini}`, r.todo ? `DTEND;VALUE=DATE:${r.fin}` : `DTEND:${r.fin}`, ...(e.semanal ? ['RRULE:FREQ=WEEKLY'] : []), ...(e.diario ? ['RRULE:FREQ=DAILY'] : []), ...(e.menos?.length ? ['EXDATE:' + e.menos.join(',')] : []),
    `SUMMARY:${tIcs(e.titulo)}`, `LOCATION:${tIcs(e.diario ? '' : e.lugar || D.iglesia.direccion)}`, `DESCRIPTION:${tIcs(e.detalle)}`, ...(e.diario ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tIcs(e.titulo)}`, 'TRIGGER:PT0M', 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR'].map(plegar).join('\r\n');
}
function descargarICS(e) {
  const url = URL.createObjectURL(new Blob([ics(e)], { type: 'text/calendar' })); const a = document.createElement('a');
  a.href = url; a.download = 'filadelfia.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const mapsApple = () => `https://maps.apple.com/?q=${encodeURIComponent('Iglesia Bautista Filadelfia')}&ll=${D.iglesia.lat},${D.iglesia.lon}`;
const mapsGoogle = () => `https://www.google.com/maps/search/?api=1&query=${D.iglesia.lat},${D.iglesia.lon}`;
const mapa = () => esIOS() ? mapsApple() : mapsGoogle();
const waze = () => `https://waze.com/ul?ll=${D.iglesia.lat},${D.iglesia.lon}&navigate=yes`;
const wa = txt => D.iglesia.whatsapp ? `https://wa.me/${D.iglesia.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}` : '';

// ---------- pantallas ----------
// De las reuniones de hoy: cuál está en curso y cuáles ya terminaron
const momento = r => { const n = cl(), t = n.h * 60 + n.mi - mins(r.hora); return r.suspendida || t < 0 ? '' : t <= 90 ? 'Ahora' : 'Ya pasó'; };
const reloj = () => cl().iso + !!enVivo() + reunionesEn(cl().iso).map(momento).join();
function filaReunion(r, lugar) {
  const col = AREA_COLOR[r.area] || AREA_COLOR.iglesia;
  return `<div class="item reunion${r.suspendida ? ' susp' : ''}" style="--c:${col}"><div class="when"><b>${r.hora}</b></div>
    <div class="body"><b>${esc(r.nombre)}${r.marca ? ` <span class="tag">${esc(r.marca)}</span>` : ''}</b>${r.online || lugar === true ? `<span>${esc(r.online || D.iglesia.direccion)}</span>` : ''}${r.nota ? `<span class="nota">${esc((r.suspendida && !/no habr|suspend/i.test(r.nota) ? 'Suspendida · ' : '') + r.nota)}</span>` : ''}</div></div>`;
}
// La semana en una tira: hoy y los seis días que siguen
let diaSel = null;
function semana() {
  const hoy = cl().iso, dias = Array.from({ length: 7 }, (_, i) => sumar(hoy, i));
  if (!dias.includes(diaSel)) diaSel = hoy;
  const cosas = iso => [...reunionesEn(iso), ...(D.eventos || []).filter(e => e.fecha === iso)];
  const rs = reunionesEn(diaSel), ev = (D.eventos || []).filter(e => e.fecha === diaSel);
  return `${titulo('Esta semana', '#/horarios', 'Ver horarios')}<div class="card semana"><div class="dias" role="group" aria-label="Elegir día">${dias.map(d => { const x = parseISO(d); return `<button data-a="dia:${d}" aria-pressed="${d === diaSel}" aria-label="${d === hoy ? 'Hoy' : DIAS_CORTO[x.wd]} ${x.d}, ${fechaLarga(d)}"><small>${d === hoy ? 'Hoy' : DIAS_CORTO[x.wd]}</small> <b>${x.d}</b><i class="${cosas(d).length ? 'si' : ''}"></i></button>`; }).join('')}</div>
    <div class="list">${rs.map(r => filaReunion(diaSel === hoy ? { ...r, marca: momento(r) } : r)).join('')}${ev.map(filaEvento).join('')}${!rs.length && !ev.length ? `<p class="libre">Sin reuniones este ${DIAS[parseISO(diaSel).wd].toLowerCase()}.${proxima(diaSel)}</p>` : ''}</div></div>`;
}
// Desde un día vacío: la siguiente reunión que sí se hace
function proxima(desde) {
  for (let iso = sumar(desde, 1); iso <= sumar(cl().iso, 6); iso = sumar(iso, 1)) {
    const r = reunionesEn(iso).find(x => !x.suspendida);
    if (r) return ` <button class="enlace" data-a="dia:${iso}">La próxima: ${DIAS[parseISO(iso).wd].toLowerCase()} ${parseISO(iso).d}, ${esc(r.nombre)} a las ${r.hora}</button>`;
  }
  return '';
}
function domingo(conFoto) {
  const f = proximoDomingo(), esHoy = f === cl().iso, x = parseISO(f), vivas = reunionesEn(f).filter(r => !r.suspendida), tarde = vivas.filter(r => mins(r.hora) >= 600), rs = (tarde.length ? tarde : vivas).slice(0, 2);
  const sin = !reunionesEn(f).some(r => !r.suspendida), nota = sin && reunionesEn(f)[0]?.nota;
  const horas = sin ? `<p class="aviso-sin">${esc(nota || 'No habrá reunión este día')}</p>` : `<div class="horas">${rs.map(r => `<div><b>${r.hora}</b><span>${esc(r.nombre)}</span></div>`).join('')}</div>` + reunionesEn(f).filter(r => r.nota).map(r => `<p class="aviso-sin">${esc(`${r.nombre}: ${r.suspendida && !/no habr|suspend/i.test(r.nota) ? 'suspendida · ' : ''}${r.nota}`)}</p>`).join('');
  const botones = `<div class="row"><a class="btn claro" href="${mapa()}" target="_blank" rel="noopener">${ic('mapa')}Cómo llegar</a><a class="btn linea" href="#/visita">Es mi primera vez</a></div>`;
  return `<section class="portada${conFoto ? ' foto' : ' corta'}" aria-label="Próximo domingo"><div class="dentro"><p class="sobre">${DIAS[x.wd]} ${x.d} de ${MESES[x.m - 1]}</p><h2><em>${esHoy ? 'Hoy' : 'Este domingo'}</em> ${sin ? 'no hay reunión' : 'nos vemos'}</h2>${horas}${botones}</div></section>`;
}
// Miniatura en la mejor calidad que tenga el video (1280 px). Si YouTube no la tiene responde una imagen gris de 120 px: se baja a la siguiente.
const CALIDADES = ['maxresdefault', 'sddefault', 'hqdefault'];
const urlMini = (id, k) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${CALIDADES[k]}.jpg`;
const miniatura = (id, extra = '') => `<img src="${urlMini(id, 0)}" data-yt="${esc(id)}" data-k="0" alt="" ${extra}referrerpolicy="no-referrer">`;
function bajarCalidad(e) {
  const i = e.target;
  if (!i.dataset?.yt || (e.type === 'load' && i.naturalWidth > 120)) return;
  const k = +i.dataset.k + 1;
  if (k < CALIDADES.length) { i.dataset.k = k; i.src = urlMini(i.dataset.yt, k); }
}
for (const t of ['load', 'error']) document.addEventListener(t, bajarCalidad, true);
function tarjetaPredica(p, grande) {
  const x = parseISO(p.fecha), sub = `${p.titulo.includes(`${x.d} de ${MESES[x.m - 1]}`) ? DIAS[x.wd] : fechaLarga(p.fecha)}${p.predicador ? ' · ' + p.predicador : ''}${p.pasaje ? ' · ' + p.pasaje : ''}`;
  const tiene = ls.get('notas', []).some(n => n.predica === p.id);
  const notas = `<a class="btn small" href="#/espacio/nota/de-${esc(p.id)}">${tiene ? 'Mis notas' : 'Tomar notas'}</a>`;
  if (grande) return `<div class="card predica"><div class="video"><button data-a="video:${esc(p.youtube)}" aria-label="Ver ${esc(p.titulo)}">${miniatura(p.youtube)}<span>${ic('play')}</span></button></div><h3 aria-level="2">${esc(p.titulo)}</h3><p class="muted">${esc(sub)}</p><div class="row">${notas}<a class="btn small" href="https://youtu.be/${esc(p.youtube)}" target="_blank" rel="noopener">Abrir en YouTube</a></div></div>`;
  const quien = [p.predicador, p.pasaje].filter(Boolean).join(' · ');
  return `<div class="item mini evento"><div class="when"><b>${x.d}</b><small>${MESES[x.m - 1].slice(0, 3)}</small></div><div class="body"><a class="ver" href="https://youtu.be/${esc(p.youtube)}" target="_blank" rel="noopener">${esc(p.titulo)}</a>${quien ? `<span>${esc(quien)}</span>` : ''}<a class="mas" href="#/espacio/nota/de-${esc(p.id)}">${tiene ? 'Mis notas' : 'Tomar notas'}</a></div><a class="redondo" href="https://youtu.be/${esc(p.youtube)}" target="_blank" rel="noopener" aria-label="Ver ${esc(p.titulo)} en YouTube">${ic('play')}</a></div>`;
}
const predicas = () => D.predicas.filter(p => p.youtube).sort((a, b) => b.fecha.localeCompare(a.fecha));

// La app se mudó a la cuenta de la iglesia. La dirección anterior sigue andando y avisa: lo guardado en el teléfono no pasa solo.
const NUEVA = 'https://iglesia-filadelfia.github.io/filadelfia-web/';
const VIEJA = location.hostname === 'felipealarcn.github.io';
const sitioApp = () => VIEJA ? NUEVA : location.origin + location.pathname.replace(/index\.html$/, '');
function vInicio() {
  const n = cl();
  const v = versiculoDelDia();
  const guardado = ls.get('versos', []).some(x => x.ref === v.ref);
  const ev = eventosFuturos().slice(0, 3);
  const avisos = D.avisos.filter(a => !a.hasta || a.hasta >= n.iso);
  const TONO = { azul: ['#2260ad', 'blanco'], dorado: ['#f3cc7a', 'negro'], naranja: ['#f5a553', 'negro'], rojo: ['#b93033', 'blanco'] };
  let html = `<header class="topbar"><h1><img src="img/${esOscuro() ? 'logo-blanco' : 'logo-azul'}.png" alt="Iglesia Bautista Filadelfia" width="122" height="32"></h1><span>${cfg.tam >= 20 ? `${DIAS_CORTO[n.wd]} ${n.d} ${MESES[n.m - 1].slice(0, 3)}` : `${DIAS[n.wd]} ${n.d} de ${MESES[n.m - 1]}`}</span></header>`;
  if (avisos.length) {
    html += `<section class="slides" id="slides" role="region" aria-roledescription="carrusel" aria-label="Avisos"><div class="track" id="track" tabindex="0">${avisos.map((a, i) => {
      const g = `role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${avisos.length}"`;
      if (a.imagen) return `<article class="slide" ${g}><img class="bgi" src="${esc(a.imagen)}" alt="" aria-hidden="true" draggable="false" loading="eager" decoding="async"><img class="fgi" src="${esc(a.imagen)}" alt="${esc(a.alt || a.titulo || 'Aviso')}" draggable="false" decoding="async"></article>`;
      const t = TONO[a.tono] || TONO.azul;
      return `<article ${g} class="slide txt ${esc(a.tono === 'azul' ? '' : a.tono)}" data-color="${t[0]}"><img class="lg" src="img/logo-${t[1]}.png" alt="Filadelfia">
        <div class="tit">${esc(a.titulo)}</div>${a.acento ? `<div class="ace">${esc(a.acento)}</div>` : ''}${a.texto ? `<div class="txt">${esc(a.texto)}</div>` : ''}</article>`;
    }).join('')}</div>
      ${avisos.length > 1 ? `<div class="dots" id="dots">${avisos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><button class="pausa" data-a="pausar" aria-pressed="${pausado}" aria-label="Pausar avisos">${ic(pausado ? 'play' : 'pausa')}</button>` : ''}</section>`;
  }
  html += demoBadge() + domingo(!avisos.length) + '<main>';
  if (VIEJA) html += `<div class="card links">${link('telefono', 'La app tiene una dirección nueva', 'Cámbiate en un minuto, sin perder nada', '#/mas/mudanza')}</div>`;
  const vivo = enVivo();
  if (vivo) html += `<a class="vivo" href="${esc(D.iglesia.redes.youtube_vivo)}" target="_blank" rel="noopener"><span class="pulso"></span><div><b>Estamos en vivo</b><span>${esc(vivo.nombre || vivo.titulo)} por YouTube</span></div></a>`;
  html += `<nav class="accesos" aria-label="Accesos directos">${[['pez', 'Misiones', '#/misiones'], ['musica', 'Canciones', '#/alabanza'], ['orar', 'Oración', '#/muro'], ['lupa', 'Buscar', '#/buscar']].map(([i, t, u]) => `<a href="${u}"><span class="ic">${ic(i)}</span>${t}</a>`).join('')}</nav>`;
  html += semana();
  html += `<section class="verso dia" aria-label="Versículo del día"><h2 class="lbl">Versículo del día</h2><blockquote>${esc(v.texto)}</blockquote><cite>${esc(v.ref)}${citas(v.ref)[0].cap ? ` <a href="${citas(v.ref)[0].cap}" target="_blank" rel="noopener">Leer el capítulo</a>` : ''}</cite>
    <div class="row"><button class="btn small" data-a="guardar-verso" aria-pressed="${guardado}">${ic(guardado ? 'check' : 'marcador')}${guardado ? 'Guardado' : 'Guardar'}</button><button class="btn small" data-a="compartir-verso">${ic('compartir')}Enviar</button><button class="btn small" data-a="imagen:dia">${ic('imagen')}Imagen</button></div></section>`;
  const reu = id => (j => j ? `${DIAS_PL[j.dia]} ${j.hora}` : '')(D.reuniones.find(x => x.id === id));
  html += titulo('Tu lugar') + `<div class="grid2">${[['jovenes', 'Jóvenes', reu('jovenes') || 'Unión de Jóvenes', 'blanco', 'jovenes'], ['femenil', 'Femenil', reu('femenil') || 'Unión Femenil', 'blanco', 'union-femenil'], ['ninez', 'Niñez', 'Y adolescencia', 'blanco', 'ninez-y-adolescencia'], ['alabanza', 'Alabanza', 'Letras y videos', 'blanco', 'alabanza'], ['misiones', 'Misiones', [D.misiones.titulo, D.misiones.acento, D.misiones.anio].filter(Boolean).join(' '), 'blanco', 'misiones']].map(([k, t, d, c, l]) => `<a class="tile" data-org="${k}" href="#/${k}"><img src="img/com/${l}-${c}.png" alt=""><b>${t}</b><small>${esc(d)}</small></a>`).join('')}</div>`;
  const dv = D.jovenes.devocional, leidas = (ls.get('devocional', {})[dv?.titulo] || []).length;
  if (dv?.lecturas?.length) html += `<a class="card invita" href="#/jovenes"><span class="ic">${ic('chispa')}</span><div><b>${esc(dv.titulo)}</b><span>Devocional de jóvenes · ${leidas ? `${leidas} de ${dv.lecturas.length} lecturas` : `${dv.lecturas.length} lecturas cortas`}</span></div>${ic('ir')}</a>`;
  if (ev.length) html += titulo('Próximos eventos', '#/horarios/eventos', 'Ver todos') + `<div class="card list">${ev.map(filaEvento).join('')}</div>`;
  const p = predicas()[0];
  if (p) html += titulo('Último culto', '#/predicas', 'Ver más') + tarjetaPredica(p, true);
  html += tarjetaPlan();
  html += `<div class="card links">${link('mano', '¿Primera vez?', 'Lo que necesitas para visitarnos', '#/visita')}<button class="linkrow" data-a="invitar:domingo"><span class="ic">${ic('compartir')}</span><div><b>Invita a alguien</b><span>Envía el día, la hora y la dirección</span></div>${ic('ir')}</button>${(D.turnos.semanas || []).some(s => s.fecha >= n.iso) ? link('turnos', 'Turnos', 'Revisa cuándo te toca servir', '#/horarios/turnos') : ''}</div></main>`;
  return { html, after: iniciarSlides };
}
let autoTimer = null, quitarResize = null, pausado = false;
function iniciarSlides() {
  const tr = $('#track'), dots = $('#dots'); if (!tr) return;
  const reales = [...tr.children], n = reales.length;
  let idx = 0, ultimo = 0, fin = null;      // idx = posición real (0..n-1)
  const W = () => tr.clientWidth;
  const pintar = i => [...(dots?.children || [])].forEach((d, k) => d.classList.toggle('on', k === i));
  // Carrusel infinito: copia del último al principio y del primero al final
  if (n > 1) {
    const cl = el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.inert = true; return c; };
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
  if (n > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) autoTimer = setInterval(() => { if (pausado || document.hidden || Date.now() - ultimo < 12000) return; ir(idx + 2); }, 6000);
}

function filaEvento(e) {
  const x = parseISO(e.fecha); const col = AREA_COLOR[e.area] || AREA_COLOR.iglesia;
  return `<div class="item evento" style="--c:${col}"><div class="when"><b>${x.d}</b><small>${MESES[x.m - 1].slice(0, 3)}</small></div><div class="body">
    <b>${esc(e.titulo)} ${e.especial ? '<span class="tag">Especial</span>' : ''}</b><span>${diasHasta(e.fecha) < 14 ? '<b class="cuando">' + cuando(diasHasta(e.fecha)) + '</b> · ' : ''}${DIAS[x.wd]}${e.hora ? ' · ' + e.hora : ''}${e.lugar ? ' · ' + esc(e.lugar) : ''}</span>${e.detalle ? `<span style="display:block;margin-top:2px">${esc(e.detalle)}</span>` : ''}
    <div class="row"><button class="btn small" data-a="ics:${esc(e.id)}">${ic('calendario')}Al calendario</button><button class="btn small" data-a="compartir-evento:${esc(e.id)}">${ic('compartir')}Invitar</button></div></div></div>`;
}

const SEG_H = [['#/horarios', 'Semana'], ['#/horarios/eventos', 'Eventos'], ['#/horarios/turnos', 'Turnos'], ['#/horarios/cumples', 'Cumpleaños']];
function vHorarios(sub) {
  const cur = '#/horarios' + (sub ? '/' + sub : '');
  const n = cl(), hay = { '#/horarios/turnos': D.turnos.semanas.some(s => s.fecha >= n.iso), '#/horarios/cumples': D.cumpleanos.length };
  let h = head('Horarios', 'y agenda', D.iglesia.direccion) + demoBadge() + `<main>${seg(SEG_H.filter(([u]) => u === cur || (hay[u] ?? true)), cur)}`;
  if (!sub) {
    const cambios = (D.cambios || []).filter(c => c.fecha >= n.iso).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (cambios.length) h += `<div class="card cambio"><h2>Cambios de estos días</h2><div class="list">${cambios.map(c => { const r = D.reuniones.find(x => x.id === c.reunion); return `<div class="item"><div class="body"><b>${fechaLarga(c.fecha)}${r ? ' · ' + esc(r.nombre) : ''}</b><span>${esc([c.suspendida ? 'No habrá reunión' : c.hora ? 'Nuevo horario: ' + c.hora : '', c.nota].filter(Boolean).join(' · '))}</span></div></div>`; }).join('')}</div></div>`;
    for (const d of [0, 1, 2, 3, 4, 5, 6]) {
      const f = sumar(n.iso, (d - n.wd + 7) % 7), rs = reunionesEn(f), x = parseISO(f); if (!rs.length) continue;
      h += `<div class="card dia ${d === n.wd ? 'hoy' : ''}"><h2>${DIAS[d]}${rs.some(r => r.nota) ? ` ${x.d} de ${MESES[x.m - 1]}` : ''} ${d === n.wd ? '<span class="tag">Hoy</span>' : ''}</h2><div class="list">${rs.map(r => filaReunion(r).replace(/<\/div>$/, `<button class="redondo" data-a="semanal:${esc(r.id)}" aria-label="Agregar ${esc(r.nombre)} a mi calendario, todas las semanas">${ic('calendario')}</button></div>`)).join('')}</div>${rs.some(r => r.online && !r.suspendida) ? `<a class="mas" href="${contacto('Hola, ¿me envían el enlace del estudio bíblico?')}" target="_blank" rel="noopener">Pedir el enlace para entrar</a>` : ''}</div>`;
    }
    h += `<p class="muted pie">Toca el calendario para guardar una reunión en tu teléfono, todas las semanas.</p><div class="card"><h2>Cómo llegar</h2><p class="muted">${esc(D.iglesia.direccion)}</p>
      <div class="row"><a class="btn primary" href="${mapa()}" target="_blank" rel="noopener">${ic('mapa')}Abrir mapa</a><a class="btn" href="${waze()}" target="_blank" rel="noopener">Waze</a><button class="btn" data-a="copiar-direccion">Copiar dirección</button></div></div>`;
  } else if (sub === 'eventos') {
    const ev = eventosFuturos();
    h += ev.length ? `<div class="card list">${ev.map(filaEvento).join('')}</div>` : `<div class="card">${empty('Sin eventos con fecha', 'Cuando se publiquen, aparecerán aquí.')}</div>`;
    if (avanzadaVigente()) h += titulo('Más adelante') + `<div class="card list">${filaAvanzada(true)}</div>`;
  } else if (sub === 'turnos') {
    const sem = (D.turnos.semanas || []).filter(s => s.fecha >= n.iso).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!sem.length) h += `<div class="card">${empty('Aún no hay turnos', 'Los publicamos aquí cada semana.')}</div>`;
    else h += `<div class="card"><label for="nom" style="margin-top:0">Mi nombre (para resaltar mis turnos)</label><input id="nom" value="${esc(cfg.nombre)}" placeholder="Como aparece en la lista" autocomplete="off"></div>`;
    const yo = cfg.nombre.trim().toLowerCase();
    const norm = t => ' ' + String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
    const esMio = v => { const q = norm(yo).trim(); return !!q && norm(v).includes(' ' + q + ' '); };
    for (const s of sem) {
      const asg = s.asignaciones || {}; const mio = Object.values(asg).some(esMio);
      h += `<div class="card ${mio ? 'hoy' : ''}"><h2>${fechaLarga(s.fecha)} ${mio ? '<span class="tag">Te toca</span>' : ''}</h2><div class="list" style="margin-top:6px">${D.turnos.roles.map(r => {
        const v = asg[r] || '—'; const m = esMio(v);
        return `<div class="item" style="padding:9px 0"><div class="body"><span>${esc(r)}</span><b${m ? ' style="color:var(--accent)"' : ''}>${esc(v)}</b></div></div>`;
      }).join('')}</div></div>`;
    }
  } else if (sub === 'cumples') {
    const proximo = c => { const bis = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; const dia = (y) => (c.mes === 2 && c.dia === 29 && !bis(y)) ? 28 : c.dia;
      let f = Date.UTC(n.y, c.mes - 1, dia(n.y)); const hoy = Date.UTC(n.y, n.m - 1, n.d); if (f < hoy) f = Date.UTC(n.y + 1, c.mes - 1, dia(n.y + 1)); return Math.round((f - hoy) / 864e5); };
    const lista = (D.cumpleanos || []).map(c => ({ ...c, dd: proximo(c) })).sort((a, b) => a.dd - b.dd);
    h += lista.length ? `<div class="card list">${lista.map(c => `<div class="item"><div class="when"><b>${c.dia}</b><small>${MESES[c.mes - 1].slice(0, 3)}</small></div><div class="body"><b>${esc(c.nombre)}</b><span>${c.dd === 0 ? '¡Es hoy!' : cuando(c.dd)}</span></div></div>`).join('')}</div>`
      : `<div class="card">${empty('Todavía no hay cumpleaños', 'Se agregan con el permiso de cada persona.')}</div>`;
  }
  return { html: h + '</main>', after() { const i = $('#nom'); if (i) i.addEventListener('input', () => { cfg.nombre = i.value; saveCfg(); }); i?.addEventListener('change', () => setTimeout(() => { if (location.hash === '#/horarios/turnos') render(); }, 350)); } };
}

function vPredicas() {
  const ps = predicas();
  let h = head('Prédicas', 'y cultos', 'Vuelve a verlos y toma notas') + `<main>`;
  if (!ps.length) h += `<div class="card">${empty('Aún no hay prédicas', 'Las publicamos después de cada culto.')}</div>`;
  else h += tarjetaPredica(ps[0], true);
  if (ps.length > 1) h += titulo('Anteriores') + `<div class="card list">${ps.slice(1).map(p => tarjetaPredica(p)).join('')}</div>`;
  h += `<a class="btn full" href="${esc(D.iglesia.redes.youtube)}" target="_blank" rel="noopener">Ver todos en YouTube</a></main>`;
  return { html: h };
}

// --- Mi espacio ---
const SEG_E = [['#/espacio', 'Oración'], ['#/espacio/lectura', 'Lectura'], ['#/espacio/notas', 'Notas'], ['#/espacio/versiculos', 'Versículos']];
const CATS = ['Por mí', 'Familia', 'Iglesia', 'Otros'];
function vEspacio(sub, arg) {
  const cur = '#/espacio' + (sub ? '/' + sub : '');
  let h = head('Mi', 'espacio', 'Privado: se guarda solo en este teléfono') + `<main>`;
  if (sub === 'nota') return vNota(arg);
  h += seg(SEG_E, cur);
  if (!sub) {
    const ps = ls.get('oracion', []);
    h += `<div class="card"><form data-f="pet"><label for="pt" style="margin-top:0">Nueva petición</label><textarea id="pt" name="texto" style="min-height:76px" placeholder="¿Por qué quieres orar?" required>${esc(aMedias('pet'))}</textarea>
      <label for="pc">Para</label><select id="pc" name="cat">${CATS.map(c => `<option>${c}</option>`).join('')}</select><div class="row"><button class="btn primary" type="submit">Agregar</button></div></form></div>`;
    const act = ps.filter(p => !p.resp), res = ps.filter(p => p.resp);
    h += titulo('Orando por') + (act.length ? `<div class="card list">${act.map(petItem).join('')}</div>` : `<div class="card">${empty('Nada pendiente', 'Anota aquí lo que quieres presentar a Dios.')}</div>`);
    if (res.length) h += titulo('Oraciones respondidas') + `<div class="card list">${res.map(petItem).join('')}</div>`;
    h += `<a class="btn full" href="#/muro">Pedir que la iglesia ore por mí</a>`;
  } else if (sub === 'notas') {
    const ns = ls.get('notas', []).sort((a, b) => b.fecha.localeCompare(a.fecha));
    h += `<a class="btn primary full" href="#/espacio/nota/nueva">+ Nueva nota</a>`;
    if (ns.length > 4) h += `<label class="buscar"><span class="sr">Buscar en mis notas</span>${ic('lupa')}<input id="buscar" type="search" placeholder="Buscar en mis notas" autocomplete="off"></label>`;
    h += ns.length ? `<div class="card list" id="lista-notas">${ns.map(n => `<a class="item" data-t="${esc(llano([n.titulo, n.pasaje, n.predicador, n.texto].join(' ')))}" style="text-decoration:none" href="#/espacio/nota/${n.id}"><div class="when"><b>${parseISO(n.fecha).d}</b><small>${MESES[parseISO(n.fecha).m - 1].slice(0, 3)}</small></div><div class="body"><b>${esc(n.titulo || 'Sin título')}</b><span>${esc([n.pasaje, n.predicador].filter(Boolean).join(' · ') || (n.texto || '').slice(0, 60))}</span></div></a>`).join('')}</div><p class="muted" id="sin-notas" role="status"></p>`
      : `<div class="card">${empty('Aún no tienes notas', 'Escribe lo que Dios te habla en cada culto.')}</div>`;
  } else if (sub === 'lectura') {
    h += vLectura(arg);
  } else if (sub === 'versiculos') {
    const vs = ls.get('versos', []);
    h += vs.length ? vs.map((v, i) => `<div class="verso"><blockquote>${esc(v.texto)}</blockquote><cite>${esc(v.ref)}</cite>
      <div class="row"><button class="btn small" data-a="compartir-guardado:${esc(v.ref)}">${ic('compartir')}Enviar</button><button class="btn small" data-a="imagen:${esc(v.ref)}">${ic('imagen')}Imagen</button><button class="btn small danger" data-a="quitar-verso:${esc(v.ref)}">Quitar</button></div></div>`).join('')
      : `<div class="card">${empty('Sin versículos guardados', 'Toca «Guardar» en el versículo del día.')}</div>`;
  }
  return { html: h + '</main>', after() { $('#buscar')?.addEventListener('input', e => { const q = llano(e.target.value).trim(); let k = 0; document.querySelectorAll('#lista-notas .item').forEach(x => { x.hidden = !x.dataset.t.includes(q); if (!x.hidden) k++; }); $('#lista-notas').hidden = !k; $('#sin-notas').textContent = k ? '' : 'No hay notas con esa búsqueda.'; }); } };
}
const llano = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// --- Lectura bíblica ---
function miPlan() {
  const g = ls.get('plan', null), plan = g && PLANES.find(p => p.id === g.id); if (!plan) return null;
  const caps = capitulos(plan), hechos = new Set(g.hechos || []); let sig = caps.findIndex((_, i) => !hechos.has(i));
  return { plan, caps, hechos, sig, pct: Math.round(hechos.size / caps.length * 100) };
}
const barra = m => `<div class="barra" role="progressbar" aria-label="Avance de lectura" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${m.pct}"><i style="width:${m.pct}%"></i></div>`;
function tarjetaPlan() {
  const m = miPlan();
  if (!m) return `<a class="card invita" href="#/espacio/lectura"><span class="ic">${ic('libro')}</span><div><b>Lee la Biblia, a tu ritmo</b><span>Elige un plan y marca cada capítulo</span></div>${ic('ir')}</a>`;
  return titulo('Tu lectura', '#/espacio/lectura', 'Ver plan') + `<div class="card">${m.sig < 0 ? `<h3>Terminaste ${esc(m.plan.nombre)}</h3><p class="muted">¡Gloria a Dios! Puedes elegir otro plan.</p>` : lecturaSig(m)}</div>`;
}
const lecturaSig = m => `<p class="muted">${esc(m.plan.nombre)} · ${m.hechos.size} de ${m.caps.length}</p><p class="grande">${esc(m.caps[m.sig].ref)}</p>${barra(m)}<div class="row"><a class="btn primary" href="${m.caps[m.sig].url}" target="_blank" rel="noopener">${ic('libro')}Leer</a><button class="btn" data-a="leido:${m.sig}">${ic('check')}Ya lo leí</button></div>`;
const librosTocados = new Map(); // libros que la persona abrió o cerró
document.addEventListener('click', e => { const d = e.target.closest?.('summary')?.parentElement; if (d?.dataset.libro) librosTocados.set(d.dataset.libro, !d.open); });
function vLectura(arg) {
  const m = miPlan();
  if (!m || arg === 'planes') return `<p class="intro">Sin fechas ni atrasos: avanzas un capítulo cuando puedas.</p><div class="card links">${PLANES.map(p => `<button class="linkrow" data-a="plan:${p.id}"><span class="ic">${ic('libro')}</span><div><b>${esc(p.nombre)}</b><span>${esc(p.detalle)}</span></div>${ic('ir')}</button>`).join('')}</div><p class="muted pie">Cada capítulo se abre en la Biblia de YouVersion (RVR1960).</p>`;
  const libros = new Map();
  m.caps.forEach((c, i) => { const l = c.ref.replace(/ \d+$/, ''); if (!libros.has(l)) libros.set(l, []); libros.get(l).push({ ...c, i }); });
  const actual = m.sig < 0 ? '' : m.caps[m.sig].ref.replace(/ \d+$/, '');
  const caps = cs => `<div class="caps">${cs.map(c => `<button data-a="cap:${c.i}" aria-pressed="${m.hechos.has(c.i)}" aria-label="${esc(c.ref)}">${c.ref.match(/\d+$/)[0]}</button>`).join('')}</div>`;
  const abierto = l => librosTocados.get(l) ?? l === actual;
  return `<div class="card">${m.sig < 0 ? `<p class="grande">¡Terminaste!</p><p class="muted">Leíste ${esc(m.plan.nombre)} completo.</p>` : lecturaSig(m) + recordatorio()}</div>${titulo(m.plan.nombre, '#/espacio/lectura/planes', 'Cambiar plan')}${libros.size === 1 ? caps([...libros.values()][0]) : `<div class="card libros">${[...libros].map(([l, cs]) => { const k = cs.filter(c => m.hechos.has(c.i)).length; return `<details data-libro="${esc(l)}" ${abierto(l) ? 'open' : ''}><summary><b>${esc(l)}</b><span>${k === cs.length ? ic('check') + '<i class="sr">Leído</i>' : `${k} de ${cs.length}`}</span></summary>${caps(cs)}</details>`; }).join('')}</div>`}`;
}
const recordatorio = () => `<details class="avisarme"><summary>Recordarme todos los días</summary><p class="muted">Tu calendario te avisa a la hora que elijas.</p><label for="hl">Hora</label><input id="hl" type="time" value="${esc(ls.get('hora-lectura', '') || '08:00')}"><div class="row"><button class="btn" data-a="recordar-lectura">${ic('calendario')}Agregar al calendario</button></div></details>`;
function petItem(p) {
  return `<div class="item petition ${p.resp ? 'done' : ''}"><button class="chk ${p.resp ? 'on' : ''}" data-a="pet-toggle:${p.id}" aria-label="Marcar como respondida" aria-pressed="${p.resp ? 'true' : 'false'}">${p.resp ? ic('check') : ''}</button>
    <div class="body"><b class="t">${esc(p.texto)}</b><span>${esc(p.cat)} · ${p.resp ? 'Respondida ' + fechaLarga(p.resp) : fechaLarga(p.fecha)}</span></div><button class="btn small danger" data-a="pet-del:${p.id}" aria-label="Borrar petición">${ic('x')}</button></div>`;
}
// Un borrador por nota: si se cierra la app a medio escribir, el texto sigue ahí
function vNota(id = 'nueva') {
  const ns = ls.get('notas', []);
  const pred = id.startsWith('de-') ? D.predicas.find(p => 'de-' + p.id === id) : null;
  const dv = id === 'devo' ? D.jovenes.devocional : null, liga = pred?.id || (dv ? 'devo-' + dv.titulo : '');
  const ya = ns.find(x => x.id === id || (liga && x.predica === liga));
  const n = { ...(ya || { id: uid(), fecha: pred?.fecha || cl().iso, titulo: pred?.titulo || dv?.titulo || '', predicador: pred?.predicador || '', pasaje: pred?.pasaje || dv?.pasaje || '', texto: '', predica: liga }) };
  const nueva = !ya, clave = 'borrador.' + (ya ? ya.id : id === 'devo' && liga ? liga : id), bor = ls.get(clave, null);
  if (bor) Object.assign(n, bor);
  const h = head(nueva ? 'Nueva' : 'Editar', 'nota', '', '#/espacio/notas') + `<main><div class="card"><form data-f="nota" data-clave="${esc(clave)}"><input type="hidden" name="predica" value="${esc(n.predica || '')}"><input type="hidden" name="id" value="${esc(n.id)}"><input type="hidden" name="fecha" value="${esc(n.fecha)}">
    <label for="nt" style="margin-top:0">Título</label><input id="nt" name="titulo" value="${esc(n.titulo)}">
    <label for="nx">Notas</label><textarea id="nx" name="texto" maxlength="50000" style="min-height:240px" placeholder="¿Qué me dice Dios hoy?">${esc(n.texto)}</textarea>
    <button class="btn small" type="button" data-a="nota-guia">Ayúdame con preguntas</button>
    <label for="np">Pasaje</label><input id="np" name="pasaje" value="${esc(n.pasaje)}" placeholder="Ej: Filipenses 1:6">
    <label for="nd">Predicador</label><input id="nd" name="predicador" value="${esc(n.predicador)}" placeholder="Opcional">
    <div class="row"><button class="btn primary" type="submit">Guardar</button>${nueva ? '' : `<button class="btn" type="button" data-a="nota-share:${esc(n.id)}">Compartir</button><button class="btn danger" type="button" data-a="nota-del:${esc(n.id)}">Borrar</button>`}</div></form></div></main>`;
  return { html: h, after() { const f = $('form[data-f=nota]'); f?.addEventListener('input', () => ls.set(clave, Object.fromEntries(new FormData(f)))); } };
}

// --- Muro de oración (moderado: se publica lo que el equipo de oración aprueba) ---
function vMuro() {
  const items = D.muro || []; const orando = ls.get('orando', []);
  let h = head('Muro de', 'oración', 'Oremos unos por otros', '#/mas') + demoBadge() + `<main>`;
  h += items.map(m => `<div class="card"><p>${esc(m.texto)}</p><p class="muted" style="margin-top:4px">${esc(m.autor || 'Hermano de la iglesia')} · ${fechaLarga(m.fecha)}</p>
    <div class="row"><button class="btn small ${orando.includes(m.id) ? 'primary' : ''}" data-a="orando:${esc(m.id)}" aria-pressed="${orando.includes(m.id)}">${ic('orar')}${orando.includes(m.id) ? 'Estoy orando' : 'Voy a orar'}</button></div></div>`).join('');
  h += `<div class="card"><h2>Pide que oren por ti</h2><p class="muted">${D.iglesia.whatsapp ? 'Le llega al equipo de oración por WhatsApp.' : 'Al tocar Enviar se abre el menú de compartir de tu teléfono: elige a tu líder o al grupo de oración.'} El equipo decide si se publica aquí.</p>
    <form data-f="muro"><label for="mt">Tu petición</label><textarea id="mt" name="texto" required style="min-height:90px">${esc(aMedias('muro'))}</textarea>
    <label class="switch" style="margin:10px 0 0;font-size:.85rem;border:0"><span>Si se publica, que sea sin mi nombre</span><input type="checkbox" name="anon" style="width:auto" checked></label><p class="muted">Quien la reciba sí verá que la enviaste tú.</p>
    <div class="row"><button class="btn primary" type="submit">Enviar</button></div></form></div>${items.length ? '' : '<p class="muted pie">Todavía no hay peticiones publicadas. Cuando las haya, aparecerán aquí.</p>'}</main>`;
  return { html: h };
}

// --- Jóvenes ---
const enlaces = (texto, clase) => citas(texto).map(c => c.url ? `<a class="${clase}" href="${c.url}" target="_blank" rel="noopener">${esc(c.ref)}</a>` : `<b class="${clase}">${esc(c.ref)}</b>`).join(' <span class="y">y</span> ');
function vJovenes() {
  const j = D.jovenes, r = D.reuniones.find(x => x.id === 'jovenes'); const ev = eventosFuturos('jovenes');
  const dv = j.devocional, hechas = ls.get('devocional', {})[dv?.titulo] || [];
  let h = `<section class="hero" aria-label="Unión de Jóvenes"><a class="back" href="#/inicio">← Volver</a><img class="logo" src="img/com/jovenes-blanco.png" alt="Filadelfia, Unión de Jóvenes"><h1>Unión de <em>Jóvenes</em></h1>
    <div class="horas">${r ? `<div><b>${r.hora}</b><span>${DIAS_PL[r.dia]}</span></div>` : ''}<div><b class="dir">San Pedro 352</b><span>La Florida</span></div></div><div class="row"><a class="btn claro" href="${mapa()}" target="_blank" rel="noopener">${ic('mapa')}Cómo llegar</a><button class="btn linea" data-a="invitar:jovenes">${ic('compartir')}Invitar</button></div></section>${demoBadge()}<main>`;
  if (dv) h += titulo('Devocional de la semana') + `<div class="card devo"><h3>${esc(dv.titulo)}</h3><p class="serif">${esc(dv.acento)}</p><p class="muted">${esc(dv.resumen)}</p><p>${enlaces(dv.pasaje, 'tag')}</p>
    <p class="muted avance">${hechas.length ? `Llevas ${hechas.length} de ${dv.lecturas.length} lecturas` : 'Toca una cita para leerla y márcala al terminar'}</p><div class="list">${dv.lecturas.map((l, i) => `<div class="item lectura"><button class="chk${hechas.includes(i) ? ' on' : ''}" data-a="devo:${i}" aria-pressed="${hechas.includes(i)}" aria-label="Leí ${esc(l.ref)}">${hechas.includes(i) ? ic('check') : ''}</button><div class="body">${enlaces(l.ref, 'cita')}<span>${esc(l.para)}</span></div></div>`).join('')}</div><a class="btn full" href="#/espacio/nota/devo">${ic('lapiz')}${ls.get('notas', []).some(n => n.predica === 'devo-' + dv.titulo) ? 'Mi nota' : 'Anotar qué me dice Dios'}</a></div>`;
  if (j.pregunta) h += titulo('Para conversar') + `<div class="verso"><blockquote>${esc(j.pregunta)}</blockquote></div>`;
  if (ev.length) h += titulo('Próximas actividades') + `<div class="card list">${ev.map(filaEvento).join('')}</div>`;
  h += `<a class="btn full" href="${esc(D.iglesia.redes.instagram)}" target="_blank" rel="noopener">${ic('camara')}Síguenos en Instagram</a>`;
  return { html: h + '</main>' };
}

// --- Unión Femenil y Niñez y Adolescencia ---
// Lo que se muestra sale de «organizaciones» en contenido.json, de las reuniones y de los eventos con su «area».
const ORG = {
  femenil: { nombre: 'Unión Femenil', h1: 'Unión <em>Femenil</em>', logo: 'union-femenil-blanco', reunion: 'femenil', hola: 'Hola, quiero saber más de la Unión Femenil' },
  ninez: { nombre: 'Niñez y Adolescencia', h1: 'Niñez y <em>adolescencia</em>', logo: 'ninez-y-adolescencia-blanco', reunion: 'escuela', hola: 'Hola, quiero saber más de Niñez y Adolescencia' }
};
function vOrg(k) {
  const O = ORG[k], o = D.organizaciones[k], r = D.reuniones.find(x => x.id === O.reunion), ev = eventosFuturos(k), L = o.lecturas, hechas = ls.get('devocional', {})[L.titulo] || [];
  let h = `<section class="hero" aria-label="${O.nombre}"><a class="back" href="#/inicio">← Volver</a><img class="logo" src="img/com/${O.logo}.png" alt="Filadelfia, ${O.nombre}"><h1>${O.h1}</h1>
    <div class="horas">${r ? `<div><b>${r.hora}</b><span>${DIAS_PL[r.dia]}${k === 'ninez' ? ' · ' + esc(r.nombre) : ''}</span></div>` : ''}<div><b class="dir">San Pedro 352</b><span>La Florida</span></div></div><div class="row"><a class="btn claro" href="${mapa()}" target="_blank" rel="noopener">${ic('mapa')}Cómo llegar</a><button class="btn linea" data-a="invitar:${k}">${ic('compartir')}Invitar</button></div></section>${demoBadge()}<main>`;
  if (o.resumen) h += `<p class="intro">${esc(o.resumen)}</p>`;
  if (ev.length) h += titulo('Próximas actividades') + `<div class="card list">${ev.map(filaEvento).join('')}</div>`;
  if (L.lista.length) h += titulo(L.titulo) + `<div class="card">${L.detalle ? `<p class="muted">${esc(L.detalle)}</p>` : ''}<div class="list">${L.lista.map((l, i) => { const si = hechas.includes(l.ref); return `<div class="item lectura"><button class="chk${si ? ' on' : ''}" data-a="lect:${k}:${i}" aria-pressed="${si}" aria-label="Leímos ${esc(l.ref)}">${si ? ic('check') : ''}</button><div class="body"><b>${esc(l.para)}</b>${enlaces(l.ref, 'cita')}</div></div>`; }).join('')}</div>${L.lista.some(l => hechas.includes(l.ref)) ? `<p class="muted avance">Llevan ${L.lista.filter(l => hechas.includes(l.ref)).length} de ${L.lista.length}</p>` : ''}</div>`;
  if (o.versiculo) h += `<div class="verso"><blockquote>${esc(o.versiculo.texto)}</blockquote><cite>${esc(o.versiculo.ref)}</cite></div>`;
  h += `<div class="card links">${r ? `<button class="linkrow" data-a="semanal:${esc(r.id)}"><span class="ic">${ic('calendario')}</span><div><b>Guardar en mi calendario</b><span>${esc(r.nombre)}, todas las semanas</span></div>${ic('ir')}</button>` : ''}${link('sobre', 'Haz una pregunta', D.iglesia.whatsapp ? 'Por WhatsApp' : 'Por Instagram', contacto(O.hola), 1)}</div>`;
  return { html: h + '</main>' };
}

// --- Primera vez ---
const contacto = t => D.iglesia.whatsapp ? wa(t) : D.iglesia.redes.instagram;
function vVisita() {
  const f = proximoDomingo(), R = D.iglesia.redes, jov = D.reuniones.find(x => x.id === 'jovenes');
  return { html: head('Bienvenido', 'a casa', 'Lo que necesitas para visitarnos', '#/inicio') + `<main><p class="intro">Nos encantaría conocerte. Aquí está todo para que llegues sin dudas.</p>
    <div class="card"><h2>${fechaLarga(f)}</h2><div class="list">${reunionesEn(f).map(r => filaReunion(r.id === 'adoracion' && !r.suspendida ? { ...r, marca: 'Buen comienzo' } : r)).join('')}</div></div>
    <div class="card"><h2>Dónde estamos</h2><p class="muted">${esc(D.iglesia.direccion)}, Santiago</p><div class="row"><a class="btn primary" href="${mapa()}" target="_blank" rel="noopener">${ic('mapa')}Abrir mapa</a><a class="btn" href="${waze()}" target="_blank" rel="noopener">Waze</a><button class="btn" data-a="copiar-direccion">Copiar dirección</button></div></div>
    <div class="card links">${jov ? link('chispa', '¿Eres joven?', `Nos juntamos los ${DIAS_PL[jov.dia].toLowerCase()} a las ${jov.hora}`, '#/jovenes') : ''}${link('play', 'Míranos primero', 'Los cultos están en YouTube', '#/predicas')}${D.iglesia.whatsapp ? link('mano', 'Escríbenos', 'Por WhatsApp', wa('Hola, me gustaría visitar la iglesia.'), 1) : link('camara', '¿Tienes una pregunta?', 'Escríbenos por Instagram', R.instagram, 1)}${link('personas', 'Quiénes somos', 'Nuestro lema y comisiones', '#/mas/nosotros')}</div>
    <button class="btn full" data-a="invitar:domingo">${ic('compartir')}Invitar a alguien</button></main>` };
}

// --- Alabanza ---
// Las letras están en otra app, con su propia instalación: aquí solo va el enlace.
const APP_ALABANZA = 'https://iglesia-filadelfia.github.io/cancionero-filadelfia/';
// Los ensayos no van aquí: son solo para el ministerio y esta app la ve toda la iglesia.
function vAlabanza() {
  const a = D.alabanza, s = a.domingo, conLista = s.canciones.length && (!s.fecha || s.fecha >= cl().iso), yt = a.listas[0]?.url || D.iglesia.redes.youtube;
  let h = `<section class="hero" aria-label="Ministerio de Alabanza"><a class="back" href="#/inicio">← Volver</a><img class="logo" src="img/com/alabanza-blanco.png" alt="Filadelfia, Ministerio de Alabanza"><h1>Ministerio de <em>Alabanza</em></h1>
    <p>Las letras de lo que cantamos, para seguirlas en el culto o en tu casa.</p><div class="row"><a class="btn claro" href="${APP_ALABANZA}" target="_blank" rel="noopener">${ic('musica')}Ver las letras</a>${yt ? `<a class="btn linea" href="${esc(yt)}" target="_blank" rel="noopener">${ic('play')}YouTube</a>` : ''}</div></section>${demoBadge()}<main>`;
  if (conLista) h += titulo(s.fecha ? 'Cantaremos el ' + fechaLarga(s.fecha).toLowerCase() : 'Cantaremos este domingo') + `<div class="card list">${s.canciones.map((c, i) => `<div class="item"><div class="when"><b>${i + 1}</b></div><div class="body"><b>${esc(c)}</b></div></div>`).join('')}<div class="row"><button class="btn small" data-a="compartir-lista">${ic('compartir')}Enviar la lista</button></div></div>`;
  h += videos('Míranos cantar', a.videos);
  if (a.listas.length) h += titulo('En YouTube') + `<div class="card links">${a.listas.map(l => link('play', l.titulo, l.detalle || 'Lista de videos', l.url, 1)).join('')}</div>`;
  h += titulo('La app de letras') + `<div class="card links">${link('musica', 'Ministerio de Alabanza', 'Letras y acordes. Se abre aparte y se puede instalar', APP_ALABANZA, 1)}${link('sobre', '¿Quieres servir cantando o tocando?', D.iglesia.whatsapp ? 'Escríbenos por WhatsApp' : 'Escríbenos por Instagram', contacto('Hola, me gustaría servir en el Ministerio de Alabanza'), 1)}</div>`;
  return { html: h + '</main>' };
}

// Videos que se ven aquí mismo; al tocar uno se agranda
const videos = (t, vs) => vs.length ? titulo(t) + `<div class="videos">${vs.map(v => `<div class="vid"><div class="video"><button data-a="video:${esc(v.youtube)}" aria-label="Ver ${esc(v.titulo)}">${miniatura(v.youtube, 'loading="lazy" ')}<span>${ic('play')}</span></button></div><b>${esc(v.titulo)}</b>${v.detalle ? `<small>${esc(v.detalle)}</small>` : ''}</div>`).join('')}</div>` : '';

// --- Misiones ---
const APP_PESCA = 'https://iglesia-filadelfia.github.io/pesca/';
// Pesca es una app aparte: el enlace sale de esta. En iPhone, desde la app instalada, un enlace
// normal se abriría en una ventana dentro de esta, con otra memoria; así se abre en Safari (iOS 17+).
const iosMayor = () => +(navigator.userAgent.match(/OS (\d+)_/)?.[1] || 0);
const irAPesca = () => esIOS() && standalone() && iosMayor() >= 17 ? `href="${APP_PESCA.replace('https:', 'x-safari-https:')}"` : `href="${APP_PESCA}" target="_blank" rel="noopener"`;
const enOracion = t => ls.get('oracion', []).some(p => !p.resp && p.texto === t);
// La Avanzada se anuncia mientras no termine su año
const avanzadaVigente = () => !!D.misiones.destino && !(+D.misiones.anio < cl().y);
function filaAvanzada(enlazada) {
  const m = D.misiones, dentro = `<div class="when"><b>${esc(String(m.anio || '').slice(-4) || '—')}</b></div><div class="body"><b>${esc([m.titulo, m.acento].filter(Boolean).join(' '))} a ${esc(m.destino)}</b><span>${esc(m.fechas || 'Fecha por confirmar')}</span></div>`;
  return enlazada ? `<a class="item avz" href="#/misiones">${dentro}${ic('ir')}</a>` : `<div class="item avz">${dentro}</div>`;
}
function vMisiones() {
  const m = D.misiones, hoy = cl().iso, ev = eventosFuturos('misiones'), vienen = m.pasos.filter(x => x.fecha >= hoy), hechos = m.pasos.filter(x => x.fecha < hoy).reverse();
  const paso = x => { const f = parseISO(x.fecha); return `<div class="item evento"><div class="when"><b>${f.d}</b><small>${MESES[f.m - 1].slice(0, 3)}</small></div><div class="body"><b>${esc(x.titulo)}</b>${[x.lugar, x.detalle].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div></div>`; };
  let h = `<section class="hero" aria-label="Misiones"><a class="back" href="#/inicio">← Volver</a><img class="logo" src="img/com/misiones-blanco.png" alt="Filadelfia, Comisión de Misiones"><h1><em>${esc(m.titulo)}</em> ${esc(m.acento)}</h1>
    <div class="horas">${m.destino ? `<div><b>${esc(m.destino)}</b><span>Nuestro destino</span></div>` : ''}${m.anio || m.fechas ? `<div><b>${esc(m.anio || 'Fecha')}</b><span>${esc(m.fechas || 'Fecha por confirmar')}</span></div>` : ''}</div><div class="row"><a class="btn claro" href="${esc(contacto('Hola, quiero saber cómo participar en la Avanzada Misionera'))}" target="_blank" rel="noopener">${ic('sobre')}Quiero participar</a><button class="btn linea" data-a="invitar:misiones">${ic('compartir')}Compartir</button></div></section>${demoBadge()}<main>`;
  if (m.resumen) h += `<p class="intro">${esc(m.resumen)}</p>`;
  if (ev.length || vienen.length || avanzadaVigente()) h += titulo('Lo que viene') + `<div class="card list">${ev.map(filaEvento).join('')}${vienen.map(paso).join('')}${avanzadaVigente() ? filaAvanzada() : ''}</div>`;
  h += titulo('Salir a visitar') + `<div class="card pesca"><span class="ic">${ic('pez')}</span><div><h3>Pesca</h3><p class="muted">Anota a las personas que quieren una visita o conocer la iglesia. Es una aplicación aparte: si ya la tienes instalada, ábrela desde su ícono.</p></div><a class="btn primary full" ${irAPesca()}>Ir a la página de Pesca</a></div>`;
  if (m.oracion.length) h += titulo('Ora por las misiones') + `<div class="card list">${m.oracion.map((t, i) => { const si = enOracion(t); return `<div class="item lectura"><button class="chk${si ? ' on' : ''}" data-a="orar-mision:${i}" aria-pressed="${si}" aria-label="Sumar a mis oraciones: ${esc(t)}">${si ? ic('check') : ''}</button><div class="body"><b>${esc(t)}</b></div></div>`; }).join('')}</div><p class="muted pie">Marca un motivo y quedará en <a href="#/espacio">Mi espacio</a>, en tus oraciones.</p>`;
  h += videos('Donde ya hemos ido', m.videos);
  if (hechos.length) h += titulo('Así nos hemos preparado') + `<div class="card list">${hechos.map(paso).join('')}</div>`;
  if (m.versiculo?.texto) h += `<div class="verso"><blockquote>${esc(m.versiculo.texto)}</blockquote><cite>${esc(m.versiculo.ref)}</cite></div>`;
  return { html: h + '</main>' };
}

// --- Más ---
function link(i, t, s, href, ext) { return `<a class="linkrow" href="${esc(href)}" ${ext ? 'target="_blank" rel="noopener"' : ''}><span class="ic">${ic(i)}</span><div><b>${esc(t)}</b><span>${esc(s)}</span></div>${ic('ir')}</a>`; }
const LOGO_COM = { 'Jóvenes': 'jovenes', 'Unión Femenil': 'union-femenil', 'Niñez y adolescencia': 'ninez-y-adolescencia', 'Evangelismo': 'misiones', 'Misiones': 'misiones', 'Alabanza': 'alabanza' };
const ZONA_COM = { 'Jóvenes': '#/jovenes', 'Unión Femenil': '#/femenil', 'Niñez y adolescencia': '#/ninez', 'Misiones': '#/misiones', 'Evangelismo': '#/misiones', 'Alabanza': '#/alabanza' };
const OFR = { banco: 'Banco', tipo: 'Tipo de cuenta', numero: 'Número de cuenta', rut: 'RUT', titular: 'Titular', correo: 'Correo' };
function vMas(sub) {
  const R = D.iglesia.redes, o = D.iglesia.ofrendas; const tieneOfr = o && (o.numero || o.banco);
  if (sub === 'nosotros') {
    return { html: head('Quiénes', 'somos', '', '#/mas') + `<main><section class="lema"><p>${esc(D.iglesia.lema)}</p><span>Iglesia Bautista · La Florida · desde ${esc(D.iglesia.fundacion)}</span></section>
      <p class="intro">Somos una iglesia bautista en La Florida, Santiago. Nos reunimos en ${esc(D.iglesia.direccion.split(',')[0])}.</p>
      ${titulo('Comisiones')}<div class="card list">${D.comisiones.map(c => { const z = ZONA_COM[c.nombre], e = z ? 'a' : 'div'; return `<${e} class="item reunion"${z ? ` href="${z}"` : ''} style="--c:${c.color};text-decoration:none"><div class="body"><b>${esc(c.nombre)}</b><span>${esc(c.detalle)}</span></div>${LOGO_COM[c.nombre] ? `<img class="lcom" src="img/com/${LOGO_COM[c.nombre]}-${esOscuro() ? 'blanco' : 'negro'}.png" alt="" loading="lazy">` : ''}</${e}>`; }).join('')}</div><a class="btn full primary" href="#/visita">Quiero visitarlos</a></main>` };
  }
  if (sub === 'ajustes') {
    return { html: head('Ajustes', '', 'Tema y tamaño de letra', '#/mas') + `<main><div class="card"><h2>Tema</h2><div class="row">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, n]) => `<button class="btn ${cfg.tema === k ? 'primary' : ''}" data-a="tema:${k}" aria-pressed="${cfg.tema === k}">${n}</button>`).join('')}</div></div>
      <div class="card"><h2>Tamaño de letra</h2><div class="row" style="align-items:center"><button class="btn" data-a="tam:-1" aria-label="A−, letra más chica"${cfg.tam <= 14 ? ' disabled' : ''}>A−</button><b style="flex:1;text-align:center">${cfg.tam === 16 ? 'Normal' : cfg.tam + ' px'}</b><button class="btn" data-a="tam:1" aria-label="A+, letra más grande"${cfg.tam >= 24 ? ' disabled' : ''}>A+</button></div>
      <p class="muted" style="margin-top:10px">Así se ve este texto con el tamaño elegido.</p></div>
      <div class="card"><h2>Mis datos</h2><p class="muted">Tus notas, peticiones y lecturas están solo en este teléfono. Guarda una copia antes de cambiar de equipo.</p><div class="row"><button class="btn" data-a="copia-guardar">Guardar copia</button><button class="btn" data-a="copia-elegir">Recuperar copia</button><input id="copia" type="file" accept=".json,application/json" hidden><button class="btn danger" data-a="borrar-todo">Borrar mis datos</button></div></div></main>` };
  }
  if (sub === 'mudanza') {
    return { html: head('Dirección', 'nueva', 'La app se mudó a la cuenta de la iglesia', '#/inicio') + `<main>
      <div class="card"><h2>1. Guarda lo tuyo</h2><p class="muted">Un archivo con tus notas, peticiones y lecturas. Si no has guardado nada, sáltate este paso.</p><div class="row"><button class="btn" data-a="copia-guardar">Guardar copia</button></div></div>
      <div class="card"><h2>2. Abre la app nueva</h2><p class="muted">Agrégala a la pantalla de inicio, igual que esta. En iPhone, ábrela en Safari.</p><div class="row"><a class="btn primary" href="${NUEVA}" target="_blank" rel="noopener">Abrir la app nueva</a></div></div>
      <div class="card"><h2>3. Trae tu copia</h2><p class="muted">En la app nueva: Más, Ajustes, Recuperar copia. Después puedes borrar esta.</p></div></main>` };
  }
  if (sub === 'instalar') {
    const ios = esIOS(), android = /Android/.test(navigator.userAgent);
    return { html: head('Instalar', 'la app', 'Gratis, sin tienda de aplicaciones', '#/mas') + `<main>${standalone() ? '<div class="card">✓ Ya la estás usando como app.</div>' : ''}
      ${instalarEvt && !standalone() ? '<button class="btn primary full" data-a="instalar-ahora">Instalar ahora</button>' : ''}
      <div class="card"><h3 aria-level="2">${ios ? 'En iPhone (Safari)' : android ? 'En Android (Chrome)' : 'En el computador (Chrome o Edge)'}</h3><ol class="pasos">${ios
        ? '<li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elige <b>Agregar a pantalla de inicio</b>.</li><li>Toca <b>Agregar</b>. Listo: aparece el ícono de Filadelfia.</li>'
        : !android ? '<li>Abre esta página en <b>Chrome</b> o <b>Edge</b>.</li><li>Busca el ícono de <b>instalar</b> al final de la barra de direcciones.</li><li>Confirma. Listo.</li>'
        : '<li>Abre esta página en <b>Chrome</b>.</li><li>Toca los <b>tres puntos</b> arriba a la derecha.</li><li>Elige <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li><li>Confirma. Listo.</li>'}</ol></div>
      <div class="card" style="text-align:center"><h3 aria-level="2">Compártela</h3><img class="qr" src="img/qr.png" alt="Código QR de la app"><p class="muted">La otra persona apunta la cámara de su teléfono aquí.</p></div>
      <div class="card"><h3 aria-level="2">${ios ? 'En Android' : 'En iPhone'}</h3><p class="muted">${ios ? 'Chrome → tres puntos → Instalar app.' : 'Safari → Compartir → Agregar a pantalla de inicio.'}</p></div></main>` };
  }
  let h = head('Más', '', D.iglesia.nombre) + `<main>
    <div class="card links">${link('lupa', 'Buscar', 'Encuentra cualquier cosa en la app', '#/buscar')}${link('pez', 'Misiones', 'Lo que viene, la Avanzada y Pesca', '#/misiones')}${link('musica', 'Alabanza', 'Letras y videos de las canciones', '#/alabanza')}${link('chispa', 'Jóvenes', 'Devocional y actividades', '#/jovenes')}${link('personas', 'Unión Femenil', 'Reuniones y lecturas', '#/femenil')}${link('espacio', 'Niñez y Adolescencia', 'Historias para leer en familia', '#/ninez')}${link('orar', 'Muro de oración', 'Pide oración y ora por otros', '#/muro')}</div>
    ${titulo('Nuestra iglesia')}<div class="card links">${link('mano', '¿Primera vez?', 'Lo que necesitas para visitarnos', '#/visita')}${link('personas', 'Quiénes somos', 'Nuestro lema y comisiones', '#/mas/nosotros')}${link('mapa', 'Cómo llegar', D.iglesia.direccion, mapa(), 1)}
      ${D.iglesia.whatsapp ? link('mano', 'Escríbenos por WhatsApp', 'Conversemos', wa('Hola, escribo desde la app de Filadelfia.'), 1) : ''}${D.iglesia.correo ? link('correo', 'Correo', D.iglesia.correo, 'mailto:' + D.iglesia.correo) : ''}</div>
    ${titulo('Síguenos')}<div class="card links">${link('play', 'YouTube', '@ibfiladelfialf', R.youtube, 1)}${link('camara', 'Instagram', '@ibfiladelfia.lf', R.instagram, 1)}${link('facebook', 'Facebook', 'Iglesia Bautista Filadelfia de La Florida', R.facebook, 1)}${link('musica', 'TikTok', '@iglbautistafiladelfia', R.tiktok, 1)}${link('enlace', 'Todos nuestros enlaces', 'Linktree', R.linktree, 1)}</div>`;
  if (tieneOfr) h += titulo('Ofrendas') + `<div class="card"><div class="list">${Object.keys(OFR).filter(k => o[k]).map(k => `<div class="item" style="padding:8px 0"><div class="body"><span>${OFR[k]}</span><b>${esc(o[k])}</b></div></div>`).join('')}</div><div class="row"><button class="btn small" data-a="copiar-ofrenda">Copiar datos</button></div></div>`;
  h += titulo('La app') + `<div class="card links">${link('telefono', 'Instalar en mi teléfono', 'Gratis, sin tienda', '#/mas/instalar')}${link('letra', 'Ajustes', 'Tema, tamaño de letra y copia de mis datos', '#/mas/ajustes')}
    <button class="linkrow" data-a="compartir-app"><span class="ic">${ic('compartir')}</span><div><b>Compartir la app</b><span>Envía el enlace a alguien</span></div>${ic('ir')}</button></div>
    <p class="firma">${esc(D.iglesia.lema)}</p></main>`;
  return { html: h };
}

// --- Buscador: todo lo que hay en la app, más las notas de la persona ---
let consulta = '';
function indice() {
  const R = D.iglesia.redes, I = (i, t, s, u, k = '', ext) => ({ i, t, s, u, ext, k: llano([t, s, k].join(' ')) });
  return [
    I('horarios', 'Horarios', 'Todas las reuniones de la semana', '#/horarios', 'culto hora cuando reunion dia'),
    I('calendario', 'Eventos', 'Lo que viene en la iglesia', '#/horarios/eventos', 'actividades agenda fechas proximos'),
    ...(D.turnos.semanas.some(s => s.fecha >= cl().iso) ? [I('turnos', 'Turnos', 'Cuándo te toca servir', '#/horarios/turnos', 'servir servicio turno')] : []),
    ...(D.cumpleanos.length ? [I('calendario', 'Cumpleaños', 'Los de este mes', '#/horarios/cumples', 'cumple')] : []),
    I('mapa', 'Cómo llegar', D.iglesia.direccion, mapa(), 'direccion mapa donde ubicacion waze templo', 1),
    I('pez', 'Misiones', 'Lo que viene y la Avanzada Misionera', '#/misiones', 'evangelismo viaje chiloe misionero ' + D.misiones.destino),
    I('pez', 'Pesca', 'Una aplicación aparte. La encuentras en Misiones', '#/misiones', 'visitar visitas evangelismo personas app anotar'),
    I('musica', 'Letras de las canciones', 'La app del Ministerio de Alabanza', APP_ALABANZA, 'letra canciones coros himnos acordes cantar cancionero', 1),
    I('musica', 'Alabanza', 'Letras y videos de las canciones', '#/alabanza', 'musica youtube coro'),
    I('chispa', 'Jóvenes', 'Devocional y actividades', '#/jovenes', 'union adolescentes ' + (D.jovenes.devocional?.titulo || '')),
    I('personas', 'Unión Femenil', 'Reuniones y lecturas', '#/femenil', 'mujeres damas hermanas senoras'),
    I('espacio', 'Niñez y Adolescencia', 'Historias para leer en familia', '#/ninez', 'ninos ninas hijos familia escuela dominical infantil'),
    I('orar', 'Muro de oración', 'Pide oración y ora por otros', '#/muro', 'orar peticion pedir rogar'),
    I('espacio', 'Mis oraciones', 'Lo que estoy presentando a Dios', '#/espacio', 'orar peticion mi espacio privado'),
    I('libro', 'Lectura bíblica', 'Planes para leer la Biblia', '#/espacio/lectura', 'biblia plan capitulo leer evangelio salmos toda completa año diario recordatorio recordarme aviso'),
    I('lapiz', 'Mis notas', 'Lo que anoté en los cultos', '#/espacio/notas', 'apuntes escribir predica'),
    I('marcador', 'Versículos guardados', 'Los que marqué', '#/espacio/versiculos', 'biblia texto'),
    I('predicas', 'Prédicas y cultos', 'Vuelve a verlos', '#/predicas', 'video youtube sermon mensaje grabacion'),
    I('mano', '¿Primera vez?', 'Lo que necesitas para visitarnos', '#/visita', 'visitar nuevo conocer bienvenido'),
    I('personas', 'Quiénes somos', 'Nuestro lema y comisiones', '#/mas/nosotros', 'iglesia historia ministerios comision'),
    I('letra', 'Ajustes', 'Tema, tamaño de letra y copia de mis datos', '#/mas/ajustes', 'grande oscuro claro respaldo seguridad borrar configuracion'),
    I('telefono', 'Instalar en mi teléfono', 'Gratis, sin tienda', '#/mas/instalar', 'descargar bajar app iphone android qr'),
    ...[['play', 'youtube', 'YouTube'], ['camara', 'instagram', 'Instagram'], ['facebook', 'facebook', 'Facebook'], ['musica', 'tiktok', 'TikTok']].filter(x => R[x[1]]).map(([i, k, t]) => I(i, t, 'Nuestra cuenta', R[k], 'redes siguenos', 1)),
    ...D.reuniones.map(r => I('horarios', r.nombre, `${DIAS_PL[r.dia]} a las ${r.hora}${r.online ? ' · ' + r.online : ''}`, '#/horarios', DIAS[r.dia] + ' culto' + (r.online ? ' enlace online' : ''))),
    ...eventosFuturos().map(e => I('calendario', e.titulo, [fechaLarga(e.fecha), e.hora, e.lugar].filter(Boolean).join(' · '), '#/horarios/eventos', 'evento actividad ' + (e.detalle || ''))),
    ...[['alabanza', 'cancion'], ['misiones', 'viaje']].flatMap(([z, k]) => D[z].videos.map(v => I('play', v.titulo, v.detalle || 'Video', 'https://youtu.be/' + v.youtube, `youtube video ${z} ${k}`, 1))),
    ...predicas().map(p => I('play', p.titulo, [fechaLarga(p.fecha), p.predicador, p.pasaje].filter(Boolean).join(' · '), 'https://youtu.be/' + p.youtube, 'predica culto video' + (/^pr\./i.test(p.predicador) ? ' pastor' : /^pra\./i.test(p.predicador) ? ' pastora' : ''), 1)),
    ...ls.get('notas', []).map(n => I('lapiz', n.titulo || 'Sin título', 'Mi nota · ' + fechaLarga(n.fecha), '#/espacio/nota/' + n.id, [n.pasaje, n.predicador, n.texto].join(' '))),
    ...D.versiculos.map(v => I('libro', v.ref, v.texto, citas(v.ref)[0].cap || '#/inicio', 'versiculo biblia', !!citas(v.ref)[0].cap))
  ];
}
function resultados(q) {
  const todas = llano(q).split(/[^a-z0-9ñ:]+/).filter(Boolean), utiles = todas.filter(x => !/^(de|la|el|los|las|a|al|en|y|o|del|que|un|una|es|son|hay|como|cual|donde|cuando|para|por|con|mi|mis|puedo|quiero|ver|se|me)$/.test(x)), ps = utiles.length ? utiles : todas;
  if (!ps.length) return titulo('Lo más buscado') + `<div class="card links">${indice().slice(0, 7).map(x => link(x.i, x.t, x.s, x.u, x.ext)).join('')}</div>`;
  // primero lo que coincide en el nombre; una cita como «Juan 3:16» se abre directo en la Biblia
  const peso = x => { const t = ' ' + llano(x.t); return ps.every(p => t.includes(' ' + p)) ? 0 : ps.some(p => t.includes(' ' + p)) ? 1 : 2; };
  const cita = citas(q.replace(/(\d)\.(\d)/g, '$1:$2'))[0], hay = indice().filter(x => ps.every(p => (' ' + x.k).includes(' ' + p) || (p.length > 3 && x.k.includes(p)))).map((x, i) => [peso(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 20).map(x => x[2]);
  if (cita?.url) hay.splice(0, hay.length, { i: 'libro', t: cita.ref, s: 'Leer en la Biblia (RVR1960)', u: cita.url, ext: 1 }, ...hay.filter(x => x.t !== cita.ref));
  return hay.length ? `<div class="card links">${hay.map(x => link(x.i, x.t, x.s, x.u, x.ext)).join('')}</div>`
    : `<div class="card">${empty('No encontramos eso', 'Prueba con otra palabra, por ejemplo «horarios», «letras» o «Salmo 23».')}</div>`;
}
function vBuscar() {
  return { html: head('Buscar', '', '', '#/inicio') + `<main><label class="buscar"><span class="sr">Buscar en la app</span>${ic('lupa')}<input id="q" type="search" value="${esc(consulta)}" placeholder="Horarios, letras, Salmo 23…" autocomplete="off" enterkeyhint="search"></label><div id="res" class="res" aria-live="polite">${resultados(consulta)}</div></main>`,
    after() { $('#q').addEventListener('input', e => { consulta = e.target.value; $('#res').innerHTML = resultados(consulta); }); $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); }); } };
}

// ---------- ruteo ----------
// Hay algo a medio escribir o un video andando: no conviene repintar ni recargar
const ocupado = () => !!$('#app iframe') || [...document.querySelectorAll('#app textarea, #app input[type=text], #app input:not([type])')].some(x => x.value !== x.defaultValue);
let recargar = false, pintado = '';
function render(irArriba = false) {
  if (!D) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  const [p, s, a] = parts;
  let v, tab = p;
  switch (p) {
    case 'horarios': v = vHorarios(s); break;
    case 'predicas': v = vPredicas(); break;
    case 'espacio': v = vEspacio(s, a); break;
    case 'muro': v = vMuro(); tab = 'mas'; break;
    case 'buscar': v = vBuscar(); tab = 'inicio'; break;
    case 'visita': v = vVisita(); tab = 'inicio'; break;
    case 'jovenes': v = vJovenes(); tab = 'inicio'; break;
    case 'alabanza': v = vAlabanza(); tab = 'inicio'; break;
    case 'femenil': case 'ninez': v = vOrg(p); tab = 'inicio'; break;
    case 'misiones': v = vMisiones(); tab = 'inicio'; break;
    case 'mas': v = vMas(s); break;
    default: v = vInicio(); tab = 'inicio';
  }
  if (zona !== (ZONAS.includes(p) ? p : '')) { zona = ZONAS.includes(p) ? p : ''; pintarZona(); }
  // al repintar la misma pantalla se conserva lo que se está escribiendo, el foco y la posición
  const nueva = irArriba === true, campos = nueva ? [] : [...document.querySelectorAll('#app textarea[id], #app select[id], #app input[id]:not([type=file])')].map(x => [x.id, x.type === 'checkbox' ? x.checked : x.value]);
  const act = document.activeElement, foco = nueva ? null : act?.dataset?.a ? `[data-a="${CSS.escape(act.dataset.a)}"]` : act?.id && act.closest('#app') ? '#' + CSS.escape(act.id) : null;
  const tira = $('.dias')?.scrollLeft || 0;
  clearInterval(autoTimer); quitarResize?.(); quitarResize = null; const y = window.scrollY;
  document.body.classList.remove('escribiendo'); $('#app').innerHTML = v.html; tabbar(tab); document.documentElement.style.setProperty('--tabh', $('#tabbar').offsetHeight + 'px'); v.after?.();
  for (const [id, val] of campos) { const x = document.getElementById(id); if (x) { if (x.type === 'checkbox') x.checked = val; else x.value = val; } }
  $('#buscar')?.dispatchEvent(new Event('input'));
  if ($('.dias')) $('.dias').scrollLeft = tira;
  const t = $('#app h1'); document.title = p === 'inicio' || !parts[0] || !t?.textContent ? 'Filadelfia' : `${t.textContent.trim()} · Filadelfia`;
  window.scrollTo(0, nueva ? 0 : y);   // solo sube al cambiar de pantalla; al tocar un botón se queda donde estaba
  if (nueva && t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } else if (foco) $(foco)?.focus({ preventScroll: true });
  pintado = reloj();
}
// La app puede quedar abierta días: al volver, o cada minuto, se pone al día sola
function alDia() { if (D && !document.hidden && pintado !== reloj() && !ocupado()) render(); }
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return; alDia();
  if (Date.now() - ultimaCarga > 9e5 && !ocupado()) { try { const antes = JSON.stringify(D); await cargar(); if (JSON.stringify(D) !== antes && !ocupado()) render(); } catch { } }
});
setInterval(alDia, 60000);
// Mientras se escribe se oculta la barra de abajo (en iPhone flota sobre los campos). Vuelve con un
// respiro: si apareciera al instante, se pondría bajo el dedo y se comería el toque en «Guardar».
let reposo; const CAMPO = 'textarea,select,input:not([type=checkbox],[type=radio],[type=file],[type=range])';
document.addEventListener('focusin', e => { if (e.target.matches?.(CAMPO)) { clearTimeout(reposo); document.body.classList.add('escribiendo'); } });
document.addEventListener('focusout', () => { clearTimeout(reposo); reposo = setTimeout(() => { if (!document.activeElement?.matches(CAMPO)) document.body.classList.remove('escribiendo'); }, 350); });
// Al volver atrás se vuelve al punto donde se estaba; al entrar por un enlace se parte de arriba.
// «Volver» regresa a la pantalla de donde se vino; si se entró directo por un enlace, usa el destino escrito en el botón.
const alturas = new Map(), camino = []; let rutaAhora = location.hash, porEnlace = false;
document.addEventListener('click', e => { const a = e.target.closest?.('a.back'); if (a && camino.length) { e.preventDefault(); history.back(); } });
history.scrollRestoration = 'manual';
window.addEventListener('scroll', () => alturas.set(rutaAhora, window.scrollY), { passive: true });
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && !a.matches('.back') && a.getAttribute('href') !== location.hash) porEnlace = true; }, true);
window.addEventListener('hashchange', () => {
  if (recargar) { location.reload(); return; }
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  const y = porEnlace ? 0 : alturas.get(location.hash) || 0;
  if (porEnlace) camino.push(rutaAhora); else if (camino.at(-1) === location.hash) camino.pop(); else camino.length = 0;
  porEnlace = false; rutaAhora = location.hash; render(true); if (y) window.scrollTo(0, y);
});

// ---------- acciones ----------
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const [a, ...r] = el.dataset.a.split(':'); const arg = r.join(':');
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  const verso = () => versiculoDelDia();
  switch (a) {
    case 'dia': { diaSel = arg; const x = $('.dias')?.scrollLeft, t = document.createElement('template'); t.innerHTML = semana(); $('.card.semana').replaceWith(t.content.querySelector('.card.semana')); $('.dias').scrollLeft = x; $(`[data-a="dia:${CSS.escape(arg)}"]`)?.focus({ preventScroll: true }); break; }
    case 'pausar': pausado = !pausado; el.setAttribute('aria-pressed', pausado); el.innerHTML = ic(pausado ? 'play' : 'pausa'); break;
    case 'imagen': { const v = arg === 'dia' ? verso() : ls.get('versos', []).find(x => x.ref === arg); if (v) hojaImagen(v); break; }
    case 'copiar-direccion': navigator.clipboard.writeText(D.iglesia.direccion).then(() => toast('Dirección copiada'), () => toast(D.iglesia.direccion)); break;
    case 'semanal': { const r = D.reuniones.find(x => x.id === arg), hoy = cl(); if (r) descargarICS({ id: 'semanal-' + r.id, titulo: `${r.nombre} · Filadelfia`, fecha: sumar(hoy.iso, (r.dia - hoy.wd + 7) % 7), hora: r.hora, lugar: r.online || D.iglesia.direccion, semanal: true, detalle: D.cambios.filter(c => !c.suspendida && c.hora && c.hora !== r.hora && (c.reunion === r.id || c.reunion === '*') && parseISO(c.fecha).wd === r.dia).map(c => `El ${fechaLarga(c.fecha).toLowerCase()} es a las ${c.hora}.`).join(' '), menos: D.cambios.filter(c => c.suspendida && (c.reunion === r.id || c.reunion === '*') && parseISO(c.fecha).wd === r.dia).map(c => `${c.fecha.replace(/-/g, '')}T${r.hora.replace(':', '')}00`) }); break; }
    case 'plan': { const g = ls.get('plan', null), fin = g?.id === arg && g.hechos?.length >= capitulos(PLANES.find(p => p.id === arg)).length; if (g?.id !== arg || (fin && confirm('Ya terminaste este plan. ¿Empezarlo de nuevo?'))) { if (!fin && g?.hechos?.length && !confirm('Se empezará un plan nuevo y el avance del actual se borrará. ¿Seguir?')) break; if (!ls.set('plan', { id: arg, hechos: [] })) break; } if (location.hash === '#/espacio/lectura') render(true); else location.hash = '#/espacio/lectura'; break; }
    case 'recordar-lectura': { const h = horaOk($('#hl').value); if (!h) { toast('Elige una hora'); break; } ls.set('hora-lectura', h); descargarICS({ id: 'lectura-diaria', titulo: 'Leer la Biblia', fecha: cl().iso, hora: h, lugar: '', diario: true, detalle: `Sigue tu plan en la app de Filadelfia: ${sitioApp()}#/espacio/lectura` }); break; }
    case 'leido': case 'cap': { const g = ls.get('plan', null); if (!g) break; const s = new Set(g.hechos), i = +arg; if (a === 'cap' && s.has(i)) s.delete(i); else s.add(i); g.hechos = [...s]; const libro = el.closest('details')?.dataset.libro; if (libro) librosTocados.set(libro, true); if (ls.set('plan', g) && a === 'leido') toast('Leído'); render(); if (a === 'leido') $('[data-a^="leido:"]')?.focus({ preventScroll: true }); break; }
    case 'lect': { const [k, i] = arg.split(':'), { titulo: t, lista } = D.organizaciones[k].lecturas, ref = lista[+i]?.ref, g = ls.get('devocional', {}), s = new Set(g[t] || []); if (!ref) break; s.has(ref) ? s.delete(ref) : s.add(ref); ls.set('devocional', { ...g, [t]: [...s] }); render(); break; }
    case 'devo': { const t = D.jovenes.devocional.titulo, g = ls.get('devocional', {}), s = new Set(g[t] || []); s.has(+arg) ? s.delete(+arg) : s.add(+arg); ls.set('devocional', { ...g, [t]: [...s] }); render(); break; }
    case 'copia-guardar': guardarCopia(); break;
    case 'copia-elegir': $('#copia').click(); break;
    case 'guardar-verso': { const v = verso(), l = ls.get('versos', []); if (!l.some(x => x.ref === v.ref)) { l.unshift(v); if (ls.set('versos', l)) toast('Guardado en Mi espacio'); } else { ls.set('versos', l.filter(x => x.ref !== v.ref)); toast('Quitado de tus versículos'); } const si = ls.get('versos', []).some(x => x.ref === v.ref); el.setAttribute('aria-pressed', si); el.innerHTML = ic(si ? 'check' : 'marcador') + (si ? 'Guardado' : 'Guardar'); break; }
    case 'compartir-verso': { const v = verso(); compartir(`«${v.texto}»\n— ${v.ref} (RVR1960)\n\nIglesia Bautista Filadelfia`); break; }
    case 'compartir-guardado': { const v = ls.get('versos', []).find(x => x.ref === arg); if (v) compartir(`«${v.texto}»\n— ${v.ref} (RVR1960)`); break; }
    case 'quitar-verso': ls.set('versos', ls.get('versos', []).filter(x => x.ref !== arg)); render(); break;
    case 'ics': { const ev = D.eventos.find(x => x.id === arg); if (ev) descargarICS(ev); break; }
    case 'compartir-evento': { const e = D.eventos.find(x => x.id === arg); if (e) compartir(`${e.titulo}\n${fechaLarga(e.fecha)}${e.hora ? ', ' + e.hora + ' h' : ''}\n${e.lugar || D.iglesia.direccion}${e.detalle ? '\n\n' + e.detalle : ''}\n\nIglesia Bautista Filadelfia\n${sitioApp()}#/${e.area === 'misiones' ? 'misiones' : 'horarios/eventos'}`, e.titulo); break; }
    case 'video': { const box = el.closest('.video'); box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(arg)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video"></iframe>`; break; }
    case 'nota-del': { if (confirm('¿Borrar esta nota?')) { ls.del('borrador.' + arg); ls.set('notas', ls.get('notas', []).filter(n => n.id !== arg)); location.hash = '#/espacio/notas'; } break; }
    case 'nota-guia': { const t = $('#nx'), g = ['¿Qué dice el pasaje?', '¿Qué me dice a mí?', '¿Qué voy a hacer esta semana?'].filter(q => !t.value.includes(q)); if (g.length) { t.value = (t.value.trim() ? t.value.trimEnd() + '\n\n' : '') + g.join('\n\n\n') + '\n'; t.dispatchEvent(new Event('input', { bubbles: true })); const p = t.value.indexOf(g[0]) + g[0].length + 1; t.focus(); t.setSelectionRange(p, p); } else t.focus(); break; }
    case 'invitar': {
      const sitio = sitioApp(), j = D.reuniones.find(x => x.id === 'jovenes');
      if (arg === 'misiones') { const m = D.misiones; compartir(`${[m.titulo, m.acento, m.anio].filter(Boolean).join(' ')}${m.destino ? ' · ' + m.destino : ''}\n${m.resumen || ''}\n\n${sitio}#/misiones`, 'Avanzada Misionera'); break; }
      if (arg === 'jovenes') { compartir(`Te invito a la Unión de Jóvenes\n${j ? `${DIAS_PL[j.dia]}, ${j.hora} h\n` : ''}${D.iglesia.direccion}\n\n${sitio}#/jovenes`, 'Unión de Jóvenes'); break; }
      if (ORG[arg]) { const O = ORG[arg], r = D.reuniones.find(x => x.id === O.reunion); compartir(`${O.nombre} · Iglesia Bautista Filadelfia\n${r ? `${DIAS_PL[r.dia]}, ${r.hora} h\n` : ''}${D.iglesia.direccion}\n\n${sitio}#/${arg}`, O.nombre); break; }
      const f = proximoDomingo(), a = reunionesEn(f).find(x => x.id === 'adoracion' && !x.suspendida);
      compartir(`Te invito a la Iglesia Bautista Filadelfia\n${a ? `${fechaLarga(f)}, ${a.hora} h\n` : ''}${D.iglesia.direccion}\n\n${sitio}#/visita`, 'Iglesia Bautista Filadelfia'); break;
    }
    case 'nota-share': { const f = el.closest('form[data-f=nota]'), n = f ? Object.fromEntries(new FormData(f)) : ls.get('notas', []).find(x => x.id === arg); if (n) compartir(`${n.titulo}\n${[n.pasaje, n.predicador].filter(Boolean).join(' · ')}\n\n${n.texto}`, n.titulo); break; }
    case 'pet-toggle': { const l = ls.get('oracion', []); const p = l.find(x => x.id === arg); if (p) { p.resp = p.resp ? null : cl().iso; if (ls.set('oracion', l) && p.resp) toast('¡Gloria a Dios!'); render(); } break; }
    case 'pet-del': { if (confirm('¿Borrar esta petición?')) { ls.set('oracion', ls.get('oracion', []).filter(x => x.id !== arg)); render(); } break; }
    case 'orando': { const l = ls.get('orando', []); const i = l.indexOf(arg); if (i < 0) l.push(arg); else l.splice(i, 1); ls.set('orando', l); render(); break; }
    case 'orar-mision': { const t = D.misiones.oracion[+arg]; if (!t) break; const l = ls.get('oracion', []), ya = l.some(p => !p.resp && p.texto === t); if (ls.set('oracion', ya ? l.filter(p => p.resp || p.texto !== t) : [{ id: uid(), texto: t, cat: 'Misiones', fecha: cl().iso, resp: null }, ...l])) toast(ya ? 'Quitado de tus oraciones' : 'Sumado a tus oraciones'); render(); break; }
    case 'tema': cfg.tema = arg; saveCfg(); render(); break;
    case 'tam': cfg.tam = Math.max(14, Math.min(24, cfg.tam + +arg)); saveCfg(); render(); break;
    case 'borrar-todo': if (confirm('Se borrarán tus notas, peticiones, versículos y lecturas de este teléfono, y no se puede deshacer. ¿Seguir?')) { try { Object.keys(localStorage).filter(k => k.startsWith('fil.') && k !== 'fil.ajustes').forEach(k => localStorage.removeItem(k)); enMemoria.clear(); toast('Datos borrados'); } catch { toast('Tu navegador no deja guardar ni borrar datos de esta app'); } render(); } break;
    case 'compartir-app': compartir('Esta es la app de la Iglesia Bautista Filadelfia: ' + sitioApp()); break;
    case 'instalar-ahora': if (instalarEvt) { instalarEvt.prompt(); instalarEvt.userChoice.finally(() => { instalarEvt = null; render(); }); } break;
    case 'copiar-ofrenda': { const o = D.iglesia.ofrendas; navigator.clipboard.writeText(Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${OFR[k] || k}: ${v}`).join('\n')).then(() => toast('Copiado'), () => toast('No se pudo copiar')); break; }
    case 'compartir-lista': { const s = D.alabanza.domingo; compartir(`Lista del domingo ${s.fecha ? fechaLarga(s.fecha) : ''}\n` + s.canciones.map((c, i) => `${i + 1}. ${c}`).join('\n'), 'Lista del domingo'); break; }
  }
});
// Una petición a medio escribir también se conserva
const vaciar = f => { ls.del('borrador.' + f.dataset.f); f.texto.defaultValue = ''; f.reset(); };
const aMedias = k => ls.get('borrador.' + k, null)?.texto || '';
document.addEventListener('input', e => { const f = e.target.closest?.('form[data-f=pet],form[data-f=muro]'); if (f && e.target.name === 'texto') { const k = 'borrador.' + f.dataset.f; if (e.target.value.trim()) ls.set(k, { texto: e.target.value }); else ls.del(k); } });
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
  const d = Object.fromEntries(new FormData(f));
  if (f.dataset.f === 'pet') { if (!d.texto.trim()) { toast('Escribe tu petición'); return; } const l = ls.get('oracion', []); l.unshift({ id: uid(), texto: d.texto.trim(), cat: d.cat, fecha: cl().iso, resp: null }); if (!ls.set('oracion', l)) return; vaciar(f); toast('Agregada'); render(); }
  if (f.dataset.f === 'nota') { if (!(d.titulo + d.texto + d.pasaje).trim()) { toast('La nota está vacía'); return; } const l = ls.get('notas', []); const i = l.findIndex(x => x.id === d.id); const n = { id: d.id, fecha: d.fecha, titulo: d.titulo, pasaje: d.pasaje, predicador: d.predicador, texto: d.texto, predica: d.predica }; if (i < 0) l.push(n); else l[i] = n; if (!ls.set('notas', l)) return; ls.del(f.dataset.clave); toast('Nota guardada'); if (camino.at(-1) === '#/espacio/notas') history.back(); else location.replace('#/espacio/notas'); }
  if (f.dataset.f === 'muro') {
    if (!d.texto.trim()) { toast('Escribe tu petición'); return; }
    const txt = `Petición de oración${d.anon ? ' (sin nombre)' : ''}:\n${d.texto.trim()}`, url = wa(txt);
    if (url) { window.open(url, '_blank', 'noopener'); return; }
    compartir(txt, 'Petición de oración').then(r => { if (r) vaciar(f); if (r === 'copiado') toast('Copiada: pégala en el grupo de oración'); });   // si se cancela, el texto se conserva
  }
});

// ---------- versículo como imagen ----------
function hojaImagen(v) {
  const o = { estilo: 'crema', letra: LETRAS[ls.get('letra', '')] ? ls.get('letra', '') : 'sencilla', formato: 'historia', color: null, logo: null, foto: null, velo: 45, x: .5, y: .5 };
  let archivo = null, turno = 0, ocupado = false, espera = 0, abriendo = 0;
  const d = document.createElement('dialog'); d.className = 'hoja'; d.setAttribute('aria-label', 'Versículo como imagen');
  const fila = (nombre, que, dentro) => `<div class="opc" role="group" aria-label="${nombre}"><span aria-hidden="true">${que}</span><div>${dentro}</div></div>`;
  const punto = (attr, k, nombre, hex) => `<button class="punto" data-${attr}="${k}" aria-label="${nombre}"><i style="background:${hex}"></i></button>`;
  const chip = (attr, k, nombre, css = '') => `<button class="btn small" data-${attr}="${k}"${css ? ` style="font-family:${css}"` : ''}>${nombre}</button>`;
  d.innerHTML = `<div class="hoja-cab"><h2>Comparte el versículo</h2><button class="redondo" data-x aria-label="Cerrar">${ic('x')}</button></div><canvas role="img" aria-label="${esc(v.ref)}"></canvas>
    <div data-solo-foto hidden><p class="muted pista">Arrastra la foto para acomodarla.</p><label class="velo"><span></span><input type="range" min="0" max="80" step="5" value="45"></label></div>
    ${fila('Fondo', 'Fondo', Object.entries(ESTILOS).filter(([k]) => k !== 'foto').map(([k, e]) => punto('e', k, e.nombre, e.fondo)).join('') + `<button class="btn small" data-e="foto">${ic('foto')}<span>Tu foto</span></button>`)}
    ${fila('Tipo de letra', 'Letra', Object.entries(LETRAS).map(([k, l]) => chip('l', k, l.nombre, l.css)).join(''))}
    ${fila('Color de la letra', 'Color', Object.entries(COLORES).map(([k, c]) => punto('c', k, c.nombre, c.hex)).join(''))}
    ${fila('Color del logo', 'Logo', Object.entries(COLORES).map(([k, c]) => punto('g', k, c.nombre, c.hex)).join(''))}
    ${fila('Tamaño', 'Tamaño', chip('m', 'historia', 'Historia') + chip('m', 'publicacion', 'Publicación'))}
    <input type="file" accept="image/*" hidden><div class="hoja-pie"><button class="btn primary full" data-ok disabled>${ic('compartir')}Compartir imagen</button></div>`;
  const cv = d.querySelector('canvas'), ok = d.querySelector('[data-ok]'), pide = d.querySelector('input[type=file]'), velo = d.querySelector('input[type=range]');
  const marca = () => {
    const E = ESTILOS[o.estilo], hay = { e: o.estilo, l: o.letra, m: o.formato, c: o.color || E.tinta, g: o.logo || logoDe(o.estilo, o.color) }, conFoto = o.estilo === 'foto';
    for (const [k, val] of Object.entries(hay)) d.querySelectorAll(`[data-${k}]`).forEach(b => { b.setAttribute('aria-pressed', b.dataset[k] === val); if (k === 'c' || k === 'g') b.hidden = !E.colores.includes(b.dataset[k]); });
    d.querySelector('[data-solo-foto]').hidden = !conFoto; cv.classList.toggle('mueve', conFoto);
    d.querySelector('.velo span').textContent = COLORES[hay.c].claro ? 'Oscurecer foto' : 'Aclarar foto';
    d.querySelector('[data-e=foto] span').textContent = conFoto ? 'Cambiar foto' : 'Tu foto';
  };
  // Se dibuja de a una vez: si llegan más cambios mientras tanto (al arrastrar), se dibuja solo el último.
  const pinta = async () => {
    turno++; ok.disabled = true; archivo = null; clearTimeout(espera); marca();
    if (ocupado) return; ocupado = true;
    let t; try { do { t = turno; await dibujar(cv, v, o); } while (t !== turno); }
    catch { toast('No se pudo crear la imagen. Prueba otro estilo'); return; } finally { ocupado = false; }
    espera = setTimeout(async () => {
      try { const f = await aArchivo(cv, `${llano(v.ref).replace(/[^a-z0-9]+/g, '-')}.jpg`); if (t === turno) { archivo = f; ok.disabled = false; } }
      catch { if (t === turno) toast('No se pudo crear la imagen. Prueba otro estilo'); }
    }, 120);
  };
  const fondo = k => { o.estilo = k; const si = ESTILOS[k].colores; if (!si.includes(o.color) || o.color === ESTILOS[k].tinta) o.color = null; if (!si.includes(o.logo)) o.logo = null; pinta(); };
  pide.addEventListener('change', async () => {
    const f = pide.files[0]; pide.value = ''; if (!f) return;
    const n = ++abriendo;
    try { const foto = await abrirFoto(f); if (n !== abriendo || !d.isConnected) return; o.foto = foto; o.x = o.y = .5; fondo('foto'); }
    catch { if (n === abriendo) toast('No se pudo abrir esa foto. Prueba con otra'); }
  });
  velo.addEventListener('input', () => { o.velo = +velo.value; pinta(); });
  let desde = null, solto = 0;
  cv.addEventListener('pointerdown', e => { if (o.estilo !== 'foto' || desde) return; desde = { id: e.pointerId, px: e.clientX, py: e.clientY, x: o.x, y: o.y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!desde || e.pointerId !== desde.id) return;
    const s = sobra(o.foto, cv.width, cv.height), k = cv.width / cv.clientWidth, va = (ini, mov, hay) => hay > 1 ? Math.min(1, Math.max(0, ini - mov * k / hay)) : .5;
    o.x = va(desde.x, e.clientX - desde.px, s.x); o.y = va(desde.y, e.clientY - desde.py, s.y); pinta();
  });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, e => { if (desde?.id === e.pointerId) { desde = null; solto = Date.now(); } });
  d.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) { d.close(); return; }
    if (e.target === d) {   // solo cierra si se tocó fuera de la hoja, no entre dos botones
      const r = d.getBoundingClientRect(); if (Date.now() - solto > 400 && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) d.close(); return;
    }
    const b = e.target.closest('button'); if (!b) return; const { e: es, l, m, c, g } = b.dataset;
    if (es === 'foto') { if (o.foto && o.estilo !== 'foto') fondo('foto'); else pide.click(); }
    else if (es) { abriendo++; fondo(es); }
    else if (l) { o.letra = l; ls.set('letra', l); pinta(); } else if (m) { o.formato = m; pinta(); }
    else if (c) { o.color = c === ESTILOS[o.estilo].tinta ? null : c; pinta(); } else if (g) { o.logo = g; pinta(); }
    else if (b === ok && archivo) await entregar(archivo);
  });
  d.addEventListener('close', () => { clearTimeout(espera); turno++; d.remove(); }); document.body.appendChild(d); d.showModal(); pinta();
}
async function entregar(f) {
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(f), a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); document.querySelector('dialog.hoja')?.close(); toast('Descargada');
}

// ---------- copia de los datos personales ----------
const MAX_CAPS = Math.max(...PLANES.map(p => capitulos(p).length));
const PERSONAL = ['notas', 'oracion', 'versos', 'orando', 'plan', 'devocional'];
function guardarCopia() {
  const datos = Object.fromEntries(PERSONAL.map(k => [k, ls.get(k, null)]).filter(([, v]) => v));
  const medias = {};   // lo que está a medio escribir también va en la copia
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('fil.borrador.')) medias[k.slice(13)] = ls.get(k.slice(4), null); } catch { }
  for (const [k, v] of enMemoria) if (k.startsWith('borrador.')) medias[k.slice(9)] = v;
  if (Object.keys(medias).length) datos.borradores = medias;
  if (!Object.keys(datos).length) { toast('Todavía no hay nada que guardar'); return; }
  entregar(new File([JSON.stringify({ app: 'filadelfia', fecha: cl().iso, datos })], `filadelfia-mis-datos-${cl().iso}.json`, { type: 'application/json' }));
}
async function recuperarCopia(f) {
  let c; try { c = JSON.parse(await f.text()); } catch { }
  const d = c?.datos, lista = k => Array.isArray(d[k]) ? d[k].filter(x => x && typeof x === 'object') : [];
  if (c?.app !== 'filadelfia' || !d) { toast('Ese archivo no sirve. Elige el que guardaste con «Guardar copia»'); return; }
  // se junta con lo que ya hay: nunca borra lo del teléfono. Todo se revisa, porque el archivo pudo cambiar.
  const txt = v => typeof v === 'string' ? v.slice(0, 50000) : '';
  const esFecha = f => { const t = typeof f === 'string' && /^\d{4}-\d\d-\d\d$/.test(f) ? new Date(f + 'T00:00Z') : null; return !!t && !isNaN(t) && t.toISOString().slice(0, 10) === f; };
  const base = x => typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) && esFecha(x.fecha);
  const juntar = (k, id, limpiar) => { const l = ls.get(k, []), ids = new Set(l.map(x => x[id])); return ls.set(k, [...l, ...lista(k).map(limpiar).filter(x => x && !ids.has(x[id]))]); };
  let bien = juntar('notas', 'id', x => base(x) && { id: x.id, fecha: x.fecha, titulo: txt(x.titulo), pasaje: txt(x.pasaje), predicador: txt(x.predicador), texto: txt(x.texto), predica: txt(x.predica) });
  bien = juntar('oracion', 'id', x => base(x) && { id: x.id, fecha: x.fecha, texto: txt(x.texto), cat: txt(x.cat), resp: esFecha(x.resp) ? x.resp : null }) && bien;
  bien = juntar('versos', 'ref', x => txt(x.ref) && txt(x.texto) && { ref: txt(x.ref), texto: txt(x.texto) }) && bien;
  if (Array.isArray(d.orando)) bien = ls.set('orando', [...new Set([...ls.get('orando', []), ...d.orando.filter(x => typeof x === 'string')])]) && bien;
  const enteros = l => Array.isArray(l) ? l.filter(n => Number.isInteger(n) && n >= 0 && n < MAX_CAPS) : [];
  if (d.devocional && typeof d.devocional === 'object') { const g = ls.get('devocional', {}); for (const [t, l] of Object.entries(d.devocional)) if (t !== '__proto__') g[t] = [...new Set([...(Object.hasOwn(g, t) ? g[t] : []), ...enteros(l), ...(Array.isArray(l) ? l.filter(x => typeof x === 'string' && x.length < 80) : [])])]; bien = ls.set('devocional', g) && bien; }
  const mio = ls.get('plan', null), plan = d.plan && PLANES.find(p => p.id === d.plan.id);
  if (objeto(d.borradores)) for (const [k, v] of Object.entries(d.borradores)) if (/^[^<>"]{1,120}$/.test(k) && objeto(v) && !ls.get('borrador.' + k, null)) bien = ls.set('borrador.' + k, Object.fromEntries(['id', 'fecha', 'titulo', 'pasaje', 'predicador', 'texto', 'predica'].filter(c => typeof v[c] === 'string' && (c !== 'fecha' || esFecha(v[c])) && (c !== 'id' || /^[\w-]{1,40}$/.test(v[c]))).map(c => [c, txt(v[c])]))) && bien;
  const otro = plan && mio && mio.id !== plan.id && mio.hechos?.length;
  if (plan && (!otro || confirm(`La copia trae el plan «${plan.nombre}» con ${enteros(d.plan.hechos).length} capítulos leídos. ¿Lo usas en vez del que tienes ahora? Si no, se queda el de este teléfono.`))) { const tope = capitulos(plan).length; bien = ls.set('plan', { id: plan.id, hechos: [...new Set([...(mio?.id === plan.id ? mio.hechos : []), ...enteros(d.plan.hechos).filter(n => n < tope)])] }) && bien; }
  if (bien) toast('Copia recuperada');
}
document.addEventListener('change', e => { if (e.target.id === 'copia' && e.target.files[0]) { recuperarCopia(e.target.files[0]); e.target.value = ''; } });

// ---------- arranque ----------
{ const v = ls.get('borrador', null); if (v?.campos) ls.set('borrador.' + v.clave, v.campos); ls.del('borrador'); }
let instalarEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalarEvt = e; if (location.hash === '#/mas/instalar') render(); });
addEventListener('appinstalled', () => { instalarEvt = null; });
applyCfg();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { applyCfg(); if (D && cfg.tema === 'auto' && !$('#app iframe')) render(); });
cargar().then(() => render(), e => {
  const red = !(e instanceof SyntaxError);
  $('#app').innerHTML = `<main><div class="card"><div class="empty"><span class="serif">${red ? 'Sin conexión' : 'Estamos actualizando'}</span>${red ? 'Revisa tu internet y vuelve a intentarlo.' : 'Vuelve a intentarlo en unos minutos.'}<div class="row" style="justify-content:center"><button class="btn primary">Reintentar</button></div></div></div></main>`;
  $('#app button').addEventListener('click', () => location.reload());
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const tenia = !!navigator.serviceWorker.controller; let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tenia && !recargado) { recargado = true; if (ocupado()) recargar = true; else location.reload(); } });
  // En la primera visita espera, para no competir con lo que la persona está viendo cargar.
  const registrar = () => navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { });
  const luego = () => setTimeout(registrar, 3000);
  if (tenia) registrar(); else if (document.readyState === 'complete') luego(); else window.addEventListener('load', luego);
}
