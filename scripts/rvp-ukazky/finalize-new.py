import json,sys,os
from PIL import Image
S=os.path.dirname(os.path.abspath(__file__))+'/ukazky'; W=sys.argv[1]; draft=sys.argv[2]; outname=sys.argv[3]
d=json.load(open(S+'/'+draft)); out={}
os.makedirs(W+'/public/rvp-ukazky',exist_ok=True)
for slug,v in d.items():
    im=Image.open(f"{S}/{slug}/p{v['page']}.png").convert('RGB')
    w=1100;h=round(im.height*w/im.width);im=im.resize((w,h),Image.LANCZOS)
    im.save(f"{W}/public/rvp-ukazky/{slug}.webp",quality=86,method=6)
    out[slug]={'title':v['title'],'lead':v['lead'],'image':f'/rvp-ukazky/{slug}.webp','w':w,'h':h,'points':[{k:p[k] for k in ('top','title','body','right') if k in p} for p in v['points']]}
json.dump(out,open(f'{S}/final-{outname}.json','w'),ensure_ascii=False,indent=1);print(len(out))
