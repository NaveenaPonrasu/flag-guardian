const $=id=>document.getElementById(id);
let token,plan,events=[],snapshot,busy=false,started=0,timer,activityTimer,activeAction='';
const labels={proposal:'Plan created',approved:'Human approved',executing:'CLI execution',verifying:'Verifying SDK state',verified:'State verified',propagation_pending:'Waiting for propagation',failed:'Verification failed',checkout:'Checkout check',fault_injection:'Fault injection',proposal_cancelled:'Plan dismissed',proposal_superseded:'Plan replaced'};
async function api(path,data){
  const response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Guardian-Token':token},body:JSON.stringify(data)});
  const result=await response.json();if(!response.ok)throw Error(result.error);return result;
}
function message(text,isError=false){const el=$(isError?'error':'notice');el.textContent=text;el.hidden=false;}
function updateButtons(){
  document.querySelectorAll('button').forEach(b=>b.disabled=busy||!snapshot);
  $('enable').disabled=busy||!snapshot||snapshot.enabled;
  $('rollback').disabled=busy||!snapshot||!snapshot.enabled;
  $('approve').disabled=busy||!snapshot||!plan||!$('consent').checked||Date.now()>=plan.expires;
}
function flow(stage){
  const stages=['review','approve','execute','verify'],index=stages.indexOf(stage);
  for(const [i,s] of stages.entries()){$('step-'+s).classList.toggle('active',i===index);$('step-'+s).classList.toggle('done',i<index||stage==='complete');}
}
function renderEvents(){
  $('eventCount').textContent=`${events.length} RECENT EVENTS`;
  if(!events.length){$('events').replaceChildren();const empty=document.createElement('p');empty.className='empty-state';empty.textContent='Your next reviewed release starts the story.';$('events').append(empty);return;}
  const rows=events.slice().reverse().map(e=>{
    const row=document.createElement('div');row.className='event';
    if(e.type==='verified'||e.type==='checkout'&&e.ok)row.classList.add('good');
    if(e.type==='failed'||e.type==='checkout'&&!e.ok)row.classList.add('bad');
    if(e.type==='propagation_pending')row.classList.add('pending');
    const time=document.createElement('time');time.dateTime=e.time;time.textContent=new Date(e.time).toLocaleTimeString();
    const title=document.createElement('b');title.textContent=labels[e.type]||e.type;
    const detail=document.createElement('span');
    if(e.plan)detail.textContent=`${e.plan.before?'ON':'OFF'} → ${e.plan.after?'ON':'OFF'} · review ${e.plan.digest}`;
    else if(e.type==='checkout')detail.textContent=`${e.version} · ${e.status}`;
    else if(e.type==='verified')detail.textContent=`${e.enabled?'ON':'OFF'} · ${e.reads} SDK read${e.reads===1?'':'s'}${e.elapsedMs!==undefined?' · '+(e.elapsedMs/1000).toFixed(1)+'s':''}`;
    else if(e.type==='fault_injection')detail.textContent=e.broken?'Synthetic v2 timeout active':'Synthetic v2 timeout cleared';
    else if(e.type==='propagation_pending')detail.textContent=`Expected ${e.expected?'ON':'OFF'}, observed ${e.observed?'ON':'OFF'} · reading again, no repeated write`;
    else if(e.type==='failed')detail.textContent=e.message;
    else if(e.type==='executing')detail.textContent=`${e.action} · one command, explicit environment`;
    else if(e.type==='verifying')detail.textContent=`Checking SDK-visible state is ${e.expected?'ON':'OFF'}`;
    else detail.textContent=e.digest?`Review ${e.digest}`:e.id?`Plan ${e.id.slice(0,8)}`:'';
    row.append(time,title,detail);return row;
  });$('events').replaceChildren(...rows);
  const last=events.findLast(e=>e.type==='verified');
  if(last){$('verificationTime').textContent=last.elapsedMs!==undefined?(last.elapsedMs/1000).toFixed(1)+' sec':'Verified';$('verificationDetail').textContent=`${last.enabled?'Release':'Rollback'} · ${last.reads} SDK read${last.reads===1?'':'s'}`;}
}
function renderStatus(data){
  snapshot=data;token=data.token;events=data.events;
  $('mode').textContent=data.mode;$('mode').classList.toggle('rehearsal',data.mode!=='LIVE FLAGSMITH');
  $('state').textContent=data.enabled?'V2 enabled':'Original active';
  $('stateDescription').textContent=data.enabled?'All users in the selected environment':'Checkout v2 is safely disabled';
  $('project').textContent=data.project;$('environment').textContent=`Environment: ${data.environment}`;
  $('version').textContent=data.enabled?'CHECKOUT V2':'ORIGINAL';$('pathState').textContent=data.enabled?'ON':'OFF';
  $('pathDescription').textContent=data.enabled?'New checkout is serving demo orders.':'Original checkout is serving demo orders.';
  $('fault').textContent=data.broken?'Clear injected timeout':'Inject v2 timeout';$('faultBox').classList.toggle('active',data.broken);
  $('faultDescription').textContent=data.broken?'Timeout armed. Only v2 orders will fail.':'Inject a timeout into checkout v2 only.';
  $('recommendation').textContent=data.enabled?(data.broken?'V2 fault active. Review a rollback to recover checkout.':'V2 is active. Test an order or rehearse a failure.'):(data.broken?'Original checkout is available. Clear the injected timeout before a new release.':'Ready to review a release. No change until you approve.');
  renderEvents();updateButtons();
}
async function refresh(){renderStatus(await api('status'));}
async function pollActivity(){try{const data=await api('activity');events=data.events;renderEvents();const latest=events.at(-1);if(busy&&activeAction==='approve'){
  if(latest?.type==='executing'){$('progressTitle').textContent='Executing approved command';$('progressText').textContent='One write to the reviewed environment';flow('execute');}
  if(['verifying','propagation_pending'].includes(latest?.type)){$('progressTitle').textContent='Waiting for SDK verification';$('progressText').textContent='Allowing propagation; the write will not be repeated';flow('verify');}
}}catch{/* The main request reports connection errors. */}}
async function action(name,fn){
  if(busy)return;busy=true;activeAction=name;started=performance.now();$('error').hidden=true;$('notice').hidden=true;
  $('progress').hidden=false;$('progressTitle').textContent=name==='approve'?'Rechecking the approved state':name==='plan'?'Reading current flag state':name==='checkout'?'Testing the active checkout':'Updating workspace';$('progressText').textContent='Please wait for the verified result.';
  $('elapsed').textContent='0.0s';timer=setInterval(()=>{$('elapsed').textContent=((performance.now()-started)/1000).toFixed(1)+'s';},100);
  activityTimer=setInterval(pollActivity,850);updateButtons();
  try{await fn();await refresh();}
  catch(e){message(e.message,true);try{await refresh();}catch{}if(name==='approve')flow('review');}
  finally{clearInterval(timer);clearInterval(activityTimer);busy=false;activeAction='';$('progress').hidden=true;updateButtons();}
}
function clearPlan(){plan=null;$('plan').hidden=true;$('consent').checked=false;updateButtons();}
function showPlan(p){
  plan=p;$('plan').hidden=false;$('consent').checked=false;
  $('planTitle').textContent=`${p.before?'ON':'OFF'} → ${p.after?'ON':'OFF'}`;
  $('risk').textContent=p.risk;$('planProject').textContent=p.project;$('planEnvironment').textContent=p.environment;$('planDigest').textContent=p.digest;
  $('command').textContent=p.command.join(' ');
  const rollback=[...p.command];rollback[2]=p.after?'disable':'enable';$('recoveryCommand').textContent=rollback.join(' ');
  flow('approve');countdown();
}
function countdown(){if(!plan)return;const remaining=Math.max(0,Math.ceil((plan.expires-Date.now())/1000));$('countdown').textContent=remaining?`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')} remaining`:'EXPIRED — request a new plan';updateButtons();}
for(const [id,value] of [['enable','enable'],['rollback','rollback']])$(id).onclick=()=>action('plan',async()=>{showPlan(await api('plan',{action:value}));});
$('consent').onchange=updateButtons;
$('cancel').onclick=()=>action('cancel',async()=>{await api('cancel',{id:plan.id});clearPlan();flow('review');message('Plan dismissed. No flag change was made.');});
$('approve').onclick=()=>action('approve',async()=>{const approved=plan;clearPlan();flow('execute');await api('approve',{id:approved.id,digest:approved.digest});flow('complete');message(approved.after?'Release verified. Checkout v2 is active. Place a demo order to check its behavior.':'Rollback verified. Original checkout restored. Place a demo order to verify recovery.');});
$('fault').onclick=()=>action('fault',async()=>{await api('fault',{});});
$('checkout').onclick=()=>action('checkout',async()=>{const r=await api('checkout',{});$('receipt').textContent=`${r.ok?'✓':'✕'} ${r.status} · ${r.version==='v2'?'Checkout v2':'Original checkout'}`;$('receipt').className='receipt '+(r.ok?'success':'failed');});
$('refresh').onclick=()=>action('refresh',async()=>{message('Flag state refreshed from the selected environment.');});
$('export').onclick=()=>action('export',async()=>{const evidence=await api('evidence');const url=URL.createObjectURL(new Blob([JSON.stringify(evidence,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='guardian-evidence-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Full session evidence exported.');});
updateButtons();flow('review');refresh().catch(e=>message(e.message,true));setInterval(countdown,1000);
