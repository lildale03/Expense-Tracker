const DEFAULTS={anchor:"2025-01-03"};
// Generic example data for visitors who want to try the site. No one's real budget is in this file.
const SAMPLE={settings:{anchor:"2025-01-03"},
plan:[{id:"pl1",name:"Savings",amount:300,unit:"$",color:"#30a46c",order:1},{id:"pl2",name:"Person 1 spending",amount:25,unit:"%",color:"#3e63dd",order:2},{id:"pl3",name:"Person 2 spending",amount:25,color:"#e93d82",unit:"%",order:3}],
income:[{id:"p1",name:"Person 1",freq:"Weekly",amount:650,anchor:"2025-01-03",order:1},{id:"p2",name:"Person 2",freq:"Bi-Weekly",amount:1200,anchor:"2025-01-10",order:2}],
bills:[["Home","Rent","Monthly",1,1500],["Utilities","Electric","Monthly",8,120],["Utilities","Internet","Monthly",12,70],["Utilities","Phone","Monthly",15,90],["Debt","Credit Card","Monthly",20,150],["Utilities","Car Insurance","Monthly",24,140],["Entertainment","Streaming","Monthly",27,18],["Subscriptions","Gym","Monthly",5,40,1],["Subscriptions","Warehouse Club","Yearly",null,65,0,"2025-03-14"]]
 .map((b,i)=>({id:"s"+(i+1),category:b[0],name:b[1],freq:b[2],day:b[3],amount:b[4],date:b[6]||null,notes:"",paused:!!b[5]}))};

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

let S={bills:[],income:[],plan:[],settings:{...DEFAULTS}};
let mode="loading",where="";
const got={bills:false,income:false,settings:false};

const dim=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
const DOW=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
/* Each income has its own schedule: freq + anchor (any real payday, YYYY-MM-DD); monthly pay may also set payDom. */
const incAnchor=i=>parseYMD(i.anchor||S.settings.anchor||DEFAULTS.anchor);
/* dates between from and to (inclusive) for a schedule: freq + anchor date (+ optional day of month) */
function scheduleDates(freq,a,domIn,from,to){const out=[];
  if(freq==="Weekly"||freq==="Bi-Weekly"){const st=freq==="Weekly"?7:14;let p=addDays(a,st*Math.ceil(diff(from,a)/st));while(p<=to){out.push(p);p=addDays(p,st)}return out}
  const step=freq==="Quarterly"?3:freq==="Yearly"?12:1,dom=+domIn||a.getDate();
  for(let m=new Date(from.getFullYear(),from.getMonth(),1);m<=to;m=new Date(m.getFullYear(),m.getMonth()+1,1)){
    const mo=(m.getFullYear()-a.getFullYear())*12+m.getMonth()-a.getMonth();if(((mo%step)+step)%step)continue;
    const d=new Date(m.getFullYear(),m.getMonth(),Math.min(dom,dim(m)));if(d>=from&&d<=to)out.push(d)}
  return out}
const paysOf=(i,from,to)=>scheduleDates(i.freq,incAnchor(i),i.payDom,from,to);
const isYMD=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
/* a bill's charge dates: monthly bills use their charge day, other bills repeat from their charge date */
function billDates(b,from,to){if(b.paused)return[];
  if(b.freq==="Monthly")return b.day?scheduleDates("Monthly",from,+b.day,from,to):[];
  return isYMD(b.date)?scheduleDates(b.freq,parseYMD(b.date),null,from,to):[]}
const nextCharge=b=>billDates({...b,paused:false},today(),addDays(today(),400))[0]||null;
function payEvents(from,to){const map=new Map();
  for(const i of S.income)for(const d of paysOf(i,from,to)){const k=+d;if(!map.has(k))map.set(k,{date:d,people:[],total:0});const e=map.get(k);e.people.push(i);e.total+=+i.amount||0}
  return[...map.values()].sort((a,b)=>a.date-b.date)}
const nextPayAfter=d=>(payEvents(addDays(d,1),addDays(d,400))[0]||{}).date||null;
const payOnOrBefore=d=>{const e=payEvents(addDays(d,-400),d);return e.length?e[e.length-1].date:null};
function nextPayday(){const t=today();return(payEvents(t,addDays(t,400))[0]||{}).date||t}
const who=e=>e.people.map((p,i)=>p.name||"Income "+(i+1)).join(" & ");
function scheduleText(i){const a=incAnchor(i);
  return i.freq==="Weekly"?`every ${DOW[a.getDay()]}`:i.freq==="Bi-Weekly"?`every other ${DOW[a.getDay()]}`:i.freq==="Monthly"?`on day ${+i.payDom||a.getDate()} of each month`:i.freq==="Quarterly"?"every 3 months":"once a year"}
function chargeOnOrAfter(day,start){
  const clamp=(y,m)=>new Date(y,m,Math.min(day,new Date(y,m+1,0).getDate()));
  let d=clamp(start.getFullYear(),start.getMonth());
  if(d<start)d=clamp(start.getFullYear(),start.getMonth()+1);
  return d}
function billsInWindow(start){
  const end=nextPayAfter(start)||addDays(start,14);
  return S.bills.filter(b=>!b.paused&&b.freq==="Monthly"&&b.day).map(b=>({b,date:chargeOnOrAfter(+b.day,start)})).filter(x=>x.date<end).sort((x,y)=>x.date-y.date)}
function totals(){
  const inc=S.income.reduce((s,i)=>s+monthly(i.freq,i.amount),0);
  const act=S.bills.filter(b=>!b.paused),pz=S.bills.filter(b=>b.paused);
  const exp=act.reduce((s,b)=>s+monthly(b.freq,b.amount),0),extra=inc-exp;
  const cm=planColorMap(),plan=(S.plan||[]).map(p=>({...p,color:cm[p.id],value:p.unit==="%"?Math.max(0,extra)*(+p.amount||0)/100:(+p.amount||0)}));
  const planned=plan.reduce((s,p)=>s+p.value,0);
  return{inc,exp,extra,plan,planned,unplanned:extra-planned,paused:pz.reduce((s,b)=>s+monthly(b.freq,b.amount),0),pausedN:pz.length,missing:act.filter(b=>num(b.amount)==null)}}

