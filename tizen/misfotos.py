"""Mis fotos (solo en este fork): lo que tizen/build.py añade al paquete de Samsung para el salvapantallas.

- Las fotos de docs/misfotos/ que nombra docs/misfotos/fotos.json, dentro del paquete (misfotos/<nombre>), para cuando
  no hay internet.
- tizen/misfotos.js, con esa lista y la dirección del fotos.json publicado con GitHub Pages (REMOTE, abajo).
- Su <script> en index.html, antes de home.js.

Para cambiar las fotos de la tele no hace falta reinstalar: basta subir las fotos a docs/misfotos/, editar fotos.json
y hacer push (GitHub Pages las publica). Reinstalar solo cambia las incluidas.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOLDER = os.path.join(ROOT, 'docs', 'misfotos')
REMOTE = 'https://taatann2.github.io/Prueba/misfotos/fotos.json'
# La tele tiene poco espacio (download failed[116]): un aviso si las incluidas pasan de esto.
WARN_KB = 8 * 1024


def bundled():
    """Los nombres de fotos.json que están en la carpeta (las direcciones https se quedan fuera del paquete)."""
    path = os.path.join(FOLDER, 'fotos.json')
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    names = data.get('fotos', []) if isinstance(data, dict) else data
    out = []
    for name in names:
        if not isinstance(name, str) or name.startswith('https://'):
            continue
        if os.path.basename(name) != name or not os.path.isfile(os.path.join(FOLDER, name)):
            print('Mis fotos: %s está en fotos.json pero no en docs/misfotos/: no va en el paquete.' % name)
            continue
        if name not in out:
            out.append(name)
    return out


def add(app):
    """Añade Mis fotos a los archivos del paquete ({ruta: bytes}, como los da tools/webapp.py)."""
    names = bundled()
    size = 0
    for name in names:
        with open(os.path.join(FOLDER, name), 'rb') as f:
            app['misfotos/' + name] = f.read()
        size += len(app['misfotos/' + name])
    with open(os.path.join(ROOT, 'tizen', 'misfotos.js'), encoding='utf-8') as f:
        script = f.read()
    for mark, value in (('/*LOCAL*/[]', json.dumps(names, ensure_ascii=False)), ("/*REMOTE*/''", json.dumps(REMOTE))):
        if script.count(mark) != 1:
            raise SystemExit('tizen/misfotos.js cambió: no encuentro %s (tizen/misfotos.py).' % mark)
        script = script.replace(mark, value)
    app['misfotos.js'] = script.encode('utf-8')
    home = b'<script src="home.js"></script>'
    page = app['index.html']
    if page.count(home) != 1:
        raise SystemExit('web/index.html cambió: no encuentro dónde va misfotos.js (tizen/misfotos.py).')
    app['index.html'] = page.replace(home, b'<script src="misfotos.js"></script>\n' + home)
    print('Mis fotos: %d incluidas (%d KB); con internet, la lista de %s' % (len(names), size // 1024, REMOTE))
    if size > WARN_KB * 1024:
        print('Mis fotos: ojo, son muchas para el espacio de la tele (error 116): deja menos en fotos.json.')
