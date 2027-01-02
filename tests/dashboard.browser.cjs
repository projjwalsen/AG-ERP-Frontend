/* eslint-disable @typescript-eslint/no-require-imports */
const {chromium,fixture,base,A,B,branches,eventually,pause,assert}=require('./browser-fixtures.cjs');
const periods=[{id:'ALL',label:'All'},{id:'LAST_FINANCIAL_YEAR',label:'Last FYear'},{id:'LAST_3_MONTHS',label:'Last 3 Months'},{id:'LAST_QUARTER',label:'Last Quarter (3 months)'},{id:'LAST_MONTH',label:'Last Month'},{id:'TODAY',label:'Today'},{id:'CUSTOM',label:'Custom'}];
const ranges={ALL:[null,null],LAST_FINANCIAL_YEAR:['2025-04-01','2026-03-31'],LAST_3_MONTHS:['2026-09-30','2026-12-31'],LAST_QUARTER:['2026-07-01','2026-09-30'],LAST_MONTH:['2026-11-01','2026-11-30'],TODAY:['2026-12-31','2026-12-31']};
async function dashboardFixture(browser,access='ALL'){
 const f=await fixture(browser,access);const settings={fail:false,delay:0,sectionDelay:{},failSections:[]};
 const cdp=await f.context.newCDPSession(f.page);await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'Pacific/Honolulu'});
 await f.context.route('**/api/dashboard/kpi*',async route=>{
  const url=new URL(route.request().url());const q=Object.fromEntries(url.searchParams);f.requests.push({path:url.pathname,query:q});
  if(settings.delay || q.branchId===A)await pause(settings.delay||450);
  if(settings.sectionDelay[q.section])await pause(settings.sectionDelay[q.section]);
  if(settings.fail||settings.failSections.includes(q.section))return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({success:false,message:'Dashboard unavailable'})}).catch(()=>{});
  const period=q.period||'ALL';const branchId=access==='ALL'?(q.branchId||null):A;
  const dates=period==='CUSTOM'?[q.startDate,q.endDate]:ranges[period];
  const branchLabel=branchId===A?'ALPHA':branchId===B?'BETA':'ALL';
  const branchBase=branchId===A?100:branchId===B?200:300;const amount=branchBase+periods.findIndex(p=>p.id===period)*1000;
  const allowed=access==='ALL'?branches:branches.filter(b=>b.id===A);
  const chartBranches=allowed.filter(b=>!branchId||b.id===branchId);
  const data={summary:{revenue:amount+1,purchases:amount+2,sales:amount+3,inventoryValues:branchBase+5000,outstanding:{receivable:branchBase+6000,payable:branchBase+7000},users:branchBase/100},
   filters:{period,branchId,startDate:dates[0],endDate:dates[1],timeZone:'Asia/Kolkata'},filterOptions:{periods,branches:allowed,allowAllBranches:access==='ALL'},
   metricScopes:{revenue:'PERIOD',purchases:'PERIOD',sales:'PERIOD',recentTransactions:'PERIOD',branchMonthlyRevenue:'PERIOD',monthlyTrends:'PERIOD',inventoryValues:'CURRENT',outstanding:'PERIOD',stockDistribution:'CURRENT',users:'CURRENT'},
   monthlyTrends:{revenue:[{month:'2026-07',amount:amount+1}],purchases:[{month:'2026-07',amount:amount+2}],sales:[{month:'2026-07',amount:amount+3}]},
   trendGranularity:period==='TODAY'?'DAY':'MONTH',
   dailyTrends:{revenue:[{date:dates[1]||'2026-12-31',amount:amount+1}],purchases:[{date:dates[1]||'2026-12-31',amount:amount+2}],sales:[{date:dates[1]||'2026-12-31',amount:amount+3}]},
   registerFilters:{branchId,fromDate:dates[0],toDate:dates[1],status:'APPROVED',dateField:'invoiceDate'},
   branchMonthlyRevenue:chartBranches.map(b=>({branchId:b.id,branchName:b.name,monthlyRevenue:[{month:'Jul',year:2026,revenue:amount+10}]})),
   stockDistribution:{healthy:branchBase/100,low:1,critical:0},
   recentTransactions:[{transactionNo:`TX-${period}-${branchLabel}`,agency:`${period} ${branchLabel} customer`,branch:branchLabel,amount:amount+1,direction:'INWARD',paymentMode:'NEFT',transactionDate:'2026-12-30T18:30:00.000Z',createdAt:'2001-01-01T00:00:00.000Z'}]};
  const {summary,monthlyTrends,dailyTrends,filters,metricScopes,registerFilters}=data;const s=q.section;
  const body=!s?data:{filters,metricScopes,registerFilters,trendGranularity:data.trendGranularity,...(s in summary?{summary:{[s]:summary[s]},...(s in monthlyTrends&&{monthlyTrends:{[s]:monthlyTrends[s]}}),...(s in dailyTrends&&{dailyTrends:{[s]:dailyTrends[s]}})}:{[s]:data[s]})};
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({success:true,data:body})}).catch(()=>{});
 });
 return{...f,settings};
}
// Cards arrive separately, so wait for the named one and then for the rest.
async function rendered(page,label){await page.getByText(label,{exact:true}).waitFor();await eventually(async()=>await page.locator('[role=status][aria-label^="Loading "]').count()===0,'cards still loading after '+label);}
async function progressive(browser){
 const f=await dashboardFixture(browser);const{page,settings,requests}=f;
 const card=name=>page.getByRole('status',{name:'Loading '+name+' card',exact:true});
 settings.sectionDelay={sales:700,purchases:1500,outstanding:4000};settings.failSections=['stockDistribution'];
 await page.goto(base+'/dashboard');
 await page.getByText('Revenue Overview',{exact:true}).waitFor();await page.getByText('ALL ALL customer',{exact:true}).waitFor();
 assert.equal(await card('purchases').count(),1);assert.equal(await card('outstanding').count(),1);
 await page.getByText('Sales Overview',{exact:true}).waitFor();assert.equal(await card('purchases').count(),1,'sales finished first, so it shows before purchases');
 await page.getByText('Purchases Overview',{exact:true}).waitFor();assert.equal(await card('outstanding').count(),1,'slow balances must not hold back other cards');
 assert.equal(await page.getByRole('alert').filter({hasText:'Dashboard unavailable'}).count(),0);
 await page.getByText('Account Payable',{exact:true}).waitFor();assert.equal(await page.getByText('Account Receivable',{exact:true}).count(),1);
 const before=requests.length;settings.failSections=[];await page.getByRole('button',{name:'Retry stock availability',exact:true}).click();
 await page.getByRole('link',{name:'View inventory stock availability',exact:true}).waitFor();
 assert.deepEqual(requests.slice(before).map(r=>r.query.section),['stockDistribution'],'retry reloads only the failed card');
 assert.deepEqual(f.errors,[]);await f.context.close();console.log('PASS cards appear one by one as their queries finish; a failed card retries alone');
}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 await progressive(browser);
 const f=await dashboardFixture(browser);const{page,requests,settings}=f;
 await page.goto(base+'/dashboard');await rendered(page,'ALL ALL customer');
 for(const title of ['Revenue','Purchases','Sales']){await rendered(page,title+' Overview');assert.equal(await page.getByLabel(title+' monthly trend').count(),1);assert.equal(await page.getByText('Total for selected period',{exact:true}).count(),0);}
 assert.equal(await page.locator('.recharts-area').count(),3,'all KPI trend cards render line areas');
 const period=page.getByRole('combobox',{name:'Period',exact:true});const branch=page.getByRole('combobox',{name:'Branch',exact:true});
 const from=page.getByRole('textbox',{name:'From',exact:true});const to=page.getByRole('textbox',{name:'To',exact:true});
 const calls=()=>requests.filter(r=>r.path==='/api/dashboard/kpi');
 assert.equal(await period.locator('option').count(),6);assert.equal(await period.locator('option').getByText('Last 3 Months',{exact:true}).count(),0);assert.equal(await branch.inputValue(),'');assert.equal(await branch.locator('option').count(),3);
 assert.ok(calls().every(r=>!r.query.branchId),'ALL inherited current user branch');assert.equal(await from.isDisabled(),true);assert.equal(await to.isDisabled(),true);
 assert.equal(await from.inputValue(),'');
 assert.equal(await to.inputValue(),'');
 assert.equal(requests.some(r=>r.path==='/api/branches/selection'),false,'dashboard queried separate branch endpoint');
 assert.equal(await page.getByText('Current',{exact:true}).count(),3);
 assert.equal(await page.getByText('Account Receivable',{exact:true}).count(),1);assert.equal(await page.getByText('Account Payable',{exact:true}).count(),1);
 const arLink=page.getByRole('link',{name:'Open Account Receivable report'});const apLink=page.getByRole('link',{name:'Open Account Payable report'});
 for(const link of [arLink,apLink]){const url=new URL(await link.getAttribute('href'),base);assert.equal(url.searchParams.get('startDate'),ranges.ALL[0]);assert.equal(url.searchParams.get('period'),'ALL');assert.equal(url.searchParams.has('branchId'),false);}
 assert.equal(new URL(await apLink.getAttribute('href'),base).searchParams.get('type'),'AP');assert.equal(new URL(await arLink.getAttribute('href'),base).searchParams.get('type'),'AR');
 assert.equal(await page.getByLabel('Active users count').getByText('3',{exact:true}).count(),1);
 assert.match(await page.locator('time').innerText(),/31 Dec 2026/);assert.ok(!(await page.locator('time').innerText()).includes('2001'));
 for(const {id}of periods.filter(p=>p.id!=='CUSTOM'&&p.id!=='LAST_3_MONTHS')){
  await period.selectOption(id);await rendered(page,`${id} ALL customer`);
  if(id==='TODAY') assert.equal(await page.getByLabel('Revenue daily trend').count(),1,'short dashboard ranges must use backend daily trends');
  if(id==='LAST_FINANCIAL_YEAR') {const href=new URL(await page.getByRole('link',{name:'Open Account Payable report'}).getAttribute('href'),base);assert.equal(href.searchParams.get('startDate'),'2025-04-01');assert.equal(href.searchParams.get('endDate'),'2026-03-31');}
  const q=calls().at(-1).query;assert.equal(q.period,id);assert.equal(q.startDate,undefined);assert.equal(q.endDate,undefined);
  const caption=await page.locator('[data-dashboard-applied-range]').innerText();
  assert.equal(await from.evaluate(el=>el.disabled&&el.readOnly),true);assert.equal(await to.evaluate(el=>el.disabled&&el.readOnly),true);
  if(id==='ALL'){assert.match(caption,/All history/);assert.equal(await from.inputValue(),'');assert.equal(await to.inputValue(),'');}else{
   assert.ok(caption.includes(ranges[id][0].split('-').reverse().join('/')));
   assert.equal(await from.inputValue(),ranges[id][0].split('-').reverse().join('/'));assert.equal(await to.inputValue(),ranges[id][1].split('-').reverse().join('/'));
  }
 }
 settings.delay=600;await period.selectOption('LAST_MONTH');await page.getByRole('status',{name:'Loading revenue card',exact:true}).waitFor();
 assert.equal(await page.getByText('TODAY ALL customer',{exact:true}).count(),0,'old data shown under new filter');assert.equal(await branch.locator('option').count(),3);
 await rendered(page,'LAST_MONTH ALL customer');settings.delay=0;
 await branch.selectOption(A);await eventually(()=>calls().at(-1)?.query.branchId===A,'Alpha request missing');await branch.selectOption(B);await rendered(page,'LAST_MONTH BETA customer');await pause(600);
 assert.equal(await page.getByText('LAST_MONTH ALPHA customer',{exact:true}).count(),0);assert.equal(await branch.locator('option').count(),3,'branch options narrowed');
 assert.equal(calls().at(-1).query.period,'LAST_MONTH');
 await period.selectOption('CUSTOM');const before=calls().length;assert.equal(await from.isEnabled(),true);assert.equal(await from.inputValue(),'');
 await from.pressSequentially('01052025');assert.equal(await from.inputValue(),'01/05/2025');assert.equal(await from.getAttribute('data-date-value'),'2025-05-01');
 await from.fill('01052025');assert.equal(await from.inputValue(),'01/05/2025');
 await from.press('Backspace');assert.equal(await from.inputValue(),'01/05/202');await from.pressSequentially('5');assert.equal(await from.inputValue(),'01/05/2025');
 await from.evaluate(el=>el.setSelectionRange(3,5));await from.pressSequentially('06');assert.equal(await from.inputValue(),'01/06/2025');
 await from.fill('');assert.equal(await from.inputValue(),'');
 await from.fill('31042025');await from.blur();assert.equal(await from.inputValue(),'31/04/2025');assert.equal(await page.getByRole('button',{name:'Apply Range',exact:true}).isDisabled(),true);
 for(const text of ['31/04/2025','29/02/2025','29/02/1900','29/02/20']){
  await from.fill(text);await to.fill('30/04/2025');await from.blur();assert.equal(await from.inputValue(),text);assert.equal(await page.getByRole('button',{name:'Apply Range',exact:true}).isDisabled(),true);
 }
 await from.fill('01/05/2025');await to.fill('30/04/2025');assert.equal(await page.getByRole('button',{name:'Apply Range',exact:true}).isDisabled(),true);await pause(100);assert.equal(calls().length,before,'invalid custom draft reached API');
 assert.match(await page.locator('[data-dashboard-applied-range]').innerText(),/01\/11\/2026/);
 await from.fill('29/02/2000');await to.fill('29/02/2000');await page.getByRole('button',{name:'Apply Range',exact:true}).click();await rendered(page,'CUSTOM BETA customer');
 assert.equal(calls().at(-1).query.startDate,'2000-02-29');assert.equal(calls().at(-1).query.endDate,'2000-02-29');
 await branch.selectOption(A);await rendered(page,'CUSTOM ALPHA customer');assert.equal(calls().at(-1).query.period,'CUSTOM');assert.equal(calls().at(-1).query.startDate,'2000-02-29');
 await period.selectOption('TODAY');await rendered(page,'TODAY ALPHA customer');assert.equal(calls().at(-1).query.startDate,undefined);assert.equal(await from.inputValue(),'31/12/2026');
 settings.fail=true;await period.selectOption('LAST_QUARTER');await page.getByRole('alert').filter({hasText:'Dashboard unavailable'}).waitFor();
 assert.equal(await page.getByText('TODAY ALPHA customer',{exact:true}).count(),0);assert.equal(await branch.locator('option').count(),3);assert.equal(await period.isEnabled(),true);
 settings.fail=false;await page.getByRole('button',{name:'Retry',exact:true}).click();await rendered(page,'LAST_QUARTER ALPHA customer');
 await page.getByRole('button',{name:'Reset',exact:true}).click();await rendered(page,'ALL ALL customer');assert.equal(await branch.inputValue(),'');assert.match(await page.locator('[data-dashboard-applied-range]').innerText(),/All history/);
 console.log('PASS compact date typing/paste/edit/delete, read-only preset dates, All history, all presets, strict Custom drafts, IST transaction dates, scope badges, branches, loading, races, errors/retry and reset');
 for(const tab of ['purchase','sales']){
  await period.selectOption('LAST_FINANCIAL_YEAR');await rendered(page,'LAST_FINANCIAL_YEAR ALL customer');await branch.selectOption(B);await rendered(page,'LAST_FINANCIAL_YEAR BETA customer');
  await page.getByRole('link',{name:tab==='purchase'?'View purchases register':'View sales register',exact:true}).click();
  const endpoint=tab==='purchase'?'/api/purchases/get-all':'/api/sales/get-all';
  await eventually(()=>requests.findLast(r=>r.path===endpoint)?.query.branchId===B,'register branch not applied');
  const q=requests.findLast(r=>r.path===endpoint).query;assert.equal(q.status,'APPROVED');assert.equal(q.fromDate,'2025-04-01');assert.equal(q.toDate,'2026-03-31');
  assert.equal(await page.getByRole('combobox',{name:'Branch filter'}).inputValue(),B);
  await page.goto(base+'/dashboard');await rendered(page,'ALL ALL customer');
 }
 console.log('PASS Purchase/Sale card navigation applies resolved dates, approved status and branch to register requests');
 for(const width of [1600,1280,768,390]){
  await page.setViewportSize({width,height:1000});
  const form=await page.getByRole('form',{name:'Dashboard filters',exact:true}).boundingBox();
  for(const name of ['Period','Branch']){
   const box=await page.getByRole('combobox',{name,exact:true}).boundingBox();assert.ok(box.x>=form.x-1&&box.x+box.width<=form.x+form.width+1,'filter overflow at '+width);
  }
  console.log('PASS dashboard filter wrapping: '+width+'px');
 }
 assert.deepEqual(f.errors,[]);await f.context.close();
 const r=await dashboardFixture(browser,'SELECTED');await r.page.goto(base+'/dashboard');await rendered(r.page,'ALL ALPHA customer');
 const rb=r.page.getByRole('combobox',{name:'Branch',exact:true});assert.equal(await rb.isDisabled(),true);assert.equal(await rb.locator('option').count(),1);assert.equal(await rb.inputValue(),A);
 await r.page.getByRole('combobox',{name:'Period',exact:true}).selectOption('LAST_MONTH');await rendered(r.page,'LAST_MONTH ALPHA customer');
 await r.page.getByRole('button',{name:'Reset',exact:true}).click();await rendered(r.page,'ALL ALPHA customer');assert.equal(await rb.inputValue(),A);assert.equal(r.requests.findLast(q=>q.path==='/api/dashboard/kpi').query.branchId,A);
 assert.deepEqual(r.errors,[]);await r.context.close();console.log('PASS restricted assigned branch, period switch and scoped reset');
 const e=await dashboardFixture(browser);e.settings.fail=true;await e.page.goto(base+'/dashboard');await e.page.getByRole('alert').filter({hasText:'Dashboard unavailable'}).waitFor();
 const count=e.requests.filter(r=>r.path==='/api/dashboard/kpi').length;await e.page.getByRole('combobox',{name:'Period',exact:true}).selectOption('TODAY');
 await eventually(()=>e.requests.filter(r=>r.path==='/api/dashboard/kpi').length>count,'cannot change period after first error');await e.page.getByRole('alert').filter({hasText:'Dashboard unavailable'}).waitFor();e.settings.fail=false;await e.page.getByRole('button',{name:'Retry',exact:true}).click();await rendered(e.page,'TODAY ALL customer');await e.context.close();console.log('PASS first-load error retains usable controls and retry');
 }finally{await browser.close();}
}
module.exports={dashboardFixture};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
