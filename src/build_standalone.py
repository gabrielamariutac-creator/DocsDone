import json,sys
import os
d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
h=open(d+'index.html').read()
core=open(d+'core.js').read()
emb=json.dumps({'rates':open(d+'rates.txt').read().strip(),'templates':json.load(open(d+'templates.json'))},ensure_ascii=False).replace('<','\\u003c')
h=h.replace('<script src="core.js"></script>','<script>window.__EMBED='+emb+';</script>\n<script>'+core+'</script>')
h=h.replace('<meta name="claude:search"','<meta name="generator" content="standalone"><meta name="x-claude-search"')
open(sys.argv[1],'w').write(h); print(len(h))
