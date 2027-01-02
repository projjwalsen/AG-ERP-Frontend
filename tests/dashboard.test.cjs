/* eslint-disable @typescript-eslint/no-require-imports */
require('./register-typescript.cjs');
const test=require('node:test');const assert=require('node:assert/strict');
const {dashboardQuery,dashboardDisplayRange,customDashboardRangeError,allowedDashboardBranch,dashboardRangeCaption,dashboardRegisterHref,dashboardRevenueHref,dashboardOutstandingHref,dashboardTransactionDate,dashboardRevenuePoints,DASHBOARD_PERIODS}=require('../lib/dashboard-filters.ts');
const A='11111111-1111-4111-8111-111111111111';const B='22222222-2222-4222-8222-222222222222';
const options={periods:DASHBOARD_PERIODS,branches:[{id:A,name:'Alpha'},{id:B,name:'Beta'}],allowAllBranches:true};
const data={filters:{period:'ALL',branchId:null,startDate:null,endDate:null,timeZone:'Asia/Kolkata'},filterOptions:options,metricScopes:{inventoryValues:'CURRENT'},registerFilters:{status:'APPROVED',dateField:'invoiceDate',branchId:null,fromDate:null,toDate:null},summary:{revenue:10,purchases:20,sales:30,inventoryValues:40,outstanding:{receivable:25,payable:15},users:6},branchMonthlyRevenue:[],stockDistribution:{healthy:1,low:2,critical:3},recentTransactions:[]};

test('all explicit presets serialize IDs only and drop conflicting/stale custom dates',()=>{
 for(const {id}of DASHBOARD_PERIODS.filter(p=>p.id!=='CUSTOM')){
  const q=new URLSearchParams(dashboardQuery({period:id,branchId:A,startDate:'31/04/2025',endDate:'2025-02-29'}));
  assert.equal(q.get('period'),id);assert.equal(q.get('branchId'),A);assert.equal(q.has('startDate'),false);assert.equal(q.has('endDate'),false);
 }
 assert.equal(dashboardQuery({period:'ALL'}),'period=ALL');
 assert.equal(new URLSearchParams(dashboardQuery({startDate:'2024-02-29'})).get('startDate'),'2024-02-29');
});

test('custom dates require both strict calendar values, preserve leap days and reject incomplete/reversed dates',()=>{
 for(const [startDate,endDate]of [['',''],['2025-04-01',''],['2025-04-31','2025-05-01'],['2025-02-29','2025-03-01'],['1900-02-29','1900-03-01'],['29/02/20','2025-05-01'],['2025-05-01','2025-04-30']]){
  assert.ok(customDashboardRangeError(startDate,endDate));assert.throws(()=>dashboardQuery({period:'CUSTOM',startDate,endDate}));
 }
 assert.equal(customDashboardRangeError('2000-02-29','2024-02-29'),'');
 assert.equal(new URLSearchParams(dashboardQuery({period:'CUSTOM',startDate:'2024-02-29',endDate:'2024-02-29'})).get('endDate'),'2024-02-29');
 assert.equal(allowedDashboardBranch('',options.branches,true),true);assert.equal(allowedDashboardBranch('',options.branches,false),false);
 assert.equal(allowedDashboardBranch(B,[options.branches[0]],false),false);
 for(const id of ['all','ALL','null','undefined'])assert.equal(allowedDashboardBranch(id,options.branches,true),false);
});

test('API rejects invalid custom ranges and branch sentinels without fetch, and propagates AbortSignal',async()=>{
 const {dashboardApi}=require('../app/services/dashboard.service.ts');const original=global.fetch;const calls=[];
 global.fetch=async(url,config)=>{calls.push({url,config});return{ok:true,json:async()=>({success:true,data})};};
 try{
  await assert.rejects(dashboardApi.getKPI({period:'CUSTOM',startDate:'2025-04-31',endDate:'2025-05-01'}));
  for(const branchId of ['all','ALL','null','undefined'])await assert.rejects(dashboardApi.getKPI({period:'TODAY',branchId}));
  assert.equal(calls.length,0);const controller=new AbortController();await dashboardApi.getKPI({period:'LAST_3_MONTHS'},controller.signal);assert.strictEqual(calls[0].config.signal,controller.signal);assert.equal(new URL(calls[0].url).searchParams.get('period'),'LAST_3_MONTHS');
  assert.equal(new URL(calls[0].url).searchParams.has('startDate'),false);
 }finally{global.fetch=original;}
});

test('applied captions, card links and IST financial dates use server metadata',()=>{
 assert.equal(dashboardRangeCaption(data.filters),'All history');
 const register={...data.registerFilters,branchId:B,fromDate:'2025-04-01',toDate:'2026-03-31'};
 for(const tab of ['purchase','sales']){
  const url=new URL(dashboardRegisterHref(register,tab),'http://frontend.test');
  assert.equal(url.searchParams.get('status'),'APPROVED');assert.equal(url.searchParams.get('branchId'),B);assert.equal(url.searchParams.get('fromDate'),'2025-04-01');assert.equal(url.searchParams.get('toDate'),'2026-03-31');assert.equal(url.searchParams.get('tab'),tab);
 }
 assert.match(dashboardTransactionDate('2026-03-31T18:29:59.000Z'),/31 Mar 2026/);
 assert.match(dashboardTransactionDate('2026-03-31T18:30:00.000Z'),/01 Apr 2026/);
});

