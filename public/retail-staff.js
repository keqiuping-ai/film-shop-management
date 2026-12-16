/* Staff-only customer link and retail conversation panel. Uses the main app API/auth. */
let retailStaffTimer,retailStaffContext,retailReplyPending;

function addRetailCustomDeposit(dialog, post, customerName) {
 const zh = lang === 'zh';
 dialog.querySelector('label[for=retailLinkTarget]').insertAdjacentHTML('beforebegin', `<details style="margin-bottom:16px;padding:12px;border:1px solid #d7e3e7;border-radius:8px;background:#f4f9fa">
  <summary style="cursor:pointer;font-weight:700">${zh ? '自定义定金 · Stripe 付款链接' : 'Custom deposit · Stripe checkout link'}</summary>
  <form id="retailCustomDeposit" style="display:grid;gap:8px;margin-top:12px">
   <label style="display:grid;gap:4px">${zh ? '定金金额（USD）' : 'Deposit amount (USD)'}<input name="amount" inputmode="decimal" maxlength="9" placeholder="250.00" required></label>
   <label style="display:grid;gap:4px">${zh ? '客户姓名' : 'Customer name'}<input name="name" maxlength="120" value="${escapeHtml(customerName || '')}"></label>
   <label style="display:grid;gap:4px">${zh ? '产品或项目说明' : 'Product or project'}<input name="description" maxlength="240" placeholder="${zh ? '例如：TPU 喷绘膜定金' : 'e.g., custom printed TPU film'}"></label>
   <p class="note">${zh ? '姓名和项目说明至少填一项，填写的内容会显示在 Stripe 付款页。' : 'Enter a name or project. The details appear on Stripe Checkout.'}</p>
   <div><button class="btn primary" type="submit">${zh ? '生成定金链接' : 'Create deposit link'}</button></div>
   <div data-deposit-result hidden>
    <input data-deposit-url readonly aria-label="${zh ? '定金付款链接' : 'Deposit checkout link'}" style="width:100%;margin-bottom:8px">
    <button data-deposit-copy class="btn" type="button">${zh ? '复制付款链接' : 'Copy payment link'}</button>
   </div>
   <div data-deposit-status role="status"></div>
  </form>
 </details>`);
 const form = dialog.querySelector('#retailCustomDeposit');
 const submit = form.querySelector('[type=submit]');
 const result = form.querySelector('[data-deposit-result]');
 const output = form.querySelector('[data-deposit-url]');
 const status = form.querySelector('[data-deposit-status]');
 let pending = null;
 let expiresAt = 0;
 form.addEventListener('input', () => {
  result.hidden = true;
  output.value = '';
  status.textContent = '';
 });
 form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const inputs = [form.elements.amount, form.elements.name, form.elements.description];
  const [amount, name, description] = inputs.map(input => input.value.trim());
  if (!name && !description) {
   status.textContent = zh ? '请输入客户姓名或项目说明。' : 'Enter a customer name or project description.';
   return;
  }
  const signature = JSON.stringify([amount, name, description]);
  if (pending?.signature !== signature || (expiresAt && expiresAt <= Date.now())) {
   pending = { signature, requestKey: crypto.randomUUID() };
   expiresAt = 0;
  }
  submit.disabled = true;
  inputs.forEach(input => { input.disabled = true; });
  try {
   const data = await post('deposit-link', { amount, name, description, requestKey: pending.requestKey });
   expiresAt = Date.parse(data.expiresAt);
   output.value = data.url;
   result.hidden = false;
   const value = new Intl.NumberFormat(zh ? 'zh-CN' : 'en-US', { style:'currency', currency:'USD' }).format(data.amountCents / 100);
   status.textContent = `${value} · ${zh ? '链接有效至' : 'Expires'} ${new Date(expiresAt).toLocaleString()}`;
  } catch (error) {
   status.textContent = error.message;
  } finally {
   submit.disabled = false;
   inputs.forEach(input => { input.disabled = false; });
  }
 };
 form.querySelector('[data-deposit-copy]').onclick = async () => {
  if (!output.value) return;
  try {
   await navigator.clipboard.writeText(output.value);
   status.textContent = zh ? '已复制付款链接。' : 'Payment link copied.';
  } catch { output.select(); }
 };
}
async function openRetailCustomer(){
 const {collection,item}=activeCustomerWorkspaceItem();if(!item)return;
 retailStaffContext={collection,customerId:item.id};retailReplyPending=null;
 let d=document.getElementById('retailStaffDialog');if(!d){d=document.createElement('dialog');d.id='retailStaffDialog';document.body.append(d);d.addEventListener('close',()=>clearInterval(retailStaffTimer))}
 d.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center"><h2>${lang==='zh'?'零售专属链接与咨询':'Retail link & conversation'}</h2><button id="retailStaffClose" class="btn">×</button></div><p>${escapeHtml(item.customer||item.id)}</p><p class="note">${lang==='zh'?'下方的零售专属链接免注册，有效期90天。持链接者可查看本渠道的咨询与预约，请仅发给该客户。生成新链接不会影响已发出的链接。撤销会使该客户的所有专属链接及已登录设备失效。':'Retail conversation links last 90 days and need no registration. Anyone holding the link can access this retail conversation and bookings. Share only with this customer. New links keep existing links active. Revoking invalidates all links and signed-in devices for this customer.'}</p><label for="retailLinkTarget">${lang==='zh'?'客户打开后直接查看':'Open directly to'}</label><select id="retailLinkTarget" style="width:100%;margin:8px 0 16px;padding:12px;font-size:16px">${RetailLinks.destinations.map(([key,zh,en])=>`<option value="${key}">${lang==='zh'?zh:en}</option>`).join('')}</select><div class="mini-actions"><button id="retailNewLink" class="btn primary">${lang==='zh'?'生成专属链接':'Create link'}</button><button id="retailRevokeLink" class="btn">${lang==='zh'?'撤销链接':'Revoke link'}</button></div><input id="retailLinkValue" readonly placeholder="${lang==='zh'?'生成后显示链接，可复制发送':'Create a link, then copy it to your customer'}" style="width:100%;margin:12px 0"><button id="retailCopyLink" class="btn">${lang==='zh'?'复制链接':'Copy link'}</button><p id="retailStaffStatus" role="status"></p><div id="retailStaffBookings"></div><div id="retailStaffMessages" style="height:280px;overflow:auto"></div><form id="retailStaffForm"><textarea id="retailStaffText" required maxlength="2000" style="width:100%" placeholder="${lang==='zh'?'回复此客户的网页咨询':'Reply to this customer on the website'}"></textarea><button class="btn primary">${lang==='zh'?'发送网页回复':'Send web reply'}</button></form>`;
 d.querySelector('#retailStaffClose').onclick=()=>d.close();
 const status=t=>d.querySelector('#retailStaffStatus').textContent=t;
 const context={...retailStaffContext};
 let generatedLink='';
 const updateLink=()=>{if(generatedLink)d.querySelector('#retailLinkValue').value=RetailLinks.withTarget(generatedLink,d.querySelector('#retailLinkTarget').value)};
 d.querySelector('#retailLinkTarget').onchange=()=>{updateLink();status(lang==='zh'?'切换产品可复用刚生成的链接，客户咨询仍归属同一客户。':'Switch destinations using the same link; the customer conversation stays linked.')};
 const post=async(path,body={})=>api('/api/retail/staff/'+path,{method:'POST',body:JSON.stringify({...context,...body})});
 addRetailCustomDeposit(d, post, item.customer);
 d.querySelector('#retailNewLink').onclick=async()=>{try{const x=await post('link',{retainExisting:true});generatedLink=x.url;updateLink();status((lang==='zh'?'有效至：':'Expires: ')+new Date(x.expiresAt).toLocaleDateString())}catch(e){status(e.message)}};
 d.querySelector('#retailRevokeLink').onclick=async()=>{try{await post('revoke');generatedLink='';d.querySelector('#retailLinkValue').value='';status(lang==='zh'?'已撤销':'Revoked')}catch(e){status(e.message)}};
 d.querySelector('#retailCopyLink').onclick=async()=>{const value=d.querySelector('#retailLinkValue').value;if(!value)return;try{await navigator.clipboard.writeText(value);status(lang==='zh'?'已复制，可通过现有短信或客户渠道发送':'Copied. Send using your existing customer channel.')}catch{d.querySelector('#retailLinkValue').select()}};
 async function load(){try{const x=await api('/api/retail/staff/thread?'+new URLSearchParams(context));if(retailStaffContext.customerId!==context.customerId)return;const box=d.querySelector('#retailStaffMessages'),bottom=box.scrollHeight-box.scrollTop-box.clientHeight<50;box.innerHTML=x.messages.map(m=>`<p style="padding:12px;background:${m.role==='staff'?'#e6f5c8':'#f2f2ef'};white-space:pre-wrap"><b>${m.role==='staff'?'QUAD':escapeHtml(item.customer||'Customer')}</b> · ${escapeHtml(new Date(m.at).toLocaleString())}<br>${escapeHtml(m.text)}</p>`).join('')||`<p>${lang==='zh'?'尚无网页咨询消息':'No web messages yet'}</p>`;d.querySelector('#retailStaffBookings').innerHTML=(x.quotes||[]).map(q=>`<details><summary>${escapeHtml(q.id)} · ${escapeHtml(q.product)} · $${q.deposit} ${lang==='zh'?'定金待核实':'deposit unverified'}</summary><p>${escapeHtml(q.name)} · ${escapeHtml(q.contact)}<br>${escapeHtml(q.year)} ${escapeHtml(q.vehicle)}<br>${escapeHtml(q.finish)} ${escapeHtml((q.parts||[]).join(', '))}<br>${q.tint?escapeHtml(q.tint.series+' / '+q.tint.model+' / '+q.tint.areas.join(', ')):''}${escapeHtml((q.wrapCodes||[]).join(', '))}<br>${q.estimate!=null?'USD '+q.estimate:''}</p></details>`).join('');if(bottom)box.scrollTop=box.scrollHeight}catch(e){status(e.message)}}
 d.querySelector('#retailStaffForm').onsubmit=async e=>{e.preventDefault();const input=d.querySelector('#retailStaffText'),text=input.value.trim();if(!text)return;const b=e.target.querySelector('button');b.disabled=true;if(!retailReplyPending||retailReplyPending.text!==text)retailReplyPending={text,requestKey:crypto.randomUUID()};try{await post('reply',retailReplyPending);retailReplyPending=null;input.value='';await load()}catch(e){status(e.message)}finally{b.disabled=false}};
 d.showModal();clearInterval(retailStaffTimer);await load();retailStaffTimer=setInterval(()=>{if(d.open&&!document.hidden)load()},4000);
}
