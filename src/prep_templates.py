import re, json, base64, zipfile, io, sys
from PIL import Image
OUT={}
def load(path):
    z=zipfile.ZipFile(path); return {n:z.read(n) for n in z.namelist()}

# ---------- DECONT ----------
f=load('/tmp/up/decont.docx')
x=f['word/document.xml'].decode()
head,body=x[:x.find('<w:body>')],x[x.find('<w:body>'):]
ps=list(re.finditer(r'<w:p[ >].*?</w:p>',body,flags=re.S))
def ins_before_tab(p,key,bold=True):
    i=p.index('<w:t xml:space="preserve">\t</w:t></w:r>')
    j=p.rfind('<w:r>',0,i)
    r=p[j:i]; rpr=re.search(r'<w:rPr>(.*?)</w:rPr>',r,re.S).group(1)
    if bold: rpr+='<w:b/><w:bCs/><w:u w:val="single"/>'
    new='<w:r><w:rPr>%s</w:rPr><w:t xml:space="preserve">{{%s}}</w:t></w:r>'%(rpr,key)
    return p[:j]+new+p[j:]
repl={}
keys={0:'UNITATE',1:'NR_DECONT',3:'SUBSEMNAT',4:'FUNCTIA',6:'DATA_AVANS',8:'AVANS',10:'CHELT',11:'DIFERENTA'}
for i,k in keys.items(): repl[i]=ins_before_tab(ps[i].group(0),k)
p7=ps[7].group(0); repl[7]=ins_before_tab(p7,'IN_BAZA')
p138=ps[138].group(0); repl[138]='<w:p><w:pPr><w:spacing w:before="160"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t xml:space="preserve">{{TOTAL_LITERE}}</w:t></w:r></w:p>'+p138
nb=''; last=0
for i,m in enumerate(ps):
    if i in repl: nb+=body[last:m.start()]+repl[i]; last=m.end()
nb+=body[last:]
rows=list(re.finditer(r'<w:tr[ >].*?</w:tr>',nb,flags=re.S))
rowtpl=rows[3].group(0)
for j in range(4): rowtpl=rowtpl.replace('<w:t xml:space="preserve"></w:t>','<w:t xml:space="preserve">{{C%d}}</w:t>'%j,1)
rowtpl=rowtpl.replace('<w:jc w:val="center"/>','<w:jc w:val="{{J}}"/>')
tot=rows[25].group(0)
tot2=tot.replace('<w:t xml:space="preserve"></w:t>','<w:t xml:space="preserve">{{TOTAL}}</w:t>').replace('<w:b w:val="false"/><w:bCs w:val="false"/>','')
# bold TOTAL value
tot2=tot2.replace('<w:t xml:space="preserve">{{TOTAL}}','<w:t xml:space="preserve">{{TOTAL}}')
nb=nb[:rows[3].start()]+'{{!ROWS}}'+nb[rows[24].end():rows[25].start()]+tot2+nb[rows[25].end():]
f['word/document.xml']=(head+nb).encode()
OUT['decont']={'files':{},'row':rowtpl}
for n,b in f.items():
    if n.endswith(('.xml','.rels')): OUT['decont']['files'][n]=b.decode()
    else: OUT['decont']['files'][n]={'b64':base64.b64encode(b).decode()}

# ---------- MEMORIU ----------
f=load('/tmp/up/memoriu.docx')
x=f['word/document.xml'].decode()
head,body=x[:x.find('<w:body>')+8],x[x.find('<w:body>')+8:]
items=list(re.finditer(r'(<w:p[ >].*?</w:p>|<w:tbl>.*?</w:tbl>|<w:sectPr.*?</w:sectPr>)',body,flags=re.S))
it=[m.group(0) for m in items]
def ppr(p):
    m=re.search(r'<w:pPr>.*?</w:pPr>',p,re.S); return m.group(0) if m else ''
P={}
P['PPR_LIST']=ppr(it[11]); P['PPR_NUM']=ppr(it[14]); P['PPR_BODY']=ppr(it[20]); P['PPR_AVIZ']=ppr(it[47])
P['NUMPR']=re.search(r'<w:numPr>.*?</w:numPr>',it[4],re.S).group(0); P['PPR_SCHOLAR']=ppr(it[4]); P['PPR_ORCID']=ppr(it[5]); P['PPR_NR']=ppr(it[0]); P['PPR_SOL']=ppr(it[23])
def checkbox(p,key):
    p=p.replace('<w14:checked w14:val="0"/>','<w14:checked w14:val="{{%s_V}}"/>'%key)
    p=p.replace('<w:t>☐</w:t>','<w:t>{{%s_BOX}}</w:t>'%key)
    return p
