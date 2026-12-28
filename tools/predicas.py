#!/usr/bin/env python3
"""Trae al contenido los cultos nuevos del canal de YouTube de la iglesia.

  python3 tools/predicas.py          muestra lo que falta
  python3 tools/predicas.py --poner  lo agrega a data/contenido.json

Solo agrega: nunca cambia ni borra una prédica que ya está. Toma los videos titulados
«Culto …»; si de un mismo día hay varios (cortes de la transmisión), elige el más largo.
"""
import datetime as dt, json, re, sys, urllib.request
from pathlib import Path

CANAL = 'UC1Venftj8XTMZW-tBOzhW-g'
RUTA = Path(__file__).resolve().parent.parent / 'data' / 'contenido.json'
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()


def bajar(url):
    pide = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    return urllib.request.urlopen(pide, timeout=20).read().decode('utf-8', 'replace')


def fecha_del_culto(titulo, publicado):
    """La fecha del título; si no calza con la publicación, el domingo anterior a publicarlo."""
    m = re.search(r'(\d{1,2}) de (\w+) de (\d{4})', titulo, re.I)
    if m and m[2].lower() in MESES:
        try:
            f = dt.date(int(m[3]), MESES.index(m[2].lower()) + 1, int(m[1]))
            if -1 <= (publicado - f).days <= 10:
                return f
        except ValueError:
            pass
    return publicado - dt.timedelta(days=(publicado.weekday() + 1) % 7)


def duracion(video):
    m = re.search(r'"lengthSeconds":"(\d+)"', bajar(f'https://www.youtube.com/watch?v={video}'))
    return int(m[1]) if m else 0


def main():
    feed = bajar(f'https://www.youtube.com/feeds/videos.xml?channel_id={CANAL}')
    datos = json.loads(RUTA.read_text(encoding='utf-8'))
    ya = {p.get('fecha') for p in datos['predicas']}
    desde = min(ya, default='')   # los más antiguos que la lista no se traen
    nuevos = {}
    datos_previos, agregar = len(datos['predicas']), []
    for e in re.findall(r'<entry>(.*?)</entry>', feed, re.S):
        video = re.search(r'<yt:videoId>(.*?)<', e)[1]
        titulo = re.search(r'<title>(.*?)</title>', e)[1]
        publicado = dt.date.fromisoformat(re.search(r'<published>(.{10})', e)[1])
        if not titulo.lower().startswith('culto'):
            continue
        f = fecha_del_culto(titulo, publicado)
        if f.isoformat() not in ya and f.isoformat() > desde:
            nuevos.setdefault(f, []).append(video)
    if not nuevos:
        print('No hay cultos nuevos.')
        return
    for f, videos in sorted(nuevos.items()):
        largo, video = max((duracion(v), v) for v in videos) if len(videos) > 1 else (None, videos[0])
        if largo == 0:
            print(f'{f}: no pude saber cuál de {videos} es el culto completo; agrégalo a mano.')
            continue
        nombre = f'Culto {f.day} de {MESES[f.month - 1]}'
        print(f'{f}  {nombre}  https://youtu.be/{video}')
        agregar.append({'id': f'culto-{f}', 'fecha': f.isoformat(), 'titulo': nombre,
                                  'predicador': '', 'pasaje': '', 'youtube': video})
    if '--poner' in sys.argv:
        # Se escriben arriba de la lista, sin reordenar ni reformatear el resto del archivo (que se edita a mano).
        texto = RUTA.read_text(encoding='utf-8')
        inicio = re.search(r'"predicas"\s*:\s*\[', texto).end()
        bloque = ''.join('\n    ' + json.dumps(p, ensure_ascii=False) + ',' for p in reversed(agregar))
        if not datos_previos:
            bloque = bloque.rstrip(',')
        salida = texto[:inicio] + bloque + texto[inicio:]
        json.loads(salida)
        RUTA.write_text(salida, encoding='utf-8')
        print('Agregados. Falta publicar.')
    else:
        print('No cambié nada. Con --poner se agregan.')


if __name__ == '__main__':
    main()
