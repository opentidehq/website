"""Writes the data of /proofs/ from opentide's own docs and code, with nothing written by hand about any one proof.

    python3 build.py <extract.py's output> <opentide's source at the same commit> <verusdoc's output> <out> <sha> <date>

It reads docs/internal/proofs.md (what is proved, what is assumed), each crate's description and docs,
crates/AGENTS.md (the languages' names, the field schemas), xtask's layers.toml (the groups) and the contracts extract.py found.
<out> gets index.json (what every page needs), names.json and samples.json (loaded when asked for) and, under m/, two files for each
module: what its page shows, and its functions' source."""
import collections, datetime, html, json, pathlib, re, shutil, sys, tomllib
import lxml.html as L
from extract import doc
from resolve import Scope
J,SRC,OUT,DIST=map(pathlib.Path,sys.argv[1:5]); SHA,DATE=sys.argv[5:7]
shutil.rmtree(DIST,ignore_errors=True); DIST.mkdir(parents=True)
def dump(path,value):
    path=DIST/path; path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')))

def norefs(t):
    """without issue, plan and decision numbers: they say nothing to a reader of the site"""
    t=re.sub(r'\[(#\d+)\]\([^)\s]*\)',r'\1',t)
    ref=r'(?:#\d{2,}|ADR \d+|UC-[\w.]+|RFC \d+|plan §\s?\d+|D-\d+)'
    t=re.sub(r'\s*\((?:see |from |in |and |epic |Verus: |plan |section \d+|§\d+|\d+[a-z]?|M\d|[,;:\s]|'+ref+r')*'+ref+r'(?:and |section \d+|§\s?\d+|<[^>]+>|[,;:\s]|'+ref+r')*\)','',t)
    t=re.sub(r'(?:,|;)?\s*(?:from |in |see |since |of )?#\d{2,}(?:(?:,| and| to)\s*#\d{2,})*(?=[\s).,;:<]|$)','',t)
    t=re.sub(r'\s*\([^()]*#\d{3,}[^()]*\)','',t); t=re.sub(r'\s*#\d{3,}(?![0-9a-fA-F;])','',t)
    t=re.sub(r'\s*\((?:see )?[,\s]*(?:`|<code>)?\.agents/[^()]*\)','',t); t=re.sub(r'\s*\(part of M\d+\)|, M\d+(?=\))','',t); t=re.sub(r'\s*Trusted: [^.]{0,60} rows of the trusted base\.','',t); t=re.sub(r',? ?in the trusted base','',t); t=re.sub(r'\s*\((?:(?:RFC|ADR|UC|M|D)-?\s?\d[\w.]*|plan|§\s?[\d.]+[a-z]?|[,;\s]|and )+\)','',t)
    t=re.sub(r',? ?(?:per|from|in|see|by) (?:RFC|ADR) \d+(?: §\s?[\d.]+[a-z]?)?','',t); t=re.sub(r"\b(?:RFC|ADR) \d+(?:'s)?(?: §\s?[\d.]+[a-z]?)?:? ?",'',t); t=re.sub(r'\s*§\s?[\d.]+[a-z]?','',t)
    t=re.sub(r'\s*\((?:see )?(?:the )?trusted base(?: below)?\)','',t).replace('trusted base below','list of assumptions')
    return re.sub(r'\(\s*[,;]\s*','(',t)
def cleandoc(h):
    h=re.sub(r'<p>(?:Verus:|Internal to opentide)(?:(?!</p>).)*</p>','',h,flags=re.S)
    h=re.sub(r'\[<code>([^<]+)</code>\]',r'<code>\1</code>',norefs(h)); h=re.sub(r'\[`?([\w:]+::\w+)`?\](?!\()',r'<code>\1</code>',h)
    h=re.sub(r'<pre>(?:<code>)?\s*(?:</code>)?</pre>|<p>\W*(?:it|this|that)?\W*</p>','',h)
    return re.sub(r'<p>\s*</p>','',h)
