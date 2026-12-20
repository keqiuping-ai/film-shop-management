'use strict';
// Serve only the approved page and mockup, independently of any shop release.
const assets = require('./vehicle-wrap-assets.json');
const { openShopBucket, checkBlob } = require('./pet-orders/shop-assets');
const files = new Map([['/wraps/',assets['index.html']],['/wraps/pickup.jpg',assets['pickup.jpg']]]);
const shortcuts = new Map([['/wraps/fb','fb'],['/wraps/ig','ig']]);

module.exports = function wrapPage(getBucket = () => openShopBucket(process.env)) {
  const cache = new Map();
  return async function serve(req,res) {
    const path = req.url.split('?',1)[0];
    function stop(status,headers={}){
      res.writeHead(status,{'Cache-Control':'no-store',...headers});
      res.end();
    }
    if (!['GET','HEAD'].includes(req.method)) return stop(405, {Allow:'GET, HEAD'});
    if (path === '/wraps') {
      const query = req.url.slice(path.length);
      return stop(308,{Location:'/wraps/'+(/^\?[\x21-\x7e]*$/.test(query)?query:'')});
    }
    const source = shortcuts.get(path.replace(/\/$/,''));
    if (source) return stop(302,{Location:'/wraps/?src='+source});
    const file = files.get(path);
    if (!file) return stop(404);
    if (!cache.has(path)) {
      cache.set(path,Promise.resolve().then(()=>getBucket().get('blobs/'+file.hash))
        .then(data => checkBlob(file,data)).catch(err => { cache.delete(path); throw err; }));
    }
    let data;
    try { data = await cache.get(path); }
    catch { return stop(503,{'Retry-After':'15'}); }
    if (res.destroyed) return;
    res.writeHead(200,{'Content-Type':file.type,'Content-Length':data.length,
      'Cache-Control':path==='/wraps/'?'no-cache':'public, max-age=86400',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
      'Content-Security-Policy':`default-src 'none'; connect-src 'self'; img-src 'self'; style-src 'unsafe-inline'; script-src 'sha256-${assets['index.html'].scriptHash}'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`});
    res.end(req.method==='HEAD'?undefined:data);
  };
};
