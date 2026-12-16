'use strict';
const assert=require('node:assert/strict'),http=require('node:http');
let db={customerConversations:[{id:'alice',customer:'Alice',branchId:'A',conversationMessages:[{channel:'sms',text:'PRIVATE SMS'}]},{id:'bob',customer:'Bob',branchId:'B',conversationMessages:[]}],prospects:[]};
const checkoutRequests = [];
let liveDepositsEnabled = true;
let stripeSessionOverrides = {};
async function stripeFormRequest(path, fields, options) {
 checkoutRequests.push({ path, fields, options });
 return {
  url: 'https://checkout.stripe.com/c/pay/cs_live_mock', livemode: true, status: 'open',
  currency: 'usd', amount_total: fields['line_items[0][price_data][unit_amount]'],
  expires_at: Math.floor(Date.now()/1000)+86400, ...stripeSessionOverrides,
 };
}
const retail=require('../lib/retail')({readDb:()=>structuredClone(db),writeDb:x=>db=structuredClone(x),send:(res,n,data)=>{res.writeHead(n,{'Content-Type':'application/json'});res.end(JSON.stringify(data))},currentUser:req=>req.headers.authorization==='Bearer test-owner'?{name:'Test owner',role:'owner'}:req.headers.authorization==='Bearer test-branch'?{name:'Branch A',role:'branch'}:null,canAccess:()=>true,canAccessCollectionBranch:(d,u,c,b)=>u.role==='owner'||b==='A',publicBaseUrl:req=>'http://'+req.headers.host,notify:()=>{},stripeFormRequest,liveDepositsEnabled:()=>liveDepositsEnabled});
const server=http.createServer((req,res)=>retail.handle(req,res,new URL(req.url,'http://local')).catch(e=>{res.writeHead(500);res.end(JSON.stringify({error:e.message}))}));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const call=async(route,body,headers={})=>{const r=await fetch(base+'/api/retail/'+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}};
const staff={Authorization:'Bearer test-owner'},scope={collection:'customerConversations',customerId:'alice'};
assert.equal((await call('staff/link',scope)).status,401);
assert.equal((await call('staff/link',{...scope,customerId:'bob'},{Authorization:'Bearer test-branch'})).status,404);
const deposit = { ...scope, amount:'237.45', name:'Alice', description:'Printed TPU film', requestKey:'deposit-test-aaaaaa' };
assert.equal((await call('staff/deposit-link',deposit)).status,401);
assert.equal((await call('staff/deposit-link',{...deposit,customerId:'bob'},{Authorization:'Bearer test-branch'})).status,404);
for (const invalid of [{amount:'0'},{amount:'237.459'},{amount:237.45},{name:'',description:''}]) {
 assert.equal((await call('staff/deposit-link',{...deposit,...invalid},staff)).status,400);
}
assert.equal(checkoutRequests.length,0);
const beforeDeposit = structuredClone(db);
const depositLink = await call('staff/deposit-link',deposit,staff);
assert.equal(depositLink.status,200);
assert.equal(depositLink.data.amountCents,23745);
assert.equal(depositLink.data.url,'https://checkout.stripe.com/c/pay/cs_live_mock');
assert(Date.parse(depositLink.data.expiresAt)>Date.now());
const { path, fields, options } = checkoutRequests[0];
assert.equal(path,'checkout/sessions');
assert.equal(fields['line_items[0][price_data][currency]'],'usd');
assert.equal(fields['line_items[0][price_data][product_data][name]'],'Deposit · Printed TPU film');
assert.equal(fields['line_items[0][price_data][product_data][description]'],'For Alice');
assert.equal(fields['payment_intent_data[metadata][flow]'],'retail_custom_deposit');
assert.equal((await call('staff/deposit-link',deposit,staff)).status,200);
assert.equal(checkoutRequests[1].options.idempotencyKey,options.idempotencyKey);
assert.deepEqual(db,beforeDeposit);
stripeSessionOverrides = { amount_total:1 };
assert.equal((await call('staff/deposit-link',deposit,staff)).status,502);
liveDepositsEnabled = false;
assert.equal((await call('staff/deposit-link',deposit,staff)).status,503);
const linked=await call('staff/link',scope,staff);assert.equal(linked.status,200);const token=linked.data.url.split('/').pop();assert(!JSON.stringify(db).includes(token));
assert.equal((await call('redeem',{token:'invalid'})).status,403);
const redeemed=await call('redeem',{token});assert.equal(redeemed.status,200);const alice={Cookie:redeemed.cookie};assert(!JSON.stringify(await call('session',undefined,alice)).includes('PRIVATE SMS'));
const guest=await call('session');const other={Cookie:guest.cookie};assert.notEqual((await call('session',undefined,alice)).data.id,guest.data.id);
assert.equal((await call('messages',{text:'Hi QUAD',requestKey:'one'},alice)).status,200);
assert.equal((await call('messages',{text:'Hi QUAD',requestKey:'one'},alice)).status,200);
assert.equal((await call('messages',{text:'Changed',requestKey:'one'},alice)).status,409);
assert.equal((await call('session',undefined,alice)).data.messages.length,1);
assert.equal((await call('session',undefined,other)).data.messages.length,0);
assert.equal((await call('staff/reply',{...scope,text:'Hello Alice',requestKey:'reply'},staff)).status,200);
assert.equal((await call('session',undefined,alice)).data.messages[1].role,'staff');
assert.equal((await call('messages',{text:'X',requestKey:'csrf'},{...alice,Origin:'https://evil.invalid'})).status,403);
let q={name:'Test Alice',contact:'2025550100',vehicle:'Synthetic Car',year:'2025',product:'ppf',finish:'亮面',parts:['front','hood','fenders'],deposit:100,requestKey:'q1'};
const booking=await call('quotes',q,alice);assert.equal(booking.status,200);assert.equal((await call('quotes',q,alice)).data.id,booking.data.id);assert.equal((await call('quotes',{...q,deposit:200},alice)).status,409);
assert.equal((await call('quotes',{...q,requestKey:'bad',parts:['fake']},alice)).status,400);
assert.equal((await call('checkout',{quoteId:booking.data.id},other)).status,404);
const checkout=await call('checkout',{quoteId:booking.data.id,locale:'ja'},alice);assert.equal(checkout.status,200);assert.equal(new URL(checkout.data.url).hostname,'buy.stripe.com');assert.equal(new URL(checkout.data.url).searchParams.get('client_reference_id'),booking.data.id);
let snapshot=(await call('session',undefined,alice)).data;assert.equal(snapshot.quotes[0].estimate,1950);assert.equal(snapshot.quotes[0].paymentStatus,'awaiting_payment');
const depositOnly=await call('quotes',{express:true,product:'deposit',deposit:200,requestKey:'deposit-only'},alice);assert.equal(depositOnly.status,200);assert.equal((await call('checkout',{quoteId:depositOnly.data.id},alice)).status,200);assert.equal((await call('checkout',{quoteId:depositOnly.data.id},other)).status,404);assert.equal((await call('quotes',{express:true,product:'deposit',deposit:1,requestKey:'bad-deposit'},alice)).status,400);
const express={...q,name:'',contact:'',vehicle:'',year:'',express:true,requestKey:'express'};
const quick=await call('quotes',express,alice);assert.equal(quick.status,200);
assert.equal((await call('quotes',express,alice)).data.id,quick.data.id,'Express retry stays idempotent');
assert.equal((await call('quotes',{...express,express:false,requestKey:'required'},alice)).status,400);
assert.equal((await call('quotes',{...express,deposit:1,requestKey:'amount'},alice)).status,400);
assert.equal((await call('quotes',{...express,parts:['fake'],requestKey:'parts'},alice)).status,400);
const quickState=(await call('session',undefined,alice)).data;
assert.equal(quickState.profile.name,'Test Alice','Express does not clear existing contact');
assert.equal(quickState.quotes.at(-1).status,'details_pending');
assert.equal(quickState.quotes.at(-1).paymentStatus,'awaiting_payment');
const quickCheckout=await call('checkout',{quoteId:quick.data.id,locale:'en'},alice);
assert.equal(new URL(quickCheckout.data.url).searchParams.get('client_reference_id'),quick.data.id);
assert.equal((await call('checkout',{quoteId:quick.data.id},other)).status,404);
for(const [series,models,total] of [['basic',['P20','P10'],350],['nano',['NA70','NA28','NA15','NA10'],650],['premium',['SP70','SP50','SP20','SP10'],850]]){
 for(const model of models){const result=await call('quotes',{...q,product:'tint',parts:[],finish:'',requestKey:series+model,tint:{series,model,areas:['前挡','后挡','左前门','右前门','左后门','右后门']}},alice);assert.equal(result.status,200);assert.equal((await call('session',undefined,alice)).data.quotes.at(-1).estimate,total)}
}
assert.equal((await call('quotes',{...q,product:'tint',requestKey:'bad-tint',tint:{series:'premium',model:'fake',areas:['前挡']}},alice)).status,400);
assert.equal(db.customerConversations.length,2);assert.equal(db.customerConversations[0].customer,'Alice');
const additional=await call('staff/link',{...scope,retainExisting:true},staff);
const additionalToken=additional.data.url.split('/').pop();
assert.equal((await call('redeem',{token})).status,200,'Previously sent link survives new link creation');
assert.equal((await call('redeem',{token:additionalToken})).status,200);
assert.equal((await call('session',undefined,alice)).data.linked,true,'Existing devices stay linked');
await call('staff/revoke',scope,staff);assert.equal((await call('messages',{text:'blocked',requestKey:'blocked'},alice)).status,401);assert.equal((await call('redeem',{token})).status,403);assert.equal((await call('redeem',{token:additionalToken})).status,403);
const newLink=await call('staff/link',scope,staff);db.retailSessions[0].inviteExpiresAt='2000-01-01';assert.equal((await call('redeem',{token:newLink.data.url.split('/').pop()})).status,403);
assert.equal((await call('messages',{text:'Guest question',requestKey:'guest'},other)).status,200);assert.equal(db.customerConversations.length,3);assert.equal(db.customerConversations[0].source,'Retail web');
console.log('PASS: guest isolation, staff/branch permissions, link hashing/expiry/revocation, SMS privacy, two-way chat, CSRF, retries, PPF & all 10 tint models, quote ownership, Stripe reference, unpaid status.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
