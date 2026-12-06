import sys,glob,re,os
from PIL import Image,ImageDraw,ImageFont
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',60)
for d in sys.argv[1:]:
    fs=sorted(glob.glob(d+'/p*.png'),key=lambda f:int(re.search(r'p(\d+)',f).group(1)))
    if not fs: print('nic',d); continue
    ims=[Image.open(f).convert('RGB') for f in fs]
    w=500;th=[im.resize((w,int(im.height*w/im.width))) for im in ims]
    h=max(t.height for t in th);cols=4;rows=(len(th)+cols-1)//cols
    m=Image.new('RGB',(cols*w,rows*h),'white');dr=ImageDraw.Draw(m)
    for i,t in enumerate(th):
        x,y=(i%cols)*w,(i//cols)*h;m.paste(t,(x,y));dr.rectangle([x,y,x+w-1,y+h-1],outline='#999')
        dr.ellipse([x+w-90,y+10,x+w-10,y+90],fill='red');dr.text((x+w-68,y+18),str(i+1),fill='white',font=font)
    m.save(d+'/mont.jpg',quality=80)
    for f,im in zip(fs,ims): im.resize((800,int(im.height*800/im.width))).save(f.replace('.png','.jpg'),quality=82)
    print(d,len(fs),m.size)
