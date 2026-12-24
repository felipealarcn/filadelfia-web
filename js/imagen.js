// Dibuja un versículo como imagen para historias o publicaciones. Todo ocurre en el teléfono.
export const COLORES = {
  blanco: { nombre: 'Blanco', hex: '#FFFFFF', claro: true }, crema: { nombre: 'Crema', hex: '#F4EFE6', claro: true }, celeste: { nombre: 'Celeste', hex: '#CFE0F5', claro: true }, dorado: { nombre: 'Dorado', hex: '#F2C666', claro: true },
  negro: { nombre: 'Negro', hex: '#0B0D10' }, azul: { nombre: 'Azul', hex: '#194F90' }, rojo: { nombre: 'Rojo', hex: '#A2352A' }
};
// «colores» son los que se leen bien sobre ese fondo; con foto van todos y el velo ayuda.
export const ESTILOS = {
  crema: { nombre: 'Crema', fondo: '#F4EFE6', tinta: 'negro', acento: '#194F90', logo: 'negro', colores: ['negro', 'azul', 'rojo'] },
  azul: { nombre: 'Azul', fondo: '#194F90', tinta: 'blanco', acento: '#CFE0F5', logo: 'blanco', colores: ['blanco', 'crema', 'celeste', 'dorado'] },
  noche: { nombre: 'Noche', fondo: '#0A1B30', tinta: 'crema', acento: '#83AADE', logo: 'blanco', colores: ['blanco', 'crema', 'celeste', 'dorado'] },
  foto: { nombre: 'Foto', fondo: '#0A1B30', tinta: 'blanco', acento: '#FFFFFF', colores: Object.keys(COLORES) }
};
// Sin elección, el logo va en su color de siempre; sobre una foto acompaña a la letra.
export const logoDe = (estilo, color) => ESTILOS[estilo].logo || (COLORES[color || ESTILOS[estilo].tinta].claro ? 'blanco' : 'negro');
export const LETRAS = {
  sencilla: { nombre: 'Sencilla', css: 'Montserrat', fuente: f => `500 ${f}px Montserrat`, alto: 1.26, tope: 100 },
  moderna: { nombre: 'Moderna', css: 'Bricolage', fuente: f => `${f}px Bricolage`, alto: 1.16, tope: 116 },
  clasica: { nombre: 'Clásica', css: "'Instrument Serif'", fuente: f => `italic ${f}px "Instrument Serif"`, alto: 1.12, tope: 150 }
};
const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
function lineas(ctx, texto, ancho) {
  const out = []; let l = '';
  for (const p of texto.split(/\s+/)) { const t = l ? l + ' ' + p : p; if (ctx.measureText(t).width > ancho && l) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l); return out;
}
// Achica la foto al abrirla: las del teléfono son enormes y aquí basta con el tamaño de la imagen final.
export async function abrirFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const i = await cargar(url), k = Math.min(1, 2400 / Math.max(i.naturalWidth, i.naturalHeight)), cv = document.createElement('canvas');
    if (!i.naturalWidth) throw new Error('foto vacía');
    cv.width = Math.max(1, Math.round(i.naturalWidth * k)); cv.height = Math.max(1, Math.round(i.naturalHeight * k));
    const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(i, 0, 0, cv.width, cv.height); return cv;
  } finally { URL.revokeObjectURL(url); }
}
// Cuánto sobra de la foto a cada lado, en píxeles de la imagen final: eso es lo que se puede arrastrar.
export function sobra(foto, W, H) { const k = Math.max(W / foto.width, H / foto.height); return { w: foto.width * k, h: foto.height * k, x: foto.width * k - W, y: foto.height * k - H }; }
function tenir(logo, hex) {
  const t = document.createElement('canvas'); t.width = logo.width; t.height = logo.height;
  const x = t.getContext('2d'); x.drawImage(logo, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = hex; x.fillRect(0, 0, t.width, t.height); return t;
}
let logoBase;
export async function dibujar(cv, { texto, ref }, { estilo = 'crema', formato = 'historia', letra = 'sencilla', color = null, logo: colorLogo = null, foto = null, velo = 45, x = .5, y: fy = .5 } = {}) {
  const T = LETRAS[letra], E = ESTILOS[estilo], W = 1080, H = formato === 'historia' ? 1920 : 1350, M = 110, tinta = COLORES[color || E.tinta];
  const [logo] = await Promise.all([logoBase || cargar('img/logo-blanco.png'), document.fonts.load(T.fuente(80)), document.fonts.load('80px "Bricolage C"'), document.fonts.load('600 30px Montserrat')]);
  logoBase = logo; cv.width = W; cv.height = H;   // desde aquí todo es seguido: la vista previa nunca queda a medias
  const c = cv.getContext('2d'); c.fillStyle = E.fondo; c.fillRect(0, 0, W, H);
  if (estilo === 'foto' && foto) {
    const s = sobra(foto, W, H); c.drawImage(foto, -s.x * x, -s.y * fy, s.w, s.h);
    c.globalAlpha = velo / 100; c.fillStyle = tinta.claro ? '#06101D' : '#FFFFFF'; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  }
  const lh = 104, lw = lh * logo.width / logo.height, top = formato === 'historia' ? 250 : 110;
  c.drawImage(tenir(logo, COLORES[colorLogo || logoDe(estilo, color)].hex), (W - lw) / 2, top, lw, lh);
  const pie = formato === 'historia' ? H - 330 : H - 150, alto = pie - 175 - (top + lh + 90);
  let fs = T.tope, ls;
  const t = `«${texto}»`;
  for (; fs > 40; fs -= 2) { c.font = T.fuente(fs); ls = lineas(c, t, W - M * 2); if (ls.length * fs * T.alto <= alto) break; }
  c.fillStyle = tinta.hex; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  let y = top + lh + 90 + (alto - ls.length * fs * T.alto) / 2 + fs * .85;
  for (const l of ls) { c.fillText(l, W / 2, y); y += fs * T.alto; }
  c.fillStyle = color ? tinta.hex : E.acento; c.fillRect(W / 2 - 40, pie - 125, 80, 4);
  c.font = '84px "Bricolage C"'; c.fillText(ref.toUpperCase(), W / 2, pie - 15);
  c.font = '600 32px Montserrat'; c.fillText('Reina-Valera 1960', W / 2, pie + 42);
}
export const aArchivo = (cv, nombre) => new Promise((ok, mal) => cv.toBlob(b => b ? ok(new File([b], nombre, { type: 'image/jpeg' })) : mal(new Error('sin imagen')), 'image/jpeg', .92));