test('revenue drilldown links preserve branch and resolved date bounds for every period',()=>{
 const href=dashboardRevenueHref({period:'ALL',branchId:A,startDate:'2025-04-01',endDate:'2026-12-31',timeZone:'Asia/Kolkata'});
 const url=new URL(href,'http://localhost');
 assert.equal(url.pathname,'/dashboard/revenue');assert.equal(url.searchParams.get('period'),'ALL');
 assert.equal(url.searchParams.get('branchId'),A);assert.equal(url.searchParams.get('fromDate'),'2025-04-01');assert.equal(url.searchParams.get('toDate'),'2026-12-31');
});

test('AR/AP dashboard links preserve the selected branch and resolved period bounds',()=>{
 const filters={period:'LAST_FINANCIAL_YEAR',branchId:A,startDate:'2025-04-01',endDate:'2026-03-31',timeZone:'Asia/Kolkata'};
 for(const type of ['AR','AP']){const url=new URL(dashboardOutstandingHref(filters,type),'http://frontend.test');assert.equal(url.searchParams.get('type'),type);assert.equal(url.searchParams.get('branchId'),A);assert.equal(url.searchParams.get('startDate'),'2025-04-01');assert.equal(url.searchParams.get('endDate'),'2026-03-31');}
 const all=new URL(dashboardOutstandingHref({...filters,period:'ALL',branchId:null,startDate:null,endDate:null},'AP'),'http://frontend.test');assert.equal(all.searchParams.get('period'),'ALL');assert.equal(all.searchParams.has('branchId'),false);assert.equal(all.searchParams.has('startDate'),false);assert.equal(all.searchParams.has('endDate'),false);
});

test('monthly series aggregate and sort backend IST months without client date filtering',()=>{
 const branches=[{branchId:A,monthlyRevenue:[{month:'Jan',year:2026,revenue:10},{month:'Mar',year:2026,revenue:30}]},{branchId:B,monthlyRevenue:[{month:'Feb',year:2026,revenue:20},{month:'Jan',year:2026,revenue:5}]}];
 assert.deepEqual(dashboardRevenuePoints(branches),[{month:'Jan 2026',revenue:15},{month:'Feb 2026',revenue:20},{month:'Mar 2026',revenue:30}]);
 assert.deepEqual(dashboardRevenuePoints(branches,B),[{month:'Jan 2026',revenue:5},{month:'Feb 2026',revenue:20}]);
});

test('dashboard reducer ignores stale sections, retains options on failures, and clears data on reset/logout',()=>{
 const mod=require('../app/store/dashboardSlice.ts');const {default:reducer,fetchDashboardKPI:fetch,resetDashboardState,sectionLoaded,sectionFailed}=mod;
 const loaded=(loadId,section='revenue')=>sectionLoaded({loadId,section,data});
 let state=reducer(undefined,{type:'@@init'});const all={period:'ALL'};
 state=reducer(state,fetch.pending('first',all));assert.strictEqual(state.params,all,'page compares filters by identity');
 state=reducer(state,loaded('first'));state=reducer(state,fetch.fulfilled(undefined,'first',all));assert.equal(state.kpi.summary.revenue,10);assert.equal(state.isLoading,false);
 state=reducer(state,fetch.pending('old',{period:'LAST_MONTH'}));assert.deepEqual(state.kpi,{filters:data.filters},'previous figures kept under new filters');
 state=reducer(state,fetch.pending('new',{period:'TODAY'}));const latest=state;
 assert.strictEqual(reducer(state,loaded('old')),latest);assert.strictEqual(reducer(state,sectionFailed({loadId:'old',section:'sales',message:'old'})),latest);
 assert.strictEqual(reducer(state,fetch.fulfilled(undefined,'old',{})),latest);assert.strictEqual(reducer(state,fetch.rejected(new Error('old'),'old',{},'old')),latest);
 state=reducer(state,fetch.rejected(new Error('offline'),'new',{},'offline'));assert.equal(state.error,'offline');assert.deepEqual(state.filterOptions,options);
 state=reducer(state,fetch.pending('cancel',{}));state=reducer(state,fetch.rejected({name:'AbortError',message:'Aborted'},'cancel',{}));assert.equal(state.error,null);
 state=reducer(state,fetch.pending('late',{}));state=reducer(state,resetDashboardState());state=reducer(state,loaded('late'));assert.equal(state.kpi,null);assert.equal(state.currentRequestId,null);assert.equal(state.filterOptions,null);
 state=reducer(state,fetch.pending('loaded',{}));state=reducer(state,loaded('loaded'));state=reducer(state,{type:'auth/logout/fulfilled'});assert.equal(state.kpi,null);assert.equal(state.filterOptions,null);
});

