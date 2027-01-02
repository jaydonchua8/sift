# Makes the two zips, and the copies of the extension's drawing code that the website uses. Run it after changing anything in extension/:
#   python3 build.py
import json
import os
import re
import shutil
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
EXT = os.path.join(HERE, 'extension')
LIB = os.path.join(HERE, 'lib')

# the website draws the same tree, flowers and forest as the extension, so it gets these files and whatever they use
SHARED = ['grove.js', 'spring.js', 'bloom.js', 'forest.js', 'forest.css']
IMPORT = re.compile(r"""(?:from|import)\s*\(?\s*['"]\./([\w.-]+)['"]""")


def read(path):
    with open(path, 'rb') as f:
        return f.read()


def extension_files():
    """Everything in extension/, as the name it has in the zip. Always in the same order."""
    names = []
    for folder, _, files in os.walk(EXT):
        names += [os.path.relpath(os.path.join(folder, f), EXT) for f in files if not f.startswith('.')]
    return sorted(names)


def for_the_store(manifest):
    """The store gives sift its own id, and refuses a manifest that brings one. And there, chrome asks about reading pages when somebody
    says ok in sift, not when they install it."""
    fields = json.loads(manifest)
    fields.pop('key', None)
    fields['optional_host_permissions'] = fields.pop('host_permissions')
    return json.dumps(fields, indent=2, ensure_ascii=False).encode()


def pack(to, store=False):
    with zipfile.ZipFile(to, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in extension_files():
            body = read(os.path.join(EXT, name))
            if store and name == 'manifest.json':
                body = for_the_store(body)
            info = zipfile.ZipInfo(name, (2027, 1, 1, 0, 0, 0))   # one fixed date, so the zip only changes when sift does
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, body)


def copy_for_the_website():
    shutil.rmtree(LIB, ignore_errors=True)   # so nothing stays that isn't used any more
    os.makedirs(LIB)
    todo, copied = list(SHARED), set()
    while todo:
        name = todo.pop(0)
        if name in copied:
            continue
        if not os.path.exists(os.path.join(EXT, name)):
            print(f'skipped lib/{name}, because there is no extension/{name} yet')
            continue
        shutil.copy(os.path.join(EXT, name), os.path.join(LIB, name))
        copied.add(name)
        if name.endswith('.js'):
            todo += IMPORT.findall(read(os.path.join(EXT, name)).decode())
    shutil.copy(os.path.join(EXT, 'icons', '128.png'), os.path.join(HERE, 'icon.png'))
    shutil.copy(os.path.join(EXT, 'font.woff'), os.path.join(HERE, 'font.woff'))
    print(f'lib/ has {", ".join(sorted(copied))}')


assert b'localhost' not in read(os.path.join(EXT, 'connect.js')), 'connect.js still points at a test server'
assert 'font-license.txt' in extension_files(), 'the font may only be given away together with its license'

os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
pack(os.path.join(HERE, 'sift.zip'))                        # what people download from install.html
pack(os.path.join(HERE, 'out', 'sift-store.zip'), store=True)   # what goes to the chrome web store
copy_for_the_website()
version = json.loads(read(os.path.join(EXT, 'manifest.json')))['version']
print(f'made sift.zip and out/sift-store.zip, version {version}')
