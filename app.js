const SEED={settings:{savings:200,anchor:"2025-04-04"},
income:[{id:"dakota",name:"Dakota",freq:"Bi-Weekly",amount:1300,order:1},{id:"alex",name:"Alex",freq:"Bi-Weekly",amount:1100,order:2}],
bills:[["Utilities","Electric","Monthly",1,150],["Utilities","Trash","Quarterly",1,72],["Debt","Chase Credit Card","Monthly",4,100],["Utilities","AT&T","Monthly",5,125.19],["Home","Mortgage","Monthly",7,1887.6],["Entertainment","Netflix","Monthly",10,21.07],["Pets","Vet","Monthly",12,98.5],["Debt","Car Payment","Monthly",13,null,1],["Utilities","Water","Monthly",14,100],["Entertainment","Hulu & Disney+","Monthly",17,13.38],["Utilities","Car Insurance","Monthly",21,229.64],["Entertainment","HBO","Monthly",27,3],["Subscriptions","BarkBox","Monthly",null,null,1],["Entertainment","Crunchyroll","Yearly",null,139.99],["Subscriptions","MeUndies","Monthly",null,null,1],["Debt","Citi Credit Card","Monthly",null,null,1],["Home","Lawn Care","Bi-Weekly",null,50],["Subscriptions","Google Home","Yearly",null,100],["Subscriptions","Sam's Club","Yearly",null,120]]
 .map((b,i)=>({id:"b"+(i+1),category:b[0],name:b[1],freq:b[2],day:b[3],amount:b[4],notes:"",paused:!!b[5]}))};

const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const $$=v=>money.format(v||0);
const fmtD=(d,o={weekday:"short",month:"short",day:"numeric"})=>d.toLocaleDateString("en-US",o);
const DAY=864e5;
const addDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const diff=(a,b)=>Math.round((a-b)/DAY);
const today=()=>{const t=new Date();return new Date(t.getFullYear(),t.getMonth(),t.getDate())};
const parseYMD=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||"");return m?new Date(+m[1],m[2]-1,+m[3]):new Date(2025,3,4)};
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const PER_YEAR={Weekly:52,"Bi-Weekly":26,Monthly:12,Quarterly:4,Yearly:1};
const monthly=(f,a)=>(+a||0)*(PER_YEAR[f]||0)/12;
const num=v=>v===""||v==null||isNaN(+v)?null:+v;

let S={bills:[],income:[],settings:{...SEED.settings}};
let mode="loading",view=0;
const got={bills:false,income:false,settings:false};

function nextPayday(){const a=parseYMD(S.settings.anchor),n=Math.max(0,Math.ceil(diff(today(),a)/14));return addDays(a,14*n)}
function chargeOnOrAfter(day,start){
  const clamp=(y,m)=>new Date(y,m,Math.min(day,new Date(y,m+1,0).getDate()));
  let d=clamp(start.getFullYear(),start.getMonth());
  if(d<start)d=clamp(start.getFullYear(),start.getMonth()+1);
  return d}
function billsInWindow(start){
  const end=addDays(start,14);
  return S.bills.filter(b=>!b.paused&&b.freq==="Monthly"&&b.day).map(b=>({b,date:chargeOnOrAfter(+b.day,start)})).filter(x=>x.date<end).sort((x,y)=>x.date-y.date)}
function totals(){
  const inc=S.income.reduce((s,i)=>s+monthly(i.freq,i.amount),0);
  const act=S.bills.filter(b=>!b.paused),pz=S.bills.filter(b=>b.paused);
  const exp=act.reduce((s,b)=>s+monthly(b.freq,b.amount),0);
  const sav=+S.settings.savings||0,people=Math.max(1,S.income.length);
  const fun=inc-exp-sav;
  return{inc,exp,sav,fun,each:fun/people,people,paused:pz.reduce((s,b)=>s+monthly(b.freq,b.amount),0),pausedN:pz.length,missing:act.filter(b=>num(b.amount)==null)}}