def md(t):
    t=norefs(t)
    t=html.escape(t.replace('\\|','|'),quote=False)
    t=re.sub(r'`([^`]+)`',r'<code>\1</code>',t)
    t=re.sub(r'\[([^\]]+)\]\((https?:[^)\s]+)\)',r'<a href="\2" target="_blank" rel="noopener">\1</a>',t)
    t=re.sub(r'\[([^\]]+)\]\([^)]*\)',r'\1',t)
    return re.sub(r'\*\*([^*]+)\*\*',r'<b>\1</b>',t)
rows=lambda sec,skip:[[c.strip() for c in re.split(r' \| ',l.strip()[1:-1].strip()+' ')] for l in sec.split('\n') if l.startswith('| ') and not l.startswith('| '+skip)]
src=(SRC/'docs/internal/proofs.md').read_text()
proved=rows(src.split('## What is proved')[1].split('### Notes')[0],'Crate'); trusted=rows(src.split('## The trusted base')[1],'Trusted')

plain=lambda h: html.unescape(re.sub(r'<[^>]+>','',h)).replace('\n',' ').strip()
def first(d):
    """the first sentence of a doc, as HTML with its code"""
    ps=re.findall(r'<p>(.*?)</p>',d,re.S)
    t=ps[0] if ps else ''
    if plain(t).startswith('Verus: proved') and len(ps)>1: t=ps[1]
    keep=[]
    def hide(m): keep.append('<code>'+m[1]+'</code>'); return f'\x00{len(keep)-1}\x01'
    t=re.sub(r'<code>(.*?)</code>',hide,t,flags=re.S); t=html.escape(html.unescape(re.sub(r'<[^>]+>','',t)),quote=False).replace('\n',' ').strip()
    s=re.match(r'.*?[.!?:](?=\s|$)',t); t=(s.group(0) if s else t).rstrip(':')
    if len(t)>260: t=t[:256].rsplit(' ',1)[0]+'…'
    return re.sub(r'\x00(\d+)\x01',lambda m:keep[int(m[1])],t)
# Be selective: the modules a proof names; in them the public functions with a contract, the theorems, what is
# taken on trust, and the definitions those use. Helper functions and lemmas are counted and left to the source.
last=lambda x:x['n'].split('::')[-1]
WORDS=set(re.findall(r'\w+',' '.join(re.findall(r'`([^`]+)`',src))))
MODS={f.stem.replace('opentide-',''):sorted(json.loads(f.read_text()),key=lambda m:m['m']) for f in sorted(J.glob('*.json'))}
HAVE={c:{m['m'] for m in ms} for c,ms in MODS.items()}
LANG={}
for l in (SRC/'crates/AGENTS.md').read_text().split('## Product')[1].split('## Crates')[0].split('\n'):
    m=re.match(r'\| (.+?) \| (`\w+`(?:, `\w+`)*) \|',l.replace('\\|','¦'))
    if m:
        ids=re.findall(r'`(\w+)`',m[2]); ns=m[1].replace('¦','|').split(', ') if len(ids)>1 else [m[1]]
        for i,n in zip(ids,ns): LANG[i]=re.sub(r'^Elastic ','',n)
def schemas(guide):
    """the rows of the guide's "Field schemas": title, id, crate, module, type, languages; none in a commit from before the table"""
    if '## Field schemas' not in guide: return []
    out=[]
    for l in guide.split('## Field schemas')[1].split('\n## ')[0].split('\n'):
        if not l.startswith('| ') or l.startswith(('| Schema','| ---')): continue
        m=re.fullmatch(r'\| (.+?) \| `(\w+)` \| `opentide-(\w+)((?:::\w+)*)` \| (.+?) \|',l.replace('\\|','¦'))
        assert m,'a field schema this script cannot read: '+l
        path=[x for x in m[4].split('::') if x]; kind=path.pop() if path and path[-1][0].isupper() else ''
        at=f'crates/opentide-{m[3]}/src/'
        file=next((f for f in [at+'/'.join(path)+'.rs',at+'/'.join([*path,'mod.rs'])] if (SRC/f).is_file()),None) if path else at+'lib.rs'
        assert file and (SRC/file).is_file(),'no code for the field schema '+m[1]
        out.append((m[1],m[2],m[3],'::'.join(path),kind,m[5].replace('¦','|').split(', '),file))
    assert out,'the table of field schemas is empty'
    return out
