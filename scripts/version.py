"""Numéro de version des applications Repli, Triade et Envergure : à lancer avant chaque publication.
Met la date dans le code (affichée dans Compte) et dans le nom des fichiers chargés par la page,
pour que les téléphones chargent toujours la dernière version au lieu d'une copie gardée en mémoire.
Sans argument : les trois applications. Avec des noms (ex. « python scripts/version.py envergure ») : seulement celles-là."""
import datetime as dt
import pathlib
import re
import sys

BASE = pathlib.Path(__file__).resolve().parent.parent
APPS = {'repli': ('app.js', 'engine.js'), 'triade': ('app.js', 'engine.js'), 'envergure': ('app.js', 'engine.js', 'compte.js', 'socle.js', 'suivi.js', 'graphes.js')}
now = dt.datetime.now()
v = now.strftime('%Y%m%d%H%M')
names = sys.argv[1:] or list(APPS)
for app in names:
    if app not in APPS:
        sys.exit('application inconnue : ' + app)
    root = BASE / app
    js = root / 'app.js'
    s = js.read_text(encoding='utf8')
    s = re.sub(r"var VERSION = 'version du [^']*';", "var VERSION = 'version du " + now.strftime('%d/%m %H:%M') + "';", s)
    js.write_text(s, encoding='utf8')
    html = root / 'index.html'
    t = html.read_text(encoding='utf8')
    t = re.sub(r'href="app\.css(\?v=\d+)?"', f'href="app.css?v={v}"', t)
    for name in APPS[app]:
        t = re.sub(r'src="' + re.escape(name) + r'(\?v=\d+)?"', f'src="{name}?v={v}"', t)
    html.write_text(t, encoding='utf8')
print('version', v, ':', ', '.join(names))
