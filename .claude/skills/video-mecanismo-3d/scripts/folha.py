import sys; from PIL import Image,ImageDraw,ImageFont
d,qs,w,c,o=sys.argv[1],[int(q) for q in sys.argv[2].split(",")],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
F=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",max(11,w//16)); I=[Image.open(f"{d}/q{q:03d}.png") for q in qs]; h=w*16//9; S=Image.new("RGB",(w*c,h*-(-len(I)//c)))
for i,(m,q) in enumerate(zip(I,qs)):
    m=m.resize((w,h),Image.LANCZOS); g=ImageDraw.Draw(m); g.text((5,4),f"{q} {q/30:.2f}s",font=F,fill="white",stroke_width=2,stroke_fill="black"); S.paste(m,(i%c*w,i//c*h))
S.save(o,quality=90)