SCHEMAS=schemas((SRC/'crates/AGENTS.md').read_text())
def rowcrates(r):
    return re.findall(r'opentide-(\w+)',r[0]) or [c for c,n in LANG.items() if c in MODS and re.search(r'(?<!\w)'+re.escape(n)+r'(?!\w)',r[0].replace('\\|','|'))]
FNS={c:{x['n'].split('::')[-1] for m in ms for x in m['fns']}|{x['n'].split('::')[0] for m in ms for x in m['fns']}|{t['n'] for m in ms for t in m['types']} for c,ms in MODS.items()}
lost=[]
def modules(r):
    """the modules a row of proofs.md names, by its own words: whole paths, paths relative to the one before, and `a::{b, c}`"""
    hit=[];cs=rowcrates(r)
    for c in cs:
        have=HAVE[c]; base=''
        under=lambda b:[m for m in sorted(have) if m==b or m.startswith(b+'::')]
        if re.match(r'the crate',r[1]): hit+=[(c,m) for m in sorted(have)]; continue
        if 'crate root' in r[1] or '`lib`' in r[1]: hit+=[(c,'')] if '' in have else []
        if re.search('the parsers’ |the parsers\' ',r[1]): hit+=[(c,m) for m in ('input',) if m in have]
        for t in re.finditer(r'`([^`]+)`( and its modules)?',r[1]):
            m=re.fullmatch(r'([\w:]+)::\{([^}]*)\}',t[1]); toks=[m[1]+'::'+x.strip() for x in m[2].split(',')] if m else [t[1]]
            for tok in toks:
                other=re.match(r'opentide_(\w+)::',tok)
                if other and other[1]!=c: continue
                tok=re.sub(r'^opentide_\w+::','',tok); up=base.split('::') if base else []
                if not re.fullmatch(r'[a-z_][\w:]*',tok): continue
                opts=[tok]+['::'.join(up[:i]+[tok]) for i in range(len(up),0,-1)]
                # a word in brackets is a function of the module before it
                inside=r[1].count('(',0,t.start())>r[1].count(')',0,t.start())
                got=next((o for o in opts if o in have),None) if not(inside and tok in FNS[c] and tok not in have) else None
                if not got and not inside: # a folder whose own file has no contract: what it holds
                    kids=next((under(o) for o in opts if under(o)),[])
                    if not kids:
                        k=[m for m in have if m.endswith('::'+tok)]; kids=k if len(k)==1 else []
                    if kids: base=opts[0]; hit+=[(c,k) for k in kids]; continue
                if got:
                    if not inside: base=got
                    hit+=[(c,got)]+([(c,k) for k in under(got)] if t[2] else [])
                elif tok.split('::')[-1] not in FNS[c] and not any((d,tok) for d in cs if tok in HAVE[d]): lost.append((c,tok))
    return list(dict.fromkeys(hit))