let chartMode=(()=>{try{return localStorage.getItem("household-budget-chart")==="pie"?"pie":"bar"}catch(e){return"bar"}})();
const PALETTE=[["#e5484d","Red"],["#f76b15","Orange"],["#f4c430","Saffron"],["#ffe14d","Lemon"],["#7cb342","Lime"],["#30a46c","Green"],
  ["#12a594","Teal"],["#05a2c2","Cyan"],["#0091ff","Sky"],["#3e63dd","Indigo"],["#6e56cf","Violet"],["#8e4ec6","Purple"],
  ["#e93d82","Pink"],["#ad7f58","Brown"],["#8d8d86","Gray"],["#2f3b4c","Slate"]];
const validColor=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():null;
/* each plan line's color: its saved color, or (if it has none yet) the first palette color nobody else uses */
function planColorMap(){const m={},used=new Set((S.plan||[]).map(p=>validColor(p.color)).filter(Boolean));
  (S.plan||[]).forEach((p,i)=>{let c=validColor(p.color);if(!c){c=(PALETTE.find(x=>!used.has(x[0]))||PALETTE[i%PALETTE.length])[0];used.add(c)}m[p.id]=c});return m}
function randomUnused(extraUsed=[]){const used=new Set([...Object.values(planColorMap()),...extraUsed]);
  const free=PALETTE.map(x=>x[0]).filter(c=>!used.has(c));const pool=free.length?free:PALETTE.map(x=>x[0]);return pool[Math.floor(Math.random()*pool.length)]}
function renderSummary(){
  const t=totals();
  $("#funEach").textContent=$$(t.extra);
  const parts=[["Bills",t.exp,"var(--billc)"],...t.plan.map(p=>[p.name||"Untitled",p.value,p.color])];
  if(t.unplanned>0)parts.push(["Not planned yet",t.unplanned,chartMode==="pie"?"color-mix(in srgb,var(--ink) 9%,var(--bg))":"transparent"]);
  const whole=Math.max(t.inc,parts.reduce((s,p)=>s+p[1],0))||1;
  const shown=parts.filter(p=>p[1]>0),isPie=chartMode==="pie";
  $("#chartwrap").classList.toggle("pie",isPie);$("#split").hidden=isPie;$("#pie").hidden=!isPie;
  for(const b of document.querySelectorAll("#chartSeg [data-chart]"))b.setAttribute("aria-pressed",b.dataset.chart===chartMode);
  if(isPie){const R=70,C=2*Math.PI*R,gap=shown.length>1?1.5:0;let off=0;
    const segs=shown.map(p=>{const len=p[1]/whole*C,seg=`<circle r="${R}" cx="90" cy="90" fill="none" stroke="${p[2]}" stroke-width="30" stroke-dasharray="${Math.max(0,len-gap).toFixed(2)} ${(C-Math.max(0,len-gap)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 90 90)"><title>${esc(p[0])}: ${esc($$(p[1]))}</title></circle>`;off+=len;return seg}).join("");
    $("#pie").innerHTML=`<svg viewBox="0 0 180 180">${segs}<text x="90" y="84" text-anchor="middle" class="pieC1">Monthly income</text><text x="90" y="108" text-anchor="middle" class="pieC2 num">${esc("$"+Math.round(t.inc).toLocaleString("en-US"))}</text></svg>`}
  else $("#split").innerHTML=shown.map(p=>`<div style="width:${(p[1]/whole*100).toFixed(2)}%;background:${p[2]}" title="${esc(p[0])}: ${esc($$(p[1]))}"></div>`).join("");
  $("#legend").innerHTML=parts.map(p=>`<span><i style="background:${p[2]}"></i>${esc(p[0])} <span class="v"><b class="num">${esc($$(p[1]))}</b>${isPie&&whole?` <span class="mute">${Math.round(p[1]/whole*100)}%</span>`:""}</span></span>`).join("");
  $("#stats").innerHTML=[["Monthly income",t.inc],["Monthly bills",t.exp],["Planned",t.planned],["Not planned yet",t.unplanned]].map(([l,v])=>`<div><b class="num${v<0?" neg":""}">${esc($$(v))}</b><span>${l}</span></div>`).join("");
  let a="";
  if(!S.bills.length&&!S.income.length&&mode!=="loading")a+=`<div class="alert" style="background:var(--bg);border:1.5px solid var(--ink)"><b>New here?</b> Add your take-home pay under Income at the bottom, then add your bills. ${mode==="local"?"Everything stays in this browser unless you sign in.":"Changes save to your account automatically."}</div>`;
  if(t.extra<0)a+=`<div class="alert">Bills are more than income by <b class="num">${esc($$(-t.extra))}</b> a month.</div>`;
  else if(t.unplanned<-0.005)a+=`<div class="alert">Your plan is <b class="num">${esc($$(-t.unplanned))}</b> more than your extra money.</div>`;
  if(t.missing.length)a+=`<div class="alert">${t.missing.length} active bill${t.missing.length>1?"s have":" has"} no amount: ${t.missing.map(b=>esc(b.name)).join(", ")}.</div>`;
  if(t.pausedN)a+=`<div class="alert" style="background:var(--bg);border:1px solid var(--line)">${t.pausedN} paused bill${t.pausedN>1?"s":""} not counted${t.paused?`: <b class="num">${esc($$(t.paused))}</b> a month`:""}.</div>`;
  $("#alerts").innerHTML=a}

