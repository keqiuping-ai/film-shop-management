const form=document.querySelector('form'),button=form.querySelector('button'),statusLine=document.querySelector('#status');
const requestId=crypto.randomUUID();
form.onsubmit=async event=>{
  event.preventDefault();
  if(button.disabled)return;
  const {person,contact,zip,time}=Object.fromEntries(new FormData(form));
  button.disabled=true;
  statusLine.textContent='Sending…';
  try{
    const res=await fetch('/api/website-chat?desk=security',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({requestId,name:person.trim(),contact,callback:{zip,time,consent:form.querySelector('#consent').checked}})});
    const data=await res.json();
    if(!res.ok||!data.received)throw Error(data.error||'Please try again.');
    form.hidden=true;
    document.querySelector('#ok').hidden=false;
    statusLine.textContent='';
  }catch(error){statusLine.textContent=error.message;button.disabled=false}
};
