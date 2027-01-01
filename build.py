# Makes the download and the website's demo out of extension/. Run it after changing anything in there: python3 build.py
import json, os, re, shutil, zipfile

HERE = os.path.dirname(os.path.abspath(__file__)); EXT = HERE + '/extension'; SITE = 'https://jaydonchua8.github.io/sift'

assert 'localhost' not in open(EXT + '/connect.js').read(), 'connect.js still points at a test server'

def pack(to, store=False):
    with zipfile.ZipFile(to, 'w', zipfile.ZIP_DEFLATED) as z:
        for folder, dirs, files in os.walk(EXT):
            dirs.sort()
            for f in sorted(files):
                if f.startswith('.'): continue
                path = os.path.join(folder, f); name = os.path.relpath(path, EXT); body = open(path, 'rb').read()
                if name == 'manifest.json' and store:   # the chrome web store gives it its own id and refuses the key. there, reading pages is asked for when somebody says ok, not when they install
                    m = json.loads(body); m.pop('key', None); m['optional_host_permissions'] = m.pop('host_permissions'); body = json.dumps(m, indent=2, ensure_ascii=False).encode()
                info = zipfile.ZipInfo(name, (2027, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16   # one fixed date, so the zip only changes when sift does
                z.writestr(info, body)

os.makedirs(HERE + '/out', exist_ok=True)
pack(HERE + '/sift.zip'); pack(HERE + '/out/sift-store.zip', store=True)

# the demo is the tour people see right after installing, with a few lines swapped
shutil.copy(EXT + '/icons/128.png', HERE + '/icon.png')
for f in ['welcome.css', 'welcome.js', 'bloom.js']: shutil.copy(f'{EXT}/{f}', f'{HERE}/{f}')
page = open(EXT + '/welcome.html').read()
logo = re.search(r'<img src="(data:image/svg\+xml,[^"]+)"', open(HERE + '/install.html').read()).group(1)
head = f'''<title>sift - demo</title>
<meta name="description" content="see how sift gives your tabs purpose, in about a minute.">
<meta property="og:title" content="sift - demo">
<meta property="og:description" content="the chrome extension that gives your tabs purpose.">
<meta property="og:image" content="{SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="claude:search" content="Interactive demo of Sift, the Chrome extension that gives your tabs purpose. A mascot says hey, then an arrow walks through one story: picking homework, cooking or a job search, growing a tree with three branches, doing the first step, getting distracted by instagram and saving it for later. You either click through it yourself or watch it as a one-minute video, and you can go back at any point. When every step is done, the tree blooms with cherry blossoms.">'''
for a, b in [
    ('<title>sift - hey</title>', head),
    ('icons/32.png', 'icon.png'),
    ('icons/128.png', logo),
    ('type="module" src', 'defer src'),
    ('<link rel="stylesheet" href="welcome.css">', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@400;500;700;800&display=swap">\n<link rel="stylesheet" href="welcome.css">'),
]:
    assert a in page, a
    page = page.replace(a, b)
open(HERE + '/tour.html', 'w').write(page)
# play.html runs the real extension on a pretend chrome (play.js). its two pages are the extension's own, plus the lines that hand them that chrome
os.makedirs(HERE + '/play', exist_ok=True)
for name, who in (('newtab', 'page'), ('sidepanel', 'panel')):
    page = open(f'{EXT}/{name}.html').read(); mark = '<meta charset="utf-8">'; assert mark in page
    open(f'{HERE}/play/{name}.html', 'w').write(page.replace(mark, f'''{mark}
<base href="../extension/"><meta name="robots" content="noindex">
<script>if(parent===self)location.replace('../play.html');else{{window.chrome=parent.chromes.{who};const real=fetch;window.fetch=(u,o)=>real(u==='/manifest.json'?new URL('manifest.json',document.baseURI):u,o)}}</script>'''))
print('made sift.zip,', json.load(open(EXT + '/manifest.json'))['version'])