let calM=null;
const sameDay=(a,b)=>+a===+b;
function billsOn(d){return S.bills.filter(b=>billDates(b,d,d).length)}
const paydaysIn=m=>payEvents(m,new Date(m.getFullYear(),m.getMonth()+1,0));
const shortMoney=v=>v>=1000?"$"+(v/1000).toFixed(v>=10000?0:1).replace(/\.0$/,"")+"k":"$"+Math.round(v);
function renderPaycheck(){
  const t=today();
  if(!calM)calM=new Date(t.getFullYear(),t.getMonth(),1);
  $("#calTitle").textContent=calM.toLocaleDateString("en-US",{month:"long",year:"numeric"});
  const start=addDays(calM,-calM.getDay()),lastDay=new Date(calM.getFullYear(),calM.getMonth()+1,0),end=addDays(lastDay,6-lastDay.getDay());
  const evs=new Map(payEvents(start,end).map(e=>[+e.date,e]));
  let h=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="dow">${d}</div>`).join("");
  for(let d=start;d<=end;d=addDays(d,1)){
    const ev=evs.get(+d),bills=billsOn(d),pay=!!ev,out=d.getMonth()!==calM.getMonth();
    const tot=bills.reduce((s,b)=>s+(+b.amount||0),0);
    h+=`<div class="cell${out?" out":""}${pay?" pay":""}${sameDay(d,t)?" today":""}" aria-label="${esc(fmtD(d,{weekday:"long",month:"long",day:"numeric"}))}${pay?", payday for "+esc(who(ev)):""}${bills.length?`, ${bills.length} bill${bills.length>1?"s":""}`:""}"><span class="n">${d.getDate()}</span>${pay?`<span class="pd">Payday · ${esc(who(ev))}</span>`:""}${bills.map(b=>`<button class="chip" data-e="${esc(b.id)}">${esc(b.name)}<span class="num">${b.amount==null?"no amount":esc($$(b.amount))}</span></button>`).join("")}${tot?`<div class="tot num">${esc(shortMoney(tot))}</div>`:""}</div>`}
  $("#cal").innerHTML=h;
  // phone agenda: the month's paydays and bills, by date
  let ag="";
  for(let d=new Date(calM);d<=lastDay;d=addDays(d,1)){
    const ev=evs.get(+d);if(ev)ag+=`<div><span class="d">${esc(fmtD(d))}</span><b class="w">Payday · ${esc(who(ev))}</b><span class="a num">${esc($$(ev.total))}</span></div>`;
    for(const b of billsOn(d))ag+=`<div><span class="d">${esc(fmtD(d))}</span><span class="w">${esc(b.name)}</span><span class="a num">${b.amount==null?"—":esc($$(b.amount))}</span></div>`}
  $("#agenda").innerHTML=ag||`<div><span class="mute">No bills this month.</span></div>`;
  $("#checkAmt").textContent=S.income.length?"Paydays: "+S.income.map(i=>`${i.name||"Income"} ${scheduleText(i)}`).join(" · "):"";}

/* sorting & grouping (remembered per device) */
const chargeKey=b=>{const n=nextCharge(b);return n?diff(n,today()):9999};
const SORTS={day:["Next charge",(a,b)=>chargeKey(a)-chargeKey(b)],name:["Name",(a,b)=>String(a.name||"").localeCompare(String(b.name||""))],
  amount:["Amount",(a,b)=>(+a.amount||0)-(+b.amount||0)],monthly:["Per month",(a,b)=>monthly(a.freq,a.amount)-monthly(b.freq,b.amount)],
  category:["Category",(a,b)=>catOf(a).localeCompare(catOf(b))],freq:["Frequency",(a,b)=>(PER_YEAR[b.freq]||0)-(PER_YEAR[a.freq]||0)]};
const catOf=b=>(b.category||"").trim()||"Uncategorized";
let view=(()=>{try{return{sort:"day",dir:1,group:false,...JSON.parse(localStorage.getItem("household-budget-view")||"{}")}}catch(e){return{sort:"day",dir:1,group:false}}})();
if(!SORTS[view.sort])view.sort="day";
function setView(p){Object.assign(view,p);try{localStorage.setItem("household-budget-view",JSON.stringify(view))}catch(e){}renderBills()}
const ordinal=n=>{const v=n%100;return n+(v>=11&&v<=13?"th":["th","st","nd","rd"][n%10]||"th")};
const SHORT_DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
/* how a bill's schedule reads in the list: "10th", "Mar 14", "Jan 1, Apr 1, Jul 1, Oct 1", "Every Fri" */
function whenText(b){if(b.freq==="Monthly")return b.day?ordinal(+b.day):"";
  if(!isYMD(b.date))return"no date";const a=parseYMD(b.date),md=d=>fmtD(d,{month:"short",day:"numeric"});
  if(b.freq==="Yearly")return md(a);
  if(b.freq==="Quarterly"){const y=today().getFullYear();return scheduleDates("Quarterly",a,null,new Date(y,0,1),new Date(y,11,31)).map(md).join(", ")}
  if(b.freq==="Weekly")return`Every ${SHORT_DOW[a.getDay()]}`;
  return`Every other ${SHORT_DOW[a.getDay()]}`}
function billRow(b,T){
  return `<tr class="${b.paused?"paused":""}${!b.paused&&num(b.amount)==null?" missing":""}"><td><b>${esc(b.name)}</b>${view.group?"":`<span class="cat">${esc(b.category)}</span>`}<span class="meta">${esc([b.freq,whenText(b)].filter(Boolean).join(" · "))}</span></td><td class="wide">${esc(b.freq)}</td><td class="r num wide">${esc(whenText(b)||"—")}</td><td class="r num amt">${num(b.amount)==null?"—":esc($$(b.amount))}</td><td class="r num wide">${esc($$(monthly(b.freq,b.amount)))}</td><td class="keep"><button class="sw" role="switch" aria-checked="${!!b.paused}" aria-label="Pause ${esc(b.name)}" data-p="${esc(b.id)}"></button></td><td class="keep"><button class="lnk" data-e="${esc(b.id)}">Edit</button></td></tr>`}
function renderBills(){
  const q=$("#q").value.trim().toLowerCase(),f=$("#filt").value,T=today();
  $("#sortBy").value=view.sort+":"+(view.dir>0?"asc":"desc");$("#groupBtn").setAttribute("aria-checked",view.group);
  const cmp=SORTS[view.sort][1],byName=SORTS.name[1];
  const list=S.bills.filter(b=>(f==="all"||(f==="paused")===!!b.paused)&&(!q||`${b.name} ${b.category} ${b.notes}`.toLowerCase().includes(q)))
    .sort((a,b)=>view.dir*cmp(a,b)||byName(a,b));
  $("#cats").innerHTML=[...new Set(S.bills.map(b=>b.category).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join("");
  if(!S.bills.length){const hasLocal=mode==="db"&&localBills().length;
    $("#bills").innerHTML=`<div class="empty"><p>No bills yet. Add your first one, or:</p><p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${hasLocal?`<button class="btn solid" data-act="copyLocal">Copy the ${hasLocal} bills saved in this browser</button>`:""}<button class="btn" data-act="import">Restore from a backup file</button>${mode==="local"?`<button class="btn" data-act="sample">Try example bills</button>`:""}</p></div>`;return}
  if(!list.length){$("#bills").innerHTML=`<div class="empty">No bills match.</div>`;return}
  const th=(k,label,cls="")=>{const on=view.sort===k;return `<th class="${cls}" aria-sort="${on?(view.dir>0?"ascending":"descending"):"none"}"><button class="sortH" data-sort="${k}">${label}<span aria-hidden="true">${on?(view.dir>0?" ↑":" ↓"):""}</span></button></th>`};
  const head=`<thead><tr>${th("name","Bill")}${th("freq","Frequency")}${th("day","Charges","r")}${th("amount","Amount","r")}${th("monthly","Per month","r")}<th>Paused</th><th></th></tr></thead>`;
  let body;
  if(view.group){
    const groups=new Map();for(const b of list){const c=catOf(b);if(!groups.has(c))groups.set(c,[]);groups.get(c).push(b)}
    const names=[...groups.keys()].sort((a,b)=>(a==="Uncategorized")-(b==="Uncategorized")||a.localeCompare(b));
    body=names.map(c=>{const g=groups.get(c),act=g.filter(b=>!b.paused),tot=act.reduce((s,b)=>s+monthly(b.freq,b.amount),0);
      return `<tbody><tr class="grp"><td colspan="7"><span class="gname">${esc(c)}</span><span class="gmeta">${g.length} bill${g.length>1?"s":""}${g.length-act.length?` · ${g.length-act.length} paused`:""} · <b class="num">${esc($$(tot))}</b> a month</span></td></tr>${g.map(b=>billRow(b,T)).join("")}</tbody>`}).join("");
  }else body=`<tbody>${list.map(b=>billRow(b,T)).join("")}</tbody>`;
  $("#bills").innerHTML=`<table class="bt${view.group?" grouped":""}">${head}${body}</table>`}

function renderIncome(force){
  const el=$("#income"),key=S.income.map(i=>i.id+":"+i.freq).join("|");
  if(!force&&key&&el.dataset.key===key){for(const i of S.income){const row=el.querySelector(`[data-i="${CSS.escape(i.id)}"]`);if(!row)continue;
    const nx=paysOf(i,today(),addDays(today(),400))[0];row.querySelector(".incfoot .mute").textContent=`Paid ${scheduleText(i)}${nx?` · next ${fmtD(nx)}`:""}`;
    syncInputs(row,{name:i.name,amount:i.amount??"",anchor:ymd(incAnchor(i)),dom:+i.payDom||incAnchor(i).getDate(),wday:String(incAnchor(i).getDay())})}return}
  el.dataset.key=key;
  $("#income").innerHTML=S.income.map(i=>{const a=incAnchor(i);let when;
    if(i.freq==="Weekly")when=`<label>Paid every<select data-k="wday">${DOW.map((d,n)=>`<option value="${n}"${n===a.getDay()?" selected":""}>${d}</option>`).join("")}</select></label>`;
    else if(i.freq==="Monthly")when=`<label>Day of month<input data-k="dom" type="number" min="1" max="31" inputmode="numeric" value="${esc(+i.payDom||a.getDate())}"></label>`;
    else when=`<label>${i.freq==="Bi-Weekly"?"Any recent payday":"A payday"}<input data-k="anchor" type="date" value="${esc(ymd(a))}"></label>`;
    const nx=paysOf(i,today(),addDays(today(),400))[0];
    return `<div class="inc" data-i="${esc(i.id)}"><label class="nm">Name<input data-k="name" value="${esc(i.name)}"></label><label>How often<select data-k="freq">${Object.keys(PER_YEAR).map(f=>`<option${f===i.freq?" selected":""}>${f}</option>`).join("")}</select></label><label>Per paycheck ($)<input data-k="amount" type="number" step="0.01" inputmode="decimal" value="${esc(i.amount??"")}"></label>${when}
      <div class="incfoot"><span class="mute">Paid ${esc(scheduleText(i))}${nx?` · next ${esc(fmtD(nx))}`:""}</span><button class="lnk" data-x="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">Remove</button></div></div>`}).join("")||`<p class="mute">No income added yet.</p>`;
}

function syncInputs(row,obj){for(const inp of row.querySelectorAll("[data-k]")){if(inp===document.activeElement)continue;
  const k=inp.dataset.k;if(!(k in obj))continue;const v=obj[k]??"";if(inp.value!==String(v))inp.value=v}}
function renderPlan(){
  const t=totals(),el=$("#plan");
  $("#planLeft").innerHTML=`<span class="mute">Extra money</span> <b class="num">${esc($$(t.extra))}</b> <span class="mute">· not planned yet</span> <b class="num${t.unplanned<-0.005?" neg":""}">${esc($$(t.unplanned))}</b>`;
  const ids=t.plan.map(p=>p.id).join("|");
  if(ids&&el.dataset.ids===ids){for(const p of t.plan){const row=el.querySelector(`[data-pl="${CSS.escape(p.id)}"]`);if(!row)continue;
    row.querySelector(".pv b").textContent=$$(p.value);row.querySelector(".pcol").style.background=p.color;syncInputs(row,p)}return}
  el.dataset.ids=ids;
  const legacy=+S.settings.savings>0&&!(S.plan||[]).length;
  el.innerHTML=t.plan.map((p,i)=>`<div class="pl" data-pl="${esc(p.id)}"><button type="button" class="pcol" data-col="${esc(p.id)}" style="background:${p.color}" aria-label="Change color for ${esc(p.name||"this line")}" aria-haspopup="true"></button>
    <label class="nm">What for<input data-k="name" value="${esc(p.name)}" placeholder="Savings, spending money, vacation…"></label>
    <label>Amount<input data-k="amount" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(p.amount??"")}"></label>
    <label>As<select data-k="unit"><option value="$"${p.unit!=="%"?" selected":""}>$ a month</option><option value="%"${p.unit==="%"?" selected":""}>% of extra</option></select></label>
    <span class="pv"><b class="num">${esc($$(p.value))}</b><span class="mute">a month</span></span><button class="lnk" data-xp="${esc(p.id)}">Remove</button></div>`).join("")
    ||`<div class="empty"><p>Nothing planned yet. Add lines like Savings, each person's spending money, or a trip fund.</p>${legacy?`<button class="btn solid" data-act="legacySav">Add my ${esc($$(+S.settings.savings))} savings</button>`:""}</div>`}
