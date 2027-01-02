/* eslint-disable @typescript-eslint/no-require-imports */
const {chromium,assert,base,B,pause,eventually,fixture}=require('./browser-fixtures.cjs');
const fs=require('node:fs');
const XLSX=require('xlsx');
async function download(page) {
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download Excel',exact:true}).click()]);
 assert.equal(file.suggestedFilename(),'backend custom.xlsx');
 const bytes=fs.readFileSync(await file.path());
 const book=XLSX.read(bytes);
 return XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1});
}
async function open(page) {
 await page.getByRole('button',{name:'Export Excel',exact:true}).click();
 await page.getByRole('checkbox',{name:'Date',exact:true}).waitFor();
}
async function selection(page, labels) {
 await page.getByRole('button',{name:'Clear Selection',exact:true}).click();
 for(const label of labels) await page.getByRole('checkbox',{name:label,exact:true}).check();
}
async function order(page) {return page.getByRole('list',{name:'Selected export order'}).locator('li').evaluateAll(nodes=>nodes.map(node=>node.querySelector('span.mr-auto').textContent));}
async function main(){
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 for(const register of ['purchase','sale']) {
  const f=await fixture(browser);const {page,settings,requests}=f;
  const pathname=register==='purchase'?'/purchase-sales?path=Expenses%20%2F%20Purchase':'/purchase-sales?tab=sales';
  const endpoint=register==='purchase'?'/api/purchases/get-all':'/api/sales/get-all';
  await page.goto(base+pathname);await eventually(()=>page.getByRole('combobox',{name:'Branch filter'}).isEnabled(),'branch not ready');
  await open(page);
  assert.equal(await page.getByRole('checkbox').count(),6,'did not render full backend catalog');
  assert.deepEqual(await order(page),['Date','Voucher No.',register==='purchase'?'Supplier':'Buyer','Gross Total','Tax','Extra Backend Column']);
  const defaults=await download(page);
  assert.deepEqual(defaults[0],['Date','Voucher No.',register==='purchase'?'Supplier':'Buyer','Gross Total','Tax','Extra Backend Column']);
  assert.equal(defaults.length,27,'export must include all 25 records and totals despite one visible mocked row');
  assert.equal(typeof defaults[1][3],'number');
  assert.equal(defaults.at(-1)[3],2800);
  await open(page);
  await page.getByRole('button',{name:'Clear Selection',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Download Excel',exact:true}).isDisabled(),true);
  await page.getByRole('alert').filter({hasText:'Select at least one column'}).waitFor();
  await page.getByRole('textbox',{name:'Search export columns'}).fill('gross');
  assert.equal(await page.getByRole('checkbox').count(),1);
  await page.getByRole('checkbox',{name:'Gross Total',exact:true}).check();
  await page.getByRole('textbox',{name:'Search export columns'}).fill('');
  await page.getByRole('checkbox',{name:'Voucher No.',exact:true}).check();
  await page.getByRole('button',{name:'Move Voucher No. up',exact:true}).click();
  assert.deepEqual(await order(page),['Voucher No.','Gross Total']);
  await page.getByRole('button',{name:'Move Voucher No. down',exact:true}).click();
  const reordered=await download(page);assert.deepEqual(reordered[0],['Gross Total','Voucher No.']);
  await open(page);assert.deepEqual(await order(page),['Gross Total','Voucher No.'],'saved order lost');
  await selection(page,['Voucher No.']);
  const single=await download(page);assert.deepEqual(single[0],['Voucher No.']);assert.equal(single[1].length,1);
  await open(page);await selection(page,['Tax','Gross Total']);
  const amounts=await download(page);assert.deepEqual(amounts[0],['Tax','Gross Total']);
  assert.ok(amounts.slice(1).every(row=>row.every(cell=>typeof cell==='number')),'monetary cells/totals lost numeric types');
  await open(page);
  settings.exportFailures=1;
  await page.getByRole('button',{name:'Download Excel',exact:true}).click();
  await page.getByRole('dialog').getByRole('alert').filter({hasText:'Unknown export column from backend'}).waitFor();
  assert.deepEqual(await order(page),['Tax','Gross Total'],'400 discarded selection');
  const retried=await download(page);assert.deepEqual(retried[0],['Tax','Gross Total']);
  await open(page);settings.networkFailures=1;
  await page.getByRole('button',{name:'Download Excel',exact:true}).click();
  await page.getByRole('dialog').getByRole('alert').waitFor();
  assert.deepEqual(await order(page),['Tax','Gross Total'],'network error discarded selection');
  await page.getByRole('button',{name:'Reset to Default',exact:true}).click();
  assert.equal((await order(page)).length,6);
  await page.getByRole('button',{name:'Clear Selection',exact:true}).click();
  await page.getByRole('button',{name:'Select All',exact:true}).click();
  assert.equal((await order(page)).length,6);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  settings.zeroRows=true;await page.reload();await open(page);const zero=await download(page);assert.equal(zero.length,1);
  settings.zeroRows=false;await page.reload();
  await page.getByRole('combobox',{name:'Branch filter'}).selectOption(B);
  await eventually(()=>requests.some(r=>r.path===endpoint&&r.query.branchId===B),'scope not applied');
  await page.locator('input[placeholder^="Search"]').first().fill('needle');
  await page.locator('select').filter({has:page.locator('option[value="APPROVED"]')}).first().selectOption('APPROVED');
  if(register==='purchase')await page.locator('select').filter({has:page.locator('option[value="RCM_PURCHASE"]')}).first().selectOption('RCM_PURCHASE');
  const dates=page.locator('input[data-calendar-date]');await dates.nth(0).fill('01/04/2025');await dates.nth(1).fill('30/04/2025');
  await open(page);await download(page);
  const filtered=requests.findLast(r=>r.path===endpoint&&r.query.export);
  assert.equal(filtered.query.status,'APPROVED');
  if(register==='purchase')assert.equal(filtered.query.voucherType,'RCM_PURCHASE');
  assert.equal(filtered.query.branchId,B);assert.equal(filtered.query.search,'needle');assert.equal(filtered.query.fromDate,'2025-04-01');assert.equal(filtered.query.toDate,'2025-04-30');
  if(register==='purchase')assert.equal(filtered.query.path,'Expenses / Purchase');
  assert.equal(filtered.query.page,undefined);assert.equal(filtered.query.limit,undefined);
  const key=`ag-erp:register-export:v1:test-user:${register}`;
  await page.evaluate(({key})=>localStorage.setItem(key,JSON.stringify(['grandTotal','obsolete','invoiceDate','grandTotal'])),{key});
  await open(page);assert.deepEqual(await order(page),['Gross Total','Date']);
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),['grandTotal','invoiceDate'],'obsolete IDs retained in preferences');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.evaluate(({key})=>localStorage.setItem(key,JSON.stringify(['obsolete'])),{key});
  await open(page);assert.equal((await order(page)).length,6);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  settings.catalogFailures=1;await page.getByRole('button',{name:'Export Excel',exact:true}).click();
  await page.getByRole('dialog').getByRole('alert').filter({hasText:'Catalog permission denied'}).waitFor();
  assert.equal(await page.getByRole('checkbox').count(),0,'fabricated catalog after lookup failure');
  await page.getByRole('button',{name:'Retry',exact:true}).click();await page.getByRole('checkbox',{name:'Date',exact:true}).waitFor();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await open(page);settings.exportDelay=500;
  const beforeDuplicates=requests.filter(r=>r.path===endpoint&&r.query.export).length;
  const button=page.getByRole('button',{name:'Download Excel',exact:true});
  const downloaded=page.waitForEvent('download');
  await button.evaluate(node=>{node.click();node.click();});
  await page.getByRole('status').filter({hasText:'Preparing Excel download'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Cancel',exact:true}).isDisabled(),true);
  await downloaded;await pause(100);
  assert.equal(requests.filter(r=>r.path===endpoint&&r.query.export).length,beforeDuplicates+1,'duplicate download');
  console.log('PASS '+register+' catalog, all/subset/reorder/single/amounts/empty/zero rows, numeric XLSX+totals, filters, persistence, obsolete IDs, 400/network/retry');
  assert.deepEqual(f.errors,[]);
  await f.context.close();
 }
 {
  const f=await fixture(browser);const {page,settings}=f;
  await page.goto(base+'/purchase-sales');await open(page);await selection(page,['Gross Total']);await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.goto(base+'/purchase-sales?tab=sales');await open(page);assert.equal((await order(page)).length,6,'purchase preference leaked to Sale');await selection(page,['Tax']);await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.goto(base+'/purchase-sales');await open(page);assert.deepEqual(await order(page),['Gross Total']);await page.getByRole('button',{name:'Cancel',exact:true}).click();
  settings.userId='different-user';await page.reload();await open(page);assert.equal((await order(page)).length,6,'other user inherited preferences');await selection(page,['Voucher No.']);await page.getByRole('button',{name:'Cancel',exact:true}).click();
  settings.userId='test-user';await page.reload();await open(page);assert.deepEqual(await order(page),['Gross Total']);await page.getByRole('button',{name:'Cancel',exact:true}).click();
  console.log('PASS preferences remain separate across registers, users and reloads');await f.context.close();
 }
} finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
