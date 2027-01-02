/* eslint-disable @typescript-eslint/no-require-imports */
const {chromium,assert,base,A,B,pages,pause,eventually,fixture}=require("./browser-fixtures.cjs");
async function main() {
 const browser = await chromium.launch({ headless: true, executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
 try {

 for (const [pathname, endpoint] of pages) {
   const f = await fixture(browser);
   const {page,requests} = f;
   const lists = () => requests.filter(r=>r.path===endpoint && !r.query.export && r.query.limit!=='1');
   await page.goto(base+pathname);
   const branch = page.getByRole('combobox',{name:'Branch filter'});
   await eventually(()=>branch.isEnabled(),'branch not ready: '+pathname);
   await eventually(()=>lists().length>0,'no initial rows: '+pathname);
   if(endpoint==='/api/journal/all') {
    await page.getByText('Total Journals',{exact:true}).waitFor();
    assert.ok((await page.locator('body').innerText()).includes('₹2,500.00'),'journal total amount should use all filtered rows');
    assert.ok((await page.locator('body').innerText()).includes('₹1,500.00'),'journal debit movement summary missing');
    assert.ok((await page.locator('body').innerText()).includes('₹1,000.00'),'journal credit movement summary missing');
    assert.ok((await page.locator('body').innerText()).includes('₹450.00'),'journal GST summary missing');
   }
   assert.equal(await branch.inputValue(),'');
   assert.equal(await branch.locator('option').count(),3);
   assert.ok(lists().every(r=>!r.query.branchId),'ALL inherited current branch');
   await eventually(async()=>await page.locator('table').first().innerText().then(t=>t.includes('ALL')),'initial ALL rows missing');
   if(endpoint==='/api/purchases/get-all'||endpoint==='/api/sales/get-all'){
    assert.equal(lists()[0].query.status,'APPROVED','financial register defaults to approved');
    await page.getByText('Total Invoices',{exact:true}).waitFor();
    await page.locator('[data-register-grand-total]').getByText('Grand Total',{exact:true}).first().waitFor();
    await page.getByText('All filtered invoices: 25',{exact:true}).waitFor();
    assert.equal(await page.getByText('Grand Total (Including GST)',{exact:true}).count(),1);
    const status=page.locator('select').filter({has:page.locator('option[value="APPROVED"]')}).first();
    await status.selectOption('');
    await eventually(()=>!Object.hasOwn(lists().at(-1).query,'status'),'All Status should omit status from the request');
   }
   const search = page.locator('input[placeholder^="Search"]').first();
   await search.fill('needle');
   await eventually(()=>lists().at(-1)?.query.search==='needle','search was not applied');
   await branch.selectOption(A);
   await eventually(()=>lists().at(-1)?.query.branchId===A,'Alpha not requested');
   await branch.selectOption(B);
   await eventually(()=>lists().at(-1)?.query.branchId===B,'Beta not requested');
   await eventually(async()=>await page.locator('table').first().innerText().then(t=>t.includes('BETA')),'Beta rows missing');
   await pause(600);
   assert.ok((await page.locator('table').first().innerText()).includes('BETA'),'stale Alpha overwrote Beta');
   assert.equal(lists().at(-1).query.search,'needle');
   await branch.selectOption(A);
   await eventually(async()=>await page.locator('table').first().innerText().then(t=>t.includes('ALPHA')),'Alpha rows missing');
   await page.getByRole('button',{name:'Next',exact:true}).click();
   await eventually(()=>lists().at(-1)?.query.page==='2','pagination did not advance');
   await branch.selectOption(B);
   await eventually(()=>lists().at(-1)?.query.branchId===B && lists().at(-1)?.query.page==='1','branch did not reset page');
   await eventually(async()=>await page.locator('table').first().innerText().then(t=>t.includes('BETA')),'Beta rows missing after reset');
   const from=pathname==='/journal' ? page.getByLabel('Start date') : page.locator('input[data-calendar-date]').nth(0);
   const to=pathname==='/journal' ? page.getByLabel('End date') : page.locator('input[data-calendar-date]').nth(1);
   if(pathname==='/journal') {
     await from.fill('2000-02-29');
     await eventually(()=>lists().at(-1)?.query.fromDate==='2000-02-29','journal date-only start was not serialized unchanged');
     await to.fill('2025-04-30');
     await eventually(()=>lists().at(-1)?.query.toDate==='2025-04-30','journal date-only end was not serialized unchanged');
   } else {
     for (const invalid of ['31/04/2025','31/02/2025','29/02/2025','29/02/1900','29/02/20']) {
       const before = lists().length;
       await from.fill(invalid); await from.blur(); await pause(150);
       assert.equal(await from.inputValue(),invalid,'invalid text was discarded');
       assert.equal(lists().length,before,'invalid date triggered request: '+pathname+' '+invalid);
       assert.ok((await page.locator('table').first().innerText()).includes('BETA'),'invalid date cleared valid results');
       assert.ok((await page.locator('body').innerText()).includes('Enter a valid date.'));
     }
     await from.fill('29/02/2000');
     await eventually(()=>lists().at(-1)?.query.fromDate==='2000-02-29','leap date not serialized as calendar day');
     const beforeReverse=lists().length;
     await to.fill('28/02/1999'); await to.blur(); await pause(200);
     assert.equal(lists().length,beforeReverse,'reversed range requested');
     await to.fill('30/04/2025');
     await eventually(()=>lists().at(-1)?.query.toDate==='2025-04-30','valid range not requested');
   }
   const exportButton=page.getByRole('button',{name:/Export Excel/i});
   await exportButton.click();
   if(endpoint==='/api/purchases/get-all'||endpoint==='/api/sales/get-all') await page.getByRole('button',{name:'Download Excel',exact:true}).click();
   await eventually(()=>requests.some(r=>r.path===endpoint && r.query.export==='true'),'export not sent');
   const exported=requests.findLast(r=>r.path===endpoint && r.query.export==='true');
   assert.equal(exported.query.branchId,B);
   assert.equal(exported.query.search,'needle');
   assert.equal(exported.query.fromDate,'2000-02-29');
   assert.equal(exported.query.toDate,'2025-04-30');
   if(endpoint.includes('debit-credit')) assert.equal(exported.query.type,pathname.includes('credit') && pathname.includes('?')?'CREDIT_NOTE':'DEBIT_NOTE');
   await page.getByRole('button',{name:/^(Clear|Reset)( Filters)?$/i}).click();
   await eventually(()=>lists().at(-1)?.query.page==='1' && !lists().at(-1)?.query.branchId && !lists().at(-1)?.query.search,'clear did not restore ALL');
   assert.equal(await branch.inputValue(),'');
   assert.deepEqual(f.errors,[],'browser errors: '+pathname);
   console.log('PASS ALL access, both branches, pagination, search, dates, race, exports and reset: '+pathname);
   await f.context.close();
 }
 for (const [pathname,endpoint] of pages) {
   const f=await fixture(browser,'SELECTED'); const {page,requests}=f;
   await page.goto(base+pathname);
   const branch=page.getByRole('combobox',{name:'Branch filter'});
   await eventually(()=>requests.some(r=>r.path===endpoint && r.query.branchId===A),'restricted rows not requested');
   assert.equal(await branch.inputValue(),A);
   assert.equal(await branch.isDisabled(),true);
   assert.equal(await branch.locator('option').count(),1);
   assert.equal(await branch.locator('option[value=""]').count(),0);
   await eventually(async()=>await page.locator('table').first().innerText().then(t=>t.includes('ALPHA')),'restricted rows missing');
   await page.getByRole('button',{name:/Export Excel/i}).click();
   if(endpoint==='/api/purchases/get-all'||endpoint==='/api/sales/get-all') await page.getByRole('button',{name:'Download Excel',exact:true}).click();
   await eventually(()=>requests.some(r=>r.path===endpoint && r.query.export==='true'),'restricted export missing');
   assert.equal(requests.findLast(r=>r.path===endpoint && r.query.export==='true').query.branchId,A);
   const clear=page.getByRole('button',{name:/^(Clear|Reset)( Filters)?$/i});
   if(await clear.count()) await clear.click();
   assert.equal(await branch.inputValue(),A);
   assert.ok(requests.filter(r=>r.path===endpoint).every(r=>r.query.branchId===A),'restricted request leaked scope');
   assert.deepEqual(f.errors,[]);
   console.log('PASS restricted default, options, requests, reset and export: '+pathname);
   await f.context.close();
 }
 for(const [pathname] of pages.slice(0,2)){
   const f=await fixture(browser);f.settings.zeroRows=true;await f.page.goto(base+pathname);
   await f.page.locator('[data-register-grand-total]').getByText('Grand Total',{exact:true}).first().waitFor();
   await f.page.getByText('All filtered invoices: 0',{exact:true}).waitFor();
   assert.equal(await f.page.getByText('Total Invoices',{exact:true}).count(),1);
   assert.deepEqual(f.errors,[]);await f.context.close();
   console.log('PASS zero-result cards and all-filtered footer: '+pathname);
 }
 {
   const f=await fixture(browser,'ALL',true); await f.page.goto(base+'/purchase-order');
   await f.page.getByRole('alert').filter({hasText:'BRANCH:VIEW permission required'}).waitFor();
   console.log('PASS visible branch permission failure'); await f.context.close();
 }
 } finally { await browser.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });


