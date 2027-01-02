/* eslint-disable @typescript-eslint/no-require-imports */
const {chromium,assert,base,pause,eventually,fixture}=require('./browser-fixtures.cjs');
async function paste(input,text){
 await input.fill('');await input.focus();
 await input.evaluate((node,text)=>{const data=new DataTransfer();data.setData('text/plain',text);node.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}));document.execCommand('insertText',false,text);},text);
}
async function checkDensity(page,input,button){
 await input.fill('');await input.pressSequentially('-0.85');
 assert.equal(await input.inputValue(),'-0.85');assert.equal(await button.isDisabled(),true);
 await paste(input,'0');assert.equal(await input.inputValue(),'0');assert.equal(await button.isDisabled(),true);
 for(const invalid of ['NaN','Infinity','-Infinity','0.12345']){await input.fill(invalid);assert.equal(await button.isDisabled(),true);}
 await paste(input,'0.8765');assert.equal(await input.inputValue(),'0.8765');assert.equal(await button.isDisabled(),false);
 await input.fill('');assert.equal(await button.isDisabled(),false);
}
async function selectBranch(page){await page.locator('#product-branches').click();await page.getByText('Branch Alpha',{exact:true}).last().click();}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const f=await fixture(browser);const {page,requests,settings}=f;
 await page.goto(base+'/inventory/new');
 assert.equal(await page.locator('input[data-density]').inputValue(),'1');assert.equal(await page.locator('#applicableGST').inputValue(),'18');
 await selectBranch(page);await page.locator('#name').fill('Created Oil');await page.locator('#sellPricePerUnit').fill('100');
 await page.getByRole('button',{name:'Create Product',exact:true}).click();await page.getByRole('button',{name:'Yes, Create',exact:true}).click();
 await eventually(()=>requests.some(r=>r.path==='/api/products/create'),'default product not submitted');
 let payload=JSON.parse(requests.findLast(r=>r.path==='/api/products/create').body);assert.equal(payload.density,1);assert.equal(payload.applicableGST,18);
 await page.goto(base+'/inventory/new');await selectBranch(page);await page.locator('#name').fill('Created Oil without overrides');await page.locator('#sellPricePerUnit').fill('100');
 await checkDensity(page,page.locator('input[data-density]'),page.getByRole('button',{name:'Create Product',exact:true}));await page.locator('#applicableGST').fill('');
 await page.getByRole('button',{name:'Create Product',exact:true}).click();await page.getByRole('button',{name:'Yes, Create',exact:true}).click();
 await eventually(()=>requests.filter(r=>r.path==='/api/products/create').length===2,'cleared product fields not submitted');
 payload=JSON.parse(requests.findLast(r=>r.path==='/api/products/create').body);assert.equal(payload.density,undefined);assert.equal(payload.applicableGST,undefined);
 await page.goto(base+'/inventory/new');await selectBranch(page);await page.locator('#name').fill('Created Oil');await page.locator('#sellPricePerUnit').fill('100');await page.locator('input[data-density]').fill('0.8765');
 settings.productError=1;await page.getByRole('button',{name:'Create Product',exact:true}).click();await page.getByRole('button',{name:'Yes, Create',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Backend density validation failed'}).first().waitFor();
 assert.equal(await page.locator('input[data-density]').inputValue(),'0.8765');
 assert.equal(JSON.parse(requests.findLast(r=>r.path==='/api/products/create').body).density,0.8765);
 await page.goto(base+'/inventory/product-1/edit');await page.locator('input[data-density]').waitFor();
 await checkDensity(page,page.locator('input[data-density]'),page.getByRole('button',{name:'Save Changes',exact:true}));
 await page.getByRole('button',{name:'Save Changes',exact:true}).click();await eventually(()=>requests.some(r=>r.path==='/api/products/update/product-1'),'edit not submitted');
 assert.equal(JSON.parse(requests.findLast(r=>r.path==='/api/products/update/product-1').body).density,undefined);
 console.log('PASS product create defaults, cleared density/GST omission, create/edit density precision, numeric payload and inline HTTP 400');
 for(const [path,id]of [['/purchase-sales/new','lrDate'],['/purchase-sales/new-sale','billOfEntryDate']]){
  await page.goto(base+path);const input=page.locator('#'+id);await input.waitFor();
  await input.fill('');await input.pressSequentially('31/04/2025');await input.blur();assert.equal(await input.inputValue(),'31/04/2025');assert.equal(await input.evaluate(n=>n.validity.valid),false);
  await paste(input,'29/02/1900');await input.blur();assert.equal(await input.inputValue(),'29/02/1900');assert.equal(await input.evaluate(n=>n.validity.valid),false);
  await input.fill('29/02/2000');assert.equal(await input.inputValue(),'29/02/2000');assert.equal(await input.getAttribute('data-date-value'),'2000-02-29');assert.equal(await input.evaluate(n=>n.validity.valid),true);
  await input.fill('29/02/20');await input.blur();assert.equal(await input.evaluate(n=>n.validity.valid),false);
  console.log('PASS nested transport manual date typing/paste/leap/incomplete: '+path);
 }

 await page.goto(base+'/purchase-order');await eventually(()=>page.getByRole('combobox',{name:'Branch filter'}).isEnabled(),'branch not ready');
 const rangeInputs=page.locator('input[data-calendar-date]');await rangeInputs.nth(0).fill('01/04/2025');await rangeInputs.nth(1).fill('30/04/2025');
 await page.keyboard.press('F2');const rangeDialog=page.getByRole('dialog',{name:'Date range',exact:true});await rangeDialog.waitFor();
 assert.equal(await rangeDialog.locator('input[data-calendar-date]').nth(0).inputValue(),'01/04/2025');
 const beforeRange=requests.filter(r=>r.path==='/api/purchase-orders/list').length;
 await rangeDialog.locator('input[data-calendar-date]').nth(0).fill('31/04/2025');await rangeDialog.getByRole('button',{name:'Apply',exact:true}).click();await pause(100);
 assert.equal(requests.filter(r=>r.path==='/api/purchase-orders/list').length,beforeRange);
 await rangeDialog.locator('input[data-calendar-date]').nth(0).fill('29/02/2024');await rangeDialog.getByRole('button',{name:'Apply',exact:true}).click();
 await eventually(()=>requests.findLast(r=>r.path==='/api/purchase-orders/list')?.query.fromDate==='2024-02-29','F2 did not apply strict date values');
 console.log('PASS F2 date-range shortcut preserves strict manual validation and calendar dates');
 await page.goto(base+'/manufacturing/manufactures/new');
 await page.getByRole('button',{name:'Select product',exact:true}).waitFor();
 // The form preselects the user's own branch.
 assert.equal(await page.getByRole('button',{name:'Select Branch',exact:true}).count(),0);
 await page.getByRole('button',{name:'Select product',exact:true}).click();await page.getByText('Test Oil',{exact:true}).click();
 await page.getByRole('button',{name:'Select manufactured / both product',exact:true}).click();await page.getByText('Blend Output',{exact:true}).click();
 const qty=page.locator('input[type="number"][placeholder="0"]').first();await qty.fill('2');
 await eventually(()=>requests.some(r=>r.path==='/api/manufacturing/preview'),'blending preview missing');
 const density=page.locator('input[data-density]');await density.fill('-0.8');await pause(500);
 const previews=requests.filter(r=>r.path==='/api/manufacturing/preview').length;
 await density.fill('0');await pause(500);assert.equal(requests.filter(r=>r.path==='/api/manufacturing/preview').length,previews,'invalid density preview requested');
 await density.fill('0.8765');await eventually(()=>JSON.parse(requests.findLast(r=>r.path==='/api/manufacturing/preview').body).items[0].density===0.8765,'valid preview missing');
 await density.fill('');await eventually(()=>JSON.parse(requests.findLast(r=>r.path==='/api/manufacturing/preview').body).items[0].density===undefined,'blank override not omitted');
 console.log('PASS blending preview blocks invalid density and preserves decimal/blank override payloads');
 await page.goto(base+'/manufacturing/distillations');await page.getByTitle('Approve',{exact:true}).click();
 await checkDensity(page,page.locator('input[data-density]'),page.getByRole('button',{name:'Approve',exact:true}).last());
 console.log('PASS distillation output density validation blocks approval');
 assert.deepEqual(f.errors,[]);await f.context.close();
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
