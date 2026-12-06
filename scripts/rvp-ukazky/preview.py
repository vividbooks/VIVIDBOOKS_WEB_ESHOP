import json,sys,os
from PIL import Image,ImageDraw,ImageFont
font=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',26)
base=os.path.dirname(os.path.abspath(__file__))+'/ukazky'
d=json.load(open(sys.argv[1]))
for slug,v in d.items():
    if len(sys.argv)>2 and slug not in sys.argv[2:]: continue
    f=f"{base}/{slug}/p{v['page']}.jpg"
    im=Image.open(f).convert('RGB');W=760;im=im.resize((W,int(im.height*W/im.width)))
    c=Image.new('RGB',(W+50,im.height),'white');c.paste(im,(50,0));dr=ImageDraw.Draw(c)
    for i,p in enumerate(v['points']):
        y=int(p['top']/100*im.height);dr.ellipse([5,y-20,45,y+20],fill='red');dr.text((17,y-14),str(i+1),fill='white',font=font)
        dr.line([45,y,70,y],fill='red',width=2)
        if p.get('right'): dr.rectangle([W+20,y-12,W+48,y+12],fill='blue')
    c.save(f"{base}/{slug}/preview.jpg",quality=80)
    print(f"## {slug} p{v['page']} | {v['title']}\n   LEAD: {v['lead']}")
    for i,p in enumerate(v['points']): print(f"   {i+1}. [{p['top']}] {p['title']}: {p['body']}")
