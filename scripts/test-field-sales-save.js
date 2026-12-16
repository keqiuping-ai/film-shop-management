const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const src = require('node:fs').readFileSync(require.resolve('../public/app.js'), 'utf8');
function extract(name) {
  const start = src.search(new RegExp('^(async )?function ' + name + '[(]', 'm'));
  assert.notEqual(start, -1);
  return src.slice(start, src.indexOf('\n}', start) + 2);
}

test('modal locks while field sales create/edit still sends a single request', async () => {
  const button = {dataset:{}};
  const fields = {BusinessName:'Test', Address:'Las Vegas', Tier:'key', CustomerType:'建筑膜客户',
    NextAction:'Check email', NextVisit:'2026-12-18T10:00'};
  const calls = [];
  let open = true;
  const ctx = vm.createContext({
    lang:'zh', document:{getElementById(id) {
      if (id === 'modalSave') return button;
      if (id === 'modal') return {classList:{contains:()=>open}};
      return {value:fields[id.replace('fieldSales','')]};
    }},
    api:(url, options)=>{ assert.equal(button.disabled,true); calls.push([url, options.method, JSON.parse(options.body)]); },
    closeModal:()=>{open=false;}, sync:async()=>{}, setPage(){}, showActionFeedback(){}, t:s=>s,
    alert:msg=>assert.fail(msg)
  });
  vm.runInContext(['setModalSaveState','runModalSave','saveFieldSalesAccount'].map(extract).join('\n'),ctx);
  for (const id of ['', 'abc']) {
    open=true;
    ctx.setModalSaveState('idle');
    await ctx.runModalSave(()=>ctx.saveFieldSalesAccount(id));
    assert.equal(open,false);
  }
  assert.equal(calls.length,2);
  assert.equal(calls[0][1],'POST');
  assert.equal(calls[1][1],'PUT');
  assert.equal(calls[1][0],'/api/field-sales/accounts/abc');
  for (const [, , row] of calls) {
    assert.equal(row.keyAccount,true);
    assert.equal(row.customerType,fields.CustomerType);
    assert.equal(row.nextAction,fields.NextAction);
    assert.equal(row.nextVisitAt,new Date(fields.NextVisit).toISOString());
  }
});