ROWMODS=[modules(r) for r in proved]
named={k for l in ROWMODS for k in l}
if lost: print('proofs: names in proofs.md without a page:',', '.join(sorted({f'{c}::{n}' for c,n in lost})),file=sys.stderr)
ALL=dict(mods=0,exec=0,proof=0,spec=0,trust=0)
TR=collections.defaultdict(list); FN=collections.defaultdict(set); SPEC=collections.defaultdict(list); STD=sum(len(re.findall(r'^[^/\n]*\bassume_specification\b',p.read_text(),re.M)) for p in (SRC/'crates').rglob('src/**/*.rs'))
def select(m):
    ex=[x for x in m['fns'] if x['k']=='exec' and not x['t'] and not x.get('o')]
    keep=[x for x in ex if x['s'].startswith('pub') or last(x) in WORDS] or ex
    keep+=[x for x in m['fns'] if x['t'] or x.get('o') or x['k']=='proof' and (last(x).startswith('theorem') or last(x) in WORDS)]
    used=set(re.findall(r'\w+',' '.join(x['s']+json.dumps(x['c']) for x in keep)))|WORDS
    keep+=[x for x in m['fns'] if x['k']=='spec' and not x['t'] and last(x) in used]
    ids={id(x) for x in keep}; out=[x for x in m['fns'] if id(x) in ids]
    for x in out:
        if x['k']!='exec': x['x']=None
    m['rest']=len(m['fns'])-len(out); m['fns']=out
    return bool(out)
# the crates: names from the language table, groups from the layers, titles and docs from the crates themselves
have={f.stem.replace('opentide-','') for f in J.glob('*.json')}
layers=[(l['name'],[c.replace('opentide-','') for t in l['tiers'] for c in t]) for l in tomllib.loads((SRC/'xtask/layers.toml').read_text())['layer']]
GROUPS=[];C={};bare=json.loads((J.parent/'bare.json').read_text());skipped=bare['skipped'];bare=bare['bare']
SCOPE=Scope(SRC,MODS)
def title(d):
    t=re.split(r' \(|: |; |, the ',d)[0]
    if len(t)>48: t=re.split(r" (?:that|which|every|for|to|opentide's) ",t)[0]
    if len(t)>48 and t.count(',')<3: t=t.split(',')[0]
    if len(t)>48: t=t.split(' of ')[0]
    t=t.rstrip('.,'); return t[0].upper()+t[1:]
def group(name,cs):
    cs=[c for c in cs if c in have]
    if not cs: return
    GROUPS.append(name[0].upper()+name[1:])
    for c in cs:
        toml=tomllib.loads((SRC/f'crates/opentide-{c}/Cargo.toml').read_text())
        d=re.sub(r"^opentide(?:'s)? (?:engine component: )?|\s*Internal:.*$|\s*\(I/O-free\)|I/O-free ",'',toml['package']['description']).strip()
        d=re.sub(r'\(I/O-free, ','(',d)
        t=LANG.get(c) or title(d); d=d[0].upper()+d[1:].rstrip('.')
        rest=re.fullmatch(r'\((.*)\)|, (the .*)',d[len(t):].strip() if d.startswith(t+' (') else d[len(t):]) if d.startswith(t) else None
        if rest and len((rest[1] or rest[2]).split())>3: rest=rest[1] or rest[2]; d=rest[0].upper()+rest[1:]
        page=L.fromstring((OUT/f'opentide_{c}/index.html').read_bytes().decode())
        top=page.xpath('//section[@id="main-content"]/details[contains(@class,"top-doc")]/div[contains(@class,"docblock")]')
        C[c]=dict(t=t,g=len(GROUPS)-1,d=d+'.',h=cleandoc(doc(top[0])) if top else '',
          dep=[x.replace('opentide-','') for x in toml.get('dependencies',{}) if x.startswith('opentide-')])
langs=[c for c in LANG if c in have]
own=[c for _,_,c,path,kind,_,_ in SCHEMAS if not path and not kind and c in have]
SCHEMA_GROUP=-1
for n,cs in reversed(layers):
    group(n,[c for c in cs if c not in langs and c not in own])
    if n=='domain':
        group('query languages',langs)
        if SCHEMAS: # a group of its own, also when no schema is a crate with proofs
            SCHEMA_GROUP=len(GROUPS); group('field schemas',own) if own else GROUPS.append('Field schemas')