function render(){renderSummary();renderPlan();renderPaycheck();renderBills();
  renderIncome();
  $("#status").textContent=mode==="loading"?"Loading your bills…":where}

/* ---------- storage ----------
   Signed out: the budget is saved in this browser only.
   Signed in:  every person has their own budget at budgets/<their id>. A budget can be shared:
               its owner (or anyone already on it) adds an email to "invited"; when that person
               signs in they see the invite and can join. firestore.rules enforces who sees what. */
import { firebaseConfig } from "./firebase-config.js?v=15";
const FB="https://www.gstatic.com/firebasejs/11.0.2/";
let fs=null,api=null,me=null,active=null,meta=null,budgets=[],invites=[];
const subs={};
const uid=()=>(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2)).replace(/-/g,"").slice(0,16);
const clean=o=>{const r={...o};delete r.id;return r};
const LS="household-budget-local";
function readLocal(){try{const v=JSON.parse(localStorage.getItem(LS)||"null");return v&&Array.isArray(v.bills)?v:null}catch(e){return null}}
const localBills=()=>(readLocal()||{bills:[]}).bills;
function saveLocal(){if(mode==="local")try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}
const ref={col:c=>api.collection(fs,"budgets",active,c),doc:(c,id)=>api.doc(fs,"budgets",active,c,id),home:()=>api.doc(fs,"budgets",active)};
async function put(col,obj){
  const arr=S[col]||(S[col]=[]),i=arr.findIndex(x=>x.id===obj.id);
  if(i<0)arr.push(obj);else arr[i]=obj;render();saveLocal();
  if(mode==="db")try{await api.setDoc(ref.doc(col,obj.id),clean(obj))}catch(e){fail(e)}}
