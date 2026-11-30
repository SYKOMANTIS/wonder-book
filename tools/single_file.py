#!/usr/bin/env python3
"""Make one self-contained HTML file (images and fonts inlined) from app/. Usage: python3 tools/single_file.py OUT.html"""
import base64, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'app') + os.sep
MT = {'.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2'}
def data(p):
    return 'data:%s;base64,%s' % (MT[os.path.splitext(p)[1]], base64.b64encode(open(A + p, 'rb').read()).decode())
s = open(A + 'index.html', encoding='utf8').read()
css = re.sub(r'url\((fonts/[^)]+)\)', lambda m: 'url(%s)' % data(m.group(1)), open(A + 'fonts.css').read())
s = s.replace('<link href="fonts.css" rel="stylesheet">', '<style>' + css + '</style>')
s = re.sub(r'url\((tex/[\w-]+\.(?:jpg|webp))\)', lambda m: 'url(%s)' % data(m.group(1)), s)
tex = {f: data('tex/' + f) for f in sorted(os.listdir(A + 'tex'))}
s = s.replace('<script>\n{', '<script>\n{\nconst TX=p=>{const k=String(p).replace("tex/","");return (window.__TEX&&window.__TEX[k])||p};', 1)
for a, b in [("return 'tex/'+n+'.webp'", "return TX('tex/'+n+'.webp')"),
             ("loadImg(`tex/paper-${st}-r.jpg`)", "loadImg(TX(`tex/paper-${st}-r.jpg`))"),
             ("IM[u]=await loadImg(u)", "IM[u]=await loadImg(TX(u))")]:
    assert s.count(a) == 1, a
    s = s.replace(a, b)
s = s.replace('<body>\n', '<body>\n<script>window.__TEX=' + json.dumps(tex) + ';</script>\n', 1)
open(sys.argv[1], 'w', encoding='utf8').write(s)
print('wrote', sys.argv[1], len(s) // 1024, 'KB')