RESERVED={'list','contracts','assumptions','schemas'}
assert not RESERVED&set(C),'a crate has the name of a page'
address=lambda c,m:f"/proofs/{c}/{m.replace('::','/') or 'root'}/"
def ids(m):
    """each item's anchor: its name, which stays when the code around it moves"""
    seen=collections.Counter()
    for x,base in [(x,x['n'].replace('::','.')) for x in m['fns']]+[(x,'type.'+x['n']) for x in m['types']]:
        seen[base]+=1; x['i']=base+(f'-{seen[base]}' if seen[base]>1 else '')
mods=[];chunks=[];names=[]
order=list(C); cnt={c:dict(exec=0,proof=0,spec=0,trust=0,open=0) for c in C}; ALL['open']=0
for c in order:
    for m in MODS.get(c,[]):
        ALL['mods']+=1
        for x in m['fns']:
            k='trust' if x['t'] else 'open' if x.get('o') else x['k']; ALL[k]+=1; cnt[c][k]+=1; x['d']=cleandoc(x['d'])
            FN[last(x)].add(c)
            if x['t']: TR[last(x)].append(c)
            if x['k']=='spec' and x['d']: SPEC[last(x)].append((c,m['m'],x))
        for x in m['types']: x['d']=cleandoc(x['d'])
        m['d']=cleandoc(m['d'])
        if (c,m['m']) not in named or not select(m): continue
        ids(m)
        n={'exec':0,'proof':0,'spec':0,'trust':0,'open':0}
        for i,x in enumerate(m['fns']): n['trust' if x['t'] else 'open' if x.get('o') else x['k']]+=1; names.append([x['n'],len(mods),x['i']])
        mods.append([order.index(c),m['m'],n['exec'],n['proof'],n['spec'],n['trust'],m['rest'],first(m['d'])]); chunks.append(m)
assert len({address(order[r[0]],r[1]) for r in mods})==len(mods),'two modules have one address'
WHERE={}
for row,m in zip(mods,chunks):
    c=order[row[0]]; key=tuple(p for p in row[1].split('::') if p)
    for x in m['fns']: WHERE[(c,key,x['n'])]=f"{address(c,row[1])}#{x['i']}"
    for x in m['types']: WHERE[('type',c,key,x['n'])]=f"{address(c,row[1])}#{x['i']}"
def meaning(x,c,m):
    """the defined words of a contract: their own docs, and where each is shown"""
    t='\n'.join(t for _,cl in x['c'] for t in cl)+'\n'+(x['b'] or '')
    found=SCOPE.words(x,c,m,t); out=[];to={}
    for w,d in found.items():
        if (c,tuple(p for p in m.split('::') if p),x['n'])==d: continue
        if d in WHERE: to[w]=WHERE[d]
        if d[0]=='type': continue
        y=next((y for y in SCOPE.defs[d] if y['k']=='spec' and y['d']),None)
        if y and first(y['d']): out.append([w,first(y['d']),WHERE.get(d,'')])
    for w,d in SCOPE.words(x,c,m,x['s'].split('fn ',1)[-1]).items():
        if d[0]=='type' and d in WHERE: to.setdefault(w,WHERE[d])
    return out[:10],to
def edges(m,c):
    """what each proved item here uses: the definitions its contract names, and the assumed functions its code calls"""
    key=tuple(p for p in m['m'].split('::') if p); at={(c,key,x['n']):i for i,x in enumerate(m['fns'])}; E=[]
    for j,x in enumerate(m['fns']):
        if x['k']=='spec' and not x['t'] or x.get('o'): continue
        a=SCOPE.words(x,c,m['m'],'\n'.join(t for _,cl in x['c'] for t in cl)); b=SCOPE.words(x,c,m['m'],(x['x'] or '').split('{',1)[-1])
        for d in {d for d in a.values() if d in at and m['fns'][at[d]]['k']=='spec'}|{d for d in b.values() if d in at and m['fns'][at[d]]['t']}:
            if at[d]!=j: E.append([at[d],j])
    return E
