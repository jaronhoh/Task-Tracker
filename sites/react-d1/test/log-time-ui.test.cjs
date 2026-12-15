'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const evidence=process.env.TASK_TRACKER_EVIDENCE_DIR||'.sites-runtime/log-browser';
async function selectLogTime(page,id,time){
 const hour24=Number(time.slice(0,2)),hour12=String(hour24%12||12).padStart(2,'0')
 await page.locator('#'+id).click()
 await page.locator('#'+id+'Hour').selectOption(hour12)
 await page.locator('#'+id+'Minute').selectOption(time.slice(3,5))
 await page.locator('#'+id+'Period').selectOption(hour24>=12?'PM':'AM')
 await page.locator('#'+id+'Done').click()
}

for(const width of [1440,390])for(const theme of ['light','dark'])test(`Log Time Chromium ${width}px ${theme}: linked/custom edit, six-column table, headed task selector, date separator and history`,async()=>{
 const {startServer}=await import('../scripts/test-server.mjs');const instance=await startServer(0,false),url=`http://127.0.0.1:${instance.server.address().port}`;let browser;
 const api=async(endpoint,body,method='POST')=>{const r=await fetch(url+endpoint,{method,headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});assert.ok(r.ok,await r.clone().text());return r.json();};
 try{
  const task=await api('/api/tasks',{customerName:'Customer A',taskTitle:'Prepare FDD',taskDescription:'Design document',note:'Task note',trackerLink:'https://example.com/tracker'});
  const other=await api('/api/tasks',{customerName:'Customer B',taskTitle:'Second task',taskDescription:'Other description',note:'Other note'});
  browser=await chromium.launch({headless:true});const ctx=await browser.newContext({viewport:{width,height:900},timezoneId:'America/Los_Angeles',colorScheme:theme,hasTouch:width===390});const page=await ctx.newPage();page.setDefaultTimeout(12000);
  await page.goto(url);await page.locator('[data-api-status="connected"]').waitFor();await page.getByRole('tab',{name:'Log Time',exact:true}).click();
  const workspace=page.getByRole('region',{name:'Log Time workspace'});await workspace.getByText('No Log Time records',{exact:true}).waitFor();
  for(const label of ['Workspace','Log Time views']){const tops=await page.getByRole('tablist',{name:label,exact:true}).getByRole('tab').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().top));assert.ok(tops.every(y=>y===tops[0]),`${label} tabs remain on one line`);}
  const checkTaskHeaders=async()=>{
    const headers=page.locator('#logDialog [data-picker-column-headers]');
    assert.ok(await headers.isVisible());
    assert.deepEqual(await headers.locator('span.grid > span').allTextContents(),['Task Title','Task Description','Customer Name']);
    const list=page.getByRole('listbox',{name:'Log Task Title',exact:true});
    assert.equal(await list.getByRole('option').count(),2,'Header is not an option');
    const row=list.getByRole('option').filter({hasText:'Prepare FDD'});
    assert.match(await row.getAttribute('aria-label'),/Task Title: Prepare FDD; Task Description: Design document; Customer Name: Customer A/);
    const xs=await headers.locator('span.grid > span').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().left));
    const cells=await row.locator('span.grid > span').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().left));
    assert.ok(xs.every((x,i)=>Math.abs(x-cells[i])<2),'Option columns align with headings');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  };
  await page.locator('#newLogBtn').click();
  await page.locator('#logTask').click();await checkTaskHeaders();await page.getByRole('combobox',{name:'Search Log Task Title'}).fill('no matches');await page.getByRole('button',{name:'+ Add Custom Task',exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Search Log Task Title'}).fill('DESIGN DOC');await page.getByRole('option').filter({hasText:'Prepare FDD'}).click();assert.equal(await page.locator('#logDescription').inputValue(),'Design document');assert.equal(await page.locator('#logNote').inputValue(),'Task note');assert.equal(await page.locator('#logCustomer').isDisabled(),true);
  await page.locator('#logDescription').fill('Log-specific comment\nSecond line');
  await page.locator('#logNote').fill('Log only note');await page.locator('#logActivity').click();assert.equal(await page.getByRole('listbox',{name:'Log Activity'}).getByRole('option').count(),11);await page.getByRole('combobox',{name:'Search Log Activity'}).fill('velop');await page.getByRole('option',{name:'Development',exact:true}).click();
  await page.locator('#logDate').fill('2026-01-05');await selectLogTime(page,'logStart','09:00');await selectLogTime(page,'logEnd','10:00');assert.equal(await page.locator('#logSpend').inputValue(),'1.00');
  fs.mkdirSync(evidence,{recursive:true});await page.screenshot({path:path.join(evidence,`log-${width}-${theme}-dialog.png`),fullPage:true});
  await page.getByRole('button',{name:'Save Log Time',exact:true}).click();await page.locator('#logDialog').waitFor({state:'hidden'});await workspace.getByRole('tab',{name:'Show All Data',exact:true}).click();await page.locator('[data-log-id]').waitFor();assert.equal(await page.locator('[data-log-summary="Total"]').textContent(),'1');assert.deepEqual(await page.locator('#logTimeTable thead th').allTextContents(),['Time (Start–End)','Task Title','Task Description / Comment','Customer','Activity','Spend']);assert.equal(await page.locator('#logTimeTable [data-log-id] td').count(),6);assert.equal(await page.locator('#logTimeTable [data-log-comment]').textContent(),'Log-specific comment\nSecond line');assert.equal(await page.locator('#logTimeTable tbody tr').first().locator('td').getAttribute('colspan'),'6');assert.match(await page.locator('#logTimeTable tbody tr').first().innerText(),/2026-01-05\s*\|\s*1\.00h/);assert.equal(await page.locator('#logTimeTable button').filter({hasText:'Edit'}).count(),0);assert.equal(await page.locator('#logTimeTable button').filter({hasText:'Delete'}).count(),0);
  const scrollRegion=page.getByRole('region',{name:'Log Time records',exact:true});assert.equal(await scrollRegion.getAttribute('tabindex'),'0');
  if(width===390){assert.ok(await scrollRegion.evaluate(n=>n.scrollWidth>n.clientWidth),'Wider table scrolls inside its own container');}
  const original=(await api('/api/tasks',undefined,'GET')).find(t=>t.taskId===task.taskId);assert.equal(original.note,'Task note');assert.equal(original.taskDescription,'Design document');
  await page.locator('#logGlobalSearch').fill('Log-specific comment');await page.locator('#logSearchBtn').click();assert.equal(await page.locator('#logTimeTable [data-log-id]').count(),1);await page.locator('#logClearSearchBtn').click();
  await page.getByRole('tab',{name:'Task Tracker',exact:true}).click();assert.equal(await page.locator(`[data-time-spent="${task.taskId}"]`).textContent(),'1.00h');await page.getByRole('tab',{name:'Log Time',exact:true}).click();await workspace.getByRole('tab',{name:'Show All Data',exact:true}).click();
  await page.locator('[data-log-id]').first().dblclick();assert.equal(await page.locator('#logNote').inputValue(),'Log only note');
  await page.locator('#logTask').click();await checkTaskHeaders();page.once('dialog',d=>d.dismiss());await page.getByRole('option').filter({hasText:'Second task'}).click();assert.equal(await page.locator('#logNote').inputValue(),'Log only note');assert.match(await page.locator('#logTask').textContent(),/Prepare FDD/);
  await page.locator('#logTask').click();page.once('dialog',d=>d.accept());await page.getByRole('option').filter({hasText:'Second task'}).click();assert.equal(await page.locator('#logNote').inputValue(),'Other note');assert.equal(await page.locator('#logDate').inputValue(),'2026-01-05');
  await page.locator('#logDialog').getByRole('button',{name:'Close',exact:true}).last().click();await page.locator('#logDialog').waitFor({state:'hidden'});let tasks=await api('/api/tasks',undefined,'GET');assert.equal(tasks.find(t=>t.taskId===task.taskId).timeSpentMinutes,0);assert.equal(tasks.find(t=>t.taskId===other.taskId).timeSpentMinutes,60);
  await api(`/api/tasks/${other.taskId}`,{status:'Closed'},'PATCH');await page.reload();await page.locator('[data-api-status="connected"]').waitFor();await page.getByRole('tab',{name:'Log Time',exact:true}).click();await workspace.getByRole('tab',{name:'Show All Data',exact:true}).click();await page.locator('[data-log-id]').first().focus();await page.locator('[data-log-id]').first().press('Enter');assert.match(await page.locator('#logTask').textContent(),/Second task/);
  await selectLogTime(page,'logEnd','11:00');await page.locator('#saveLogTimeChanges').click();await page.waitForFunction(()=>document.getElementById('logAutoSaveStatus')?.textContent?.startsWith('Saved'));await page.locator('#logDialog').getByRole('button',{name:'Close',exact:true}).last().click();await page.locator('#logDialog').waitFor({state:'hidden'});assert.equal((await api('/api/tasks',undefined,'GET')).find(t=>t.taskId===other.taskId).timeSpentMinutes,120);
  await page.locator('[data-log-id]').first().dblclick();await page.locator('#logTask').click();assert.equal(await page.getByRole('option').filter({hasText:'Second task'}).count(),0);await page.getByRole('button',{name:'+ Add Custom Task',exact:true}).click();assert.equal(await page.locator('#logCustomer').isDisabled(),false);assert.equal(await page.locator('#logNote').inputValue(),'Other note');await page.locator('#logCustomTitle').fill('Internal Meeting');await page.locator('#logNote').click();await page.waitForFunction(()=>document.getElementById('logAutoSaveStatus')?.textContent?.startsWith('Saved'));await page.locator('#logDialog').getByRole('button',{name:'Close',exact:true}).last().click();await page.locator('#logDialog').waitFor({state:'hidden'});assert.equal((await api('/api/tasks',undefined,'GET')).find(t=>t.taskId===other.taskId).timeSpentMinutes,0);
  await page.locator('#newLogBtn').click();await page.locator('#logTask').click();await page.getByRole('combobox',{name:'Search Log Task Title'}).fill('Internal Meeting');assert.equal(await page.getByRole('listbox',{name:'Log Task Title'}).getByRole('option').count(),0);await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.locator('#logDialog').waitFor({state:'hidden'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));await page.screenshot({path:path.join(evidence,`log-${width}-${theme}-table.png`),fullPage:true});
  assert.equal(await page.locator('#logTimeTable thead th').count(),6);assert.equal(await page.locator('#logTimeTable [data-log-id] td').count(),6);assert.equal(await page.locator('#deleteLogDialog').count(),0);assert.equal(await page.getByRole('button',{name:/^Delete Internal Meeting$/}).count(),0);assert.equal((await api('/api/tasks',undefined,'GET')).length,2);assert.equal((await api('/api/log-time',undefined,'GET')).length,1);await ctx.close();
 }finally{if(browser)await browser.close();await instance.close();}
});