async function remove(col,id){
  S[col]=(S[col]||[]).filter(x=>x.id!==id);render();saveLocal();
  if(mode==="db")try{await api.deleteDoc(ref.doc(col,id))}catch(e){fail(e)}}
let setT=null;
function putSettings(patch){Object.assign(S.settings,patch);render();saveLocal();
  if(mode==="db"){clearTimeout(setT);setT=setTimeout(async()=>{try{await api.setDoc(ref.home(),{settings:{...S.settings}},{merge:true})}catch(e){fail(e)}},500)}}
function fail(e,step){const code=String(e&&(e.code||e.message)||e);
  $("#status").textContent=(/permission/i.test(code)?"Firebase refused access":"Something went wrong")+(step?` while ${step}`:"")+` (${code}). Reload to try again.`;console.error(step||"",e)}
async function loadAll(data){
  if(!data||!Array.isArray(data.bills))throw new Error("That file isn't a budget backup.");
  for(const b of data.bills)await put("bills",{...b,id:String(b.id||uid())});
  if(!S.income.length&&Array.isArray(data.income))for(const i of data.income)await put("income",{...i,id:String(i.id||uid())});
  if(!(S.plan||[]).length){const pl=Array.isArray(data.plan)?data.plan:(+(data.settings||{}).savings>0?[{id:"savings",name:"Savings",amount:+data.settings.savings,unit:"$",color:"#30a46c",order:1}]:[]);
    for(const p of pl)await put("plan",{...p,id:String(p.id||uid())})}
  if(data.settings){const st={...data.settings};delete st.savings;Object.assign(S.settings,DEFAULTS,st);render();saveLocal();
    if(mode==="db")try{await api.setDoc(ref.home(),{settings:{...S.settings}},{merge:true})}catch(e){fail(e,"restoring settings")}}}
function stop(...keys){for(const k of keys.length?keys:Object.keys(subs)){if(subs[k])subs[k]();delete subs[k]}}
function useLocal(note){stop();me=null;active=null;meta=null;budgets=[];invites=[];mode="local";
  S=readLocal()||{bills:[],income:[],plan:[],settings:{...DEFAULTS}};if(!S.plan)S.plan=[];
  where=note||"Saved in this browser only. Sign in to sync across devices and share.";renderAccount();render()}

/* which budget is open, and its label */
const others=()=>meta?Object.entries(meta.people||{}).filter(([k])=>k!==me.uid).map(([,p])=>p.email):[];
function label(){if(!meta)return"Loading your bills…";
  const o=others();
  return active===me.uid?(o.length?`Your budget · shared with ${o.join(", ")}`:"Your budget · synced to your Google account")
    :`${meta.name||"Shared budget"} · shared with you by ${(meta.people&&meta.people[meta.owner]||{}).email||"its owner"}`}
function openBudget(id){
  stop("bills","income","plan","home");active=id;meta=null;mode="loading";S={bills:[],income:[],plan:[],settings:{...DEFAULTS}};render();
  try{localStorage.setItem("household-budget-active-"+me.uid,id)}catch(e){}
  const got={bills:false,income:false,plan:false,home:false};
  const ready=k=>{got[k]=true;if(got.bills&&got.income&&got.plan&&got.home){mode="db";where=label()}render();renderAccount();renderShare()};
  const lost=e=>{if(/permission/i.test(String(e&&e.code))&&active!==me.uid)openBudget(me.uid);else fail(e,"loading the budget")};
  subs.bills=api.onSnapshot(ref.col("bills"),s=>{S.bills=s.docs.map(d=>({id:d.id,...d.data()}));ready("bills")},lost);
  subs.plan=api.onSnapshot(ref.col("plan"),s=>{S.plan=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready("plan")},lost);
  subs.income=api.onSnapshot(ref.col("income"),s=>{S.income=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready("income")},lost);
  subs.home=api.onSnapshot(ref.home(),s=>{if(!s.exists()){if(active!==me.uid)return openBudget(me.uid)}
    meta=s.data()||{};S.settings={...DEFAULTS,...(meta.settings||{})};ready("home")},lost)}
function pickDefault(){
  let saved=null;try{saved=localStorage.getItem("household-budget-active-"+me.uid)}catch(e){}
  const pick=budgets.find(b=>b.id===saved)||budgets.find(b=>b.owner!==me.uid)||budgets.find(b=>b.id===me.uid);
  if(pick)openBudget(pick.id)}

async function signedIn(u){
  me={uid:u.uid,email:(u.email||"").toLowerCase(),name:u.displayName||u.email||"Me"};
  mode="loading";render();renderAccount();
  const own=api.doc(fs,"budgets",me.uid);
  try{const snap=await api.getDoc(own);
    if(!snap.exists())await api.setDoc(own,{name:`${String(me.name).split(" ")[0]}'s budget`,owner:me.uid,members:[me.uid],invited:[],
      people:{[me.uid]:{email:me.email,name:me.name}},settings:{...DEFAULTS},created:api.serverTimestamp()})}
  catch(e){console.error(e);return useLocal(`Couldn't open your saved budget (${e.code||e.message}), so this is the copy saved in this browser.`)}
  subs.list=api.onSnapshot(api.query(api.collection(fs,"budgets"),api.where("members","array-contains",me.uid)),s=>{
    budgets=s.docs.map(d=>({id:d.id,...d.data()}));
    if(!active||!budgets.find(b=>b.id===active))pickDefault();renderAccount()},e=>fail(e,"listing your budgets"));
  if(me.email&&u.emailVerified)subs.inv=api.onSnapshot(api.query(api.collection(fs,"budgets"),api.where("invited","array-contains",me.email)),s=>{
    invites=s.docs.map(d=>({id:d.id,...d.data()}));renderAccount()},()=>{})}

