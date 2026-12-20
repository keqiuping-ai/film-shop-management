'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {createHash} = require('node:crypto');
const files = require('../lib/vehicle-wrap-assets.json');
const mock = Buffer.from('sample landing page');
const hash = createHash('sha256').update(mock).digest('hex');
files['index.html'] = {hash,size:mock.length,type:'text/html; charset=utf-8'};
const make = require('../lib/vehicle-wraps');
const read = async (serve,url,method='GET')=>{
  const response = {writeHead(status,headers){Object.assign(this,{status,headers})},end(body){this.body=body}};
  await serve({method,url},response);
  return response;
};
test('One fixed, integrity-checked object per file and no URL-derived object keys',async()=>{
  let calls=0;
  const serve=make(()=>({get:async key=>{calls++;assert.equal(key,'blobs/'+hash);return mock}}));
  const [a,b]=await Promise.all([read(serve,'/wraps/?src=home'),read(serve,'/wraps/','HEAD')]);
  assert.deepEqual(a.body,mock);
  assert.equal(b.body,undefined);
  assert.equal(a.status,200);
  assert.equal(calls,1);
  assert.equal((await read(serve,'/wraps/?file=index.html')).status,200);
  assert.equal((await read(serve,'/wraps/','POST')).status,405);
  for(const path of ['../','%2e%2e','blobs/' + hash,'current.json']) {
    assert.equal((await read(serve,'/wraps/'+path)).status,404);
  }
  assert.equal(calls,1);
});
test('Only local redirects for the campaign and organic links',async()=>{
  const serve=make(()=>{throw Error()});
  assert.equal((await read(serve,'/wraps?shop=la')).headers.Location,'/wraps/?shop=la');
  assert.equal((await read(serve,'/wraps/fb?dest=elsewhere')).headers.Location,'/wraps/?src=fb');
  assert.equal((await read(serve,'/wraps/ig/')).headers.Location,'/wraps/?src=ig');
});
test('Unavailable and corrupt releases fail closed and retry',async()=>{
  let n=0;
  const serve=make(()=>({get:async()=>[null,Buffer.alloc(mock.length),mock][n++]}));
  for (const expected of [503,503,200]) assert.equal((await read(serve,'/wraps/')).status,expected);
});