test('CR-025 responsive header navigation and fixed release footer', async()=>{
  const {startServer}=await import('../scripts/test-server.mjs')
  const instance=await startServer(0,false),url=`http://127.0.0.1:${instance.server.address().port}`
  let browser
  try {
    browser=await chromium.launch({headless:true})
    for (const width of [1440,390]) {
      const context=await browser.newContext({viewport:{width,height:900},colorScheme:'dark'})
      const page=await context.newPage()
      page.setDefaultTimeout(12000)
      try {
        await page.goto(url)
        await page.locator('[data-api-status="connected"]').waitFor()
        const header=page.locator('header')
        const tabs=header.getByRole('tablist',{name:'Workspace',exact:true})
        assert.equal(await tabs.count(),1,'Workspace navigation moved inside header')
        assert.equal(await header.locator('h1').innerText(),'Daxonet Personal Workspace')
        assert.match(await header.getByTestId('header-version').innerText(),/^v\d+(?:\.\d+)+$/)
        assert.equal(await page.locator('main').getByRole('tablist',{name:'Workspace',exact:true}).count(),0,'No duplicate workspace tabs in main')
        assert.equal(await header.getByText('API Connected',{exact:true}).count(),0,'API badge not visible')
        assert.equal(await header.getByText('Malaysia Time · UTC+8',{exact:true}).count(),0,'Timezone label not visible')
        assert.ok(await page.locator('#themeToggle').isVisible(),'Theme toggle retained')
        const metrics=await page.evaluate(()=>{
          const brand=document.querySelector('header h1').getBoundingClientRect()
          const nav=document.querySelector('header .header-workspaces').getBoundingClientRect()
          const theme=document.querySelector('#themeToggle').getBoundingClientRect()
          const header=document.querySelector('header').getBoundingClientRect()
          return {brandRight:brand.right,brandBottom:brand.bottom,navLeft:nav.left,navTop:nav.top,navRight:nav.right,themeLeft:theme.left,headerRight:header.right}
        })
        assert.ok(metrics.navRight<=metrics.headerRight+1,'Workspace nav stays inside header viewport')
        if(width===1440)assert.ok(metrics.navLeft>metrics.brandRight,'Workspace tabs positioned right of title on desktop')
        else assert.ok(metrics.navTop<metrics.brandBottom,'Mobile tabs stay aligned on the brand row')
        const footer=page.getByRole('contentinfo',{name:'Application version'})
        const stamp=await footer.getByTestId('release-meta').textContent()
        assert.match(stamp,/^App v\d+(?:\.\d+)+ · Updated \d{4}-\d{2}-\d{2} \d{2}:\d{2} MYT$/)
        await header.getByRole('tab',{name:'Log Time',exact:true}).click()
        await page.getByRole('region',{name:'Log Time workspace'}).waitFor()
        assert.equal(await footer.getByTestId('release-meta').textContent(),stamp,'Version and update time stay stable after switching workspaces')
        await header.getByRole('tab',{name:'Task Tracker',exact:true}).click()
        assert.ok(await page.getByRole('heading',{name:'Your workspace'}).isVisible())
      } finally {await context.close()}
    }
  } finally {if(browser)await browser.close();await instance.close()}
})
