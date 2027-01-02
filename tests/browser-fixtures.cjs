/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const assert = require('node:assert/strict');
const XLSX = require('xlsx');
const base = process.env.FRONTEND_TEST_URL || 'http://localhost:3000';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const branches = [{ id: A, name: 'Branch Alpha', code: 'ALP', gstin: '', stateCode: '27' }, { id: B, name: 'Branch Beta', code: 'BET', gstin: '', stateCode: '27' }];
const pages = [
  ['/purchase-sales','/api/purchases/get-all'],
  ['/purchase-sales?tab=sales','/api/sales/get-all'],
  ['/debit-credit-notes','/api/debit-credit-notes'],
  ['/debit-credit-notes?tab=credit','/api/debit-credit-notes'],
  ['/purchase-order','/api/purchase-orders/list'],
  ['/sales-order','/api/sales-orders/list'],
  ['/journal','/api/journal/all'],
  ['/transactions','/api/transactions/all'],
];
const pause = ms => new Promise(r => setTimeout(r, ms));
async function eventually(check, message, timeout = 15000) {
  const start = Date.now();
  while(Date.now()-start < timeout) { if(await check()) return; await pause(100); }
  throw new Error(message);
}
async function fixture(browser, access = 'ALL', denied = false) {
 const settings={userId:'test-user',catalogFailures:0,exportFailures:0,networkFailures:0,zeroRows:false,exportDelay:0,productError:0};
 const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
 const requests = []; const errors = [];
 const user = { id: settings.userId, name: 'Test User', email: 'test@example.test', branchAccessType: access, branchId: A };
 const permissions = ['PURCHASE','SALE','TRANSACTION','BRANCH','JOURNAL','PRODUCT','DASHBOARD','INVENTORY','AGENCY','BLENDING','DISTILLATION','PURCHASE_ORDER','SALES_ORDER','DRCR_NOTE','ADVANCE'].flatMap(module => ['VIEW','WRITE','APPROVE'].map(action => ({ id: `${module}:${action}`, module, action, key: `${module}:${action}`, isActive: true })));
 await context.route('**/api/**', async route => {
  const req = route.request(); const url = new URL(req.url()); const p = url.pathname.replace(/\/$/,'');
  requests.push({ path: p, query: Object.fromEntries(url.searchParams), method: req.method(), body: req.postData() });
  const ok = data => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: 'OK', data }) });
  if (p === '/api/auth/profile') return ok({ profile: {...user,id:settings.userId} });
  if (p.includes('/api/rbac/users/')) return ok({ result: { ...user, permissions, roles: [] } });
  if (p === '/api/branches/selection') return denied ? route.fulfill({ status:403, contentType:'application/json',body:JSON.stringify({success:false,message:'BRANCH:VIEW permission required'}) }) : ok(branches);

  const columns = [{id:'invoiceDate',label:'Date'},{id:'invoiceNo',label:'Voucher No.'},{id:p.includes('purchases')?'supplier':'buyer',label:p.includes('purchases')?'Supplier':'Buyer'},{id:'grandTotal',label:'Gross Total'},{id:'taxAmount',label:'Tax'},{id:'backendExtra',label:'Extra Backend Column'}];
  if (/\/api\/(purchases|sales)\/export-columns$/.test(p)) {
    if(settings.catalogFailures-->0) return route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({success:false,message:'Catalog permission denied'})});
    return ok({columns,defaultColumns:columns.map(c=>c.id)});
  }
  if (url.searchParams.get('export') === 'true') {
    if(settings.exportDelay) await pause(settings.exportDelay);
    if(settings.networkFailures-->0) return route.abort('failed');
    if(settings.exportFailures-->0) return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({success:false,message:'Unknown export column from backend'})});
    const ids=url.searchParams.get('columns')?.split(',')||columns.map(c=>c.id);
    const rows=[ids.map(id=>columns.find(c=>c.id===id)?.label||id)];
    const count=settings.zeroRows?0:url.searchParams.has('branchId')?7:25;
    for(let i=0;i<count;i++) rows.push(ids.map(id=>id==='grandTotal'?100+i:id==='taxAmount'?18:id==='invoiceDate'?'2025-04-30':id==='invoiceNo'?'INV-'+i:'Value '+i));
    if(count) rows.push(ids.map(id=>id==='grandTotal'?Array.from({length:count},(_,i)=>100+i).reduce((a,b)=>a+b,0):id==='taxAmount'?18*count:'Total'));
    const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet(rows),'Register');
    return route.fulfill({ status:200,contentType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',headers:{'Access-Control-Expose-Headers':'Content-Disposition','Content-Disposition':"attachment; filename*=UTF-8''backend%20custom.xlsx"},body:XLSX.write(workbook,{type:'buffer',bookType:'xlsx'}) });
  }

  if (pages.some(([,endpoint]) => endpoint === p)) {
    const branch = url.searchParams.get('branchId'); const label = branch===A?'ALPHA':branch===B?'BETA':'ALL';
    const count = branch===A?11:branch===B?7:25;
    const page = Number(url.searchParams.get('page')||1);
    const limit = Number(url.searchParams.get('limit')||10);
    if(branch===A) await pause(450);
    const row = { id:`${label}-${page}`, invoiceNo:`${label}-${page}`, poNo:`${label}-${page}`, soNo:`${label}-${page}`, noteNo:`${label}-${page}`, journalDate:'2025-04-30T00:00:00Z', noteDate:'2025-04-30', invoiceDate:'2025-04-30T00:00:00Z', poDate:'2025-04-30', soDate:'2025-04-30', status:'PENDING', type: url.searchParams.get('type')||'DEBIT_NOTE', sourceType:'PURCHASE', items:[], agency:{id:'agency',name:`${label} Agency`}, branch:{id:branch||A,name:`${label} Branch`}, journalHead:{ name:`${label} Head`, groupType:'EXPENSE' }, amount:100, totalAmount:100, subtotalAmount:100, totalGSTAmount:0, grandTotal:100, paymentMode:'ONLINE', paymentThrough:'NEFT', direction:url.searchParams.get('direction')||'INWARD', transactionNo:`${label}-${page}`, settlementType:'LUMPSUM', createdAt:'2025-04-30T00:00:00Z', suspenseAccount:false, remarks:label };
    const meta = { page, limit, total:count, totalPages:Math.ceil(count/limit) };
    const invoiceCount=settings.zeroRows?0:count;
    const summary={totalInvoices:invoiceCount,subtotalAmount:invoiceCount*100,gstAmount:invoiceCount*18,grandTotal:invoiceCount*118,cgstAmount:invoiceCount*9,sgstAmount:invoiceCount*9,igstAmount:0,roundOffAmount:0,tdsAmount:0,tcsAmount:0,adjustmentAmount:0};
    if(p==='/api/journal/all') Object.assign(summary,{totalJournals:invoiceCount,totalAmount:invoiceCount*100,totalDebitAmount:invoiceCount*60,totalCreditAmount:invoiceCount*40,amountIncludingGST:invoiceCount*118});
    return ok({ data:settings.zeroRows?[]:[row], purchases:settings.zeroRows?[]:[row], sales:settings.zeroRows?[]:[row], notes:settings.zeroRows?[]:[row], summary, meta: settings.zeroRows?{...meta,total:0,totalPages:1}:meta, pagination:meta });
  }

  if (/kpis$/.test(p)) {
    const total={count:0,amount:0};
    if (/products|agencies\/kpis/.test(p)) return ok({ total:0, active:0, stockKG:0, stockValue:0, inStock:0, lowStock:0, outOfStock:0, missingTax:0, missingHsn:0, missingGst:0, vendors:0, clients:0, both:0, missingGstin:0 });
    return ok({ approved:total, pending:total, rejected:total, thisMonth:total, suspense:total, advance:total, total:total, toBill:total, billed:total, debtors:total, creditors:total, taxable:0, cgst:0, sgst:0, igst:0, cash:0, bank:0, advanceUnadjusted:0, active:0, stockKG:0, stockValue:0, inStock:0, lowStock:0, outOfStock:0, missingTax:0, missingHsn:0, missingGst:0, vendors:0, clients:0, both:0, missingGstin:0 });
  }
  const product={id:'product-1',name:'Test Oil',category:'ALL',baseUnit:'KG',operationalUnit:'KG',density:0.85,sellPricePerUnit:100,productType:'PURCHASED',usageType:'NORMAL',isActive:true};
  const output={...product,id:'output-1',name:'Blend Output',productType:'MANUFACTURED'};
  if(p==='/api/products/create'||p.startsWith('/api/products/update/')) {
    if(settings.productError-->0)return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({success:false,message:'Backend density validation failed'})});
    return ok({product});
  }
  if(p==='/api/products/all-list'||p==='/api/products/active-list')return ok({products:[product,output],meta:{page:1,limit:10,total:2,totalPages:1}});
  if(p.includes('/api/products/'))return ok({product});
  if(p==='/api/inventory/batches')return ok([{id:'batch-1',batchNo:'B001',purchasePrice:100,availableQtyKG:1000,availableQtyLTR:1176,isActive:true,createdAt:'2025-04-30T00:00:00Z',product}]);
  if(p==='/api/manufacturing/preview')return ok({outputDensity:0.85,outputQuantity:2,rmCost:200,totalCost:200,unitCost:100,shortages:[],inventoryCheck:[]});
  if(p==='/api/manufacturing/manufactures')return ok({manufactures:[]});
  if(p==='/api/manufacturing/distillations')return ok({distillations:[{id:'dist-1',branchId:A,branch:branches[0],outputProductName:'Distilled Oil',status:'AWAITING_APPROVAL',outputUnit:'KG',outputDensity:0.85,inputs:[],startedAt:'2025-04-30T00:00:00Z',endsAt:'2025-04-30T01:00:00Z'}]});

  if (p.includes('/api/agencies')) return ok({ agencies: [] });
  if (p.includes('/api/journal/heads')) return ok({ journalHeads: [] });
  return ok({ data:[], meta:{total:0,page:1,limit:10,totalPages:1} });
 });
 const page = await context.newPage();
 page.on('pageerror', e => { if (!e.message.startsWith('Hydration failed')) errors.push(e.message); });
 return { context, page, requests, errors, settings };
}

module.exports={chromium,assert,base,A,B,branches,pages,pause,eventually,fixture};

