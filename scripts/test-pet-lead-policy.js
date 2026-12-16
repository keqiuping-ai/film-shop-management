'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { config, candidate, phoneNumber, serviceReady, screen, BODY } = require('../lib/pet-orders/lead-sms');
const now = Date.now(), iso = time => new Date(time).toISOString();
const settings = config({
  PET_LEAD_SMS_PAGE_ID:'770000001', PET_LEAD_SMS_FORM_ID:'770000002',
  PET_LEAD_SMS_CHECKBOX_KEY:'optional_1', PET_LEAD_SMS_ENABLED:'true', PET_LEAD_SMS_START_AT: iso(now-60000)
});
const change = {page_id:settings.page, entryPage:settings.page, form_id:settings.form, leadgen_id:'770000003', ad_id:'770000004'};
const checked = {checkbox_key:settings.key, is_checked:'1'};
const phone = {name:'phone_number', values:['(415) 555-0101']};
const lead = { id:change.leadgen_id, ad_id:change.ad_id, created_time:iso(now), form_id:settings.form,
  custom_disclaimer_responses:[checked], field_data:[phone] };
const match = (override, event={}) => candidate(settings, {...lead,...override}, {...change,...event}, now);

test('Only the selected paid form with its exact affirmative optional checkbox can start an SMS', () => {
  assert.equal(match({}).to, '+14155550101');
  assert.equal(config({}).enabled,false);
  assert.equal(config({PET_LEAD_SMS_ENABLED:'true'}).enabled,false);
  assert.equal(candidate({...settings,enabled:false},lead,change),null);
  for (const key of ['form_id','page_id','leadgen_id','entryPage','ad_id']) assert.equal(match({}, {[key]:'880000008'}),null);
  for (const details of [{created_time:iso(now-70000)}, {created_time:iso(now+86400000)}, {created_time:''},
    {is_test:true},{is_organic:true},{id:''},{ad_id:''},{form_id:'88888888'},
    {field_data:[phone, phone]}, {field_data:[phone,{name:'email',values:['a@example.invalid']}]},
    {field_data:[{name:'phone_consent',values:phone.values}]}, {custom_disclaimer_responses:[checked,checked]}]) assert.equal(match(details),null);
  for (const is_checked of [0,'0','',false,'false','yes','on',null]) assert.equal(match({custom_disclaimer_responses:[{...checked,is_checked}]}),null);
  for (const value of ['+1 416 555 0101', '+44 20 7946 0001', '123', '+14155550101 x4321', '01114155550101']) assert.equal(phoneNumber(value),'');
  assert(BODY.length<=160 && /^[\x20-\x7e\n]+$/.test(BODY));
});

test('Native Meta chat, opt-outs, older manual links, and changed numbers suppress automatic sends', () => {
  const ref = {page:settings.page,lead:lead.id,record:'one',recipient:'+14155550101'};
  const item = {id:ref.record,phone:ref.recipient,customer:'Sample Name',externalId:'meta-leadgen:'+lead.id,externalBusinessId:settings.page};
  const check = (overrides,other=[]) => screen({customerConversations:[{...item,...overrides}],prospects:other},ref,x=>x);
  assert.equal(check({}).to,ref.recipient);
  assert.equal(check({phone:'+14155550102'}).reason,'phone-changed');
  assert.equal(check({metaPsid:'1234'}).reason,'messaging');
  assert.equal(check({}, [{customer:'sample name',externalId:'meta-messenger:1234'}]).reason,'messaging');
  assert.equal(check({}, [{phone:'4155550101',conversationMessages:[{speaker:'shop',text:BODY}]}]).reason,'prior-link');
  assert.equal(check({conversationMessages:[{direction:'inbound',text:'Please stop'}]}).reason,'opt-out');
  assert.equal(check({marketingOptOutAt:iso(now)}).reason,'opt-out');
});

test('Require matching verified link-enabled service even if SMS switch was enabled in error', async t => {
  const cfg = {apiBaseUrl:'https://api.twilio.com',messagingServiceSid:'MG'+'0'.repeat(32),authToken:'test',webhookBaseUrl:'https://example.invalid'};
  let entry = {messaging_service_sid:cfg.messagingServiceSid,has_embedded_links:true,campaign_status:'VERIFIED'};
  t.mock.method(global,'fetch',async () => ({ok:true,json:async()=>({compliance:[entry]})}));
  assert.equal(await serviceReady(cfg,false),true);
  entry.has_embedded_links=false;
  assert.equal(await serviceReady(cfg,false),false);
  entry.has_embedded_links=true;
  entry.campaign_status='FAILED';
  assert.equal(await serviceReady(cfg,false),false);
});
