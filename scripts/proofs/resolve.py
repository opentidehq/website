"""Finds which definition a word in a contract means, the way the compiler does: by module, `use` and type.
What it can't settle it leaves out."""
import re,collections,functools
def split(s):
    out=[];d=0;cur=''
    for ch in s:
        d+=(ch=='{')-(ch=='}')
        if ch==',' and not d: out.append(cur);cur=''
        else: cur+=ch
    return [x.strip() for x in out+[cur] if x.strip()]
def tree(t,pre=()):
    """a use tree as (name it brings, whole path); a glob brings '*'"""
    t=t.strip()
    if '{' in t:
        h,b=t.split('{',1); b=b.rsplit('}',1)[0]; h=tuple(x for x in h.strip().split('::') if x)
        for x in split(b): yield from tree(x,pre+h)
        return
    m=re.fullmatch(r'([\w:*]+)(?:\s+as\s+(\w+))?',t)
    if not m: return
    p=pre+tuple(x for x in m[1].split('::') if x)
    if p and p[-1]=='self': p=p[:-1]
    if p: yield (m[2] or p[-1]),p
class Scope:
    def __init__(s,src,mods):
        """mods: {crate: [module json]}"""
        s.src=src; s.mods=collections.defaultdict(set); s.defs={}; s.types=set()
        for c,ms in mods.items():
            for m in ms:
                parts=tuple(x for x in m['m'].split('::') if x)
                for i in range(len(parts)+1): s.mods[c].add(parts[:i])
                for x in m['fns']:
                    s.defs.setdefault((c,parts,x['n']),[]).append(x)
                    if '::' in x['n']: s.types.add((c,parts,x['n'].split('::')[0]))
                for t in m['types']: s.types.add((c,parts,t['n']))
    @staticmethod
    def module(f):
        p=re.sub(r'\.rs$','',f).split('/')
        if p[-1] in('mod','lib','main'): p=p[:-1]
        return tuple(p)
    @functools.cache
    def files(s,c):
        r=s.src/f'crates/opentide-{c}/src'; return {s.module(p.relative_to(r).as_posix()):p for p in r.rglob('*.rs')}
    @functools.cache
    def uses(s,c,mod):
        p=s.files(c).get(mod)
        if not p: return []
        return [u for t in re.findall(r'^(?:pub(?:\([^)]*\))? )?use\s+([^;]+);',re.sub(r'//[^\n]*','',p.read_text()),re.M) for u in tree(t)]
    def absolute(s,c,mod,path,depth=0):
        """(crate, segments) of a path written in a module"""
        a=path[0]; path=tuple(path)
        if a=='crate': return c,path[1:]
        if a.startswith('opentide_'): return a[9:],path[1:]
        if a in('self','super'):
            m=mod
            while path and path[0] in('self','super'):
                if path[0]=='super':
                    if not m: return None
                    m=m[:-1]
                path=path[1:]
            return c,m+path
        if mod+(a,) in s.mods[c] or mod+(a,) in s.files(c): return c,mod+path
        if depth<4:
            for n,p in s.uses(c,mod):
                if n==a and p!=path[:1]:
                    r=s.absolute(c,mod,p,depth+1)
                    if r: return r[0],r[1]+path[1:]
        return None
    def look(s,table,c,segs,depth=0):
        """the item at an absolute path, through re-exports"""
        if not segs: return None
        m,n=segs[:-1],segs[-1]
        k=(c,m,n)
        if k in table: return k
        if depth>3: return None
        hits=set()
        for w,p in s.uses(c,m):
            if w==n or w=='*':
                a=s.absolute(c,m,p)
                if a:
                    r=s.look(table,a[0],a[1] if w==n else a[1][:-1]+(n,),depth+1)
                    if r: hits.add(r)
        return hits.pop() if len(hits)==1 else None
    def find(s,table,c,mod,path):
        if len(path)==1: return s.look(table,c,mod+tuple(path))
        a=s.absolute(c,mod,path); return s.look(table,*a) if a else None
    def type(s,c,mod,t):
        t=re.sub(r"^(?:&|mut |'\w+ |Tracked<|Ghost<|Option<&?|Box<)+",'',t.strip()); m=re.match(r'[\w:]+',t)
        return s.find(s.types,c,mod,m[0].split('::')) if m else None
    def words(s,x,c,page,text):
        """{word: definition} for the calls and types in a text of the function x, whose page is module `page`"""
        own=x['n'].split('::')[0] if '::' in x['n'] else None; pm=tuple(p for p in page.split('::') if p)
        mod=s.module(x['f'])
        if not own and pm!=mod: mod=pm
        me=(c,pm,own) if own else None
        params=dict(re.findall(r'\b(\w+):\s*([^,()]+)',x['s'])); found=collections.defaultdict(set)
        text=re.sub(r'//[^\n]*|"(?:[^"\\]|\\.)*"','',text)
        for m in re.finditer(r'(?<![\w.:])((?:[A-Za-z_]\w*::(?:<[^<>()]*>::)?)*)([A-Za-z_]\w*)(?:::<[^>()]*>)?(\()?',text):
            path=[p for p in re.sub(r'<[^<>]*>::','',m[1]).split('::') if p]; w=m[2]; r=None
            if not path and (w in params or w in('self','Self')): continue
            if m[3]:
                if path and path[-1]=='Self' or path and path[-1][0].isupper():
                    t=me if path==['Self'] else s.find(s.types,c,mod,path)
                    if t: r=(t[0],t[1],t[2]+'::'+w)
                    r=r if r in s.defs else None
                else: r=s.find(s.defs,c,mod,path+[w])
                found[w].add(r)
            elif w[0].isupper() and not path:
                t=s.find(s.types,c,mod,[w]); found[w].add(('type',)+t if t else None)
        for m in re.finditer(r'(\b\w+|\b(?:old|final)\((?:\*)?\w+\))\.(\w+)(?:::<[^>()]*>)?\(',text):
            if m.start() and text[m.start()-1]=='.': found[m[2]].add(None); continue
            v=re.sub(r'\W|^(?:old|final)(?=\()','',m[1]); t=me if v=='self' else s.type(c,mod,params[v]) if v in params else None
            r=(t[0],t[1],t[2]+'::'+m[2]) if t else None; found[m[2]].add(r if r in s.defs else None)
        for m in re.finditer(r'[)\]>@]\.(\w+)\(',text): 
            if not re.search(r'\b(?:old|final)\(\*?\w+$',text[:m.start()]): found[m[1]].add(None)
        return {w:next(iter(r)) for w,r in found.items() if len(r)==1 and None not in r}
