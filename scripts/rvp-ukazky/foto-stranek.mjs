import { chromium } from 'playwright';
import fs from 'fs';
const out=process.argv[2]; const slugs=process.argv[3].split(',');
const b=await chromium.launch({channel:'chrome'});
for(const slug of slugs){
  const ctx=await b.newContext({viewport:{width:1500,height:1100},deviceScaleFactor:2});
  const p=await ctx.newPage();
  await p.goto(`https://nove.vividbooks.com/ukazka/${slug}`,{waitUntil:'networkidle',timeout:60000}).catch(e=>console.log('goto',e.message));
  await p.waitForSelector('.wbs-page',{timeout:30000}).catch(()=>{});
  await p.addStyleTag({content:'.wbs-page::after,.wbs-page::before{display:none!important}.wbs-spine{display:none!important}'});
  await p.waitForTimeout(2500);
  fs.mkdirSync(`${out}/${slug}`,{recursive:true});
  let n=0, seen=0;
  for(let step=0;step<40;step++){
    // počkat na dokreslení
    for(let i=0;i<20;i++){ if(await p.locator('.wbs-page__loading').count()===0) break; await p.waitForTimeout(500); }
    await p.waitForTimeout(1200);
    const pages=p.locator('.wbs-book .wbs-half .wbs-page, .wbs-single .wbs-page');
    const c=await pages.count(); let end=false;
    for(let i=0;i<c;i++){
      const el=pages.nth(i); const cls=await el.getAttribute('class');
      if(cls.includes('--end')){end=true;continue;} if(cls.includes('--blank')||cls.includes('--cover')) continue;
      n++; await el.screenshot({path:`${out}/${slug}/p${n}.png`});
    }
    if(end) break;
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1100);
  }
  console.log(slug,n);
  await ctx.close();
}
await b.close();