SAMPLE=[]
for i,m in enumerate(chunks):
    c=order[mods[i][0]]
    for x in m['fns']: x['w'],x['r']=meaning(x,c,m['m'])
    m['g']=edges(m,c)
    for k,x in enumerate(m['fns']):
        t=' '.join(t for _,cl in x['c'] for t in cl)
        # a short, documented, public contract with explained words: the overview shows one of each part
        if x['k']=='exec' and not x['t'] and not x.get('o') and x['w'] and x['s'].startswith('pub') and len(t)<150 and len(x['s'])<110 and 30<len(plain(first(x['d'])))<150: SAMPLE.append((c,-len(x['w']),len(t),i,k,x))
best={}
for s in sorted(SAMPLE,key=lambda s:s[:5]): best.setdefault(s[0],s)
X=[dict(c=order.index(s[0]),h=f"{address(s[0],mods[s[3]][1])}#{s[5]['i']}",n=s[5]['n'],s=s[5]['s'],k=s[5]['c'],d=first(s[5]['d']),w=s[5]['w']) for s in best.values()]
for row,m in zip(mods,chunks):
    path=f"m/{order[row[0]]}/{row[1].replace('::','/') or 'root'}"
    keep=lambda x,*ks:{k:x[k] for k in ks if x.get(k)}
    dump(path+'.json',{'d':m['d'],'g':m['g'],'t':[{**keep(t,'n','k','s','d','l','i'),'p':t['f']} for t in m['types']],
      'f':[{**keep(x,'n','k','s','c','b','d','w','r','o','l','i'),**({'t':1} if x['t'] else {}),**({'x':1} if x['x'] else {}),'p':x['f']} for x in m['fns']]})
    dump(path+'.src.json',{x['i']:x['x'] for x in m['fns'] if x['x']})
dump('names.json',{'modules':[[address(order[m[0]],m[1]),m[1] or 'crate root',C[order[m[0]]]['t']] for m in mods],'names':names})
at={}
for i,m in enumerate(mods): at[(order[m[0]],m[1])]=i
P=[]
def cut(h):
    """a long statement in two: its first sentence, and the rest behind a button"""
    if len(plain(h))<420: return h,''
    for m in re.finditer(r'[.;](?=\s)',h):
        a=h[:m.end()]; pa=plain(a)
        if len(pa)>150 and all(a.count(f'<{t}')==a.count(f'</{t}>') for t in('code','b','a')) and pa.count('(')==pa.count(')') and len(plain(h))-len(pa)>120: return a,h[m.end():].strip()
    return h,''
for r in proved:
    hit=[at[k] for k in ROWMODS[len(P)] if k in at]
    cs=[c for c in rowcrates(r) if c in C]
    P.append({'c':[order.index(c) for c in cs],'m':md(r[1]),'s':cut(md(r[2]))[0],'r':cut(md(r[2]))[1],'h':hit})
def schema(title,id_,c,path,kind,langs,file):
    """a field schema, and what is proved in the code that holds it"""
    under=lambda m:not path or m==path or m.startswith(path+'::')
    mine=lambda x:not kind or x['n'].split('::')[0]==kind
    proved=sum(x['k']=='exec' and not x['t'] and not x.get('o') and mine(x) for m in MODS.get(c,[]) if under(m['m']) for x in m['fns'])
    # select() has left helpers out of the modules shown, so a crate's own count is the whole one
    if c in own: proved=cnt[c]['exec']
    shown=[i for i,m in enumerate(mods) if order[m[0]]==c and under(m[1]) and any(mine(x) for x in chunks[i]['fns'])]
    return {'id':id_,'title':title,'languages':langs,'file':file,'crate':order.index(c) if c in own else -1,'proved':proved,'modules':shown,
      'proofs':[i for i,p in enumerate(P) if proved and (c in own and order.index(c) in p['c'] or set(p['h'])&set(shown))]}
files=collections.defaultdict(set)
for c in C:
    for p in (SRC/f'crates/opentide-{c}/src').rglob('*.rs'):
        q=p.relative_to(SRC/f'crates/opentide-{c}/src').as_posix(); files[q].add(c); files['src/'+q].add(c)
