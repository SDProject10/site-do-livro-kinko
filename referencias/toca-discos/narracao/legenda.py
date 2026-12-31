"""legenda.py VOZ: legenda de 1 a 4 palavras com o texto do roteiro e os tempos da fala"""
import json,re,sys,os,difflib
n=sys.argv[1]; D=os.path.dirname(os.path.abspath(__file__))
R=next(p for p in(D+"/../roteiro.md","/home/user/site-do-livro-kinko/referencias/toca-discos/roteiro.md") if os.path.exists(p))
W=[w for l in open(R) if re.match(r"\| \d ",l) for w in l.split("|")[3].split()]
j=json.load(open(n+".json")); J=j.get("words") or [w for s in j["segments"] for w in s["words"]]
K=[]
for w in J:
    x=(w.get("word") or w.get("text")).strip()
    if x.startswith("-") and K: K[-1]={**K[-1],"word":K[-1]["word"]+x,"end":w["end"]}
    else: K.append({"word":x,"start":w["start"],"end":w["end"]})
J=K; lim=lambda s:re.sub(r"\W","",s.lower())
a=[lim(w) for w in W]; b=[lim(x.get("word") or x.get("text")) for x in J]; T=[None]*len(W)
for o,i1,i2,k1,k2 in difflib.SequenceMatcher(None,a,b,False).get_opcodes():
    if o in("equal","replace") and i2-i1==k2-k1:
        for d in range(i2-i1): T[i1+d]=(J[k1+d]["start"],J[k1+d]["end"])
falta=[W[i] for i,t in enumerate(T) if t is None]; print(n,"palavras",len(W),"sem tempo:",falta)
if falta: sys.exit(1)
FRACA={"de","um","o","a","as","os","e","é","num","para","que","te","quase","uma","tem","com","na","nas","dentro"}
G=[];g=[]
for i,w in enumerate(W):
    g.append(i)
    if (w[-1] in ".,:" and len(g)>1) or w[-1]=="." or len(g)==4 or (len(g)>1 and lim(w) not in FRACA and sum(len(W[k]) for k in g)>=11):
        r=[]
        while len(g)>1 and lim(W[g[-1]]) in FRACA and W[g[-1]][-1] not in ".,:": r.insert(0,g.pop())
        G.append(g);g=r
if g:G.append(g)
f=lambda t:"%02d:%02d:%02d,%03d"%(t//3600,t%3600//60,t%60,round(t%1*1000)%1000)
with open(n+".srt","w") as s:
    for k,g in enumerate(G):
        fim=T[g[-1]][1]; seg=T[G[k+1][0]][0] if k+1<len(G) else fim+.4
        s.write(f"{k+1}\n{f(T[g[0]][0])} --> {f(min(max(fim,T[g[0]][0]+.3)+.25,seg))}\n{' '.join(W[i] for i in g).rstrip('.,:')}\n\n")
