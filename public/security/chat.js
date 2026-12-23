(() => {
  const el = id => document.getElementById(id);
  const form = document.querySelector('form'), box = form.querySelector('textarea');
  const key = 'quad.home.security.chat.v1';
  let token = localStorage.getItem(key) || '', pending, busy = false, last;
  function mode() {
    document.body.classList.toggle('returning', !!token);
    el('start').hidden = !!token;
    el('reset').hidden = !token;
    for (const field of el('start').querySelectorAll('input,select')) field.disabled = !!token;
    el('title').textContent = token ? 'Home window chat' : 'Request a free review';
    el('send').textContent = token ? 'Send message' : 'Start my conversation →';
    box.required = !!token;
  }
  function draw(row) {
    const log = el('history');
    if (last === row.messages.at(-1)?.id) return;
    last = row.messages.at(-1)?.id;
    log.replaceChildren();
    for (const m of row.messages) {
      const bubble = document.createElement('div'), name = document.createElement('b');
      const mine = m.role === 'guest';
      name.textContent = (mine ? 'You' : 'QUAD Home') + ' · ' + new Date(m.createdAt).toLocaleString();
      if (mine) bubble.className = 'mine';
      bubble.append(name, document.createTextNode(m.text));
      log.append(bubble);
    }
    log.scrollTop = log.scrollHeight;
  }
  async function exchange(body, original) {
    if (busy) return;
    busy = true;
    el('send').disabled = true;
    try {
      const res = await fetch('/api/website-chat?desk=security', {
        method:body?'POST':'GET',cache:'no-store',
        headers:{'Content-Type':'application/json','x-website-chat-token':token},
        body:body?JSON.stringify(body):undefined
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Please try again.');
      if (data.desk !== 'security') throw Error('Please refresh to reconnect to the home window team.');
      if (data.token) {token=data.token;localStorage.setItem(key,token);mode()}
      if (body) {pending=null;if(box.value===original) box.value=''}
      draw(data);
      el('status').textContent = '';
    } catch (err) { el('status').textContent=err.message }
    finally {busy=false;el('send').disabled=false}
  }
  form.onsubmit = event => {
    event.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    let text = box.value.trim();
    if (!token) {
      if (!f.person.trim() || !(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.contact.trim()) || /^[+() .\d-]+$/.test(f.contact) && f.contact.replace(/\D/g,'').length>=10)) {
        el('status').textContent='Please enter your name and a valid email or phone number.'; return;
      }
      text = ['Home security film · ZIP '+f.zip,f.area+(f.qty?' · '+f.qty+' panes':''),text].filter(Boolean).join('\n');
    }
    if (!text) return;
    if (pending?.text !== text) pending = {text,requestId:crypto.randomUUID()};
    exchange({...pending,name:f.person,contact:f.contact},box.value);
  };
  el('reset').onclick=()=>{if(!busy&&confirm('You will lose access to this chat on this browser. Continue?')){localStorage.removeItem(key);location.reload()}};
  window.addEventListener('storage', e=>{if(e.key===key) location.reload()});
  mode();
  if (token) exchange();
  setInterval(()=>{if(token&&!document.hidden) exchange()},6000);
})();