fnat=collections.defaultdict(set)
for i,m in enumerate(mods):
    for x in chunks[i]['fns']:
        if x['t']: [fnat[(order[m[0]],n)].add((x['n'],f"{address(order[m[0]],m[1])}#{x['i']}")) for n in {last(x),x['n']}]
T=[]
for r in trusted:
    where=r[2] if len(r)>2 else ''; text=' '.join(r); ws=list(dict.fromkeys(re.findall(r'`([^`]+)`',r[0]+' '+where)))
    said=[c for c in re.findall(r'crates/opentide-(\w+)',where) if c in C]
    for b_ in re.findall(r'crates/opentide-\{([^}]*)\}',where): said+=[c.strip() for c in b_.split(',') if c.strip() in C]
    vote=collections.Counter()
    for c in said: vote[c]+=20
    for c in re.findall(r'`opentide[-_](\w+)',r[0]+' '+where): vote[c]+=6*(c in C)
    for w in ws:
        if w.endswith('.rs'):
            for c in files.get(w,()): vote[c]+=6/len(files[w])
        else:
            n=re.sub(r'\W.*$','',w.split('::')[-1]); t=set(TR.get(n,()))
            for c in t: vote[c]+=3/len(t)
            if not t:
                for c in FN.get(n,()): vote[c]+=.5/len(FN[n])
    best_=[c for c,_ in vote.most_common(1) if vote[c]>0]
    g=['std'] if 'std_specs' in where else [order.index(c) for c in dict.fromkeys(said or best_)] or ['tools']
    ln=[]
    for w in ws:
        w=re.sub(r'\(.*$','',w)
        for k in g:
            hits=fnat.get((order[k],w),()) if isinstance(k,int) else ()
            if len(hits)==1 and (h:=[*next(iter(hits))]) not in ln: ln.append(h)
    T.append({'g':g,'w':md(r[0]),'y':md(r[1]),'l':ln})
skip=sum(skipped.values()); tot=[ALL['exec'],ALL['proof'],ALL['spec'],ALL['trust']+skip]; shown=[sum(m[k] for m in mods) for k in (2,3,4,5,6)]
none=sum(bare.values())+ALL['open']; share=round(100*tot[0]/(tot[0]+tot[3]+none))
# a parse that found next to nothing is a change upstream this script does not know, not a result
assert len(P)>100 and len(T)>100 and len(mods)>300 and shown[0]>2000 and STD,(len(P),len(T),len(mods),shown,STD)
dump('samples.json',X)
dump('index.json',{'sha':SHA,'date':DATE[:10],'groups':GROUPS,
  'crates':[{'id':c,'title':C[c]['t'],'group':C[c]['g'],'about':C[c]['d'],'docs':C[c]['h'],'uses':[order.index(x) for x in C[c]['dep'] if x in C],
    'proved':cnt[c]['exec'],'assumed':cnt[c]['trust']+skipped.get('opentide-'+c,0),'bare':bare.get('opentide-'+c,0)+cnt[c]['open']} for c in order],
  'modules':[dict(zip(('crate','path','proved','theorems','definitions','assumed','left','about'),row)) for row in mods],
  'proofs':[{'crates':p['c'],'about':p['m'],'says':p['s'],'rest':p['r'],'modules':p['h']} for p in P],
  'assumptions':[{'on':t['g'],'what':t['w'],'why':t['y'],'links':t['l']} for t in T],
  'schemaGroup':SCHEMA_GROUP,'schemas':[schema(*x) for x in SCHEMAS],
  'sample':X[datetime.date.fromisoformat(DATE[:10]).toordinal()%len(X)],
  'counts':{'modules':ALL['mods'],'proved':tot[0],'shown':shown[0],'assumed':tot[3]-STD,'described':ALL['trust']-STD,'std':STD,'share':share}})
print('proofs:',len(P),'proofs,',len(T),'assumptions,',len(mods),'modules,',shown[0],'of',tot[0],'proved functions,',share,'% proved')
