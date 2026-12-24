// Dibuja un versículo como imagen para historias o publicaciones. Todo ocurre en el teléfono.
export const ESTILOS = {
  crema: { nombre: 'Crema', fondo: '#F4EFE6', tinta: '#0B0D10', acento: '#194F90', logo: 'img/logo-negro.png' },
  azul: { nombre: 'Azul', fondo: '#194F90', tinta: '#FFFFFF', acento: '#CFE0F5', logo: 'img/logo-blanco.png' },
  noche: { nombre: 'Noche', fondo: '#0A1B30', tinta: '#F4EFE6', acento: '#83AADE', logo: 'img/logo-blanco.png' }
};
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
export async function dibujar(cv, { texto, ref }, estilo = 'crema', formato = 'historia', letra = 'sencilla') {
  const T = LETRAS[letra], E = ESTILOS[estilo], W = 1080, H = formato === 'historia' ? 1920 : 1350, M = 110;
  const [logo] = await Promise.all([cargar(E.logo), document.fonts.load(T.fuente(80)), document.fonts.load('80px "Bricolage C"'), document.fonts.load('600 30px Montserrat')]);
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = E.fondo; c.fillRect(0, 0, W, H);
  const lh = 104, lw = lh * logo.width / logo.height, top = formato === 'historia' ? 250 : 110;
  c.drawImage(logo, (W - lw) / 2, top, lw, lh);
  const pie = formato === 'historia' ? H - 330 : H - 150, alto = pie - 175 - (top + lh + 90);
  let fs = T.tope, ls;
  const t = `«${texto}»`;
  for (; fs > 40; fs -= 2) { c.font = T.fuente(fs); ls = lineas(c, t, W - M * 2); if (ls.length * fs * T.alto <= alto) break; }
  c.fillStyle = E.tinta; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  let y = top + lh + 90 + (alto - ls.length * fs * T.alto) / 2 + fs * .85;
  for (const l of ls) { c.fillText(l, W / 2, y); y += fs * T.alto; }
  c.fillStyle = E.acento; c.fillRect(W / 2 - 40, pie - 125, 80, 4);
  c.font = '84px "Bricolage C"'; c.fillText(ref.toUpperCase(), W / 2, pie - 15);
  c.font = '600 32px Montserrat'; c.fillText('Reina-Valera 1960', W / 2, pie + 42);
}
export const aArchivo = (cv, nombre) => new Promise((ok, mal) => cv.toBlob(b => b ? ok(new File([b], nombre, { type: 'image/jpeg' })) : mal(new Error('sin imagen')), 'image/jpeg', .92));