/* ---------- account bar, invites, sharing ---------- */
function renderAccount(){
  $("#who").textContent=me?me.email:"";$("#signOut").hidden=!me;$("#signIn").hidden=!!me||!api;$("#shareBtn").hidden=!me||!meta;
  const pickEl=$("#budgetPick");pickEl.hidden=!me||budgets.length<2;
  pickEl.innerHTML=budgets.map(b=>`<option value="${esc(b.id)}"${b.id===active?" selected":""}>${esc(b.id===me?.uid?"My budget":(b.name||"Shared budget"))}</option>`).join("");
  $("#invites").innerHTML=invites.map(b=>`<div class="invite"><span><b>${esc(b.name||"A budget")}</b> was shared with you by ${esc((b.people&&b.people[b.owner]||{}).email||"someone")}.</span><span style="display:flex;gap:8px"><button class="btn solid" data-join="${esc(b.id)}">Join</button><button class="btn" data-decline="${esc(b.id)}">No thanks</button></span></div>`).join("")}
async function join(id){try{await api.updateDoc(api.doc(fs,"budgets",id),{members:api.arrayUnion(me.uid),invited:api.arrayRemove(me.email),[`people.${me.uid}`]:{email:me.email,name:me.name}});openBudget(id)}catch(e){fail(e)}}
async function decline(id){try{await api.updateDoc(api.doc(fs,"budgets",id),{invited:api.arrayRemove(me.email)})}catch(e){fail(e)}}
const siteUrl=()=>location.origin+location.pathname;
function inviteText(email){return `I shared our budget with you: ${siteUrl()}\nSign in with Google using ${email} and click Join.`}
function renderShare(){
  if(!$("#shareDlg").open||!meta)return;
  const people=Object.entries(meta.people||{});
  $("#bName").value=document.activeElement===$("#bName")?$("#bName").value:(meta.name||"");
  $("#people").innerHTML=people.map(([id,p])=>{    const btn=id===meta.owner?"":id===me.uid?`<button class="lnk" data-leave="1">Leave</button>`:`<button class="lnk" data-rm="${esc(id)}">Remove</button>`;
    const tags=[id===meta.owner?"owner":"",id===me.uid?"you":""].filter(Boolean).join(", ");
    return `<li><span>${esc(p.email)}${tags?` <span class="mute">(${tags})</span>`:""}</span>${btn}</li>`}).join("")
    +(meta.invited||[]).map(e=>`<li><span>${esc(e)} <span class="mute">· invited, hasn't joined</span></span><span><button class="lnk" data-copy="${esc(e)}">Copy invite</button><button class="lnk" data-cancel="${esc(e)}">Cancel</button></span></li>`).join("");
}
$("#shareBtn").onclick=()=>{$("#shareMsg").innerHTML="";$("#shareDlg").showModal();renderShare()};
$("#shareClose").onclick=()=>$("#shareDlg").close();
$("#bName").addEventListener("change",e=>{const n=e.target.value.trim();if(n)api.updateDoc(ref.home(),{name:n}).catch(fail)});
$("#shareForm").addEventListener("submit",async e=>{e.preventDefault();
  const email=$("#shareEmail").value.trim().toLowerCase(),msg=$("#shareMsg");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){msg.textContent="Enter a full email address.";return}
  if(Object.values(meta.people||{}).some(p=>p.email===email)){msg.textContent="That person already has access.";return}
  try{await api.updateDoc(ref.home(),{invited:api.arrayUnion(email)});$("#shareEmail").value="";showInvite(email)}catch(err){fail(err);msg.textContent="Couldn't share. Try again."}});
function showInvite(email){const t=inviteText(email);
  $("#shareMsg").innerHTML=`<p><b>Shared with ${esc(email)}.</b> The site can't send email, so send them this:</p><pre id="invText"></pre>
   <p style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn" id="copyInv">Copy message</button><a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Our shared budget")}&body=${encodeURIComponent(t)}">Open in email</a></p>`;
  $("#invText").textContent=t;
  $("#copyInv").onclick=async()=>{try{await navigator.clipboard.writeText(t);$("#copyInv").textContent="Copied"}catch(e){$("#copyInv").textContent="Select the text to copy"}}}
$("#people").addEventListener("click",async e=>{const t=e.target.closest("button");if(!t)return;
  if(!t.dataset.sure&&(t.dataset.rm||t.dataset.leave)){t.dataset.sure=1;t.textContent="Tap again";return}
  try{
    if(t.dataset.copy)return showInvite(t.dataset.copy);
    if(t.dataset.cancel)await api.updateDoc(ref.home(),{invited:api.arrayRemove(t.dataset.cancel)});
    if(t.dataset.rm)await api.updateDoc(ref.home(),{members:api.arrayRemove(t.dataset.rm),[`people.${t.dataset.rm}`]:api.deleteField()});
    if(t.dataset.leave){const id=active;await api.updateDoc(api.doc(fs,"budgets",id),{members:api.arrayRemove(me.uid),[`people.${me.uid}`]:api.deleteField()});$("#shareDlg").close();openBudget(me.uid)}
  }catch(err){fail(err)}});
$("#invites").addEventListener("click",e=>{const j=e.target.closest("[data-join]"),d=e.target.closest("[data-decline]");if(j)join(j.dataset.join);if(d)decline(d.dataset.decline)});
$("#budgetPick").addEventListener("change",e=>openBudget(e.target.value));

(async()=>{
  useLocal();
  if(!firebaseConfig||!firebaseConfig.apiKey||/PASTE/i.test(firebaseConfig.apiKey))return;
  try{
    const [app,auth,store]=await Promise.all(["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(f=>import(FB+f)));
    api={...auth,...store};
    const fbApp=app.initializeApp(firebaseConfig),authObj=auth.getAuth(fbApp);fs=store.getFirestore(fbApp);
    const provider=new auth.GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});
    $("#signIn").onclick=async()=>{try{await auth.signInWithPopup(authObj,provider)}catch(e){
      if(!/popup-closed|cancelled-popup/.test(e.code||""))$("#status").textContent="Sign-in didn't finish: "+(e.code||e.message)}};
    $("#signOut").onclick=()=>auth.signOut(authObj);
    renderAccount();
    auth.onAuthStateChanged(authObj,u=>u?signedIn(u):useLocal());
  }catch(e){api=null;useLocal("Saved in this browser only. Sign-in is unavailable right now.")}
})();