function renderSummary(){
  const t=totals();
  $("#funEach").textContent=$$(t.each);
  const parts=[["Bills",t.exp,"#111"],["Savings",t.sav,"#9a9a94"],...S.income.map((p,i)=>[`${p.name||"Person "+(i+1)}'s fun money`,Math.max(0,t.fun)/t.people,i%2?"#ffe600":"#fff3a0"])];
  const whole=Math.max(t.inc,parts.reduce((s,p)=>s+p[1],0))||1;
  $("#split").innerHTML=parts.map(p=>`<div style="width:${(p[1]/whole*100).toFixed(2)}%;background:${p[2]}" title="${esc(p[0])}: ${esc($$(p[1]))}"></div>`).join("");
  $("#legend").innerHTML=parts.map(p=>`<span><i style="background:${p[2]}"></i>${esc(p[0])} <b class="num">${esc($$(p[1]))}</b></span>`).join("");
  $("#stats").innerHTML=[["Monthly income",t.inc],["Monthly bills",t.exp],["Left after bills",t.inc-t.exp],["Fun money total",t.fun]].map(([l,v])=>`<div><b class="num">${esc($$(v))}</b><span>${l}</span></div>`).join("");
  let a="";
  if(t.fun<0)a+=`<div class="alert">Bills and savings are more than income by <b class="num">${esc($$(-t.fun))}</b> a month.</div>`;
  if(t.missing.length)a+=`<div class="alert">${t.missing.length} active bill${t.missing.length>1?"s have":" has"} no amount: ${t.missing.map(b=>esc(b.name)).join(", ")}.</div>`;
  if(t.pausedN)a+=`<div class="alert" style="background:var(--bg);border:1px solid var(--line)">${t.pausedN} paused bill${t.pausedN>1?"s":""} not counted${t.paused?`: <b class="num">${esc($$(t.paused))}</b> a month`:""}.</div>`;
  $("#alerts").innerHTML=a}

function renderPaycheck(){
  const P=addDays(nextPayday(),14*view),items=billsInWindow(P),due=items.reduce((s,x)=>s+(+x.b.amount||0),0);
  const check=S.income.reduce((s,i)=>s+monthly(i.freq,i.amount)*12/26,0);
  $("#payLabel").textContent=view?"The paycheck after":"Next paycheck";
  $("#payTitle").textContent=`${fmtD(P,{weekday:"long",month:"long",day:"numeric"})} – ${fmtD(addDays(P,13),{month:"short",day:"numeric"})}`;
  $("#pNext").setAttribute("aria-pressed",!view);$("#pAfter").setAttribute("aria-pressed",!!view);
  let h="";
  for(let i=0;i<14;i++){const d=addDays(P,i),here=items.filter(x=>+x.date===+d);
    h+=`<div class="day${i===0?" pay":""}"><div class="d">${i===0?"Payday":fmtD(d,{weekday:"short"})}</div><div class="n">${d.getDate()}</div>${here.map(x=>`<div class="chip">${esc(x.b.name)}<span class="num">${x.b.amount==null?"no amount":esc($$(x.b.amount))}</span></div>`).join("")}</div>`}
  $("#strip").innerHTML=h;
  $("#plist").innerHTML=items.map(x=>`<div><span class="mute">${esc(fmtD(x.date))}</span><b>${esc(x.b.name)}</b><span class="num">${x.b.amount==null?"no amount":esc($$(x.b.amount))}</span></div>`).join("")||`<div><span></span><span class="mute">No bills due from this check.</span><span></span></div>`;
  $("#ptot").innerHTML=[["Combined paycheck",check],[`Due from this check (${items.length} bills)`,due],["Left after these bills",check-due]].map(([l,v])=>`<div><b class="num">${esc($$(v))}</b><span>${esc(l)}</span></div>`).join("")}

