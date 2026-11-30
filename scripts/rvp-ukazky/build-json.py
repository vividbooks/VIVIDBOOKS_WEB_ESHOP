import json,glob,sys,os
S=os.path.dirname(os.path.abspath(__file__))+'/ukazky'
out={'fyzika-7':{'title':'Zákon vzájemného silového působení (3. Newtonův zákon)','lead':'Na této stránce je vidět, co je podle nového RVP jinak: žák nedostane zákon hotový, ale dojde k němu sám.','image':'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/ukazky/fyzika-7/1-1-0ee7fb3db1dedb2b.webp','w':1400,'h':1982,'points':[
 {'top':20,'title':'Nejdřív odhad','body':'Žák tipuje, kde se loďky potkají, ještě než zákon zná. Začíná se otázkou, ne výkladem.'},
 {'top':38,'title':'Závěr vyvozuje sám','body':'„Z toho plyne…“ doplňuje žák podle toho, co v situaci pozoroval.'},
 {'top':70,'title':'Z pozorování pravidlo','body':'Dvě různé situace (loďky a astronauti) spojí do jednoho obecného pravidla.'},
 {'top':89,'title':'Zákon až na konci','body':'Znění zákona žák doplní, až když k němu sám došel. Nestojí na začátku jako hotová poučka.'}]}}
for f in sorted(glob.glob(S+'/final-*.json')): out.update(json.load(open(f)))
json.dump(dict(sorted(out.items())),open(sys.argv[1],'w'),ensure_ascii=False,indent=2)
print(len(out))