test('sections appear as each one finishes, fail on their own and retry without reloading the rest',async()=>{
 const {configureStore}=require('@reduxjs/toolkit');
 const {default:dashboard,fetchDashboardKPI,retryDashboardSection}=require('../app/store/dashboardSlice.ts');
 const {DASHBOARD_SECTIONS}=require('../app/types/dashboard.ts');
 const {filters,filterOptions,metricScopes,registerFilters}=data;
 const slice=section=>({filters,metricScopes,registerFilters,...(section==='filterOptions'?{filterOptions}:section in data?{[section]:data[section]}:{summary:{[section]:data.summary[section]}})});
 const original=global.fetch;const waiting=new Map();const requested=[];
 global.fetch=url=>{const section=new URL(url).searchParams.get('section');requested.push(section);return new Promise(resolve=>waiting.set(section,ok=>resolve({ok,status:ok?200:500,json:async()=>ok?{success:true,data:slice(section)}:{message:section+' down'}})));};
 const answer=async(section,ok=true)=>{waiting.get(section)(ok);await new Promise(setImmediate);};
 try{
  const store=configureStore({reducer:{dashboard}});const state=()=>store.getState().dashboard;
  const load=store.dispatch(fetchDashboardKPI({period:'ALL'}));
  assert.deepEqual(requested,[...DASHBOARD_SECTIONS],'all sections start together');
  await answer('sales');assert.deepEqual(state().kpi.summary,{sales:30});assert.equal(state().isLoading,true);
  await answer('revenue');assert.deepEqual(state().kpi.summary,{sales:30,revenue:10});
  await answer('outstanding',false);assert.equal(state().sectionErrors.outstanding,'outstanding down');
  for(const section of DASHBOARD_SECTIONS.filter(s=>!['sales','revenue','outstanding'].includes(s)))await answer(section);
  await load;assert.equal(state().isLoading,false);assert.equal(state().error,null,'one failure must not fail the page');
  assert.equal(state().kpi.summary.outstanding,undefined);assert.deepEqual(state().kpi.stockDistribution,data.stockDistribution);assert.deepEqual(state().filterOptions,options);
  requested.length=0;const retry=store.dispatch(retryDashboardSection('outstanding'));assert.deepEqual(requested,['outstanding']);assert.deepEqual(state().sectionErrors,{});
  await answer('outstanding');await retry;assert.deepEqual(state().kpi.summary,data.summary);
  const failing=store.dispatch(fetchDashboardKPI({period:'TODAY'}));for(const section of DASHBOARD_SECTIONS)await answer(section,false);
  await failing;assert.equal(state().error,'filterOptions down','total failure reports one page error');
 }finally{global.fetch=original;}
});


test('preset date fields use resolved bounds, while All leaves date inputs empty for all history',()=>{
 assert.deepEqual(dashboardDisplayRange('ALL',undefined),{startDate:'',endDate:''});
 assert.deepEqual(dashboardDisplayRange('ALL',{...data.filters,period:'ALL',startDate:null,endDate:null}),{startDate:'',endDate:''});
 const resolved={...data.filters,period:'LAST_FINANCIAL_YEAR',startDate:'2025-04-01',endDate:'2026-03-31'};
 assert.deepEqual(dashboardDisplayRange('LAST_FINANCIAL_YEAR',resolved),{startDate:'2025-04-01',endDate:'2026-03-31'});
 const rolling={...data.filters,period:'LAST_3_MONTHS',startDate:'2026-09-30',endDate:'2026-12-31'};
 assert.deepEqual(dashboardDisplayRange('LAST_3_MONTHS',rolling),{startDate:'2026-09-30',endDate:'2026-12-31'});
 assert.deepEqual(dashboardDisplayRange('LAST_MONTH',resolved),{startDate:'',endDate:''});
 assert.deepEqual(dashboardDisplayRange('CUSTOM',resolved),{startDate:'',endDate:''});
 const all=new URLSearchParams(dashboardQuery({period:'ALL',...dashboardDisplayRange('ALL',undefined,new Date('2026-12-31T06:00:00Z'))}));
 assert.equal(all.has('startDate'),false);assert.equal(all.has('endDate'),false);
});

test('compact date entry inserts separators without accepting impossible, incomplete or extra-digit dates',()=>{
 const {formatDateEntry,parseDateText}=require('../lib/form-validation.ts');
 for(const [raw,formatted]of [['01052025','01/05/2025'],['010','01/0'],['01/052','01/05/2'],['01/','01/'],['01/05/2025','01/05/2025'],['','']])assert.equal(formatDateEntry(raw),formatted);
 assert.equal(parseDateText(formatDateEntry('01052025')),'2025-05-01');
 for(const raw of ['31042025','29021900','0105202','010520255'])assert.equal(parseDateText(formatDateEntry(raw)),null);
 assert.equal(parseDateText(formatDateEntry('29022000')),'2000-02-29');
});
