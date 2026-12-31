import soundfile as sf,numpy as np,sys
for n in sys.argv[1:]:
    t=.15;out=[np.zeros(int(.15*24000))];tab=[]
    for i in range(1,8):
        a,r=sf.read(f"{n}/{i}.wav");a=a if a.ndim==1 else a.mean(1)
        q=np.where(np.abs(a)>.008)[0];a=a[max(q[0]-240,0):q[-1]+1200].copy();a[-600:]*=np.linspace(1,0,600);a[:120]*=np.linspace(0,1,120)
        tab.append((round(t,2),round(t+len(a)/r,2)));out.append(a);g=.6 if i in(4,6) else .4
        if i==7:g=1.0
        out.append(np.zeros(int(g*r)));t+=len(a)/r+g
    sf.write(f"{n}.wav",np.concatenate(out),24000);print(n,round(t,2),tab)
