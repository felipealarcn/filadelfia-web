// Planes de lectura: un capítulo a la vez, sin rachas ni fechas que cumplir. El avance queda en el teléfono.
const L = {
  sal: ['Salmos', 'PSA', 150], pro: ['Proverbios', 'PRO', 31],
  mt: ['Mateo', 'MAT', 28], mr: ['Marcos', 'MRK', 16], lc: ['Lucas', 'LUK', 24], jn: ['Juan', 'JHN', 21]
};
const NT = [L.mt, L.mr, L.lc, L.jn, ['Hechos', 'ACT', 28], ['Romanos', 'ROM', 16], ['1 Corintios', '1CO', 16], ['2 Corintios', '2CO', 13],
  ['Gálatas', 'GAL', 6], ['Efesios', 'EPH', 6], ['Filipenses', 'PHP', 4], ['Colosenses', 'COL', 4], ['1 Tesalonicenses', '1TH', 5], ['2 Tesalonicenses', '2TH', 3],
  ['1 Timoteo', '1TI', 6], ['2 Timoteo', '2TI', 4], ['Tito', 'TIT', 3], ['Filemón', 'PHM', 1], ['Hebreos', 'HEB', 13], ['Santiago', 'JAS', 5],
  ['1 Pedro', '1PE', 5], ['2 Pedro', '2PE', 3], ['1 Juan', '1JN', 5], ['2 Juan', '2JN', 1], ['3 Juan', '3JN', 1], ['Judas', 'JUD', 1], ['Apocalipsis', 'REV', 22]];

export const PLANES = [
  { id: 'juan', nombre: 'Conocer a Jesús', detalle: 'El evangelio de Juan · 21 capítulos', libros: [L.jn] },
  { id: 'proverbios', nombre: 'Proverbios', detalle: 'Un capítulo por día · 31 capítulos', libros: [L.pro] },
  { id: 'evangelios', nombre: 'Los cuatro evangelios', detalle: 'De Mateo a Juan · 89 capítulos', libros: [L.mt, L.mr, L.lc, L.jn] },
  { id: 'salmos', nombre: 'Salmos', detalle: 'Para orar con la Biblia · 150 capítulos', libros: [L.sal] },
  { id: 'nt', nombre: 'Nuevo Testamento', detalle: 'De Mateo a Apocalipsis · 260 capítulos', libros: NT }
];
export function capitulos(plan) {
  return plan.libros.flatMap(([n, cod, total]) => Array.from({ length: total }, (_, i) => ({ ref: `${n === 'Salmos' ? 'Salmo' : n} ${i + 1}`, url: `https://www.bible.com/es/bible/149/${cod}.${i + 1}.RVR1960` })));
}

// Enlaza una cita («Lucas 14:28-30», «Esdras 4:24 y Zacarías 4:9-10») con la Biblia de YouVersion en RVR1960.
const LIBROS = 'Génesis GEN,Éxodo EXO,Levítico LEV,Números NUM,Deuteronomio DEU,Josué JOS,Jueces JDG,Rut RUT,1 Samuel 1SA,2 Samuel 2SA,1 Reyes 1KI,2 Reyes 2KI,1 Crónicas 1CH,2 Crónicas 2CH,Esdras EZR,Nehemías NEH,Ester EST,Job JOB,Salmo PSA,Salmos PSA,Proverbios PRO,Eclesiastés ECC,Cantares SNG,Isaías ISA,Jeremías JER,Lamentaciones LAM,Ezequiel EZK,Daniel DAN,Oseas HOS,Joel JOL,Amós AMO,Abdías OBA,Jonás JON,Miqueas MIC,Nahúm NAM,Habacuc HAB,Sofonías ZEP,Hageo HAG,Zacarías ZEC,Malaquías MAL'.split(',').map(x => [x.slice(0, -4), x.slice(-3)]);
const llano = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const CODIGO = new Map([...LIBROS, ...NT].map(([n, c]) => [llano(n), c]));
export function citas(texto) {
  return String(texto || '').split(/\s+y\s+|;\s*/).map(t => {
    const m = t.trim().replace(/[–—]/g, '-').match(/^(.+?)\s+(\d+)(?::(\d+(?:-\d+)?))?$/), cod = m && CODIGO.get(llano(m[1]));
    return { ref: t.trim(), url: cod ? `https://www.bible.com/es/bible/149/${cod}.${m[2]}${m[3] ? '.' + m[3] : ''}.RVR1960` : '', cap: cod ? `https://www.bible.com/es/bible/149/${cod}.${m[2]}.RVR1960` : '' };
  });
}
