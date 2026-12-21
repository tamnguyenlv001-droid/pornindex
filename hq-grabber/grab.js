// Pornindex link grabber/checker. HQporner first, add sites in SITES.
const fs=require('fs');const puppeteer=require('puppeteer-core');
const SITES={hqporner:{home:'https://hqporner.com/',search:q=>'https://hqporner.com/?q='+encodeURIComponent(q)}};
const BAD=/teen|underage|schoolgirl|school|leaked/i;
const args=process.argv.slice(2);const mode=args[0]||'grab';const count=parseInt((args.find(a=>a.startsWith('--count='))||'--count=20').split('=')[1])||20;
const query=(args.find(a=>a.startsWith('--query='))||'').split('=')[1]||'';
const chrome=['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',process.env.LOCALAPPDATA+'\\Google\\Chrome\\Application\\chrome.exe'].find(p=>fs.existsSync(p));
async function checkUpdate(){try{const v=(await (await fetch('https://www.pornindex.org/hq-grabber-version.txt')).text()).trim();const cur=fs.readFileSync('version.txt','utf8').trim();if(v&&v!==cur)console.log('Update available:',v,'- run update.bat')}catch(e){}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function waitForClear(page){
 for(let i=0;i<100;i++){
  let blocked=false;
  try{blocked=await page.evaluate(()=>/security verification|verifying|just a moment/i.test(document.title+' '+(document.body?document.body.innerText.slice(0,500):'')))}catch(e){}
  if(!blocked)return;
  if(i===0){console.log('CHECK: HQporner security check - click the box in Chrome, program is paused...');try{await page.bringToFront()}catch(e){}}
  await sleep(3000);
 }
 console.log('CHECK: still blocked after 5 min, moving on');
}
function save(out){
 fs.writeFileSync('links.json',JSON.stringify(out,null,2));
 fs.writeFileSync('links.csv','site,title,url,thumb,pornstar,distributor,alive\n'+out.map(x=>[x.site,x.title,x.url,x.thumb,x.pornstar,x.distributor,x.alive].map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\n'));
}
(async()=>{await checkUpdate();if(!chrome){console.log('Chrome not found');process.exit(1)}
const browser=await puppeteer.launch({executablePath:chrome,headless:false,userDataDir:require('path').join(__dirname,'chrome-profile'),ignoreDefaultArgs:['--enable-automation'],args:['--no-first-run','--disable-blink-features=AutomationControlled']});
const page=await browser.newPage();await page.setViewport({width:1400,height:900});
let out=[];try{out=JSON.parse(fs.readFileSync('links.json','utf8'))}catch(e){}
const seen=new Set(out.map(x=>x.url));
if(mode==='grab'){let pageNo=1;
 while(out.filter(x=>x.site==='hqporner').length<count&&pageNo<=60){
  await page.goto(query?(SITES.hqporner.search(query)+(pageNo>1?'&page='+pageNo:'')):(pageNo===1?SITES.hqporner.home:SITES.hqporner.home+'?page='+pageNo),{waitUntil:'domcontentloaded',timeout:60000});await sleep(4500);await waitForClear(page);
  const tiles=await page.evaluate(()=>[...document.querySelectorAll('a[href*="/hdporn/"]')].map(a=>{const img=a.querySelector('img');const card=a.closest('div');return{url:a.href,title:(a.title||a.textContent||'').trim().replace(/\s+/g,' '),thumb:img?(img.src||img.dataset.src||''):''}}).filter(x=>x.title.length>3));
  for(const t of tiles){if(seen.has(t.url)||BAD.test(t.title))continue;seen.add(t.url);
   // open video page via search (direct outside click can fake not-found)
   let pornstar='',distributor='';
   try{await page.goto(SITES.hqporner.search(t.title),{waitUntil:'domcontentloaded',timeout:60000});await sleep(3000);await waitForClear(page);
    const _id=(t.url.match(/hdporn\/(\d+)/)||[])[1];const link=await page.evaluate(id=>{const a=[...document.querySelectorAll('a[href*="/hdporn/"]')].find(x=>x.href.includes('/'+id+'-')||x.href.includes('/'+id+'/'));if(a){a.click();return true}return false},_id);
    if(link){await sleep(4000);await waitForClear(page);const info=await page.evaluate(()=>{const txt=document.body.innerText;const f=txt.match(/featuring\s+([^\n]+)/i);const imgs=[...document.images].map(i=>(i.alt||'')+' '+(i.src||'')).join(' ');return{pornstar:f?f[1].trim():'',text:txt.slice(0,4000),imgs}});
     pornstar=info.pornstar;const m=(info.text+' '+info.imgs).match(/\b(Evil Angel|BangBros|Brazzers|Reality Kings|Naughty America|Blacked|Tushy|Vixen|Digital Playground|New Sensations|Jules Jordan|BackroomCastingCouch(?:\.com)?|Public Agent|Private|Marc Dorcel|Dorcel|Wicked|Adam & Eve|Adult Time|TeamSkeet|MYLF|Perv Mom|Step Siblings)\b/i);distributor=m?m[1]:'';}
   }catch(e){}
   out.push({site:'hqporner',...t,pornstar,distributor,alive:true,added:new Date().toISOString()});
   console.log(out.length,t.title,'|',pornstar||'?','|',distributor||'unknown');save(out);
   if(out.filter(x=>x.site==='hqporner').length>=count)break;await sleep(2500);}
  pageNo++;}
}else if(mode==='check'){for(const x of out){try{await page.goto(SITES[x.site].search(x.title),{waitUntil:'domcontentloaded',timeout:60000});await sleep(3000);await waitForClear(page);
 x.alive=await page.evaluate(u=>[...document.querySelectorAll('a')].some(a=>a.href===u),x.url);x.checked=new Date().toISOString();console.log(x.alive?'ALIVE':'DEAD',x.title)}catch(e){console.log('ERROR',x.title)}await sleep(2500)}}
save(out);
console.log('Saved links.json + links.csv, total',out.length);try{await browser.close()}catch(e){}})();
