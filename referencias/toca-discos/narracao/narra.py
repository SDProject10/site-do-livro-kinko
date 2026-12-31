"""Narração pelo Voicebox: narra.py NOME motor voz|descrição [linhas]"""
import json,re,sys,time,urllib.request as u,os
U="http://localhost:17493"; D=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(D,"..","roteiro.md")
def api(m,p,d=None):
    r=u.Request(U+p,method=m,data=json.dumps(d).encode() if d is not None else None,headers={"content-type":"application/json"})
    try: return json.load(u.urlopen(r,timeout=600))
    except u.HTTPError as e: sys.exit(f"{p} {e.code} {e.read()[:500]}")
nome,motor,voz=sys.argv[1:4]
L=[l.split("|")[3].strip() for l in open(R) if re.match(r"\| \d ",l)]
if sys.argv[4:]==["tudo"]: L=[" ".join(L)]; sys.argv.pop()
ids=[int(x) for x in sys.argv[4].split(",")] if len(sys.argv)>4 else range(1,len(L)+1)
p=next((x for x in api("GET","/profiles") if x["name"]==nome),None)
if not p:
    c={"name":nome,"language":"pt","default_engine":motor}
    c|={"voice_type":"preset","preset_engine":motor,"preset_voice_id":voz} if motor=="kokoro" else {"voice_type":"designed","design_prompt":voz}
    p=api("POST","/profiles",c)
os.makedirs(f"{D}/{nome}",exist_ok=True)
for i in ids:
    t=time.time(); g=api("POST","/generate",{"profile_id":p["id"],"text":L[i-1],"language":"pt","engine":motor,"seed":7})
    while True:
        h=api("GET",f"/history/{g['id']}")
        if h["status"] in("completed","failed"): break
        time.sleep(1)
    if h["status"]=="failed": sys.exit(h.get("error"))
    open(f"{D}/{nome}/{'tudo' if len(L)==1 else i}.wav","wb").write(u.urlopen(f"{U}/audio/{g['id']}").read())
    print(nome,i,"dura",round(h["duration"],2),"s, levou",round(time.time()-t),"s",flush=True)
