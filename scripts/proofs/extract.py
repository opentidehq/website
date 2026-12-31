"""Reads verusdoc's output (argv 1) and the source at the same commit (argv 2); writes one JSON a crate (argv 3)."""
import sys,re,json,pathlib,html
from concurrent.futures import ProcessPoolExecutor
import lxml.html as L
OUT,SRC,DST=map(pathlib.Path,sys.argv[1:4])
TYPES=('struct','enum','trait','constant','type','union')
def cls(e): return (e.get('class') or '').split()
def text(e): return e.text_content().replace('\xa0',' ')
def doc(e):
    """a doc block's own words, as clean HTML; the contract is taken apart from it"""
    keep={'p','code','em','strong','ul','ol','li','pre','h2','h3','h4','h5','table','thead','tbody','tr','td','th','blockquote'}
    def w(n):
        if not isinstance(n.tag,str) or 'verus-spec' in cls(n) or 'doc-anchor' in cls(n): inner=''; return ''
        inner=html.escape(n.text or '',quote=False)+''.join(w(c)+html.escape(c.tail or '',quote=False) for c in n)
        return f'<{n.tag}>{inner}</{n.tag}>' if n.tag in keep else inner
    s=html.escape(e.text or '',quote=False)+''.join(w(c)+html.escape(c.tail or '',quote=False) for c in e)
    return re.sub(r'\n\s*\n+','\n',s).strip()
def contract(e):
    cl=[];body=None
    for v in e.xpath('.//div[contains(@class,"verus-spec")]')[:1]:
        for c in v:
            if 'verus-spec-keyword' in cls(c): cl.append([text(c).strip(),[]])
            elif 'verus-body-code' in cls(c): body=text(c).strip()
            elif 'verus-spec-code' in cls(c):
                if not cl: cl.append(['',[]])
                cl[-1][1].append(text(c).strip('\n'))
    return cl,body
def src(a):
    m=re.search(r'src/(opentide_\w+)/(.+)\.html#(\d+)(?:-(\d+))?$',a.get('href','') if a is not None else '')
    return (m[1],m[2],int(m[3]),int(m[4] or m[3])) if m else None
def fn(sig,block,a,crate,own=''):
    s=src(a)
    if not s or s[0]!=crate: return None
    t=re.sub(r'[ ]+\n','\n',text(sig)).strip().replace('#[doc(hidden)]','').replace('_VERUS_VERIFIED_','')
    cl,body=contract(block) if block is not None else ([],None)
    k='proof' if re.search(r'\bproof (axiom )?fn\b',t) else 'spec' if re.search(r'\bspec(\(checked\))? fn\b',t) else 'exec'
    name=re.search(r'\bfn (?:r#)?(\w+)',t)
    if not name: return None
    return {'n':(own+'::' if own else '')+name[1],'k':k,'s':t,'c':cl,'b':body,'d':doc(block) if block is not None else '','l':[s[2],s[3]],'f':s[1]}
def module(p):
    rel=p.parent.relative_to(OUT); crate=rel.parts[0]; out=[];types=[]
    side=(p.parent/'sidebar-items.js')
    if not side.exists(): return None
    items=json.loads(re.search(r'\{.*\}',side.read_text(),re.S)[0])
    seen=set()
    def add(f):
        if f and (f['f'],f['l'][0],f['n'],len(f['c'])) not in seen: seen.add((f['f'],f['l'][0],f['n'],len(f['c']))); out.append(f)
    for n in items.get('fn',[]):
        q=p.parent/f'fn.{n}.html'
        if not q.exists(): continue
        t=L.fromstring(q.read_bytes().decode()); m=t.get_element_by_id('main-content')
        d=m.xpath('./details[contains(@class,"top-doc")]/div[contains(@class,"docblock")]')
        a=m.xpath('.//a[@class="src"]')
        add(fn(m.xpath('./pre')[0],d[0] if d else None,a[0] if a else None,crate))
    for k in TYPES:
        for n in items.get(k,[]):
            q=p.parent/f'{k}.{n}.html'
            if not q.exists(): continue
            t=L.fromstring(q.read_bytes().decode()); m=t.get_element_by_id('main-content')
            d=m.xpath('./details[contains(@class,"top-doc")]/div[contains(@class,"docblock")]')
            a=m.xpath('./div[contains(@class,"main-heading")]//a[@class="src"]'); s=src(a[0]) if a else None; pre=m.xpath('./pre')
            if k!='constant' and s and pre: types.append({'n':n,'k':k,'s':text(pre[0]).strip(),'d':doc(d[0]) if d else '','l':[s[2],s[3]],'f':s[1]})
            for sec in m.xpath('.//section[starts-with(@id,"method.") or starts-with(@id,"tymethod.")]'):
                h=sec.xpath('./h4'); a=sec.xpath('./a[contains(@class,"src")]')
                if not h or not a: continue
                par=sec.getparent(); b=None
                if par.tag=='summary':
                    bb=par.getparent().xpath('./div[contains(@class,"docblock")]'); b=bb[0] if bb else None
                add(fn(h[0],b,a[0],crate,n))
    t=L.fromstring(p.read_bytes().decode()); d=t.xpath('//section[@id="main-content"]/details[contains(@class,"top-doc")]/div[contains(@class,"docblock")]')
    good=[f for f in out if f['c'] or f['b'] or f['k']!='exec']
    bare=[[f['f'],f['l'],f['n'].split('::')[-1]] for f in out if f not in good]
    if not good: return {'crate':crate.replace('_','-'),'bare':bare}
    # Verus writes a second copy of a const fn to hold its contract
    best={}
    for f in good:
        k=(f['n'],f['f'],f['l'][0]);best[k]=max(best.get(k,f),f,key=lambda g:len(g['c'])*1000+len(g['d']))
    good=list(best.values())
    good.sort(key=lambda f:(f['f'],f['l'][0]))
    used=' '.join(f['s']+' '+' '.join(x for _,c in f['c'] for x in c)+(f['b'] or '') for f in good)
    types=[t for t in types if re.search(r'\b'+t['n']+r'\b',used)]
    return {'crate':crate.replace('_','-'),'m':'::'.join(rel.parts[1:]),'d':doc(d[0]) if d else '','fns':good,'types':types,'plain':len(out)-len(good),'bare':bare}
