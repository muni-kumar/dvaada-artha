import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const db = createClient('https://cuzlqgdvueyhibkyxvil.supabase.co','sb_publishable_AK8A0agsnd1gbyTdRzUrng_XNAVI_hx',{auth:{detectSessionInUrl:false}});
const app=document.querySelector('#app'),msg=document.querySelector('#msg'),nav=document.querySelector('#nav');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>x==null?'Not available':new Intl.NumberFormat('en-AE',{style:'currency',currency:'AED'}).format(Number(x));
const date=x=>x?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(x)):'—';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dubai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const name=p=>p?.full_name&&!p.full_name.includes('@')?p.full_name:(p?.email||p?.full_name||'Member').split('@')[0];
const status=x=>'<span class="pill '+(['approved','accepted','draw_completed','active','completed'].includes(x)?'good':['pending','upcoming'].includes(x)?'pending':['rejected','revoked','reversed','expired'].includes(x)?'error':'')+'">'+esc(String(x||'unknown').replaceAll('_',' '))+'</span>';
const section=(title,body,cls='')=>'<section class="'+cls+'"><h2>'+title+'</h2>'+body+'</section>';
const tile=(p,t)=>'<button class="tile" data-page="'+p+'">'+t+'</button>';
const empty='<p class="muted">No records yet.</p>';
const pending=t=>'<p class="pending-feature">'+esc(t)+'</p>';
let user,profile,plans=[],plan,admin=false,page='home',seq=0,preview=null,generatedLink=null;
let fragment=new URLSearchParams(location.hash.slice(1));
let join=fragment.get('join'),inviteToken=fragment.get('invite_token');
const isUuid=x=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x||'');
if(!isUuid(join)){join=null;inviteToken=null}
function notify(message,ok=false){msg.textContent=message||'';msg.className='status'+(ok?' success':'');if(message)window.scrollTo(0,0)}
const q=async(table,filter={})=>{let r=db.from(table).select('*');for(const [k,v] of Object.entries(filter))r=r.eq(k,v);const {data,error}=await r;if(error)throw Error(table+': '+error.message);return data||[]};
const rpc=async(n,args={})=>{const {data,error}=await db.rpc(n,args);if(error)throw Error(error.message);return data};
const action=fn=>async e=>{e?.preventDefault();notify('');try{await fn(e)}catch(err){notify(err.message||'Something went wrong')}};
const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=action(fn)};
const form=(id,fn)=>{const el=document.getElementById(id);if(!el)return;el.onsubmit=action(async e=>{const b=el.querySelector('button[type="submit"],button:not([type])');if(b?.disabled)return;if(b)b.disabled=true;try{await fn(new FormData(el))}finally{if(b)b.disabled=false}})};
const busy=async(b,fn)=>{if(b.disabled)return;b.disabled=true;try{await fn()}finally{b.disabled=false}};
const groupId=()=>plan;
const people=async()=>new Map((await q('profiles')).map(x=>[x.id,x]));
const rounds=async()=>(await q('chit_rounds',{plan_id:plan})).sort((a,b)=>a.round_number-b.round_number);
const clearJoin=()=>{join=null;inviteToken=null;history.replaceState(null,'',location.pathname+location.search)};
async function signOut(){const {error}=await db.auth.signOut({scope:'local'});if(error)throw Error(error.message);profile=null;user=null;admin=false;page='home';preview=null;generatedLink=null;await start()}
async function start(){
 nav.style.display='none';
 const {data}=await db.auth.getUser();user=data?.user;
 if(inviteToken){return showInviteLanding()}
 if(!user){return showLogin()}
 profile=(await q('profiles',{id:user.id}))[0];
 if(!profile?.is_active)throw Error('No active profile. Ask an administrator.');
 // First-time members can finish registration even after reloading the page.
 if(join){
   const invitations=await rpc('my_pending_invitations');
   const selected=invitations.find(x=>x.invitation_id===join);
   if(selected)return showActivation(selected);
   clearJoin();notify('This invitation is no longer pending, or belongs to another account.');
 }
 plans=await q('chit_plans');
 if(!plans.length){
   let invitations=[];
   try{invitations=await rpc('my_pending_invitations')}catch(e){notify(e.message)}
   if(invitations.length===1){join=invitations[0].invitation_id;return showActivation(invitations[0])}
   app.innerHTML=section('Membership pending',invitations.map(x=>'<article><strong>'+esc(x.plan_name)+'</strong><button data-join="'+esc(x.invitation_id)+'">Activate membership</button></article>').join('')||'<p>Ask an administrator for an invitation link.</p>')+'<button id="logout">Sign out</button>';
   app.querySelectorAll('[data-join]').forEach(b=>b.onclick=action(()=>{join=b.dataset.join;return start()}));bind('logout',signOut);return;
 }
 plan=plans.find(p=>p.id===plan)?.id||plans[0]?.id;
 admin=admin&&profile.role==='admin';page='home';await render();
}
function showLogin(){
 app.innerHTML='<div class="login"><section class="hero"><small>PRIVATE MEMBER NETWORK</small><h1 class="logo-title">Welcome to Dvaada Artha</h1><p class="muted">Sign in to your member account.</p></section>'+section('Sign in',(join?'<p>This invitation is for an existing account. Sign in with your own credentials to accept.</p>':'')+'<form id="login"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="wide" type="submit">Sign in</button></form>')+'</div>';
 form('login',async f=>{const {error}=await db.auth.signInWithPassword({email:f.get('email').trim(),password:f.get('password')});if(error)throw Error(error.message);await start()});
}
function showInviteLanding(){
 app.innerHTML='<div class="activation">'+section('Activate your membership','<p>Use this one-time link to activate your Dvaada Artha account and set your own password.</p><p class="notice">Only proceed if the administrator sent you this invitation personally.</p>'+(user?'<p class="pending-feature">Another account is signed in. Activation will sign that account out on this device.</p>':'')+'<button id="activate" class="wide">Activate invitation</button>')+'</div>';
 bind('activate',async()=>{const b=document.getElementById('activate');await busy(b,async()=>{
   if(user){if(!confirm('Sign out of the current account and activate the invited account?'))return;const {error}=await db.auth.signOut({scope:'local'});if(error)throw Error(error.message)}
   const {error}=await db.auth.verifyOtp({token_hash:inviteToken,type:'invite'});if(error)throw Error('Invitation link is invalid, expired or already used. Contact your administrator.');
   inviteToken=null;history.replaceState(null,'',location.pathname+location.search+'#join='+encodeURIComponent(join));
   // A newly verified account needs to choose its own password before accepting.
   localStorage.setItem('da-new-invite',join);await start();
 })});
}
function showActivation(inv){
 const requiresPassword=localStorage.getItem('da-new-invite')===inv.invitation_id;
 const pass=requiresPassword?'<label>New password<input name="password" minlength="12" type="password" autocomplete="new-password" required></label><label>Confirm password<input name="confirm" minlength="12" type="password" autocomplete="new-password" required></label><p class="notice">Use at least 12 characters. Do not share your password.</p>':'<p>Use your existing login credentials.</p>';
 app.innerHTML='<div class="activation">'+section('Join '+esc(inv.plan_name),'<p>Welcome, '+esc(inv.full_name)+'.</p><form id="accept">'+pass+'<button type="submit" class="wide">Accept invitation</button></form><p class="notice">Expires '+date(inv.expires_at)+'</p><button class="secondary" id="logout">Sign out</button>')+'</div>';
 form('accept',async f=>{
  if(requiresPassword){if(f.get('password')!==f.get('confirm'))throw Error('Passwords do not match');const {error}=await db.auth.updateUser({password:f.get('password')});if(error)throw Error(error.message)}
  await rpc('accept_invitation',{p_invitation_id:inv.invitation_id});
  localStorage.removeItem('da-new-invite');clearJoin();notify('Membership activated.',true);await start();
 });
 bind('logout',async()=>{clearJoin();await signOut()});
}
async function render(){
 const token=++seq, p=plans.find(x=>x.id===plan);
 const tabs=admin?[['home','⌂','Home'],['members','♙','Members'],['payments','▤','Payments'],['draw','◎','Draw'],['more','☰','More']]:[['home','⌂','Home'],['schedule','▦','Schedule'],['payments','▤','Payments'],['alerts','♧','Alerts'],['more','☰','More']];
 nav.style.display='flex';nav.innerHTML=tabs.map(([k,i,t])=>'<button data-page="'+k+'" class="'+(k===page?'active':'')+'"><span>'+i+'</span>'+t+'</button>').join('');
 app.innerHTML='<div class="pagehead"><div><strong>'+ (admin?'Admin':'Member')+' mode</strong><p class="notice">'+esc(p?.name||'No plan')+'</p></div>'+(profile.role==='admin'?'<button class="mode" id="mode">Switch to '+(admin?'member':'admin')+'</button>':'')+'</div>'+(plans.length>1?'<label>Plan<select id="plan">'+plans.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===plan?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>':'')+'<div id="content">Loading…</div>';
 bind('mode',async()=>{admin=!admin;page='home';preview=null;generatedLink=null;await render()});
 const sel=document.getElementById('plan');if(sel)sel.onchange=action(async()=>{plan=sel.value;preview=null;generatedLink=null;await render()});
 const c=document.getElementById('content');
 try{const html=await screen();if(token!==seq)return;c.innerHTML=html;wire(c)}catch(e){if(token===seq)c.innerHTML=section('Unable to load','<p>'+esc(e.message)+'</p><button id="refresh">Retry</button>');bind('refresh',render)}
}
function wire(c){
 bind('logout',signOut);bind('refresh',render);
 form('inviteForm',async f=>{
   const id=await rpc('invite_member',{p_plan_id:plan,p_full_name:f.get('name').trim(),p_email:f.get('email').trim(),p_phone:f.get('phone').trim()||null});
   try{await makeLink(id)}catch(e){notify('Invitation saved. '+e.message)}
   await render();
 });
 const buttons=(selector,fn)=>c.querySelectorAll(selector).forEach(b=>b.onclick=action(()=>busy(b,()=>fn(b))));
 buttons('[data-invite-link]',async b=>{await makeLink(b.dataset.inviteLink);await render()});
 buttons('[data-revoke]',async b=>{if(!confirm('Revoke this invitation?'))return;await rpc('revoke_invitation',{p_invitation_id:b.dataset.revoke});generatedLink=null;await render();notify('Invitation revoked.',true)});
 buttons('[data-renew]',async b=>{if(!confirm('Renew this invitation and invalidate the previous invitation record?'))return;const id=await rpc('renew_invitation',{p_invitation_id:b.dataset.renew});generatedLink=null;try{await makeLink(id)}catch(e){notify('Invitation renewed. '+e.message)}await render()});
 bind('copyLink',async()=>{if(!generatedLink)return;try{await navigator.clipboard.writeText(generatedLink.link);notify('Private invitation link copied. Share it only with the intended member.',true)}catch{const field=document.getElementById('inviteLinkText');field.focus();field.select();notify('Select and copy the private link manually.')}});
 buttons('[data-promote]',async b=>{if(!confirm('Grant administrator access to this member? They will be able to manage financial records.'))return;await rpc('promote_plan_member',{p_plan_id:plan,p_member_id:b.dataset.promote});await render();notify('Administrator access granted.',true)});
 buttons('[data-proof]',async b=>{const {data,error}=await db.storage.from('payment-proofs').createSignedUrl(b.dataset.proof,60);if(error)throw Error(error.message);location.href=data.signedUrl});
 form('paymentForm',async f=>{
   const file=f.get('proof'),amount=Number(f.get('amount')),member=f.get('member')||user.id,ref=f.get('reference').trim();
   if(!Number.isFinite(amount)||amount<=0||amount>9999999999.99||Math.abs(amount*100-Math.round(amount*100))>0.00001)throw Error('Enter a valid amount with up to two decimals.');
   if(!ref||!f.get('date')||f.get('date')>today())throw Error('Enter a valid reference and payment date.');
   if(!file?.size||file.size>5242880||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw Error('Choose a JPG, PNG, WEBP or PDF under 5 MB.');
   if(!confirm('Submit this actual payment for verification?'))return;
   const path=member+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
   const {error}=await db.storage.from('payment-proofs').upload(path,file);if(error)throw Error(error.message);
   await rpc('submit_payment',{p_plan_id:plan,p_amount:amount,p_payment_date:f.get('date'),p_transaction_reference:ref,p_proof_path:path,p_payment_method:f.get('method'),p_member_id:member});
   await render();notify('Payment submitted for approval.',true);
 });
 buttons('[data-review]',async b=>{const approve=b.dataset.review==='approve',reason=approve?null:prompt('Rejection reason');if(approve?!confirm('Approve this verified actual payment?'):!reason?.trim())return;await rpc('review_payment',{p_payment_id:b.dataset.id,p_approve:approve,p_reason:reason});await render();notify(approve?'Payment approved.':'Payment rejected.',true)});
 buttons('[data-reverse]',async b=>{const reason=prompt('Reason for reversing this approved payment:');if(!reason?.trim()||!confirm('Reverse this payment in the ledger?'))return;await rpc('reverse_payment',{p_payment_id:b.dataset.reverse,p_reason:reason.trim()});await render();notify('Payment reversed.',true)});
 buttons('[data-waive]',async b=>{const reason=prompt('Reason for waiving this charge:');if(!reason?.trim()||!confirm('Waive this charge?'))return;await rpc('waive_late_charge',{p_charge_id:b.dataset.waive,p_reason:reason.trim()});await render();notify('Charge waived.',true)});
 buttons('[data-interest]',async b=>{await rpc('set_draw_interest',{p_round_id:b.dataset.round,p_is_interested:b.dataset.interest==='true',p_member_id:b.dataset.member||user.id});preview=null;await render();notify('Draw interest updated.',true)});
 bind('previewDraw',async()=>{const b=document.getElementById('previewDraw');await busy(b,async()=>{
    const data=await rpc('preview_remaining_draws',{p_plan_id:plan});
    if(!Array.isArray(data)||!data.length)throw Error('No remaining rounds to preview.');
    const rs=await rounds(),remaining=rs.filter(r=>!r.winner_id),p=plans.find(x=>x.id===plan);
    if(data.length!==remaining.length||!data.every((x,i)=>Number(x.round)===remaining[i].round_number&&Number(x.members)===p.total_members&&Math.abs(Number(x.collection)-(Number(remaining[i].lift_amount)+Number(remaining[i].additional_payout_amount||0)))<.005))throw Error('Preview did not match the configured rounds.');
    preview={plan,round:remaining[0].id,data};await render();notify('Draw engine preview passed. All simulated changes were rolled back.',true);
 })});
 buttons('[data-finalize]',async b=>{
   if(!preview||preview.plan!==plan||preview.round!==b.dataset.finalize)throw Error('Run the financial preview first.');
   if(prompt('This finalizes the real draw and creates actual installments. Type FINALIZE to confirm.')!=='FINALIZE')return;
   await rpc('conduct_draw',{p_round_id:b.dataset.finalize});preview=null;await render();notify('Draw finalized. Planned contributions are now recorded.',true);
 });
 buttons('[data-read]',async b=>{const {error}=await db.from('notifications').update({is_read:true}).eq('id',b.dataset.read).eq('recipient_id',user.id);if(error)throw Error(error.message);await render()});
}
async function makeLink(id){
 const {data,error}=await db.functions.invoke('invite-member',{body:{invitation_id:id}});
 if(error){let detail;try{detail=await error.context?.json()}catch{}throw Error(detail?.error||'Invitation service unavailable. Deploy the invite-member Edge Function.')}
 if(!data?.link||!data.link.startsWith('https://muni-kumar.github.io/dvaada-artha/#join='))throw Error('Invalid invitation link returned.');
 generatedLink={id,link:data.link};notify('Private link ready. Copy and share directly with the intended member.',true);
}
function paymentForm(members){
 return '<form id="paymentForm">'+(members?'<label>Member<select name="member" required>'+members.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.name)+'</option>').join('')+'</select></label>':'')+'<label>Amount (AED)<input name="amount" type="number" min=".01" step=".01" required></label><label>Actual payment date<input name="date" type="date" value="'+today()+'" max="'+today()+'" required></label><label>Transaction reference<input name="reference" required></label><label>Payment method<select name="method"><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option><option value="other">Other</option></select></label><label>Proof of payment (max 5 MB)<input name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label><button class="wide" type="submit">Submit for verification</button></form><p class="notice">Records external payments only. No money moves through this app.</p>';
}
async function screen(){
 if(page==='more')return section('Account','<p>'+esc(name(profile))+'</p><p class="muted">'+esc(profile.email)+'</p><button id="refresh" class="secondary">Refresh</button> <button id="logout" class="secondary">Sign out</button>')+section('Explore','<div class="grid">'+tile('schedule','Chit schedule')+tile('fund','Common fund')+tile('alerts','Notifications')+(admin?tile('late','Late charges')+tile('audit','Audit history')+tile('invite','Invitations')+tile('shortfall','Shortfalls'):'')+'</div>')+section('Release status',pending('Automatic late charges, common fund credits, shortfall reimbursements, email and background push alerts are pending. In-app alerts are available.'));
 if(!plan)return section('No plan','No accessible plan.');
 const p=plans.find(x=>x.id===plan),filter={plan_id:plan},own=admin?filter:{...filter,member_id:user.id};
 if(page==='home'){
   const rs=await rounds(),next=rs.find(r=>!r.winner_id);
   const balances=await q('member_balances',own),b=balances.find(x=>x.member_id===user.id);
   if(admin){const [members,payments]=await Promise.all([q('plan_members',filter),q('payments',filter)]);
   return '<section class="hero"><small>ADMIN DASHBOARD</small><h1>Welcome, '+esc(name(profile))+'</h1><div class="grid"><div><small>Registered members</small><div class="big">'+members.length+'/'+p.total_members+'</div></div><div><small>Pending payments</small><div class="big">'+payments.filter(x=>x.status==='pending').length+'</div></div></div></section>'+section('Manage plan','<div class="grid">'+tile('members','Manage members')+tile('invite','Invite member')+tile('draw','Manage draw')+tile('payments','Verify payments')+tile('schedule','Chit schedule')+tile('fund','Common fund')+tile('late','Late charges')+tile('alerts','Notifications')+tile('audit','Audit history')+tile('shortfall','Shortfalls')+'</div>')}
   const inst=await q('installments',{member_id:user.id}),byRound=new Map(inst.map(i=>[i.round_id,i]));
   const nextDue=rs.find(r=>r.due_date>=today()&&byRound.has(r.id));
   const won=rs.find(r=>r.winner_id===user.id);
   return '<section class="hero"><small>MEMBER DASHBOARD</small><h1>Welcome, '+esc(name(profile))+'</h1><small>Outstanding balance</small><div class="big">'+money(b?.outstanding_balance)+'</div><div class="divider" style="opacity:.2"></div><div class="grid"><div><small>Total paid</small><br><strong>'+money(b?.total_paid)+'</strong></div><div><small>Available credit</small><br><strong>'+money(b?.available_credit)+'</strong></div><div><small>Pending approval</small><br><strong>'+money(b?.pending_verification)+'</strong></div><div><small>Draw status</small><br><strong>'+(won?'Lifted in round '+won.round_number:'Not yet lifted')+'</strong></div></div></section>'+section('Next installment',nextDue?'<h3>'+money(byRound.get(nextDue.id).net_amount)+'</h3><p>Due '+date(nextDue.due_date)+'</p>':'<p>Amount confirmed after the draw.</p>')+section('Next draw',next?'<h3>Round '+next.round_number+'</h3><p>'+date(next.due_date)+' · '+money(next.lift_amount)+'</p>'+tile('draw','View draw interest'):'All draws finalized')+section('Quick actions','<div class="grid">'+tile('payments','My payments')+tile('schedule','Schedule')+tile('fund','Common fund')+tile('alerts','Notifications')+'</div>');
 }
 if(page==='schedule'){
   const rs=await rounds(),names=admin?await people():new Map(),inst=await q('installments',admin?{}:{member_id:user.id});
   return section('Chit schedule',rs.map(r=>{const mine=inst.find(i=>i.round_id===r.id&&i.member_id===user.id);return '<details><summary><strong>Round '+r.round_number+' · '+date(r.due_date)+'</strong><div class="row"><span>'+money(r.lift_amount)+' winner payout</span>'+status(r.status)+'</div></summary><p>Grace period ends '+date(r.grace_end_date)+'</p><p>Planned collection: '+money(Number(r.lift_amount)+Number(r.additional_payout_amount||0))+'</p>'+(Number(r.additional_payout_amount)>0?'<p>Additional payout: '+money(r.additional_payout_amount)+' to final member</p>':'')+(r.winner_id?'<p>Winner: '+esc(r.winner_id===user.id?'You':names.get(r.winner_id)?name(names.get(r.winner_id)):'Recorded')+'</p>':'<p>Winner not selected</p>')+(r.additional_payout_member_id?'<p>Additional recipient: '+esc(r.additional_payout_member_id===user.id?'You':names.get(r.additional_payout_member_id)?name(names.get(r.additional_payout_member_id)):'Recorded')+'</p>':'')+(mine?'<p>My discount: '+money(mine.share_amount)+'</p><p><strong>My contribution: '+money(mine.net_amount)+'</strong></p>':'')+'</details>'}).join('')||empty)
 }
 if(page==='draw'){
   const rs=await rounds(),next=rs.find(x=>!x.winner_id);if(!next)return section('Draw','All draws finalized.');
   const interests=await q('draw_interests',{round_id:next.id}),mine=interests.find(x=>x.member_id===user.id),winners=new Set(rs.map(r=>r.winner_id).filter(Boolean));
   let body='<h3>Round '+next.round_number+' · '+date(next.due_date)+'</h3><div class="big">'+money(next.lift_amount)+'</div><p class="notice">Winner payout</p>'+(Number(next.additional_payout_amount)>0?'<p>Additional payout to final member: '+money(next.additional_payout_amount)+'</p>':'');
   if(!admin){body+=winners.has(user.id)?'<p>You have already lifted.</p>':'<p>'+ (mine?.is_interested?'Interest registered':'Interest not registered')+'</p><button data-round="'+esc(next.id)+'" data-interest="'+(!mine?.is_interested)+'">'+(mine?.is_interested?'Withdraw interest':"I'm interested")+'</button>';return section('Next draw',body)}
   const [members,names]=await Promise.all([q('plan_members',filter),people()]);
   const registered=members.filter(m=>names.get(m.member_id)?.is_active),eligible=registered.filter(x=>!winners.has(x.member_id));
   body+='<p>'+registered.length+'/'+p.total_members+' active members · '+interests.filter(x=>x.is_interested).length+' interested</p>';
   body+=eligible.map(m=>{const yes=interests.some(x=>x.member_id===m.member_id&&x.is_interested);return '<article class="row"><span>'+esc(name(names.get(m.member_id)))+(yes?' · Interested':'')+'</span><button class="secondary" data-interest="'+(!yes)+'" data-round="'+esc(next.id)+'" data-member="'+esc(m.member_id)+'">'+(yes?'Withdraw':'Register')+'</button></article>'}).join('');
   body+='<div class="divider"></div><button id="previewDraw" class="wide" '+(registered.length!==p.total_members?'disabled':'')+'>Preview remaining draws (no changes)</button>';
   if(registered.length!==p.total_members)body+=pending('All '+p.total_members+' members must register before running the financial preview.');
   if(preview?.plan===plan&&preview?.round===next.id){
     body+='<div class="divider"></div><p><strong>Preview passed: no records saved.</strong></p><div class="tablewrap"><table><thead><tr><th>Round</th><th>Collection</th><th>Discount</th><th>Extra payout</th></tr></thead><tbody>'+preview.data.map(x=>'<tr><td>'+x.round+'</td><td>'+money(x.collection)+'</td><td>'+money(x.discounts)+'</td><td>'+money(x.additional_payout)+'</td></tr>').join('')+'</tbody></table></div><p class="notice">The real draw will select independently. No preview winner is shown.</p><button class="wide" data-finalize="'+esc(next.id)+'">Finalize actual draw</button>';
   }
   return section('Manage draw',body);
 }
 if(page==='payments'){
   const rows=await q('payments',own),names=admin?await people():new Map();
   const history=rows.sort((a,b)=>b.payment_date.localeCompare(a.payment_date)).map(r=>'<article><div class="row"><strong>'+money(r.amount)+'</strong>'+status(r.status)+'</div>'+(admin?'<p>'+esc(name(names.get(r.member_id)))+'</p>':'')+'<p>'+date(r.payment_date)+' · '+esc(r.transaction_reference)+'</p>'+(r.rejection_reason?'<p>'+esc(r.rejection_reason)+'</p>':'')+(r.proof_path?'<button class="secondary" data-proof="'+esc(r.proof_path)+'">View POP</button> ':'')+(admin&&r.status==='pending'?(r.member_id===user.id?'<p class="notice">Another admin must review your payment.</p>':'<button data-review="approve" data-id="'+esc(r.id)+'">Approve</button> <button class="secondary" data-review="reject" data-id="'+esc(r.id)+'">Reject</button>'):'')+(admin&&r.status==='approved'&&r.member_id!==user.id?'<button class="secondary" data-reverse="'+esc(r.id)+'">Reverse</button>':'')+'</article>').join('')||empty;
   if(admin){const members=(await q('plan_members',filter)).filter(m=>names.get(m.member_id)?.is_active).map(m=>({id:m.member_id,name:name(names.get(m.member_id))}));return section('Payment verification',history)+section('Record on behalf of member',paymentForm(members))}
   return section('Submit payment',paymentForm())+section('My payments',history);
 }
 if(page==='alerts'){const rows=(await q('notifications',{recipient_id:user.id})).sort((a,b)=>b.created_at.localeCompare(a.created_at));return section('Notifications',rows.map(n=>'<article><div class="row"><strong>'+esc(n.title)+'</strong>'+(n.is_read?'':'<span class="pill pending">New</span>')+'</div><p>'+esc(n.message)+'</p><p class="notice">'+date(n.created_at)+'</p>'+(!n.is_read?'<button class="secondary" data-read="'+esc(n.id)+'">Mark as read</button>':'')+'</article>').join('')||empty)+pending('These are in-app notifications. Background push and email delivery are not active.')}
 if(page==='fund'){const r=(await q('common_fund_balances',filter))[0],tx=await q('common_fund_transactions',filter);return '<section class="hero"><small>COMMON CHIT FUND</small><div class="big">'+money(r?.available_balance)+'</div><p>Utilization decided at closure.</p></section>'+section('Fund activity',tx.map(x=>'<article>'+money(x.amount)+' · '+esc(x.transaction_type)+'<p>'+esc(x.description)+'</p></article>').join('')||empty)+pending('Automatic credits for recovered late charges are not active.')}
 if(!admin)return section('Access restricted','Administrator access required.');
 if(page==='members'){const [names,members,balances]=await Promise.all([people(),q('plan_members',filter),q('member_balances',filter)]),adminCount=[...names.values()].filter(x=>x.role==='admin'&&x.is_active).length;return section('Members ('+members.length+'/'+p.total_members+')',members.map(m=>{const who=names.get(m.member_id),balance=balances.find(b=>b.member_id===m.member_id);return '<article><div class="row"><strong>'+esc(name(who))+'</strong><span class="pill">'+(who?.role==='admin'?'Admin + member':'Member')+'</span></div><p class="muted">'+esc(who?.email)+'</p><p>Outstanding: '+money(balance?.outstanding_balance)+'</p>'+(m.member_id!==user.id&&who?.role==='member'&&adminCount<3?'<button class="secondary" data-promote="'+esc(m.member_id)+'">Grant admin access</button>':'')+'</article>'}).join('')||empty)+section('Registration',tile('invite','Manage invitations'))}
 if(page==='invite'){const rows=await q('member_invitations',filter);return (generatedLink?section('Private invitation link','<p>Copy this link and share it individually with the invited member. Anyone holding an unused activation link may activate the account. Do not share it in the group.</p><textarea rows="3" readonly id="inviteLinkText" class="linkbox">'+esc(generatedLink.link)+'</textarea><button id="copyLink" class="wide">Copy invitation link</button><p class="notice">No email is sent.</p>'):'')+section('Invite member','<form id="inviteForm"><label>Full name<input name="name" required></label><label>Email<input name="email" type="email" required></label><label>Phone (optional)<input name="phone" type="tel"></label><button class="wide" type="submit">Create private invitation</button></form><p class="notice">Creates the invitation and generates a link for private WhatsApp sharing.</p>')+section('Invitations',rows.map(x=>{const expired=x.status==='pending'&&Date.parse(x.expires_at)<=Date.now(),active=x.status==='pending'&&!expired;return '<article><div class="row"><strong>'+esc(x.full_name)+'</strong>'+status(expired?'expired':x.status)+'</div><p>'+esc(x.email)+'</p><p class="notice">Expires '+date(x.expires_at)+'</p>'+(active?'<button data-invite-link="'+esc(x.id)+'">Generate link</button> ':'')+(['pending','expired'].includes(x.status)?'<button class="secondary" data-renew="'+esc(x.id)+'">Renew</button> <button class="secondary" data-revoke="'+esc(x.id)+'">Revoke</button>':'')+'</article>'}).join('')||empty)}
 if(page==='late'){const [rows,names]=await Promise.all([q('late_payment_charges',filter),people()]);return section('Late charges',rows.map(x=>'<article>'+esc(name(names.get(x.member_id)))+' · '+money(x.amount)+'<p>'+date(x.charge_date)+' · '+esc(x.status)+'</p>'+(x.status==='active'&&x.member_id!==user.id?'<button class="secondary" data-waive="'+esc(x.id)+'">Waive</button>':'')+'</article>').join('')||empty)+pending('Automatic charge generation is paused until lifted-member eligibility and backdated payment reconciliation are corrected.')}
 if(page==='audit'){const rows=await q('audit_logs');return section('Audit history',rows.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).map(x=>'<article>'+esc(x.action)+'<p>'+date(x.created_at)+' · '+esc(x.entity_type)+'</p></article>').join('')||empty)}
 if(page==='shortfall'){const rs=await rounds(),ids=new Set(rs.map(r=>r.id)),rows=(await q('payment_shortfalls')).filter(x=>ids.has(x.round_id));return section('Shortfalls',rows.map(x=>'<article>'+money(x.shortfall_amount)+' · '+esc(x.status)+'</article>').join('')||empty)+pending('Contribution confirmation, reimbursement and credit posting are not active.')}
 return section('Not available','Screen not available.');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(!b)return;action(async()=>{page=b.dataset.page;if(page!=='invite')generatedLink=null;await render();window.scrollTo(0,0)})(e)});
start().catch(e=>{notify(e.message);app.textContent='Unable to load. Refresh to retry.'});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
