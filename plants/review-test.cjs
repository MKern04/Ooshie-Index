// Review suite: node review-test.cjs (needs Playwright + Chromium). Serves this folder on :8765.
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname;
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
 fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.svg')?'image/svg+xml':'application/json'});r.end(d);});}).listen(8765);
const res=[];const ok=(id,c,msg)=>res.push(`${c?'PASS':'FAIL'} ${id} ${msg}`);
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({acceptDownloads:true}); const pg=await ctx.newPage();
 const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 pg.on('dialog',d=>d.accept());
 await pg.goto('http://localhost:8765/');
 ok('M1', await pg.isVisible('text=No plants yet'),'empty state shown');
 // add from library
 await pg.click('nav [data-tab=library]'); await pg.click('[data-lib="Monstera"]');
 await pg.fill('#pf [name=name]','Big Monty'); await pg.fill('#pf [name=room]','Living room');
 await pg.fill('#pf [name=lastWater]', await pg.evaluate(()=>iso(new Date(Date.now()-20*864e5))));
 await pg.click('#pf button.primary');
 // add custom
 await pg.click('#addBtn'); await pg.fill('#pf [name=name]','Spike'); await pg.fill('#pf [name=ev_water]','14'); await pg.click('#pf button.primary');
 const n=await pg.evaluate(()=>state.plants.length); ok('M2',n===2,`plants added (${n})`);
 await pg.click('nav [data-tab=today]');
 await pg.waitForSelector(".stats");
 const dueCount=await pg.locator('.task .check').count(); ok('M3',dueCount>=2,`due tasks listed (${dueCount})`);
 ok('M4',await pg.isVisible('text=days overdue'),'overdue labelled');
 await pg.locator('[aria-label^="Water Big Monty"]').click();
 const last=await pg.evaluate(()=>state.plants[0].tasks.water.last===todayISO()); ok('M5',last,'mark watered sets last=today');
 await pg.click('.toast button'); const undone=await pg.evaluate(()=>state.plants[0].tasks.water.last!==todayISO()); ok('M6',undone,'undo restores');
 await pg.selectOption('[data-snooze^="'+await pg.evaluate(()=>state.plants[1].id)+'|water"]','3');
 ok('M7',await pg.evaluate(()=>dueDate(state.plants[1],'water')===addDays(todayISO(),3)),'snooze 3 days');
 // persistence
 await pg.reload(); ok('M8',await pg.evaluate(()=>state.plants.length===2),'persists across reload');
 // detail + journal
 await pg.click('nav [data-tab=plants]'); await pg.waitForSelector('.toolbar'); await pg.click('[data-card]:has-text("Big Monty")');
 await pg.fill('#logForm [name=note]','New leaf!'); await pg.click('#logForm button.primary');
 ok('M9',await pg.isVisible('#dlg >> text=New leaf!'),'journal entry added');
 ok('M10',await pg.isVisible('#dlg >> text=Toxic to pets'),'library care facts shown');
 await pg.click('#dlg [data-close]');
 // search
 await pg.fill('#q','spi'); ok('M11',(await pg.locator('[data-card]').count())===1,'search filters');
 // calendar
 await pg.click('nav [data-tab=calendar]'); await pg.waitForSelector('.cal'); const dots=await pg.evaluate(()=>[...document.querySelectorAll('.cal .dots')].map(d=>d.textContent).join('')); ok('M12',dots.includes('💧'),'calendar shows tasks');
 // seasonal
 ok('M13',await pg.evaluate(()=>{state.settings.seasonal=true;state.settings.hemisphere='north';return interval('water',10,'2026-01-10')===15&&interval('fertilize',30,'2026-01-10')===0&&interval('water',10,'2026-06-10')===10;}),'winter adjustment');
 // exports
 await pg.click('nav [data-tab=settings]'); await pg.waitForSelector('#exp');
 let [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#exp')]); const j=JSON.parse(fs.readFileSync(await dl.path(),'utf8')); ok('M14',j.plants.length===2,'JSON backup export');
 [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#ics')]); const ics=fs.readFileSync(await dl.path(),'utf8'); ok('M15',/BEGIN:VEVENT[\s\S]*RRULE:FREQ=DAILY;INTERVAL=7/.test(ics),'ICS reminders export');
 [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#csv')]); ok('M16',fs.readFileSync(await dl.path(),'utf8').includes('New leaf!'),'CSV journal export');
 // import roundtrip: wipe then import
 await pg.click('#wipe'); ok('M17a',await pg.evaluate(()=>state.plants.length===0),'erase');
 const bk=require('os').tmpdir()+'/leaflog-bk.json'; fs.writeFileSync(bk,JSON.stringify(j)); await pg.setInputFiles('#importFile',bk);
 await pg.waitForTimeout(300); ok('M17',await pg.evaluate(()=>state.plants.length===2),'import roundtrip');
 // XSS
 await pg.click('#addBtn'); await pg.fill('#pf [name=name]','<img src=x onerror=window.pwn=1>'); await pg.click('#pf button.primary');
 await pg.click('nav [data-tab=plants]'); await pg.waitForSelector('.toolbar'); ok('M18',await pg.evaluate(()=>!window.pwn),'user text escaped');
 // dark mode + screenshot
 await pg.click('nav [data-tab=today]');
 await pg.waitForSelector(".stats"); await pg.setViewportSize({width:390,height:844}); await pg.screenshot({path:require('os').tmpdir()+'/today-mobile.png'});
 await pg.emulateMedia({colorScheme:'dark'}); await pg.click('nav [data-tab=plants]'); await pg.waitForSelector('.toolbar'); await pg.screenshot({path:require('os').tmpdir()+'/plants-dark.png'});
 ok('M19',await pg.evaluate(()=>document.documentElement.dataset.theme==='dark'),'auto dark theme');
 const sw=await pg.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())); ok('M20',sw,'service worker registered (offline)');
 ok('M21',errs.length===0,'no console errors '+errs.join(' | '));
 console.log(res.join('\n')); await b.close(); srv.close();
})().catch(e=>{console.log(res.join('\n'));console.error(e);process.exit(1);});
