"""Narração pelo Voicebox (servidor em localhost:17493).
narra.py gera ROTEIRO PASTA --voz pf_dora     uma fala por arquivo, transcrita de volta e comparada com o texto
narra.py monta ROTEIRO PASTA                  junta com pausas -> narracao.wav, narracao.mp3 e tempos.json
narra.py legenda ROTEIRO PASTA                legendas de 1 a 4 palavras -> narracao.srt
ROTEIRO: tabela Markdown com linhas "| número | tempo | fala | ...". Vozes em português: pf_dora, pm_alex, pm_santa."""
import argparse,difflib,json,os,re,subprocess,sys,time,urllib.request as u
import numpy as np
U=os.environ.get("VOICEBOX","http://localhost:17493")
p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("acao",choices=["gera","monta","legenda"]); p.add_argument("roteiro"); p.add_argument("pasta"); p.add_argument("--voz",default="pf_dora"); p.add_argument("--lingua",default="pt"); p.add_argument("--pausa",type=float,default=.4); p.add_argument("--pausas",default="",help="pausa depois de falas específicas, ex.: 4:0.6,6:0.6"); a=p.parse_args()
L=[l.split("|")[3].strip() for l in open(a.roteiro) if re.match(r"\|\s*\d+\s*\|",l)]; os.makedirs(a.pasta,exist_ok=True); os.chdir(a.pasta); norma=lambda s:re.sub(r"\W","",s.lower())
if not L: sys.exit("nenhuma fala encontrada na tabela do roteiro")
def api(m,c,d=None):
    r=u.Request(U+c,method=m,data=json.dumps(d).encode() if d is not None else None,headers={"content-type":"application/json"})
    try: return json.load(u.urlopen(r,timeout=600))
    except u.HTTPError as e: sys.exit(f"{c} {e.code} {e.read()[:500]}")
def transcreve(f,*x): return json.loads(subprocess.run(["curl","-sS","-F","file=@"+f,"-F","language="+a.lingua,"-F","model=small",*x,U+"/transcribe"],capture_output=True,text=True,check=True).stdout)
if a.acao=="gera":
    pf=next((x for x in api("GET","/profiles") if x["name"]==a.voz),None) or api("POST","/profiles",dict(name=a.voz,language=a.lingua,default_engine="kokoro",voice_type="preset",preset_engine="kokoro",preset_voice_id=a.voz))
    for i,t in enumerate(L,1):
        g=api("POST","/generate",dict(profile_id=pf["id"],text=t,language=a.lingua,engine="kokoro",seed=7))
        while (h:=api("GET",f"/history/{g['id']}"))["status"] not in("completed","failed"): time.sleep(1)
        if h["status"]=="failed": sys.exit(h.get("error"))
        open(f"{i}.wav","wb").write(u.urlopen(f"{U}/audio/{g['id']}").read()); r=transcreve(f"{i}.wav")["text"]; x,y=[[norma(w) for w in s.split()] for s in(t,r)]
        dif=[(" ".join(x[b:c]),"->"," ".join(y[d:e])) for o,b,c,d,e in difflib.SequenceMatcher(None,x,y,False).get_opcodes() if o!="equal"]; print(i,"%.2f s"%h["duration"],"ok" if not dif else dif,flush=True)
elif a.acao=="monta":
    import soundfile as sf
    P={int(k):float(v) for k,v in(x.split(":") for x in a.pausas.split(",") if x)}; t=.15; out=[]; tab=[]
    for i in range(1,len(L)+1):
        s,r=sf.read(f"{i}.wav"); s=s if s.ndim==1 else s.mean(1); q=np.where(np.abs(s)>.008)[0]; s=s[max(q[0]-r//100,0):q[-1]+r//20].copy(); s[-r//40:]*=np.linspace(1,0,len(s[-r//40:])); s[:r//200]*=np.linspace(0,1,r//200)
        if not out: out=[np.zeros(int(t*r))]
        g=1.0 if i==len(L) else P.get(i,a.pausa); tab.append(dict(fala=i,inicio=round(t,2),fim=round(t+len(s)/r,2))); out+=[s,np.zeros(int(g*r))]; t+=len(s)/r+g
    sf.write("narracao.wav",np.concatenate(out),r); json.dump(tab,open("tempos.json","w")); subprocess.run("ffmpeg -y -v error -i narracao.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -b:a 192k narracao.mp3",shell=True,check=True); print("%.2f s"%t,tab)
else:
    W=[w for l in L for w in l.split()]; J=[]
    j=transcreve("narracao.wav","-F","timestamps=words")
    for w in j.get("words") or [w for s in j["segments"] for w in s["words"]]:
        x=(w.get("word") or w.get("text")).strip()
        if x.startswith("-") and J: J[-1]={**J[-1],"word":J[-1]["word"]+x,"end":w["end"]}
        else: J.append(dict(word=x,start=w["start"],end=w["end"]))
    x,y=[norma(w) for w in W],[norma(w["word"]) for w in J]; T=[None]*len(W)
    for o,i1,i2,k1,k2 in difflib.SequenceMatcher(None,x,y,False).get_opcodes():
        if o in("equal","replace") and i2-i1==k2-k1:
            for d in range(i2-i1): T[i1+d]=[J[k1+d]["start"],J[k1+d]["end"]]
    falta=[i for i,t in enumerate(T) if t is None]
    for i in falta:   # palavra que a transcrição juntou ou perdeu: divide o espaço entre as vizinhas
        a0=T[i-1][1] if i else 0; k=next((j for j in range(i+1,len(T)) if T[j]),None); b0=T[k][0] if k else a0+.4; n=(k or i+1)-i; T[i]=[a0,a0+(b0-a0)/n]
    if falta: print("tempo estimado para:",[W[i] for i in falta])
    FR=set("de do da um uma o a os as e é em no na nos nas num que te se com por para quase tem dentro ao à".split()); G=[];g=[]
    for i,w in enumerate(W):
        g.append(i)
        if (w[-1] in ".,:;!?" and len(g)>1) or w[-1] in ".!?" or len(g)==4 or (len(g)>1 and x[i] not in FR and sum(len(W[k]) for k in g)>=11):
            r=[]
            while len(g)>1 and x[g[-1]] in FR and W[g[-1]][-1] not in ".,:;!?": r.insert(0,g.pop())
            G.append(g);g=r
    if g: G.append(g)
    def f(t): m=round(t*1000); return "%02d:%02d:%02d,%03d"%(m//3600000,m//60000%60,m//1000%60,m%1000)
    with open("narracao.srt","w") as s:
        for k,g in enumerate(G):
            i,e=T[g[0]][0],T[g[-1]][1]; lim=T[G[k+1][0]][0] if k+1<len(G) else e+.4; s.write(f"{k+1}\n{f(i)} --> {f(min(max(e,i+.3)+.25,lim))}\n{' '.join(W[j] for j in g).rstrip('.,:;')}\n\n")
    print(len(G),"legendas")
