import fs from 'fs';
const env=fs.readFileSync(process.argv[2],'utf8');
const url=env.match(/VITE_SUPABASE_URL=(.+)/)[1].trim().replace(/["']/g,'');
const key=env.match(/VITE_SUPABASE_(?:ANON_KEY|PUBLISHABLE_KEY)=(.+)/)[1].trim().replace(/["']/g,'');
const slugs=process.argv[4].split(',');
const out={};
for(const slug of slugs){
  const r=await fetch(`${url}/rest/v1/rpc/get_workbook_sample`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({p_slug:slug})});
  const j=await r.json();
  if(!j||!j.items){out[slug]={error:JSON.stringify(j).slice(0,200)};continue;}
  out[slug]={title:j.title,items:j.items.map(i=>({type:i.type,title:i.title,pages:i.pages,images:i.images||null,pdf:!!i.pdfUrl,ws:i.worksheetId||null}))};
}
fs.writeFileSync(process.argv[3],JSON.stringify(out,null,1));
for(const [s,v] of Object.entries(out)) console.log(s, v.error||v.items.map(i=>`${i.type[0]}:${i.images?i.images.length:'-'}`).join(' '));