/* ---------- plan ---------- */
$("#addPlan").onclick=()=>{put("plan",{id:uid(),name:"",amount:null,unit:"$",color:randomUnused(),order:(S.plan||[]).length+1});const r=$("#plan .pl:last-child input");if(r)r.focus()};
$("#plan").addEventListener("change",e=>{const row=e.target.closest("[data-pl]"),k=e.target.dataset.k;if(!row||!k)return;
  const p=(S.plan||[]).find(x=>x.id===row.dataset.pl);if(!p)return;
  put("plan",{...p,[k]:k==="amount"?num(e.target.value):e.target.value})});
$("#plan").addEventListener("click",e=>{const x=e.target.closest("[data-xp]"),l=e.target.closest("[data-act=legacySav]");
  if(l){put("plan",{id:"savings",name:"Savings",amount:+S.settings.savings,unit:"$",color:randomUnused(),order:1});putSettings({savings:0})}
  if(!x)return;if(x.dataset.sure){remove("plan",x.dataset.xp)}else{x.dataset.sure=1;x.textContent="Tap again"}});

$("#chartSeg").addEventListener("click",e=>{const b=e.target.closest("[data-chart]");if(!b)return;chartMode=b.dataset.chart;
  try{localStorage.setItem("household-budget-chart",chartMode)}catch(err){}renderSummary()});

/* ---------- plan color picker ---------- */
let popFor=null;
function closeColorPop(){$("#colorPop").hidden=true;const b=popFor&&document.querySelector(`[data-col="${CSS.escape(popFor)}"]`);popFor=null;if(b)b.focus()}
function openColorPop(btn){const id=btn.dataset.col,cm=planColorMap(),mine=cm[id],pop=$("#colorPop");popFor=id;
  const owner=c=>(S.plan||[]).find(p=>p.id!==id&&cm[p.id]===c);
  pop.innerHTML=`<div class="cpT">Pick a color</div><div class="cpG">${PALETTE.map(([c,n])=>{const o=owner(c);
    return `<button type="button" class="cpS${c===mine?" on":""}" data-pick="${c}" style="background:${c}" aria-label="${n}${c===mine?", current":o?`, used by ${esc(o.name||"another line")}`:""}" title="${n}${o?` · used by ${esc(o.name||"another line")}`:""}">${o?'<span class="cpU"></span>':""}</button>`}).join("")}</div>
    <p class="cpN">A color with a dot is in use. Picking it gives that line a new color.</p>`;
  pop.hidden=false;const r=btn.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;
  let x=r.left+window.scrollX,y=r.bottom+window.scrollY+6;
  x=Math.max(8+window.scrollX,Math.min(x,window.scrollX+document.documentElement.clientWidth-w-8));
  if(r.bottom+h+6>window.innerHeight&&r.top>h+6)y=r.top+window.scrollY-h-6;
  pop.style.left=x+"px";pop.style.top=y+"px";(pop.querySelector(".cpS.on")||pop.querySelector(".cpS")).focus()}
function pickColor(id,c){const cm=planColorMap(),me=(S.plan||[]).find(p=>p.id===id);if(!me)return;
  const other=(S.plan||[]).find(p=>p.id!==id&&cm[p.id]===c);
  if(other){const used=new Set(Object.entries(cm).filter(([k])=>k!==other.id&&k!==id).map(([,v])=>v));used.add(c);
    const free=PALETTE.map(x=>x[0]).filter(x=>!used.has(x));put("plan",{...other,color:free.length?free[Math.floor(Math.random()*free.length)]:cm[id]})}
  put("plan",{...me,color:c})}
$("#plan").addEventListener("click",e=>{const b=e.target.closest(".pcol");if(!b)return;e.stopPropagation();if(popFor===b.dataset.col)closeColorPop();else openColorPop(b)});
$("#colorPop").addEventListener("click",e=>{const s=e.target.closest("[data-pick]");if(!s)return;const id=popFor;closeColorPop();pickColor(id,s.dataset.pick)});
document.addEventListener("click",e=>{if(popFor&&!e.target.closest("#colorPop")&&!e.target.closest(".pcol"))closeColorPop()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&popFor)closeColorPop()});
window.addEventListener("resize",()=>{if(popFor)closeColorPop()});

/* ---------- theme: mode (auto/light/dark) + accent color, remembered per device ---------- */
const ACCENTS=[["signal","Signal","#ffe600"],["ocean","Ocean","#1f6fd1"],["forest","Forest","#1e8a55"],["berry","Berry","#c2185b"],
  ["sunset","Sunset","#f47a3a"],["lavender","Lavender","#6d4aff"],["mint","Mint","#2fc49a"],["mono","Mono","#6b6b66"]];
const root=document.documentElement,mq=matchMedia("(prefers-color-scheme: dark)");
const getPref=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const setPref=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
function paintTheme(){
  const mode=root.dataset.theme||"auto",acc=root.dataset.accent||"signal";
  $("#modeSeg").innerHTML=[["auto","Auto"],["light","Light"],["dark","Dark"]].map(([k,l])=>`<button type="button" data-mode="${k}" aria-pressed="${k===mode}">${l}</button>`).join("");
  $("#swatches").innerHTML=ACCENTS.map(([k,l,c])=>`<button type="button" class="swatch" data-acc="${k}" aria-pressed="${k===acc}"><i style="background:${c}"></i>${l}</button>`).join("");
  $("#themeDot").style.background=(ACCENTS.find(a=>a[0]===acc)||ACCENTS[0])[2]}
$("#themeBtn").onclick=()=>{paintTheme();$("#themeDlg").showModal()};
$("#themeClose").onclick=()=>$("#themeDlg").close();
$("#themeDlg").addEventListener("click",e=>{const m=e.target.closest("[data-mode]"),a=e.target.closest("[data-acc]");
  if(m){const v=m.dataset.mode;if(v==="auto")delete root.dataset.theme;else root.dataset.theme=v;setPref("household-budget-theme",v==="auto"?null:v)}
  if(a){const v=a.dataset.acc;if(v==="signal")delete root.dataset.accent;else root.dataset.accent=v;setPref("household-budget-accent",v==="signal"?null:v)}
  if(m||a){paintTheme();render()}});
mq.addEventListener("change",paintTheme);paintTheme();