function renderBills(){
  const q=$("#q").value.trim().toLowerCase(),f=$("#filt").value,P=nextPayday();
  const list=S.bills.filter(b=>(f==="all"||(f==="paused")===!!b.paused)&&(!q||`${b.name} ${b.category} ${b.notes}`.toLowerCase().includes(q)))
    .sort((a,b)=>(a.day||99)-(b.day||99)||String(a.name).localeCompare(b.name));
  $("#cats").innerHTML=[...new Set(S.bills.map(b=>b.category).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join("");
  if(!S.bills.length){$("#bills").innerHTML=`<div class="empty"><p>No bills yet.</p>${mode!=="loading"?`<button class="btn solid" id="seed">Load the bills from my spreadsheet</button>`:""}</div>`;const s=$("#seed");if(s)s.onclick=seedDb;return}
  if(!list.length){$("#bills").innerHTML=`<div class="empty">No bills match.</div>`;return}
  $("#bills").innerHTML=`<table class="bt"><thead><tr><th>Bill</th><th>Frequency</th><th class="r">Day</th><th class="r">Amount</th><th class="r">Per month</th><th>Paid from</th><th>Paused</th><th></th></tr></thead><tbody>${list.map(b=>{
    const w=!b.paused&&b.freq==="Monthly"&&b.day?chargeOnOrAfter(+b.day,P):null,win=w?addDays(P,14*Math.floor(diff(w,P)/14)):null;
    return `<tr class="${b.paused?"paused":""}${!b.paused&&num(b.amount)==null?" missing":""}"><td><b>${esc(b.name)}</b><span class="cat">${esc(b.category)}</span><span class="meta">${esc([b.freq,b.day?"day "+b.day:"",win?fmtD(win,{month:"short",day:"numeric"})+" check":""].filter(Boolean).join(" · "))}</span></td><td class="wide">${esc(b.freq)}</td><td class="r num wide">${b.day?esc(b.day):"—"}</td><td class="r num amt">${num(b.amount)==null?"—":esc($$(b.amount))}</td><td class="r num wide">${esc($$(monthly(b.freq,b.amount)))}</td><td class="num wide">${win?esc(fmtD(win,{month:"short",day:"numeric"}))+" check":"—"}</td><td class="keep"><button class="sw" role="switch" aria-checked="${!!b.paused}" aria-label="Pause ${esc(b.name)}" data-p="${esc(b.id)}"></button></td><td class="keep"><button class="lnk" data-e="${esc(b.id)}">Edit</button></td></tr>`}).join("")}</tbody></table>`}

function renderIncome(){
  $("#income").innerHTML=S.income.map(i=>`<div class="inc" data-i="${esc(i.id)}"><input aria-label="Name" data-k="name" value="${esc(i.name)}"><select aria-label="How often" data-k="freq">${Object.keys(PER_YEAR).map(f=>`<option${f===i.freq?" selected":""}>${f}</option>`).join("")}</select><input aria-label="Amount per paycheck" data-k="amount" type="number" step="0.01" inputmode="decimal" value="${esc(i.amount??"")}"><button class="lnk" data-x="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">Remove</button></div>`).join("")||`<p class="mute">No income added.</p>`;
  if(document.activeElement!==$("#sav"))$("#sav").value=S.settings.savings??"";
  if(document.activeElement!==$("#anchor"))$("#anchor").value=S.settings.anchor||""}

function render(){renderSummary();renderPaycheck();renderBills();
  if(!$("#income").contains(document.activeElement))renderIncome();
  $("#status").textContent=mode==="db"?`Saved and shared · next payday ${fmtD(nextPayday())}`:mode==="local"?"Demo mode: Firebase isn't set up, so changes stay in this browser":"Loading your bills…"}

/* ---------- storage: Firebase (Google Sign-In + Firestore), or this browser in demo mode ---------- */
import { firebaseConfig, HOUSEHOLD } from "./firebase-config.js";
const FB="https://www.gstatic.com/firebasejs/11.0.2/";
let fs=null,api=null,unsubs=[];
const uid=()=>(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2)).replace(/-/g,"").slice(0,16);
const clean=o=>{const r={...o};delete r.id;return r};
const LS="household-budget-demo";
function saveLocal(){if(mode==="local")try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}
const ref={
  col:c=>api.collection(fs,"households",HOUSEHOLD,c),
  doc:(c,id)=>api.doc(fs,"households",HOUSEHOLD,c,id),
  home:()=>api.doc(fs,"households",HOUSEHOLD)};
async function put(col,obj){
  const arr=col==="bills"?S.bills:S.income,i=arr.findIndex(x=>x.id===obj.id);
  if(i<0)arr.push(obj);else arr[i]=obj;render();saveLocal();
  if(mode==="db")try{await api.setDoc(ref.doc(col,obj.id),clean(obj))}catch(e){fail(e)}}
async function remove(col,id){
  if(col==="bills")S.bills=S.bills.filter(x=>x.id!==id);else S.income=S.income.filter(x=>x.id!==id);render();saveLocal();
  if(mode==="db")try{await api.deleteDoc(ref.doc(col,id))}catch(e){fail(e)}}
let setT=null;
function putSettings(patch){Object.assign(S.settings,patch);render();saveLocal();
  if(mode==="db"){clearTimeout(setT);setT=setTimeout(async()=>{try{await api.setDoc(ref.home(),{...S.settings})}catch(e){fail(e)}},500)}}
function fail(e){const msg=String(e&&(e.code||e.message||e));
  if(/permission/i.test(msg))return lock("This Google account isn't on the list of people allowed to use this budget. Sign in with another account, or add this email to the Firestore rules.");
  $("#status").textContent="Couldn't save that change. Check your connection and try again."}
async function seedDb(){
  for(const b of SEED.bills)await put("bills",{...b});
  if(!S.income.length)for(const i of SEED.income)await put("income",{...i});
  putSettings({...SEED.settings})}
function useLocal(){mode="local";let saved=null;try{saved=JSON.parse(localStorage.getItem(LS)||"null")}catch(e){}
  S=saved&&Array.isArray(saved.bills)?saved:structuredClone(SEED);document.body.classList.remove("locked");render()}

function lock(msg){document.body.classList.add("locked");$("#gateMsg").textContent=msg||"";
  unsubs.forEach(u=>u());unsubs=[];S={bills:[],income:[],settings:{...SEED.settings}};mode="loading"}
function listen(){
  const got={bills:false,income:false,settings:false};
  const ready=k=>{got[k]=true;if(got.bills&&got.income&&got.settings){mode="db";document.body.classList.remove("locked")}render()};
  unsubs=[
   api.onSnapshot(ref.col("bills"),s=>{S.bills=s.docs.map(d=>({id:d.id,...d.data()}));ready("bills")},fail),
   api.onSnapshot(ref.col("income"),s=>{S.income=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready("income")},fail),
   api.onSnapshot(ref.home(),s=>{if(s.exists())S.settings={...SEED.settings,...s.data()};ready("settings")},fail)]}

(async()=>{
  if(!firebaseConfig||!firebaseConfig.apiKey||/PASTE/i.test(firebaseConfig.apiKey)){useLocal();$("#acct").hidden=true;return}
  try{
    const [app,auth,store]=await Promise.all(["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(f=>import(FB+f)));
    api={...auth,...store};
    const fbApp=app.initializeApp(firebaseConfig),authObj=auth.getAuth(fbApp);fs=store.getFirestore(fbApp);
    const provider=new auth.GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});
    $("#signIn").onclick=async()=>{$("#gateMsg").textContent="";try{await auth.signInWithPopup(authObj,provider)}catch(e){
      if(!/popup-closed|cancelled-popup/.test(e.code||""))$("#gateMsg").textContent="Sign-in didn't finish: "+(e.code||e.message)}};
    $("#signOut").onclick=()=>auth.signOut(authObj);
    auth.onAuthStateChanged(authObj,u=>{
      $("#who").textContent=u?(u.email||u.displayName||""):"";$("#signOut").hidden=!u;
      if(u){$("#gateMsg").textContent="Loading your bills…";listen()}else lock("")});
  }catch(e){lock("Couldn't load Firebase. Check your internet connection and firebase-config.js, then reload.")}
})();

/* ---------- events ---------- */
let editing=null;
function openBill(b){editing=b?{...b}:{id:uid(),category:"",name:"",freq:"Monthly",day:null,amount:null,notes:"",paused:false};
  const f=$("#frm");$("#dlgT").textContent=b?"Edit bill":"Add a bill";
  f.name.value=editing.name||"";f.category.value=editing.category||"";f.freq.value=editing.freq||"Monthly";
  f.amount.value=editing.amount??"";f.day.value=editing.day??"";f.notes.value=editing.notes||"";f.paused.checked=!!editing.paused;
  $("#del").style.visibility=b?"visible":"hidden";$("#dlg").showModal();f.name.focus()}
$("#frm").addEventListener("submit",e=>{e.preventDefault();const f=e.target;
  const day=num(f.day.value);
  put("bills",{...editing,name:f.name.value.trim(),category:f.category.value.trim(),freq:f.freq.value,amount:num(f.amount.value),day:day?Math.min(31,Math.max(1,Math.round(day))):null,notes:f.notes.value.trim(),paused:f.paused.checked});
  $("#dlg").close()});
$("#cancel").onclick=()=>$("#dlg").close();
$("#del").onclick=()=>{const d=$("#del");if(d.dataset.sure){remove("bills",editing.id);$("#dlg").close()}else{d.dataset.sure=1;d.textContent="Tap again to delete"}};
$("#dlg").addEventListener("close",()=>{const d=$("#del");delete d.dataset.sure;d.textContent="Delete"});
$("#addBill").onclick=()=>openBill(null);
$("#bills").addEventListener("click",e=>{const p=e.target.closest("[data-p]"),ed=e.target.closest("[data-e]");
  if(p){const b=S.bills.find(x=>x.id===p.dataset.p);if(b)put("bills",{...b,paused:!b.paused})}
  if(ed){const b=S.bills.find(x=>x.id===ed.dataset.e);if(b)openBill(b)}});
$("#q").addEventListener("input",renderBills);$("#filt").addEventListener("change",renderBills);
$("#pNext").onclick=()=>{view=0;renderPaycheck()};$("#pAfter").onclick=()=>{view=1;renderPaycheck()};
$("#income").addEventListener("change",e=>{const row=e.target.closest("[data-i]"),k=e.target.dataset.k;if(!row||!k)return;
  const i=S.income.find(x=>x.id===row.dataset.i);if(!i)return;
  put("income",{...i,[k]:k==="amount"?num(e.target.value):e.target.value})});
$("#income").addEventListener("click",e=>{const x=e.target.closest("[data-x]");if(!x)return;
  if(x.dataset.sure){remove("income",x.dataset.x);renderIncome()}else{x.dataset.sure=1;x.textContent="Tap again"}});
$("#addInc").onclick=()=>{put("income",{id:uid(),name:"",freq:"Bi-Weekly",amount:null,order:S.income.length+1});renderIncome();const r=$("#income .inc:last-child input");if(r)r.focus()};
$("#sav").addEventListener("input",e=>putSettings({savings:num(e.target.value)??0}));
$("#anchor").addEventListener("change",e=>{if(e.target.value)putSettings({anchor:e.target.value})});
render();