if __name__=='__main__':
    ps=[p for c in sorted(OUT.glob('opentide_*')) if c.is_dir() for p in c.rglob('index.html')]
    with ProcessPoolExecutor() as ex: ms=[m for m in ex.map(module,ps,chunksize=8) if m]
    lines={}
    def source(crate,f,a,b,name):
        """the item as written, its attributes with it, and whether it is taken on trust"""
        q=SRC/'crates'/crate/'src'/f
        if q not in lines: lines[q]=q.read_text().split('\n') if q.exists() else []
        L_=lines[q]
        if not re.search(r'\b'+re.escape(name)+r'\b','\n'.join(L_[a-1:b])): return None,False
        i=a-1
        while i>0 and L_[i-1].strip() and L_[i-1].strip() not in('}','verus! {') and not (L_[i-1].endswith('{') and re.match(r'\s*(unsafe )?(impl|pub trait|trait|mod|pub mod)\b',L_[i-1])) and not (L_[i-1].endswith(';') and not L_[i-1].strip().startswith('//')): i-=1
        s=[l for l in L_[i:b] if not l.strip().startswith('///')]
        n=min((len(l)-len(l.lstrip()) for l in s if l.strip()),default=0); s='\n'.join(l[n:] for l in s)
        code=re.sub(r'//[^\n]*','',s)
        return s,bool(re.search(r'external_body|external_fn_specification|assume_specification|\baxiom fn\b|\badmit\(\)|\bassume\(',code))
    # functions without a contract, a crate: those written out in the source, not derived
    bare={};skipped={}
    for m in ms:
        for f,l,n in m.pop('bare'):
            s,t=source(m['crate'],f,*l,n)
            if s and 'fn '+n in '\n'.join(lines[SRC/'crates'/m['crate']/'src'/f][l[0]-1:l[1]]): o=skipped if t else bare; o[m['crate']]=o.get(m['crate'],0)+1
    ms=[m for m in ms if 'fns' in m]
    lost=0;DST.mkdir(parents=True,exist_ok=True);by={}
    for m in ms:
        for f in m['fns']+m['types']:
            f['x'],f['t']=source(m['crate'],f['f'],*f['l'],f['n'].split('::')[-1]); f['t']|=f['f']=='std_specs.rs' and f['x'] is None; lost+=f['x'] is None
            # a trait's method without a body: a contract its implementations must meet, nothing proved here
            if f.get('k')=='exec' and not f['t'] and f['x'] and f['x'].rstrip().endswith(';'): f['o']=1
        by.setdefault(m['crate'],[]).append(m)
    tot={'mods':len(ms),'fns':0,'exec':0,'proof':0,'spec':0,'trust':0,'lost':lost,'plain':sum(m['plain'] for m in ms)}
    for c,l in by.items():
        for m in l:
            for f in m['fns']: tot['fns']+=1; tot['trust' if f['t'] else f['k']]+=1
        (DST/f'{c}.json').write_text(json.dumps(l,ensure_ascii=False)); print(c,len(l),sum(len(m['fns']) for m in l),(DST/f'{c}.json').stat().st_size//1024,'KB')
    (DST.parent/'bare.json').write_text(json.dumps({'bare':bare,'skipped':skipped})); print(bare,skipped)
    print(tot)
