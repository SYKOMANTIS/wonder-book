#!/usr/bin/env python3
"""Build app/ (what the desktop app downloads) from src/. Run from the repo root: python3 tools/build.py"""
import hashlib, json, os, re, shutil, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, APP = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'app')
shutil.rmtree(APP, ignore_errors=True)
os.makedirs(APP)
page = open(os.path.join(SRC, 'wonder-book.html'), encoding='utf8').read()
page = re.sub(r'<link rel="preconnect"[^>]*>\n', '', page)
page, n = re.subn(r'<link href="https://fonts.googleapis.com[^>]*>', '<link href="fonts.css" rel="stylesheet">', page)
assert n == 1, 'font link not found'
open(os.path.join(APP, 'index.html'), 'w', encoding='utf8').write(
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1"></head><body>\n' + page + '\n</body></html>\n')
shutil.copy(os.path.join(SRC, 'fonts.css'), APP)
for d in ('fonts', 'tex'):
    shutil.copytree(os.path.join(SRC, d), os.path.join(APP, d))
files = {}
for base, _, names in os.walk(APP):
    for name in sorted(names):
        p = os.path.join(base, name)
        files[os.path.relpath(p, APP).replace(os.sep, '/')] = hashlib.sha256(open(p, 'rb').read()).hexdigest()
version = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()[:12]
json.dump({'version': version, 'built': time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime()), 'files': dict(sorted(files.items()))},
          open(os.path.join(APP, 'manifest.json'), 'w'), indent=1)
print('built app/', version, len(files), 'files')