/* ---------- backup ---------- */
function exportJSON(){
  const data={app:"household-budget",version:1,exported:new Date().toISOString(),settings:S.settings,income:S.income,plan:S.plan||[],bills:S.bills};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}));
  a.download=`budget-backup-${ymd(today())}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$("#importFile").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{await loadAll(JSON.parse(await f.text()));$("#status").textContent="Backup restored."}catch(err){$("#status").textContent="Couldn't restore: "+(err.message||"unreadable file")}});
$("#export").onclick=exportJSON;$("#import").onclick=()=>$("#importFile").click();
$("#bills").addEventListener("click",e=>{const a=e.target.closest("[data-act]");if(!a)return;
  if(a.dataset.act==="import")$("#importFile").click();
  if(a.dataset.act==="sample")loadAll(structuredClone(SAMPLE));
  if(a.dataset.act==="copyLocal")loadAll(readLocal())});

/* ---------- events ---------- */
let editing=null;
function openBill(b){editing=b?{...b}:{id:uid(),category:"",name:"",freq:"Monthly",day:null,date:null,amount:null,notes:"",paused:false};
  const f=$("#frm");$("#dlgT").textContent=b?"Edit bill":"Add a bill";
  f.name.value=editing.name||"";f.category.value=editing.category||"";f.freq.value=editing.freq||"Monthly";
  f.amount.value=editing.amount??"";f.day.value=editing.day??"";f.date.value=isYMD(editing.date)?editing.date:"";syncWhen();f.notes.value=editing.notes||"";f.paused.checked=!!editing.paused;
  $("#del").style.visibility=b?"visible":"hidden";$("#dlg").showModal();f.name.focus()}
$("#frm").addEventListener("submit",e=>{e.preventDefault();const f=e.target;
  const day=num(f.day.value),date=isYMD(f.date.value)?f.date.value:null;
  put("bills",{...editing,name:f.name.value.trim(),category:f.category.value.trim(),freq:f.freq.value,amount:num(f.amount.value),day:day?Math.min(31,Math.max(1,Math.round(day))):null,date,notes:f.notes.value.trim(),paused:f.paused.checked});
  $("#dlg").close()});
/* the editor asks for a day of the month for monthly bills, and a date for everything else */
const WHEN_LABEL={Weekly:"Any charge date (repeats every week)","Bi-Weekly":"Any charge date (repeats every 2 weeks)",Quarterly:"A charge date (repeats every 3 months)",Yearly:"Charge date (repeats every year)"};
function syncWhen(){const f=$("#frm"),m=f.freq.value==="Monthly";$("#dayWrap").hidden=!m;$("#dateWrap").hidden=m;
  $("#dateLbl").textContent=WHEN_LABEL[f.freq.value]||"Charge date";
  if(!m&&!f.date.value&&num(f.day.value)){const n=scheduleDates("Monthly",today(),num(f.day.value),today(),addDays(today(),40))[0];if(n)f.date.value=ymd(n)}
  if(m&&!f.day.value&&isYMD(f.date.value))f.day.value=parseYMD(f.date.value).getDate()}
$("#frm").freq.addEventListener("change",syncWhen);
$("#cancel").onclick=()=>$("#dlg").close();
$("#del").onclick=()=>{const d=$("#del");if(d.dataset.sure){remove("bills",editing.id);$("#dlg").close()}else{d.dataset.sure=1;d.textContent="Tap again to delete"}};
$("#dlg").addEventListener("close",()=>{const d=$("#del");delete d.dataset.sure;d.textContent="Delete"});
$("#addBill").onclick=()=>openBill(null);
$("#bills").addEventListener("click",e=>{const p=e.target.closest("[data-p]"),ed=e.target.closest("[data-e]");
  if(p){const b=S.bills.find(x=>x.id===p.dataset.p);if(b)put("bills",{...b,paused:!b.paused})}
  if(ed){const b=S.bills.find(x=>x.id===ed.dataset.e);if(b)openBill(b)}});
$("#q").addEventListener("input",renderBills);$("#filt").addEventListener("change",renderBills);
$("#sortBy").addEventListener("change",e=>{const[k,d]=e.target.value.split(":");setView({sort:k,dir:d==="desc"?-1:1})});
$("#groupBtn").onclick=()=>setView({group:!view.group});
$("#bills").addEventListener("click",e=>{const h=e.target.closest("[data-sort]");if(!h)return;const k=h.dataset.sort;
  setView(view.sort===k?{dir:-view.dir}:{sort:k,dir:k==="amount"||k==="monthly"?-1:1})});
function goMonth(m){calM=m;renderPaycheck()}
$("#calPrev").onclick=()=>goMonth(new Date(calM.getFullYear(),calM.getMonth()-1,1));
$("#calNext").onclick=()=>goMonth(new Date(calM.getFullYear(),calM.getMonth()+1,1));
$("#calToday").onclick=()=>{const t=today();goMonth(new Date(t.getFullYear(),t.getMonth(),1))};
document.querySelector(".paycheck").addEventListener("click",e=>{const c=e.target.closest(".chip[data-e]");
  if(c){const b=S.bills.find(x=>x.id===c.dataset.e);if(b)openBill(b)}});
$("#income").addEventListener("change",e=>{const row=e.target.closest("[data-i]"),k=e.target.dataset.k;if(!row||!k)return;
  const i=S.income.find(x=>x.id===row.dataset.i);if(!i)return;
  const v=e.target.value,t=today();let patch;
  if(k==="amount")patch={amount:num(v)};
  else if(k==="wday")patch={anchor:ymd(addDays(t,-((t.getDay()-(+v)+7)%7)))};
  else if(k==="dom"){const d=Math.min(31,Math.max(1,Math.round(+v)||1));patch={payDom:d}}
  else if(k==="anchor"){if(!v)return;patch={anchor:v}}
  else if(k==="freq")patch={freq:v,anchor:i.anchor||S.settings.anchor||DEFAULTS.anchor};
  else patch={[k]:v};
  put("income",{...i,...patch})});
$("#income").addEventListener("click",e=>{const x=e.target.closest("[data-x]");if(!x)return;
  if(x.dataset.sure){remove("income",x.dataset.x);renderIncome()}else{x.dataset.sure=1;x.textContent="Tap again"}});
$("#addInc").onclick=()=>{const t=today();put("income",{id:uid(),name:"",freq:"Bi-Weekly",amount:null,anchor:ymd(addDays(t,-((t.getDay()-5+7)%7))),order:S.income.length+1});renderIncome();const r=$("#income .inc:last-child input");if(r)r.focus()};

render();