new=list(it)
new[0]='{{!P_NR}}'; new[2]=''; new[6]=''; new[38]=''
new[4]='{{!P_SCHOLAR}}'
new[5]='{{!P_ORCID}}'
# 10: decontare
p=checkbox(it[10],'DEC')
p=re.sub(r'<w:t xml:space="preserve"> sumei de:__</w:t>.*?<w:t>_____ în vederea participării la \(eveniment, locație, perioadă\)</w:t></w:r>',
 '<w:t xml:space="preserve"> sumei de: </w:t></w:r>{{!SUMA_DEC}}<w:r><w:t xml:space="preserve"> în vederea participării la (eveniment, locație, perioadă)</w:t></w:r>',p,flags=re.S)
assert '{{!SUMA_DEC}}' in p; new[10]=p
new[11]='{{!LIST_DEC}}'
p=checkbox(it[13],'FAC'); p=p.replace(' în valoare de ___________, pentru:',' în valoare de {{SUMA_FAC}}, pentru:'); assert 'SUMA_FAC' in p; new[13]=p
new[14]='{{!P_TAXA}}'
new[15]='{{!P_PUBL}}'
p=checkbox(it[17],'ALO')
p=re.sub(r'(alocarea fondurilor în valoare de </w:t></w:r>)<w:r[^>]*><w:rPr>.*?</w:rPr><w:tab/></w:r><w:r[^>]*><w:rPr>.*?</w:rPr><w:tab/></w:r>',r'\1{{!SUMA_ALO}}',p,flags=re.S)
if '{{!SUMA_ALO}}' not in p:
    p=re.sub(r'(alocarea fondurilor în valoare de </w:t></w:r>)(<w:r[^>]*>(?:<w:rPr>(?:(?!</w:r>).)*?</w:rPr>)?<w:tab/></w:r>){2}',r'\1{{!SUMA_ALO}}',p,flags=re.S)
assert '{{!SUMA_ALO}}' in p, p[:3000]; new[17]=p
new[18]='{{!LIST_ALO}}'
p=it[20]; p=re.sub(r'202</w:t></w:r><w:r[^>]*>(<w:rPr>.*?</w:rPr>)?<w:t>5</w:t>','{{AN_ANTERIOR}}</w:t>',p,count=1,flags=re.S); assert 'AN_ANTERIOR' in p; new[20]=p
new[21]='{{!REZULTATE}}'
new[23]='{{!P_SOL}}'
for k in range(24,38): new[k]=''
new[44]='{{!AVIZ}}'
for k in range(45,61): new[k]=''
for k in range(61,68): new[k]=''
nb=''; last=0
for m,n in zip(items,new): nb+=body[last:m.start()]+n; last=m.end()
nb+=body[last:]
f['word/document.xml']=(head+nb).encode()
# keep raw versions of removable paragraphs for "empty" fallback
P['RAW11']=it[11]; P['RAW14']=it[14]; P['RAW15']=it[15]; P['RAW18']=it[18]; P['RAW21']=it[21]; P['RAW23']=it[23]; P['RAW4']=it[4]; P['RAW5']=it[5]
# drop the big info image
del f['word/media/image1.png']
rels=f['word/_rels/document.xml.rels'].decode()
rels=re.sub(r'<Relationship Id="rId9"[^>]*/>','',rels); f['word/_rels/document.xml.rels']=rels.encode()
# shrink header line image
im=Image.open(io.BytesIO(f['word/media/image3.jpeg'])).convert('RGB').resize((1240,8))
b=io.BytesIO(); im.save(b,'JPEG',quality=80); f['word/media/image3.jpeg']=b.getvalue()
OUT['memoriu']={'files':{},'parts':P}
for n,b in f.items():
    if n.endswith(('.xml','.rels')): OUT['memoriu']['files'][n]=b.decode()
    else: OUT['memoriu']['files'][n]={'b64':base64.b64encode(b).decode()}
s=json.dumps(OUT,ensure_ascii=False)
open(sys.argv[1],'w').write(s); print(len(s))
