/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { readColumnCatalog, restoreExportSelection, registerExportQuery, exportPreferenceKey } = require('../lib/register-export.ts');
const catalog = readColumnCatalog({ columns: [{id:'invoiceDate',label:'Date'},{id:'invoiceNo',label:'Voucher No.'},{id:'grandTotal',label:'Gross Total'},{id:'taxAmount',label:'Tax'}], defaultColumns:['invoiceDate','invoiceNo','taxAmount','grandTotal'] });

test('catalog IDs and backend default order are authoritative', () => {
  assert.deepEqual(restoreExportSelection(null,catalog),['invoiceDate','invoiceNo','taxAmount','grandTotal']);
  assert.throws(()=>readColumnCatalog({ columns:[], defaultColumns:[] }));
  assert.throws(()=>readColumnCatalog({ columns:[{id:'bad,field',label:'Bad'}], defaultColumns:['bad,field'] }));
});

test('saved columns retain order, discard obsolete and duplicate IDs, and fall back only if none remain', () => {
  assert.deepEqual(restoreExportSelection(['grandTotal','obsolete','invoiceDate','grandTotal'],catalog),['grandTotal','invoiceDate']);
  assert.deepEqual(restoreExportSelection(['obsolete'],catalog),catalog.defaultColumns);
  assert.deepEqual(restoreExportSelection([],catalog),catalog.defaultColumns);
  assert.notEqual(exportPreferenceKey('user-a','purchase'),exportPreferenceKey('user-b','purchase'));
  assert.notEqual(exportPreferenceKey('user-a','purchase'),exportPreferenceKey('user-a','sale'));
});

test('custom exports support one column, monetary-only columns and selected order while retaining filters across pages', () => {
  const filters={search:'a & b',status:'APPROVED',fromDate:'2025-04-01',toDate:'2025-04-30',branchId:'11111111-1111-4111-8111-111111111111',voucherType:'RCM_PURCHASE',path:'Expenses / Purchase',page:'2',limit:'10',ids:'visible-only'};
  for(const selected of [['invoiceNo'],['grandTotal','taxAmount'],['grandTotal','invoiceDate','invoiceNo']]){
    const query=new URLSearchParams(registerExportQuery(filters,selected,catalog));
    assert.equal(query.get('columns'),selected.join(','));
    for(const key of ['search','status','fromDate','toDate','branchId','voucherType','path']) assert.equal(query.get(key),filters[key]);
    for(const key of ['page','limit','ids']) assert.equal(query.has(key),false);
  }
  assert.throws(()=>registerExportQuery({},[],catalog),/Select at least one column/);
  const all=new URLSearchParams(registerExportQuery({},catalog.defaultColumns,catalog));
  assert.equal(all.has('branchId'),false);
});

test('download transport retains server filename, bytes and numeric XLSX cells and decodes 400 JSON blobs', async () => {
  const {fetchBlob}=require('../lib/download.ts');
  const XLSX=require('xlsx');
  const original=global.fetch;
  try {
    const workbook=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['Gross Total','Tax'],[100,18],['Total',18]]),'Register');
    const bytes=XLSX.write(workbook,{type:'buffer',bookType:'xlsx'});
    global.fetch=async()=>new Response(bytes,{headers:{'Content-Disposition':"attachment; filename*=UTF-8''register%20custom.xlsx"}});
    const result=await fetchBlob('api/purchases/get-all?export=true&columns=grandTotal,taxAmount','fallback.xlsx');
    assert.equal(result.filename,'register custom.xlsx');
    const downloaded=Buffer.from(await result.blob.arrayBuffer());
    assert.deepEqual(downloaded,bytes);
    const rows=XLSX.utils.sheet_to_json(XLSX.read(downloaded).Sheets.Register,{header:1});
    assert.deepEqual(rows[0],['Gross Total','Tax']);
    assert.equal(typeof rows[1][0],'number');
    global.fetch=async()=>new Response(JSON.stringify({success:false,message:'Unknown export column: obsolete'}),{status:400,headers:{'Content-Type':'application/json'}});
    await assert.rejects(fetchBlob('api/sales/get-all?export=true&columns=obsolete','fallback.xlsx'),/Unknown export column: obsolete/);
  } finally {global.fetch=original;}
});
