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
const PER_YEAR={Weekly:52,"Bi-Weekly":26,"Twice a month":24,Monthly:12,Quarterly:4,Yearly:1};
const monthly=(f,a)=>(+a||0)*(PER_YEAR[f]||0)/12;
const num=v=>v===""||v==null||isNaN(+v)?null:+v;

let S={bills:[],income:[],plan:[],goals:[],debts:[],tx:[],settings:{...DEFAULTS}};
let mode="loading",where="";
const got={bills:false,income:false,settings:false};

const dim=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
const DOW=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
/* Each income has its own schedule: freq + anchor (any real payday, YYYY-MM-DD); monthly pay may also set payDom. */
const incAnchor=i=>parseYMD(i.anchor||S.settings.anchor||DEFAULTS.anchor);
/* dates between from and to (inclusive) for a schedule: freq + anchor date (+ optional day of month) */
function scheduleDates(freq,a,domIn,from,to,days2){const out=[];
  if(freq==="Twice a month"){const ds=(Array.isArray(days2)&&days2.length?days2:[15,31]).map(Number);
    for(let m=new Date(from.getFullYear(),from.getMonth(),1);m<=to;m=new Date(m.getFullYear(),m.getMonth()+1,1))
      for(const d0 of [...new Set(ds.map(d=>Math.min(d,dim(m))))].sort((x,y)=>x-y)){const d=new Date(m.getFullYear(),m.getMonth(),d0);if(d>=from&&d<=to)out.push(d)}
    return out}
  if(freq==="Weekly"||freq==="Bi-Weekly"){const st=freq==="Weekly"?7:14;let p=addDays(a,st*Math.ceil(diff(from,a)/st));while(p<=to){out.push(p);p=addDays(p,st)}return out}
  const step=freq==="Quarterly"?3:freq==="Yearly"?12:1,dom=+domIn||a.getDate();
  for(let m=new Date(from.getFullYear(),from.getMonth(),1);m<=to;m=new Date(m.getFullYear(),m.getMonth()+1,1)){
    const mo=(m.getFullYear()-a.getFullYear())*12+m.getMonth()-a.getMonth();if(((mo%step)+step)%step)continue;
    const d=new Date(m.getFullYear(),m.getMonth(),Math.min(dom,dim(m)));if(d>=from&&d<=to)out.push(d)}
  return out}
/* paydays that land on a weekend can move: "before" = Friday before, "after" = Monday after */
const moveWeekend=(d,rule)=>{const w=d.getDay();if(rule==="before"&&(w===0||w===6))return addDays(d,w===6?-1:-2);if(rule==="after"&&(w===0||w===6))return addDays(d,w===6?2:1);return d};
const paysOf=(i,from,to)=>{const rule=(i.freq==="Twice a month"||i.freq==="Monthly")?(i.weekend||"same"):"same";
  const raw=scheduleDates(i.freq,incAnchor(i),i.payDom,rule==="same"?from:addDays(from,-3),rule==="same"?to:addDays(to,3),i.payDays);
  return rule==="same"?raw:raw.map(d=>moveWeekend(d,rule)).filter(d=>d>=from&&d<=to)};
const dayName=d=>+d>=31?"last day":ordinal(+d);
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
  const wk=(i.freq==="Twice a month"||i.freq==="Monthly")&&i.weekend&&i.weekend!=="same"?` (${i.weekend==="before"?"Friday before":"Monday after"} if it's a weekend)`:"";
  if(i.freq==="Twice a month"){const ds=(Array.isArray(i.payDays)&&i.payDays.length?i.payDays:[15,31]).map(Number).sort((x,y)=>x-y);return`on the ${ds.map(dayName).join(" and ")} of each month${wk}`}
  if(i.freq==="Monthly")return`on the ${dayName(+i.payDom||a.getDate())} of each month${wk}`;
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
/* chart drill-down: [] = all income, ["bills"] = bills by category, ["bills",cat] = bills in a category, ["plan",id] = a plan line */
let drill=[],drillAnim=true;/* sweep on first load too */
const CAT_ORDER=[0,5,10,2,8,12,6,1,4,9,13,7,11,3],catColor=i=>PALETTE[CAT_ORDER[i%CAT_ORDER.length]][0];
function chartLevel(t){
  const billCat=b=>(b.category||"").trim()||"Uncategorized",act=S.bills.filter(b=>!b.paused&&monthly(b.freq,b.amount)>0);
  if(drill[0]==="bills"&&drill[1]==null){const by={};for(const b of act){const c=billCat(b);by[c]=(by[c]||0)+monthly(b.freq,b.amount)}
    const parts=Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,v],i)=>[c,v,catColor(i),"cat:"+c]);
    return{parts,whole:t.exp,crumbs:["Bills"],title:"Bills by category",center:"Bills",centerAmt:t.exp,note:"Click a category to see its bills."}}
  if(drill[0]==="bills"){const c=drill[1],list=act.filter(b=>billCat(b)===c).sort((a,b)=>monthly(b.freq,b.amount)-monthly(a.freq,a.amount)),tot=list.reduce((s,b)=>s+monthly(b.freq,b.amount),0);
    const cats=[...new Set(act.map(billCat))].sort((x,y)=>act.filter(b=>billCat(b)===y).reduce((s,b)=>s+monthly(b.freq,b.amount),0)-act.filter(b=>billCat(b)===x).reduce((s,b)=>s+monthly(b.freq,b.amount),0));
    const base=catColor(Math.max(0,cats.indexOf(c)));
    return{parts:list.map((b,i)=>[b.name||"Untitled",monthly(b.freq,b.amount),`color-mix(in srgb,${base} ${Math.max(28,100-i*(72/Math.max(1,list.length-1)))}%,var(--bg))`]),whole:tot,crumbs:["Bills",c],title:`${c} bills`,center:c,centerAmt:tot,note:list.some(b=>b.freq!=="Monthly")?"Non-monthly bills are shown as their monthly share.":""}}
  if(drill[0]==="plan"){const p=t.plan.find(x=>x.id===drill[1]);if(!p){drill=[];return chartLevel(t)}
    const sp=planSpent()[p.id]||0,left=Math.max(0,p.value-sp),over=Math.max(0,sp-p.value);
    const parts=[["Spent this month",sp,p.color],[over?"Over by":"Left this month",over||left,over?"#e5484d":`color-mix(in srgb,${p.color} 25%,var(--bg))`]];
    return{parts,whole:sp+left+over,crumbs:[p.name||"Plan line"],title:`${p.name||"Plan line"} this month`,center:p.name||"Plan",centerAmt:p.value,note:"Spending comes from imported transactions in the categories linked to this line."}}
  const sp=planSpent(),parts=[["Bills",t.exp,"var(--billc)","bills"],...t.plan.map(p=>[p.name||"Untitled",p.value,p.color,p.id in sp?"plan:"+p.id:null])];
  if(t.unplanned>0)parts.push(["Not planned yet",t.unplanned,chartMode==="pie"?"color-mix(in srgb,var(--ink) 9%,var(--bg))":"transparent",null]);
  return{parts,whole:Math.max(t.inc,parts.reduce((s,p)=>s+p[1],0)),crumbs:[],center:"Monthly income",centerAmt:t.inc,note:t.exp>0?"Click Bills to break it down.":""}}
/* where a part sits in the current chart, as fractions of the whole (0–1) */
function partSpan(level,key){const sh=level.parts.filter(p=>p[1]>0),W=level.whole||1;let at=0;
  for(const p of sh){if(p[3]===key)return[at/W,(at+p[1])/W];at+=p[1]}return null}
let pendingZoom=null;
function goDrill(key){const span=partSpan(chartLevel(totals()),key);
  if(key==="bills")drill=["bills"];else if(key.startsWith("cat:"))drill=["bills",key.slice(4)];else if(key.startsWith("plan:"))drill=["plan",key.slice(5)];
  pendingZoom=span?{dir:"in",a:span[0],b:span[1]}:null;drillAnim=!span;renderSummary()}
/* go back up: the part we came from shrinks back into its place */
function drillUp(to){const from=drill;drill=to;const key=from[0]==="plan"?"plan:"+from[1]:(from.length>1&&to.length===1)?"cat:"+from[1]:"bills";
  pendingZoom={dir:"out",key};renderSummary()}
function renderSummary(){
  const t=totals();
  $("#funEach").textContent=$$(t.extra);
  const lvl=chartLevel(t),parts=lvl.parts,isPie=chartMode==="pie";
  const whole=lvl.whole||1,shown=parts.filter(p=>p[1]>0),anim=drillAnim&&mode!=="loading"&&shown.length>0;if(anim)drillAnim=false;
  /* one continuous sweep: each segment starts when the previous one ends; time is proportional to its size */
  const zoom=pendingZoom&&mode!=="loading"?pendingZoom:null;pendingZoom=null;
  let zSpan=null;if(zoom){if(zoom.dir==="in")zSpan=[zoom.a,zoom.b];else{const sp=partSpan(lvl,zoom.key);if(sp)zSpan=sp}}
  const ZMS=650,ZEASE="cubic-bezier(.2,.7,.2,1)";
  const SWEEP=900,timing=[];{let at=0;for(const p of shown){const d=Math.max(70,p[1]/whole*SWEEP);timing.push([d,at]);at+=d}}
  const tr=(prop,i)=>anim?`transition:${prop} ${timing[i][0].toFixed(0)}ms linear ${timing[i][1].toFixed(0)}ms;`:"";
  $("#chartwrap").classList.toggle("pie",isPie);$("#split").hidden=isPie;$("#pie").hidden=!isPie;
  for(const b of document.querySelectorAll("#chartSeg [data-chart]"))b.setAttribute("aria-pressed",b.dataset.chart===chartMode);
  $("#chartCrumb").innerHTML=drill.length?[`<button type="button" class="lnk" data-crumb="0">All income</button>`,...lvl.crumbs.map((c,i)=>i===lvl.crumbs.length-1?`<b>${esc(c)}</b>`:`<button type="button" class="lnk" data-crumb="${i+1}">${esc(c)}</button>`)].join(' <span class="mute">›</span> '):"";
  $("#chartLbl").textContent=drill.length?lvl.title:"Where the month's income goes";
  const dd=p=>p[3]?` data-drill="${esc(p[3])}" tabindex="0" role="button" aria-label="Show ${esc(p[0])}"`:"";
  if(isPie){const R=70,C=2*Math.PI*R,gap=shown.length>1?1.5:0;let off=0;
    const kIdx=zoom&&zoom.dir==="out"?shown.findIndex(p=>p[3]===zoom.key):-1;
    const segs=shown.map((p,i)=>{const len=Math.max(0,p[1]/whole*C-gap);let da=anim?`0 ${C.toFixed(2)}`:`${len.toFixed(2)} ${(C-len).toFixed(2)}`,doff=-off;
      if(zSpan&&zoom.dir==="in"){const k=zSpan[1]-zSpan[0],l0=len*k;da=`${l0.toFixed(2)} ${(C-l0).toFixed(2)}`;doff=-(zSpan[0]*C+off*k)}
      if(zSpan&&zoom.dir==="out"&&kIdx>=0){da=i===kIdx?`${C.toFixed(2)} 0`:`0 ${C.toFixed(2)}`;doff=i<=kIdx?0:-C}
      const seg=`<circle class="${p[3]?"dr":""}"${dd(p)} style="${tr("stroke-dasharray",i)}" r="${R}" cx="90" cy="90" fill="none" stroke="${p[2]}" stroke-width="30" stroke-dasharray="${da}" data-to="${len.toFixed(2)} ${(C-len).toFixed(2)}" data-off="${(-off).toFixed(2)}" stroke-dashoffset="${doff.toFixed(2)}" transform="rotate(-90 90 90)"><title>${esc(p[0])}: ${esc($$(p[1]))}</title></circle>`;off+=p[1]/whole*C;return seg}).join("");
    $("#pie").innerHTML=`<svg viewBox="0 0 180 180">${segs}<text x="90" y="84" text-anchor="middle" class="pieC1">${esc(lvl.center)}</text><text x="90" y="108" text-anchor="middle" class="pieC2 num">${esc("$"+Math.round(lvl.centerAmt).toLocaleString("en-US"))}</text></svg>`}
  else $("#split").innerHTML=`<div class="splitIn"${zSpan?` style="transform:${zoom.dir==="in"?`translateX(${(zSpan[0]*100).toFixed(3)}%) scaleX(${Math.max(.001,zSpan[1]-zSpan[0]).toFixed(4)})`:`scaleX(${(1/Math.max(.001,zSpan[1]-zSpan[0])).toFixed(4)}) translateX(${(-zSpan[0]*100).toFixed(3)}%)`}"`:""}>`+shown.map((p,i)=>`<div class="${p[3]?"dr":""}"${dd(p)} style="${tr("width",i)}width:${anim?0:(p[1]/whole*100).toFixed(2)}%;background:${p[2]}" data-to="${(p[1]/whole*100).toFixed(2)}%" title="${esc(p[0])}: ${esc($$(p[1]))}"></div>`).join("")+`</div>`;
  if(anim)requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const c of document.querySelectorAll("#pie circle[data-to]"))c.setAttribute("stroke-dasharray",c.dataset.to);for(const d of document.querySelectorAll("#split .splitIn>div[data-to]"))d.style.width=d.dataset.to}));
  if(zSpan)requestAnimationFrame(()=>requestAnimationFrame(()=>{
    for(const c of document.querySelectorAll("#pie circle[data-to]")){c.style.transition=`stroke-dasharray ${ZMS}ms ${ZEASE},stroke-dashoffset ${ZMS}ms ${ZEASE}`;c.setAttribute("stroke-dasharray",c.dataset.to);c.setAttribute("stroke-dashoffset",c.dataset.off)}
    const st=document.querySelector("#split .splitIn");if(st){st.style.transition=`transform ${ZMS}ms ${ZEASE}`;st.style.transform="none"}}));
  $("#legend").innerHTML=parts.map(p=>{const inner=`<i style="background:${p[2]}"></i>${esc(p[0])} <span class="v"><b class="num">${esc($$(p[1]))}</b>${(isPie||drill.length)&&whole?` <span class="mute">${Math.round(p[1]/whole*100)}%</span>`:""}</span>`;
    return p[3]?`<button type="button" class="lg dr" data-drill="${esc(p[3])}" title="Show ${esc(p[0])}">${inner}<span class="chev" aria-hidden="true">›</span></button>`:`<span>${inner}</span>`}).join("")+(lvl.note?`<span class="mute lgnote">${esc(lvl.note)}</span>`:"");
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
  const evs=new Map(payEvents(start,end).map(e=>[+e.date,e])),spent=daySpending(ymd(start),ymd(end));
  const spLine=k=>{const x=spent[k];if(!x)return"";const parts=[x.out?`Spent ${esc(shortMoney(x.out))}`:"",x.in?`+${esc(shortMoney(x.in))} in`:""].filter(Boolean).join(" · ");
    return `<button type="button" class="cspent num" data-day="${k}" aria-label="Spending on ${esc(fmtD(parseYMD(k),{month:"long",day:"numeric"}))}">${parts}</button>`};
  let h=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="dow">${d}</div>`).join("");
  for(let d=start;d<=end;d=addDays(d,1)){
    const ev=evs.get(+d),bills=billsOn(d),pay=!!ev,out=d.getMonth()!==calM.getMonth();
    const tot=bills.reduce((s,b)=>s+(+b.amount||0),0);
    h+=`<div class="cell${out?" out":""}${pay?" pay":""}${sameDay(d,t)?" today":""}" aria-label="${esc(fmtD(d,{weekday:"long",month:"long",day:"numeric"}))}${pay?", payday for "+esc(who(ev)):""}${bills.length?`, ${bills.length} bill${bills.length>1?"s":""}`:""}"><span class="n">${d.getDate()}</span>${pay?`<span class="pd">Payday · ${esc(who(ev))}</span>`:""}${bills.map(b=>`<div class="chip${isPaid(b,d)?" paid":""}">${paidBtn(b,d)}<button type="button" class="cn" data-e="${esc(b.id)}">${esc(b.name)}<span class="num">${b.amount==null?"no amount":esc($$(b.amount))}</span></button></div>`).join("")}${spLine(ymd(d))}${tot?`<div class="tot num">${esc(shortMoney(tot))}</div>`:""}</div>`}
  $("#cal").innerHTML=h;
  // phone agenda: the month's paydays and bills, by date
  let ag="";
  for(let d=new Date(calM);d<=lastDay;d=addDays(d,1)){
    const ev=evs.get(+d);if(ev)ag+=`<div><span class="d">${esc(fmtD(d))}</span><b class="w">Payday · ${esc(who(ev))}</b><span class="a num">${esc($$(ev.total))}</span><span class="ckS"></span></div>`;
    for(const b of billsOn(d))ag+=`<div class="${isPaid(b,d)?"paid":""}"><span class="d">${esc(fmtD(d))}</span><span class="w">${esc(b.name)}</span><span class="a num">${b.amount==null?"—":esc($$(b.amount))}</span>${paidBtn(b,d)}</div>`;
    const x=spent[ymd(d)];if(x)ag+=`<div><span class="d">${esc(fmtD(d))}</span><button type="button" class="w lnk agsp" data-day="${ymd(d)}">Spending · ${x.n} item${x.n>1?"s":""}</button><span class="a num">${x.out?"−"+esc($$(x.out)):""}${x.out&&x.in?" ":""}${x.in?"+"+esc($$(x.in)):""}</span><span class="ckS"></span></div>`}
  $("#agenda").innerHTML=ag||`<div><span class="mute">No bills this month.</span></div>`;
  if($("#dayDlg").open)renderDay();
  $("#checkAmt").textContent=S.income.length?"Paydays: "+S.income.map(i=>`${i.name||"Income"} ${scheduleText(i)}`).join(" · "):"";}

/* everyday spending per day (added by hand or imported), for the calendar. Bills and paychecks already show there. */
const dayItems=k=>allTx().filter(t=>t.date===k&&!t.bill&&(isEveryday(t)||(t.manual&&+t.amount>0)));
function daySpending(from,to){const out={};for(const t of allTx()){if(t.date<from||t.date>to||t.bill)continue;const ev=isEveryday(t),inn=t.manual&&+t.amount>0;if(!ev&&!inn)continue;
  const x=out[t.date]||(out[t.date]={out:0,in:0,n:0});if(ev)x.out-=+t.amount;else x.in+=+t.amount;x.n++}return out}
let dayK=null;
function renderDay(){$("#dayAdd").dataset.date=dayK;const L=dayItems(dayK).sort((a,b)=>(a.amount-b.amount));$("#dayT").textContent=fmtD(parseYMD(dayK),{weekday:"long",month:"long",day:"numeric"});
  const o=L.filter(t=>t.amount<0).reduce((s,t)=>s-t.amount,0);
  $("#dayBody").innerHTML=L.length?`<table class="mini tx"><tbody>${L.map(t=>`<tr><td>${t.manual?`<button type="button" class="lnk txe" data-etx="${esc(t.id)}" aria-label="Edit ${esc(t.desc)}">${esc(t.desc)}</button>`:esc(t.desc)}<span class="cat">${esc(t.amount>0?"Money in":categoryOf(t))}${t.acct?" · "+esc(t.acct):""}</span></td><td class="r num${t.amount>0?" pos":""}">${t.amount<0?"−":"+"}${esc($$(Math.abs(t.amount)))}</td></tr>`).join("")}</tbody></table>${o?`<p style="margin:8px 0 0">Spent <b class="num">${esc($$(o))}</b></p>`:""}`:`<p class="mute">Nothing added for this day.</p>`}
$("#dayClose").onclick=()=>$("#dayDlg").close();
document.addEventListener("click",e=>{const b=e.target.closest("[data-day]");if(b){dayK=b.dataset.day;renderDay();$("#dayDlg").showModal()}});

/* sorting & grouping (remembered per device) */
const chargeKey=b=>{const n=nextCharge(b);return n?diff(n,today()):9999};
/* charge date: where the bill falls in a month (1st–31st); undated bills go last */
const domKey=b=>{if(b.freq==="Monthly")return +b.day||99;if(!isYMD(b.date))return 99;const n=nextCharge(b);return n?n.getDate():parseYMD(b.date).getDate()};
const SORTS={day:["Next charge",(a,b)=>chargeKey(a)-chargeKey(b)],cdate:["Charge date",(a,b)=>domKey(a)-domKey(b)],name:["Name",(a,b)=>String(a.name||"").localeCompare(String(b.name||""))],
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
  return `<tr class="${b.paused?"paused":""}${!b.paused&&num(b.amount)==null?" missing":""}"><td><b>${esc(b.name)}</b>${b.autopay?` <span class="tag">Autopay</span>`:""}${view.group?"":`<span class="cat">${esc(b.category)}</span>`}<span class="meta">${esc([b.freq,whenText(b)].filter(Boolean).join(" · "))}</span></td><td class="wide">${esc(b.freq)}</td><td class="r num wide">${esc(whenText(b)||"—")}</td><td class="r num amt">${num(b.amount)==null?"—":esc($$(b.amount))}</td><td class="r num wide">${esc($$(monthly(b.freq,b.amount)))}</td><td class="keep"><button class="sw" role="switch" aria-checked="${!!b.paused}" aria-label="Pause ${esc(b.name)}" data-p="${esc(b.id)}"></button></td><td class="keep"><button class="lnk" data-e="${esc(b.id)}">Edit</button></td></tr>`}
function renderBills(){
  const q=$("#q").value.trim().toLowerCase(),f=$("#filt").value,T=today();
  $("#sortBy").value=view.sort+":"+(view.dir>0?"asc":"desc");$("#groupBtn").setAttribute("aria-checked",view.group);
  const cmp=SORTS[view.sort][1],byName=SORTS.name[1];
  const list=S.bills.filter(b=>(f==="all"||(f==="paused")===!!b.paused)&&(!q||`${b.name} ${b.category} ${b.notes}`.toLowerCase().includes(q)))
    .sort((a,b)=>{if(view.sort==="day"||view.sort==="cdate"){const ua=(view.sort==="day"?chargeKey(a)===9999:domKey(a)===99),ub=(view.sort==="day"?chargeKey(b)===9999:domKey(b)===99);if(ua!==ub)return ua?1:-1}
      return view.dir*cmp(a,b)||byName(a,b)});
  $("#cats").innerHTML=[...new Set(S.bills.map(b=>b.category).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join("");
  if(!S.bills.length){const hasLocal=mode==="db"&&localBills().length;
    $("#bills").innerHTML=`<div class="empty"><p>No bills yet. Add your first one, or:</p><p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${hasLocal?`<button class="btn solid" data-act="copyLocal">Copy the ${hasLocal} bills saved in this browser</button>`:""}<button class="btn" data-act="import">Restore from a backup file</button>${mode==="local"?`<button class="btn" data-act="sample">Try example bills</button>`:""}</p></div>`;return}
  if(!list.length){$("#bills").innerHTML=`<div class="empty">No bills match.</div>`;return}
  const th=(k,label,cls="")=>{const on=view.sort===k;return `<th class="${cls}" aria-sort="${on?(view.dir>0?"ascending":"descending"):"none"}"><button class="sortH" data-sort="${k}">${label}<span aria-hidden="true">${on?(view.dir>0?" ↑":" ↓"):""}</span></button></th>`};
  const head=`<thead><tr>${th("name","Bill")}${th("freq","Frequency")}${th("cdate","Charge date","r")}${th("amount","Amount","r")}${th("monthly","Per month","r")}<th>Paused</th><th></th></tr></thead>`;
  let body;
  if(view.group){
    const groups=new Map();for(const b of list){const c=catOf(b);if(!groups.has(c))groups.set(c,[]);groups.get(c).push(b)}
    const names=[...groups.keys()].sort((a,b)=>(a==="Uncategorized")-(b==="Uncategorized")||a.localeCompare(b));
    body=names.map(c=>{const g=groups.get(c),act=g.filter(b=>!b.paused),tot=act.reduce((s,b)=>s+monthly(b.freq,b.amount),0);
      return `<tbody><tr class="grp"><td colspan="7"><span class="gname">${esc(c)}</span><span class="gmeta">${g.length} bill${g.length>1?"s":""}${g.length-act.length?` · ${g.length-act.length} paused`:""} · <b class="num">${esc($$(tot))}</b> a month · <span class="num">${esc($$(tot*12))}</span> a year</span></td></tr>${g.map(b=>billRow(b,T)).join("")}</tbody>`}).join("");
  }else body=`<tbody>${list.map(b=>billRow(b,T)).join("")}</tbody>`;
  $("#bills").innerHTML=`<table class="bt${view.group?" grouped":""}">${head}${body}</table>`}

const dayOpts=sel=>{let o="";for(let d=1;d<=28;d++)o+=`<option value="${d}"${+sel===d?" selected":""}>${ordinal(d)}</option>`;
  return o+`<option value="31"${+sel>=29?" selected":""}>Last day of the month</option>`};
const wkSel=i=>`<label>If it's on a weekend<select data-k="wknd"><option value="before"${(i.weekend||"same")==="before"?" selected":""}>Paid the Friday before</option><option value="after"${i.weekend==="after"?" selected":""}>Paid the Monday after</option><option value="same"${(i.weekend||"same")==="same"?" selected":""}>No change</option></select></label>`;
function renderIncome(force){
  const el=$("#income"),key=S.income.map(i=>i.id+":"+i.freq).join("|");
  if(!force&&key&&el.dataset.key===key){for(const i of S.income){const row=el.querySelector(`[data-i="${CSS.escape(i.id)}"]`);if(!row)continue;
    const nx=paysOf(i,today(),addDays(today(),400))[0];row.querySelector(".incfoot .mute").textContent=`Paid ${scheduleText(i)}${nx?` · next ${fmtD(nx)}`:""}`;
    const pds=(Array.isArray(i.payDays)&&i.payDays.length?i.payDays:[15,31]).map(Number);syncInputs(row,{name:i.name,amount:i.amount??"",anchor:ymd(incAnchor(i)),dom:String(Math.min(31,(+i.payDom||incAnchor(i).getDate())>=29?31:(+i.payDom||incAnchor(i).getDate()))),wday:String(incAnchor(i).getDay()),pd1:String(pds[0]),pd2:String(pds[1]??31),wknd:i.weekend||"same"})}return}
  el.dataset.key=key;
  $("#income").innerHTML=S.income.map(i=>{const a=incAnchor(i);let when;
    if(i.freq==="Weekly")when=`<label>Paid every<select data-k="wday">${DOW.map((d,n)=>`<option value="${n}"${n===a.getDay()?" selected":""}>${d}</option>`).join("")}</select></label>`;
    else if(i.freq==="Monthly")when=`<label>Day of month<select data-k="dom">${dayOpts(+i.payDom||a.getDate())}</select></label>${wkSel(i)}`;
    else if(i.freq==="Twice a month"){const ds=(Array.isArray(i.payDays)&&i.payDays.length?i.payDays:[15,31]).map(Number);
      when=`<label>First payday<select data-k="pd1">${dayOpts(ds[0])}</select></label><label>Second payday<select data-k="pd2">${dayOpts(ds[1]??31)}</select></label>${wkSel(i)}`}
    else when=`<label>${i.freq==="Bi-Weekly"?"Any recent payday":"A payday"}<input data-k="anchor" type="date" value="${esc(ymd(a))}"></label>`;
    const nx=paysOf(i,today(),addDays(today(),400))[0];
    return `<div class="inc" data-i="${esc(i.id)}"><label class="nm">Name<input data-k="name" value="${esc(i.name)}"></label><label>How often<select data-k="freq">${Object.keys(PER_YEAR).map(f=>`<option${f===i.freq?" selected":""}>${f}</option>`).join("")}</select></label><label>Per paycheck ($)<input data-k="amount" type="number" step="0.01" inputmode="decimal" value="${esc(i.amount??"")}"></label>${when}
      <div class="incfoot"><span class="mute">Paid ${esc(scheduleText(i))}${nx?` · next ${esc(fmtD(nx))}`:""}</span><button class="lnk" data-x="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">Remove</button></div></div>`}).join("")||`<p class="mute">No income added yet.</p>`;
}

function syncInputs(row,obj){for(const inp of row.querySelectorAll("[data-k]")){if(inp===document.activeElement)continue;
  const k=inp.dataset.k;if(!(k in obj))continue;const v=obj[k]??"";if(inp.value!==String(v))inp.value=v}}
const spentText=(p,sp)=>p.id in sp?`${$$(sp[p.id])} spent this month${p.value?` (${Math.round(sp[p.id]/p.value*100)}%)`:""}`:"";
function renderPlan(){
  const t=totals(),el=$("#plan");
  $("#planLeft").innerHTML=`<span class="mute">Extra money</span> <b class="num">${esc($$(t.extra))}</b> <span class="mute">· not planned yet</span> <b class="num${t.unplanned<-0.005?" neg":""}">${esc($$(t.unplanned))}</b>`;
  const ids=t.plan.map(p=>p.id).join("|"),sp=planSpent();
  if(ids&&el.dataset.ids===ids){for(const p of t.plan){const row=el.querySelector(`[data-pl="${CSS.escape(p.id)}"]`);if(!row)continue;
    row.querySelector(".pv b").textContent=$$(p.value);row.querySelector(".pcol").style.background=p.color;row.querySelector(".psp").textContent=spentText(p,sp);syncInputs(row,p)}return}
  el.dataset.ids=ids;
  const legacy=+S.settings.savings>0&&!(S.plan||[]).length;
  el.innerHTML=t.plan.map((p,i)=>`<div class="pl" data-pl="${esc(p.id)}"><button type="button" class="pcol" data-col="${esc(p.id)}" style="background:${p.color}" aria-label="Change color for ${esc(p.name||"this line")}" aria-haspopup="true"></button>
    <label class="nm">What for<input data-k="name" value="${esc(p.name)}" placeholder="Savings, spending money, vacation…"></label>
    <label>Amount<input data-k="amount" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(p.amount??"")}"></label>
    <label>As<select data-k="unit"><option value="$"${p.unit!=="%"?" selected":""}>$ a month</option><option value="%"${p.unit==="%"?" selected":""}>% of extra</option></select></label>
    <span class="pv"><b class="num">${esc($$(p.value))}</b><span class="mute">a month</span><span class="psp">${esc(spentText(p,sp))}</span></span><button class="lnk" data-xp="${esc(p.id)}">Remove</button></div>`).join("")
    ||`<div class="empty"><p>Nothing planned yet. Add lines like Savings, each person's spending money, or a trip fund.</p>${legacy?`<button class="btn solid" data-act="legacySav">Add my ${esc($$(+S.settings.savings))} savings</button>`:""}</div>`}
function render(){try{paintBadge()}catch(e){}renderSummary();renderUpcoming();renderPlan();renderProjection();renderPaycheck();renderBills();renderGoals();renderDebts();renderSpending();
  renderIncome();
  $("#status").textContent=mode==="loading"?"Loading your bills…":where}

/* ---------- paid bills: each charge date can be marked paid; stored on the bill as paid: ["YYYY-MM-DD", …] ---------- */
/* autopay bills count as paid once their charge date arrives, unless unticked (b.unpaid lists those dates) */
const isPaid=(b,d)=>{const k=ymd(d);if(Array.isArray(b.paid)&&b.paid.includes(k))return true;return!!b.autopay&&d<=today()&&!(Array.isArray(b.unpaid)&&b.unpaid.includes(k))};
function togglePaid(id,key){const b=S.bills.find(x=>x.id===id);if(!b||!isYMD(key))return;const cut=ymd(addDays(today(),-400)),keep=a=>(Array.isArray(a)?a:[]).filter(x=>isYMD(x)&&x>=cut);
  let p=keep(b.paid),u=keep(b.unpaid);const was=isPaid(b,parseYMD(key));
  if(was){p=p.filter(x=>x!==key);if(b.autopay&&parseYMD(key)<=today()&&!u.includes(key))u.push(key)}
  else{u=u.filter(x=>x!==key);if(!isPaid({...b,unpaid:u},parseYMD(key)))p.push(key)}
  put("bills",{...b,paid:p,unpaid:u})}
function occurrences(from,to){const out=[];for(const b of S.bills)for(const d of billDates(b,from,to))out.push({b,d});
  return out.sort((x,y)=>x.d-y.d||String(x.b.name).localeCompare(String(y.b.name)))}
const paidBtn=(b,d)=>{const p=isPaid(b,d);return `${b.autopay?`<span class="tag" title="Autopay: marks itself paid on the charge date">Auto</span>`:""}<button type="button" class="ck" data-paid="${esc(b.id)}|${ymd(d)}" aria-pressed="${p}" aria-label="${p?"Paid. Mark not paid":"Mark paid"}: ${esc(b.name)}, ${esc(fmtD(d))}" title="${p?"Paid · click to undo":"Mark paid"}"></button>`};
const dayLabel=d=>{const n=diff(d,today());return n===0?"Today":n===1?"Tomorrow":fmtD(d)};

/* ---------- coming up: next 7 days ---------- */
function renderUpcoming(){
  const t=today(),end=addDays(t,7),mStart=new Date(t.getFullYear(),t.getMonth(),1),mEnd=new Date(t.getFullYear(),t.getMonth()+1,0);
  const items=[...occurrences(t,end).map(o=>({d:o.d,o})),...payEvents(t,end).map(e=>({d:e.date,e}))].sort((a,b)=>a.d-b.d||(a.e?-1:1));
  const month=occurrences(mStart,mEnd),sum=a=>a.reduce((s,o)=>s+(+o.b.amount||0),0);
  const paid=month.filter(o=>isPaid(o.b,o.d)),due=month.filter(o=>!isPaid(o.b,o.d)),late=due.filter(o=>o.d<t);
  $("#upMonth").innerHTML=`<b class="num">${esc($$(sum(due)))}</b> still due in ${esc(t.toLocaleDateString("en-US",{month:"long"}))} · <span class="num">${esc($$(sum(paid)))}</span> marked paid`;
  $("#upList").innerHTML=items.map(it=>it.e
    ?`<div class="up pay"><span class="ud">${esc(dayLabel(it.d))}</span><span class="un"><b>Payday</b> · ${esc(who(it.e))}</span><span class="ua num">+${esc($$(it.e.total))}</span><span class="ckS"></span></div>`
    :`<div class="up${isPaid(it.o.b,it.d)?" paid":""}"><span class="ud">${esc(dayLabel(it.d))}</span><span class="un">${esc(it.o.b.name)}</span><span class="ua num">${it.o.b.amount==null?"—":esc($$(it.o.b.amount))}</span>${paidBtn(it.o.b,it.d)}</div>`).join("")
    ||`<p class="mute" style="margin:8px 0">Nothing due in the next 7 days.</p>`;
  $("#upLate").innerHTML=late.length?`<details><summary>${late.length} earlier bill${late.length>1?"s":""} this month not marked paid</summary>${late.map(o=>`<div class="up"><span class="ud">${esc(fmtD(o.d))}</span><span class="un">${esc(o.b.name)}</span><span class="ua num">${o.b.amount==null?"—":esc($$(o.b.amount))}</span>${paidBtn(o.b,o.d)}</div>`).join("")}</details>`:""}

/* ---------- projection: what the account will hold on a date ---------- */
function projection(to){const bal=num(S.settings.balance);if(bal==null)return null;
  const start=isYMD(S.settings.balanceAsOf)?parseYMD(S.settings.balanceAsOf):today();
  if(to>addDays(start,1100))to=addDays(start,1100);
  const from=addDays(start,1),occ=to>=from?occurrences(from,to).filter(o=>!isPaid(o.b,o.d)):[],pays=to>=from?payEvents(from,to):[];
  const perDay=totals().planned/(365.25/12),by=new Map(),add=(d,v)=>by.set(+d,(by.get(+d)||0)+v);
  for(const o of occ)add(o.d,-(+o.b.amount||0));for(const e of pays)add(e.date,e.total);
  let v=bal,w=bal,low={v:bal,d:start};const pts=[{d:start,v,w}];
  for(let d=from,i=1;d<=to;d=addDays(d,1),i++){v+=by.get(+d)||0;w=v-perDay*i;pts.push({d,v,w});if(v<low.v)low={v,d}}
  const undated=S.bills.filter(b=>!b.paused&&(+b.amount||0)>0&&!billDates(b,start,addDays(start,400)).length).length;
  return{start,to,bal,pts,final:v,withPlan:w,low,out:occ.reduce((s,o)=>s+(+o.b.amount||0),0),inc:pays.reduce((s,e)=>s+e.total,0),undated}}
function renderProjection(){
  const st=S.settings,fa=document.activeElement;
  for(const [id,val] of [["#balAmt",st.balance??""],["#balAsOf",isYMD(st.balanceAsOf)?st.balanceAsOf:""],["#projDate",isYMD(st.projDate)?st.projDate:ymd(addDays(today(),30))]])
    if(fa!==$(id)&&$(id).value!==String(val))$(id).value=val;
  const to=parseYMD($("#projDate").value||ymd(addDays(today(),30))),p=projection(to),out=$("#projOut");
  if(!p){out.innerHTML=`<p class="mute" style="margin:6px 0 0">Enter how much is in your account to see what you'll have on any date.</p>`;return}
  if(to<=p.start){out.innerHTML=`<p class="mute" style="margin:6px 0 0">Pick a date after ${esc(fmtD(p.start))}, the day your balance is from.</p>`;return}
  const t=totals(),ud=usualDaily();
  out.innerHTML=`<div class="pjRes">
    <div><span class="mute">On ${esc(fmtD(p.to))} you'd have</span><b class="pjBig num${p.final<0?" neg":""}">${esc($$(p.final))}</b><span class="mute">+${esc($$(p.inc))} paychecks · −${esc($$(p.out))} bills</span></div>
    <div><span class="mute">After your plan</span><b class="num${p.withPlan<0?" neg":""}">${esc($$(p.withPlan))}</b><span class="mute">if ${esc($$(t.planned))}/month of planned money leaves the account</span></div>
    ${ud?`<div><span class="mute">With your usual spending</span><b class="num${p.final-ud.perDay*diff(p.to,p.start)<0?" neg":""}">${esc($$(p.final-ud.perDay*diff(p.to,p.start)))}</b><span class="mute">about ${esc($$(ud.perDay))}/day of everyday spending, from your imported transactions</span></div>`:""}
    <div><span class="mute">Lowest point</span><b class="num${p.low.v<0?" neg":""}">${esc($$(p.low.v))}</b><span class="mute">on ${esc(fmtD(p.low.d))}${p.low.v<0?" · the account would go negative":""}</span></div></div>
    <div class="fig pjFig"><svg id="pjSvg" aria-label="Projected balance by day" role="img"></svg></div>
    <p class="mute" style="font-size:13px;margin:6px 0 0">Counts paychecks and dated bills after ${esc(fmtD(p.start))}, skipping bills marked paid.${p.undated?` ${p.undated} bill${p.undated>1?"s":""} without a charge date aren't included.`:""}</p>`;
  drawProjection(p)}
let pjRO=null;
function drawProjection(p){const s=$("#pjSvg");if(!s)return;
  const draw=()=>{const W=s.clientWidth||600,H=s.clientHeight||140,pad=6,vals=p.pts.flatMap(x=>[x.v,x.w]),lo=Math.min(0,...vals),hi=Math.max(...vals),span=hi-lo||1;
    const X=i=>pad+(W-2*pad)*i/Math.max(1,p.pts.length-1),Y=v=>pad+(H-2*pad)*(1-(v-lo)/span);
    const line=k=>p.pts.map((x,i)=>`${i?"L":"M"}${X(i).toFixed(1)},${Y(x[k]).toFixed(1)}`).join("");
    const area=`${line("v")}L${X(p.pts.length-1).toFixed(1)},${Y(lo).toFixed(1)}L${X(0).toFixed(1)},${Y(lo).toFixed(1)}Z`;
    s.setAttribute("viewBox",`0 0 ${W} ${H}`);
    s.innerHTML=`<path d="${area}" fill="var(--acc)" opacity=".16"/>${lo<0?`<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-dasharray="4 4"/>`:""}<path d="${line("w")}" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="5 4"/><path d="${line("v")}" fill="none" stroke="var(--ink)" stroke-width="2"/>`};
  if(pjRO)pjRO.disconnect();pjRO=new ResizeObserver(draw);pjRO.observe(s);draw()}

/* ---------- savings goals ---------- */
/* automatic saving: from autoFrom, add autoAmt on each autoDay of the month ("31" = last day) or on every payday ("pay"), up to the target */
function autoDates(g,from,to){if(to<from)return[];return g.autoDay==="pay"?payEvents(from,to).map(e=>e.date):scheduleDates("Monthly",from,+g.autoDay||1,from,to)}
function goalSaved(g){const base=+g.saved||0,target=+g.target||0;if(!g.auto||!(+g.autoAmt>0))return base;
  const from=isYMD(g.autoFrom)?parseYMD(g.autoFrom):today(),n=autoDates(g,addDays(from,1),today()).length,v=base+n*(+g.autoAmt);return target?Math.min(target,v):v}
const autoWhen=g=>g.autoDay==="pay"?"every payday":`on the ${dayName(+g.autoDay||1)} of each month`;
function goalCalc(g){const target=+g.target||0,saved=goalSaved(g),left=Math.max(0,target-saved),by=isYMD(g.by)?parseYMD(g.by):null,days=by?diff(by,today()):null;
  const perMonth=left===0?0:days>0?left/(days/(365.25/12)):null;
  return{target,saved,left,by,days,perMonth,perWeek:perMonth==null?null:perMonth*12/52,pct:target?Math.min(1,saved/target):0}}
function goalStatus(g){const c=goalCalc(g);
  if(!c.target)return"Enter how much you want to save.";
  if(!c.left)return"Goal reached!";
  if(!c.by)return`${$$(c.left)} to go. Pick a date to see how much to set aside.`;
  if(c.days<=0)return`${$$(c.left)} to go, and the date has passed.`;
  if(g.auto&&+g.autoAmt>0){const n=Math.ceil(c.left/(+g.autoAmt)),fut=autoDates(g,addDays(today(),1),addDays(today(),3660)),done=fut[n-1];
    const head=`${$$(c.saved)} saved, adding ${$$(+g.autoAmt)} ${autoWhen(g)}`;if(!done)return head;
    const when=done.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
    if(!c.by)return`${head} · reaches the target around ${when}`;
    return done<=c.by?`${head} · on track: reaches the target around ${when}`:`${head} · reaches the target around ${when}, after your date. Set aside ${$$(c.perMonth)} a month to make it.`}
  return`${$$(c.left)} to go · set aside ${$$(c.perMonth)} a month (about ${$$(c.perWeek)} a week)`}
function goalPlanBtn(g){const c=goalCalc(g),line=(S.plan||[]).find(p=>p.goal===g.id);
  if(c.perMonth==null||!c.left)return line?`<span class="mute">In your plan at ${esc($$(+line.amount||0))}/month</span>`:"";
  const amt=Math.round(c.perMonth*100)/100;
  if(!line)return`<button type="button" class="btn sm" data-gplan="${esc(g.id)}">Add ${esc($$(amt))}/month to plan</button>`;
  return Math.abs((+line.amount||0)-amt)<0.01?`<span class="mute">In your plan at ${esc($$(amt))}/month</span>`:`<button type="button" class="btn sm" data-gplan="${esc(g.id)}">Update plan to ${esc($$(amt))}/month</button>`}
function renderGoals(){const el=$("#goals"),L=S.goals||[],ids=L.map(g=>g.id).join("|");
  const fill=(row,g)=>{const c=goalCalc(g);row.querySelector(".bar i").style.width=(c.pct*100).toFixed(1)+"%";row.querySelector(".gst").textContent=goalStatus(g);
    row.querySelector(".gpct").textContent=c.target?Math.round(c.pct*100)+"%":"";row.querySelector(".gact").innerHTML=goalPlanBtn(g);
    row.querySelector(".gauto").hidden=!g.auto;row.querySelector("[data-k=auto]").checked=!!g.auto;
    row.querySelector(".svl").textContent=g.auto?"Saved so far ($), counts up":"Saved so far ($)";
    syncInputs(row,{name:g.name,target:g.target??"",by:isYMD(g.by)?g.by:"",saved:g.auto?String(Math.round(goalSaved(g)*100)/100):(g.saved??""),autoAmt:g.autoAmt??"",autoDay:g.autoDay||"1"})};
  if(ids&&el.dataset.ids===ids){for(const g of L){const row=el.querySelector(`[data-g="${CSS.escape(g.id)}"]`);if(row)fill(row,g)}return}
  el.dataset.ids=ids;
  el.innerHTML=L.map(g=>`<div class="item" data-g="${esc(g.id)}">
    <div class="flds"><label class="nm">Goal<input data-k="name" placeholder="Vacation, emergency fund…"></label><label>Target ($)<input data-k="target" type="number" min="0" step="0.01" inputmode="decimal"></label><label>By<input data-k="by" type="date"></label><label><span class="svl">Saved so far ($)</span><input data-k="saved" type="number" min="0" step="0.01" inputmode="decimal"></label></div>
    <label class="chk gchk"><input type="checkbox" data-k="auto"> Add to it automatically</label>
    <div class="flds gauto" hidden><label>Amount each time ($)<input data-k="autoAmt" type="number" min="0" step="0.01" inputmode="decimal"></label><label>When<select data-k="autoDay">${(()=>{let o="";for(let d=1;d<=28;d++)o+=`<option value="${d}">${ordinal(d)} of each month</option>`;return o+`<option value="31">Last day of each month</option><option value="pay">Every payday</option>`})()}</select></label></div>
    <div class="bar"><i></i></div><div class="ifoot"><span class="gst"></span><span class="gpct mute"></span></div>
    <div class="ifoot"><span class="gact"></span><button class="lnk" data-xg="${esc(g.id)}">Remove</button></div></div>`).join("")||`<p class="mute">No goals yet. Add one to see how much to set aside.</p>`;
  for(const g of L){const row=el.querySelector(`[data-g="${CSS.escape(g.id)}"]`);if(row)fill(row,g)}}

/* ---------- debt payoff ---------- */
function debtPlanFor(x){const b=x.bill&&S.bills.find(y=>y.id===x.bill);
  return b?{pay:b.freq==="Monthly"?(+b.amount||0):monthly(b.freq,b.amount),day:+b.day||null,name:b.name}:{pay:+x.payment||0,day:+x.day||null,name:null}}
function debtCalc(x){const orig=+x.balance||0,r=(+x.apr||0)/1200,start=isYMD(x.asOf)?parseYMD(x.asOf):today(),t=today(),{pay,day}=debtPlanFor(x),dom=day||start.getDate();
  let bal=orig,interest=0;
  for(const _ of scheduleDates("Monthly",start,dom,addDays(start,1),t)){if(bal<=0)break;const i=bal*r;interest+=i;bal=Math.max(0,bal+i-pay)}
  const now=bal;if(now<=0)return{orig,now:0,pct:1,done:true,interest};
  if(pay<=now*r+0.005)return{orig,now,pct:orig?Math.max(0,1-now/orig):0,never:true,interest,pay};
  let n=0,b2=now,int2=0,d=scheduleDates("Monthly",addDays(t,1),dom,addDays(t,1),addDays(t,45))[0];
  while(b2>0&&n<600){const i=b2*r;int2+=i;b2=b2+i-pay;n++;if(b2>0)d=new Date(d.getFullYear(),d.getMonth()+1,Math.min(dom,dim(new Date(d.getFullYear(),d.getMonth()+1,1))))}
  return{orig,now,pct:orig?Math.max(0,1-now/orig):0,left:n,payoff:d,interest:interest+int2,pay}}
function debtStatus(x){const c=debtCalc(x);
  if(!c.orig)return"Enter how much you owe.";
  if(c.done)return"Paid off!";
  if(!c.pay)return`${$$(c.now)} left. Enter a monthly payment to see a payoff date.`;
  if(c.never)return`${$$(c.now)} left. At ${$$(c.pay)}/month the interest outpaces the payment, so this won't pay off.`;
  return`${$$(c.now)} left · paid off around ${c.payoff.toLocaleDateString("en-US",{month:"short",year:"numeric"})} (${c.left} more payment${c.left>1?"s":""})${c.interest>0.005?` · about ${$$(c.interest)} in interest`:""}`}
function renderDebts(){const el=$("#debts"),L=S.debts||[],ids=L.map(x=>x.id).join("|")+"#"+S.bills.map(b=>b.id+(b.name||"")).join(",");
  const fill=(row,x)=>{const c=debtCalc(x),lk=debtPlanFor(x);row.querySelector(".bar i").style.width=(c.pct*100).toFixed(1)+"%";row.querySelector(".gst").textContent=debtStatus(x);
    row.querySelector(".gpct").textContent=c.orig?Math.round(c.pct*100)+"% paid":"";
    for(const k of["payment","day"]){const i=row.querySelector(`[data-k=${k}]`);i.disabled=!!lk.name;if(lk.name)i.value=k==="payment"?(lk.pay?lk.pay.toFixed(2):""):(lk.day||"")}
    syncInputs(row,{name:x.name,balance:x.balance??"",asOf:isYMD(x.asOf)?x.asOf:"",apr:x.apr??"",bill:x.bill||"",...(lk.name?{}:{payment:x.payment??"",day:x.day??""})})};
  if(L.length&&el.dataset.ids===ids){for(const x of L){const row=el.querySelector(`[data-d="${CSS.escape(x.id)}"]`);if(row)fill(row,x)}return}
  el.dataset.ids=ids;
  const opts=`<option value="">Not linked</option>`+S.bills.filter(b=>b.name).map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join("");
  el.innerHTML=L.map(x=>`<div class="item" data-d="${esc(x.id)}">
    <div class="flds"><label class="nm">Debt<input data-k="name" placeholder="Car loan, credit card…"></label><label>Owed ($)<input data-k="balance" type="number" min="0" step="0.01" inputmode="decimal"></label><label>As of<input data-k="asOf" type="date"></label>
    <label>Paid by bill<select data-k="bill">${opts}</select></label><label>Monthly payment ($)<input data-k="payment" type="number" min="0" step="0.01" inputmode="decimal"></label><label>Payment day<input data-k="day" type="number" min="1" max="31" inputmode="numeric"></label><label>Interest (APR %)<input data-k="apr" type="number" min="0" step="0.01" inputmode="decimal" placeholder="optional"></label></div>
    <div class="bar"><i></i></div><div class="ifoot"><span class="gst"></span><span class="gpct mute"></span></div>
    <div class="ifoot"><span class="mute" style="font-size:13px">Updates on each payment day until it's paid off.</span><button class="lnk" data-xd="${esc(x.id)}">Remove</button></div></div>`).join("")||`<p class="mute">No debts yet. Add one to track its payoff.</p>`;
  for(const x of L){const row=el.querySelector(`[data-d="${CSS.escape(x.id)}"]`);if(row)fill(row,x)}}

/* ---------- bank transactions: shared helpers ----------
   Imported transactions are kept per month in the "tx" collection: {id:"YYYY-MM", items:[{id,date,desc,amount,acct,bill?,cat?}]}
   amount < 0 is money out, > 0 is money in. */
const allTx=()=>(S.tx||[]).flatMap(m=>Array.isArray(m.items)?m.items:[]).filter(t=>isYMD(t.date)&&isFinite(+t.amount));
const CATS=["Dining & fast food","Groceries","Shopping","Gas & auto","Entertainment","Health","Home & utilities","Travel","Transfers & cash","Other"];
const CAT_WORDS=[
 ["Dining & fast food",/mcdonald|wendy|taco bell|burger king|chick-?fil|kfc|popeyes|subway|domino|pizza|starbucks|dunkin|doordash|uber ?eats|grubhub|chipotle|panera|sonic drive|arby|culver|five guys|jimmy john|panda express|wingstop|whataburger|zaxby|bojangles|cook out|restaurant|grill|diner|cafe|coffee|bakery|bar &|tavern|brewing|tst\*|toast/],
 ["Groceries",/kroger|aldi|publix|safeway|whole foods|wholefds|trader joe|food lion|wegmans|h-e-b|\bheb\b|meijer|giant eagle|harris teeter|winco|sprouts|lidl|stop & shop|shoprite|hy-vee|piggly|ingles|grocery|supermarket|market basket|instacart/],
 ["Shopping",/amazon|amzn|target|walmart|wal-mart|wm supercenter|best buy|ebay|etsy|home depot|lowe'?s|tj ?maxx|marshalls|kohl'?s|old navy|shein|temu|costco|sam'?s club|dollar general|dollar tree|five below|ikea|wayfair|macy|nordstrom|ross store|apple\.com|walgreens? photo|hobby lobby|michaels|petsmart|petco|chewy/],
 ["Gas & auto",/shell|exxon|mobil|\bbp\b|chevron|speedway|wawa|sheetz|circle k|marathon|sunoco|7-?eleven|valero|quiktrip|\bqt\b|racetrac|murphy|casey'?s|pilot|love'?s|gas|fuel|autozone|o'?reilly|advance auto|jiffy|valvoline|car wash|parking|toll|e-?zpass/],
 ["Entertainment",/netflix|spotify|hulu|disney|hbo|max\.com|peacock|paramount|youtube|steam|playstation|xbox|nintendo|cinema|amc |regal|movie|ticketmaster|crunchyroll|audible|twitch|apple music/],
 ["Health",/cvs|walgreens|rite aid|pharmacy|doctor|dental|dentist|medical|clinic|hospital|vision|optometr|urgent care|labcorp|quest diag/],
 ["Home & utilities",/electric|power|energy|water|sewer|gas co|utility|comcast|xfinity|spectrum|verizon|at&t|\batt\b|t-mobile|internet|insurance|geico|progressive|state farm|allstate|mortgage|rent|hoa/],
 ["Travel",/airline|delta air|united air|american air|southwest|jetblue|spirit air|hotel|marriott|hilton|airbnb|expedia|uber(?! ?eats)|lyft|amtrak/],
 ["Transfers & cash",/transfer|xfer|zelle|venmo|cash app|cashapp|paypal|atm|withdrawal|credit card pay|card payment|autopay|online payment|payment thank|epay/]];
const normDesc=d=>String(d||"").toLowerCase().replace(/\s+/g," ").trim();
/* a short, stable name for the business on a transaction, used to group repeats and to remember categories */
function merchantKey(desc){let s=String(desc||"").toUpperCase().replace(/[*#]/g," ");
  s=s.replace(/\b(POS|DEBIT|CREDIT|CHECKCARD|CHECK CARD|CARD|PURCHASE|RECURRING|ACH|ONLINE|PREAUTHORIZED|PREAUTH|WITHDRAWAL|PMT|PAYMENT|WEB|ID|PPD|CCD|SQ|TST|SP|IN|VISA|MC|DBT|PUR|AUTH|ON|USA|US|INC|LLC|CO|CORP|LTD)\b/g," ");
  const ST=/^(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)$/;
  const words=s.split(/[^A-Z0-9&'.-]+/).filter(w=>w&&!/\d/.test(w)&&w.length>1&&!ST.test(w)).map(w=>w.replace(/\.(COM|NET|ORG)$/,"").replace(/^[.'-]+|[.'-]+$/g,"")).filter(Boolean);
  return words.slice(0,2).join(" ")||String(desc||"").trim().slice(0,20).toUpperCase()}
const titleCase=s=>String(s).toLowerCase().replace(/\b([a-z])/g,c=>c.toUpperCase());
function categoryOf(t){if(t.cat)return t.cat;if(t.bill)return"Bills";if(+t.amount>0)return"Money in";
  const r=(S.settings.catRules||{})[merchantKey(t.desc)];if(r&&(CATS.includes(r)))return r;
  const d=normDesc(t.desc);for(const[c,re]of CAT_WORDS)if(re.test(d))return c;return"Other"}
const isEveryday=t=>+t.amount<0&&!t.bill&&categoryOf(t)!=="Transfers & cash";
/* average everyday spending per day over the last 60 days that have imported data */
function usualDaily(){const tx=allTx();if(!tx.length)return null;const last=tx.reduce((m,t)=>t.date>m?t.date:m,"0000"),first=tx.reduce((m,t)=>t.date<m?t.date:m,"9999");
  const end=parseYMD(last),start=new Date(Math.max(+parseYMD(first),+addDays(end,-59))),days=diff(end,start)+1;if(days<14)return null;
  const spent=tx.filter(t=>isEveryday(t)&&t.date>=ymd(start)&&t.date<=last).reduce((s,t)=>s-(+t.amount),0);return{perDay:spent/days,days}}

/* ---------- CSV reading ---------- */
function parseCSV(text){const rows=[];let row=[],f="",q=false;text=String(text).replace(/^﻿/,"");
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===","){row.push(f);f=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(f);rows.push(row);row=[];f=""}else f+=c}
  if(f!==""||row.length){row.push(f);rows.push(row)}
  return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(x=>x!==""))}
function parseMoney(v){if(v==null)return null;let s=String(v).trim();if(!s)return null;let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}if(/\bCR$/i.test(s))s=s.replace(/\s*CR$/i,"");if(/\bDR$/i.test(s)){neg=true;s=s.replace(/\s*DR$/i,"")}
  s=s.replace(/[$,\s]/g,"");if(s.startsWith("-")){neg=!neg;s=s.slice(1)}if(s.startsWith("+"))s=s.slice(1);
  if(!/^\d*\.?\d+$/.test(s))return null;const n=parseFloat(s);return neg?-n:n}
function parseBankDate(v){const s=String(v||"").trim();let m;
  if((m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)))return ymd(new Date(+m[1],m[2]-1,+m[3]));
  if((m=/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})/.exec(s))){let y=+m[3];if(y<100)y+=2000;return ymd(new Date(y,m[1]-1,+m[2]))}
  if((m=/^([A-Za-z]{3})[a-z]* (\d{1,2}),? (\d{4})/.exec(s))){const mo="janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].toLowerCase())/3;if(mo>=0)return ymd(new Date(+m[3],mo,+m[2]))}
  return null}
/* find the header row and guess which column is which */
function guessColumns(rows){let hi=-1;
  for(let i=0;i<Math.min(rows.length,20);i++){const r=rows[i].map(x=>x.toLowerCase());if(r.some(x=>/date/.test(x))&&r.some(x=>/amount|debit|credit|withdraw|deposit/.test(x))){hi=i;break}}
  if(hi<0)return null;const H=rows[hi].map(x=>x.toLowerCase()),find=(...res)=>{for(const re of res){const i=H.findIndex(x=>re.test(x));if(i>=0)return i}return -1};
  const map={date:find(/^trans(action)?\.? ?date/,/^date$/,/posting date|post(ed)? date/,/date/),desc:find(/^description/,/description/,/payee|merchant/,/^name$/,/memo|details|narrative/),
    amount:find(/^amount$/,/^amount/,/transaction amount/),debit:find(/debit|withdraw|money out|charge/),credit:find(/credit|deposit|money in/),balance:find(/balance/,/\bbal\b\.?/)};
  if(map.amount>=0){map.debit=-1;map.credit=-1}
  return{header:hi,headers:rows[hi],map}}
function readRows(rows,g,flip){const out=[],M=g.map;
  for(const r of rows.slice(g.header+1)){const date=parseBankDate(r[M.date]);if(!date)continue;let amt=null;
    if(M.amount>=0)amt=parseMoney(r[M.amount]);else{const d=parseMoney(r[M.debit]),c=parseMoney(r[M.credit]);if(d)amt=-Math.abs(d);else if(c)amt=Math.abs(c)}
    if(amt==null||amt===0)continue;if(flip&&M.amount>=0)amt=-amt;
    out.push({date,desc:(M.desc>=0?r[M.desc]:"")||"(no description)",amount:Math.round(amt*100)/100,bal:M.balance>=0?parseMoney(r[M.balance]):null})}
  return out}
const likelyFlipped=list=>{const pos=list.filter(t=>t.amount>0).length;return list.length>=4&&pos/list.length>0.7};
function txId(acct,t,n){let h=2166136261;for(const c of`${acct}|${t.date}|${t.amount}|${t.desc}|${n}`){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return"t"+(h>>>0).toString(36)}

/* ---------- import review: build suggestions, apply only what's ticked ---------- */
const nameHit=(bill,desc)=>{const d=String(desc).toLowerCase().replace(/[^a-z0-9]/g,"");
  return String(bill.name||"").toLowerCase().split(/[^a-z0-9&+]+/).map(w=>w.replace(/[^a-z0-9]/g,"")).filter(w=>w.length>=3&&!["the","and","card","bill","credit","payment","home","car"].includes(w)).some(w=>d.includes(w))};
function median(a){const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2}
function cadence(dates){if(dates.length<2)return null;const ds=[...dates].sort(),gaps=[];for(let i=1;i<ds.length;i++)gaps.push(diff(parseYMD(ds[i]),parseYMD(ds[i-1])));
  const all=(lo,hi)=>gaps.every(g=>g>=lo&&g<=hi);
  if(all(6,8))return"Weekly";if(all(13,15))return"Bi-Weekly";if(gaps.length>=2&&all(12,19))return"Twice a month";if(all(26,35))return"Monthly";if(all(84,98))return"Quarterly";if(all(355,375))return"Yearly";return null}
function buildReview(txs,acct,endBal){
  const known=new Set(allTx().map(t=>t.id)),fresh=txs.filter(t=>!known.has(t.id)),dupes=txs.length-fresh.length;
  const dates=txs.map(t=>t.date).sort(),from=parseYMD(dates[0]),to=parseYMD(dates[dates.length-1]),R={acct,txs:fresh,dupes,from,to,items:[]};
  const used=new Set(),outs=fresh.filter(t=>t.amount<0),ins=fresh.filter(t=>t.amount>0);
  // 1. bills: charges that match a bill's date and amount, price changes, missing dates
  for(const b of S.bills.filter(b=>!b.paused)){const amt=+b.amount||0,dated=billDates({...b,paused:false},addDays(from,-6),addDays(to,6));
    if(dated.length){for(const occ of dated){const wasPaid=isPaid(b,occ);
      let best=null,score=-1;
      for(const t of outs){if(used.has(t.id))continue;const dd=Math.abs(diff(parseYMD(t.date),occ));if(dd>6)continue;const a=-t.amount,hit=nameHit(b,t.desc),exact=amt>0&&Math.abs(a-amt)<=Math.max(0.5,amt*0.02),close=amt>0&&Math.abs(a-amt)/amt<=0.5;
        const near=amt>0&&dd<=2&&Math.abs(a-amt)/amt<=0.1&&!["Dining & fast food","Groceries","Shopping","Gas & auto","Transfers & cash","Travel","Health"].includes(categoryOf({desc:t.desc,amount:-1})),
          same=amt>0&&Math.abs(a-amt)<0.005,sc=(same?5:exact?3:near?1:0)+(hit?2:0)-dd/10;if((exact&&(hit||dd<=3))||(hit&&(close||!amt))||near){if(sc>score){score=sc;best={t,exact,hit}}}}
      if(!best)continue;used.add(best.t.id);best.t.bill=b.id;best.t.occ=ymd(occ);if(wasPaid)continue;
      R.items.push({kind:"paid",on:true,b,t:best.t,occ,text:`${b.name}: ${$$(-best.t.amount)} on ${fmtD(parseYMD(best.t.date))} → mark the ${fmtD(occ,{month:"short",day:"numeric"})} charge paid`});
      if(!best.exact&&amt>0&&Math.abs(-best.t.amount-amt)>=0.01)R.items.push({kind:"amount",on:false,b,amt:-best.t.amount,text:`${b.name} charged ${$$(-best.t.amount)}, but the bill says ${$$(amt)} → update the bill to ${$$(-best.t.amount)}`})}}
    else{const hits=outs.filter(t=>!used.has(t.id)&&nameHit(b,t.desc));if(!hits.length)continue;const t=hits[hits.length-1],d=parseYMD(t.date);
      for(const h of hits){used.add(h.id);h.bill=b.id}
      R.items.push({kind:"date",on:false,b,d,paidDates:hits.map(h=>h.date),amt:amt?null:-t.amount,text:`${b.name} looks like it was charged ${$$(-t.amount)} on ${fmtD(d)} → set its ${b.freq==="Monthly"?`charge day to the ${ordinal(d.getDate())}`:`charge date to ${fmtD(d,{month:"short",day:"numeric",year:"numeric"})}`}${amt?"":` and amount to ${$$(-t.amount)}`}`})}}
  // 2. repeating charges that aren't bills yet
  const groups=new Map();for(const t of [...outs.filter(t=>!used.has(t.id)),...allTx().filter(t=>t.amount<0&&!t.bill)]){const k=merchantKey(t.desc);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)}
  for(const[k,g]of groups){if(!g.some(t=>fresh.includes(t)))continue;const uniq=[...new Map(g.map(t=>[t.date+t.amount,t])).values()];if(uniq.length<2)continue;
    if(S.bills.some(b=>nameHit(b,k)))continue;const cat=categoryOf(uniq[0]);if(cat==="Transfers & cash")continue;
    const amts=uniq.map(t=>-t.amount),med=median(amts);if((Math.max(...amts)-Math.min(...amts))/med>0.15)continue;
    const freq=cadence(uniq.map(t=>t.date));if(!freq)continue;
    if((freq==="Weekly"||freq==="Bi-Weekly")&&(["Dining & fast food","Groceries","Gas & auto","Shopping"].includes(cat)||(Math.max(...amts)-Math.min(...amts))/med>0.05))continue;
    const last=uniq.map(t=>t.date).sort().pop(),d=parseYMD(last);
    const nb=uid();for(const t of uniq)if(fresh.includes(t))t.bill=nb;
    R.items.push({kind:"newbill",on:false,txs:uniq.filter(t=>fresh.includes(t)),bill:{id:nb,paid:uniq.map(t=>t.date),name:titleCase(k),category:cat==="Other"?"":cat,freq,amount:Math.round(med*100)/100,day:freq==="Monthly"?d.getDate():null,date:freq==="Monthly"?null:last,notes:"Added from a bank import",paused:false},
      text:`${titleCase(k)}: ${$$(med)} ${freq.toLowerCase()}, ${uniq.length} times${freq==="Monthly"?` around the ${ordinal(d.getDate())}`:""} → add it as a bill`})}
  // 3. paychecks: compare deposits with each income's schedule
  const usedIn=new Set();
  for(const i of S.income){const pays=paysOf(i,addDays(from,-3),addDays(to,3)),found=[];
    for(const p of pays){const near=t=>Math.abs(diff(parseYMD(t.date),p))+((+i.amount)?Math.abs(t.amount-i.amount)/i.amount*10:0);
      const c=ins.filter(t=>!usedIn.has(t.id)&&Math.abs(diff(parseYMD(t.date),p))<=3&&(!(+i.amount)||Math.abs(t.amount-i.amount)/i.amount<=0.35)).sort((a,b)=>near(a)-near(b))[0];if(c){usedIn.add(c.id);found.push(c)}}
    if(!found.length)continue;const med=Math.round(median(found.map(t=>t.amount))*100)/100;
    if(Math.abs(med-(+i.amount||0))>=1)R.items.push({kind:"income",on:false,i,amt:med,text:`${i.name||"Income"}: deposits average ${$$(med)} (${found.length} found), income says ${$$(+i.amount||0)} → update it to ${$$(med)}`})}
  const ig=new Map();for(const t of ins.filter(t=>!usedIn.has(t.id))){const k=merchantKey(t.desc);if(!ig.has(k))ig.set(k,[]);ig.get(k).push(t)}
  for(const[k,g]of ig){if(g.length<2||/transfer|zelle|venmo|refund|interest/i.test(k))continue;const amts=g.map(t=>t.amount),med=median(amts);if((Math.max(...amts)-Math.min(...amts))/med>0.25)continue;
    const freq=cadence(g.map(t=>t.date));if(!freq)continue;const last=g.map(t=>t.date).sort().pop();
    const pd=freq==="Twice a month"?[...new Set(g.map(t=>{const d=parseYMD(t.date).getDate();return d>=28?31:d<=17&&d>=13?15:d}))].sort((a,b)=>a-b).slice(0,2):null;
    R.items.push({kind:"newincome",on:false,inc:{id:uid(),name:titleCase(k),freq,amount:Math.round(med*100)/100,anchor:last,...(pd?{payDays:pd.length===2?pd:[15,31],weekend:"before"}:{}),order:S.income.length+1},text:`Repeating deposit from ${titleCase(k)}: ${$$(med)} ${freq.toLowerCase()} → add it as income`})}
  // 3b. purchases added by hand that this file also has (the bank usually posts a few days later)
  const hand=allTx().filter(t=>t.manual),taken=new Set();
  for(const t of fresh){if(t.bill)continue;const h=hand.find(h=>{if(taken.has(h.id)||Math.sign(h.amount)!==Math.sign(t.amount)||Math.abs(Math.abs(h.amount)-Math.abs(t.amount))>0.005)return false;const d=diff(parseYMD(t.date),parseYMD(h.date));return d>=-2&&d<=7});
    if(h){taken.add(h.id);R.items.push({kind:"hand",on:true,h,t,text:`${h.desc}, ${$$(Math.abs(h.amount))} on ${fmtD(parseYMD(h.date),{month:"short",day:"numeric"})}, is the same as ${t.desc} on ${fmtD(parseYMD(t.date),{month:"short",day:"numeric"})}. Keep the bank's copy and remove yours.`})}}
  // 4. balance: what the site expected vs what the bank shows
  R.endBal=endBal;R.endDate=to;
  const p=projection(to);R.projected=p&&p.start<to?p.final:null;
  if(R.projected!=null){const after=fresh.filter(t=>t.date>ymd(p.start)&&isEveryday(t));R.untracked=after.reduce((s,t)=>s-t.amount,0);
    const by={};for(const t of after){const c=categoryOf(t);by[c]=(by[c]||0)-t.amount}R.untrackedBy=Object.entries(by).sort((a,b)=>b[1]-a[1])}
  // 5. everyday spending in this file
  const sp={};for(const t of fresh.filter(isEveryday)){const c=categoryOf(t);sp[c]=(sp[c]||0)-t.amount}R.spend=Object.entries(sp).sort((a,b)=>b[1]-a[1]);
  return R}

/* ---------- import dialog ---------- */
let IMP=null;
function impStep1(){IMP={};$("#impBody").innerHTML=`<p class="mute" style="margin-top:0">Download your transactions from your bank's website as a <b>CSV</b> file (often under "Download" or "Export" on the account activity page), then choose it here. Nothing changes until you review and click Apply.</p>
  <label>Which account is this?<input id="impAcct" placeholder="e.g. Dakota checking" list="impAccts"></label><datalist id="impAccts">${[...new Set(allTx().map(t=>t.acct).filter(a=>a&&a!=="Added by hand"))].map(a=>`<option value="${esc(a)}">`).join("")}</datalist>
  <label>Bank file (.csv)<input id="impFile" type="file" accept=".csv,text/csv"></label><p id="impErr" class="neg" role="alert"></p>`;
  $("#impFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;const rows=parseCSV(await f.text()),g=guessColumns(rows);
    if(!g){$("#impErr").textContent="Couldn't find the date and amount columns in that file. Make sure it's the CSV download from your bank.";return}
    IMP={rows,g,acct:$("#impAcct").value.trim()||"My account",flip:false};IMP.flip=likelyFlipped(readRows(rows,g,false));impStep2()}}
function impStep2(){const{rows,g}=IMP,H=g.headers,opt=(k,label,none)=>`<label>${label}<select data-map="${k}">${none?`<option value="-1">None</option>`:""}${H.map((h,i)=>`<option value="${i}"${g.map[k]===i?" selected":""}>${esc(h||"Column "+(i+1))}</option>`).join("")}</select></label>`;
  const list=readRows(rows,g,IMP.flip),prev=list.slice(0,6);
  $("#impBody").innerHTML=`<p style="margin-top:0"><b>${list.length} transactions</b> found, ${list.length?`${esc(fmtD(parseYMD(list.map(t=>t.date).sort()[0])))} to ${esc(fmtD(parseYMD(list.map(t=>t.date).sort().pop())))}`:""}. Check that the columns look right.</p>
   <div class="flds">${opt("date","Date")}${opt("desc","Description")}${opt("amount","Amount",true)}${opt("debit","Money out",true)}${opt("credit","Money in",true)}${opt("balance","Balance",true)}</div>
   <label class="chk"><input type="checkbox" id="impFlip"${IMP.flip?" checked":""}> Purchases show as positive numbers (common on credit card files)</label>
   <div class="scroll"><table class="mini"><thead><tr><th>Date</th><th>Description</th><th class="r">Amount</th></tr></thead><tbody>${prev.map(t=>`<tr><td class="num">${esc(fmtD(parseYMD(t.date),{month:"short",day:"numeric"}))}</td><td>${esc(t.desc)}</td><td class="r num${t.amount<0?"":" pos"}">${t.amount<0?"−":"+"}${esc($$(Math.abs(t.amount)))}</td></tr>`).join("")}</tbody></table></div>
   <p class="mute" style="font-size:13px">Money out should show with a minus sign. If it doesn't, tick or untick the box above.</p>
   ${list.some(t=>t.bal!=null)?"":`<label>Ending balance on ${list.length?esc(fmtD(parseYMD(list.map(t=>t.date).sort().pop()))):"the last day"} (optional, from your bank)<input id="impEnd" type="number" step="0.01" inputmode="decimal"></label>`}
   <div class="acts"><button type="button" class="btn" id="impBack">Back</button><button type="button" class="btn solid" id="impNext"${list.length?"":" disabled"}>Review</button></div>`;
  for(const s of document.querySelectorAll("#impBody [data-map]"))s.onchange=e=>{g.map[e.target.dataset.map]=+e.target.value;if(e.target.dataset.map==="amount"&&+e.target.value>=0){g.map.debit=-1;g.map.credit=-1}impStep2()};
  $("#impFlip").onchange=e=>{IMP.flip=e.target.checked;impStep2()};$("#impBack").onclick=impStep1;
  $("#impNext").onclick=()=>{const list=readRows(rows,g,IMP.flip),seen={};
    const txs=list.map(t=>{const k=t.date+t.amount+t.desc;seen[k]=(seen[k]||0)+1;return{id:txId(IMP.acct,t,seen[k]),date:t.date,desc:t.desc,amount:t.amount,acct:IMP.acct,bal:t.bal}});
    const ie=$("#impEnd");let endBal=ie?num(ie.value):null;
    if(endBal==null&&txs.some(t=>t.bal!=null)){const ordered=rows.slice(g.header+1).map(r=>parseBankDate(r[g.map.date])).filter(Boolean),desc=ordered[0]>ordered[ordered.length-1];
      const withBal=txs.filter(t=>t.bal!=null);endBal=desc?withBal[0].bal:withBal[withBal.length-1].bal}
    IMP.review=buildReview(txs,IMP.acct,endBal);impStep3()}}
function impStep3(){const R=IMP.review,sec=(title,kinds,note)=>{const its=R.items.filter(x=>kinds.includes(x.kind));if(!its.length)return"";
    return `<h3>${title}</h3>${note?`<p class="mute" style="margin:2px 0 6px;font-size:14px">${note}</p>`:""}${its.map(x=>`<label class="sug"><input type="checkbox" data-sug="${R.items.indexOf(x)}"${x.on?" checked":""}><span>${esc(x.text)}</span></label>`).join("")}`};
  const bal=R.endBal!=null?`<h3>Balance</h3><div class="pjRes">${R.projected!=null?`<div><span class="mute">The site expected on ${esc(fmtD(R.endDate))}</span><b class="num">${esc($$(R.projected))}</b></div>`:""}<div><span class="mute">Your bank shows</span><b class="num">${esc($$(R.endBal))}</b></div>${R.projected!=null?`<div><span class="mute">Difference</span><b class="num${R.endBal-R.projected<0?" neg":""}">${R.endBal-R.projected<0?"−":"+"}${esc($$(Math.abs(R.endBal-R.projected)))}</b></div>`:""}</div>
      ${R.projected!=null&&R.untracked>0?`<p style="font-size:15px">Everyday spending the site didn't know about: <b class="num">${esc($$(R.untracked))}</b>${R.untrackedBy.length?` (${R.untrackedBy.slice(0,3).map(([c,v])=>`${esc(c)} ${esc($$(v))}`).join(", ")})`:""}.</p>`:""}
      <label class="sug"><input type="checkbox" id="impSetBal" checked><span>Update my account balance to ${esc($$(R.endBal))} as of ${esc(fmtD(R.endDate))}</span></label>`:"";
  const spend=R.spend.length?`<h3>Everyday spending in this file</h3><div class="spl">${R.spend.map(([c,v])=>`<div><span>${esc(c)}</span><b class="num">${esc($$(v))}</b></div>`).join("")}</div>`:"";
  $("#impBody").innerHTML=`<p style="margin-top:0"><b>${R.txs.length} new transactions</b> from ${esc(R.acct)}${R.dupes?` · ${R.dupes} already imported before, skipped`:""}. Tick what you want to apply. Nothing else changes.</p>
    ${bal}${sec("Bills found",["paid","amount","date"],"Charges that match your bills. Price changes and missing dates are unticked until you choose them.")}
    ${sec("Repeating charges you aren't tracking",["newbill"],"These came up more than once on a regular schedule.")}
    ${sec("Paychecks",["income","newincome"])}
    ${sec("Already added by hand",["hand"],"Purchases you entered yourself that are also in this file. Ticked ones keep only the bank's copy, with your category.")}
    ${spend}
    <label class="sug"><input type="checkbox" id="impSave" checked><span>Save these ${R.txs.length} transactions to Spending</span></label>
    ${R.items.length||R.endBal!=null||R.txs.length?"":`<p class="mute">Nothing new in this file.</p>`}
    <div class="acts"><button type="button" class="btn" id="impBack2">Back</button><button type="button" class="btn solid" id="impApply">Apply</button></div>`;
  for(const c of document.querySelectorAll("#impBody [data-sug]"))c.onchange=e=>{R.items[+e.target.dataset.sug].on=e.target.checked};
  $("#impBack2").onclick=impStep2;$("#impApply").onclick=applyImport}
async function applyImport(){const R=IMP.review,done=[],handGone=[];const bills=new Map(S.bills.map(b=>[b.id,{...b}]));
  for(const x of R.items.filter(x=>x.on)){
    if(x.kind==="paid"){const b=bills.get(x.b.id);const k=ymd(x.occ);b.paid=[...new Set([...(Array.isArray(b.paid)?b.paid:[]),k])];done.push(`Marked ${b.name} paid`)}
    if(x.kind==="amount"){bills.get(x.b.id).amount=Math.round(x.amt*100)/100;done.push(`Updated ${x.b.name} to ${$$(x.amt)}`)}
    if(x.kind==="date"){const b=bills.get(x.b.id);if(b.freq==="Monthly")b.day=x.d.getDate();else b.date=ymd(x.d);if(x.amt!=null)b.amount=Math.round(x.amt*100)/100;b.paid=[...new Set([...(Array.isArray(b.paid)?b.paid:[]),...x.paidDates])];done.push(`Set ${b.name}'s charge date`)}
    if(x.kind==="newbill"){bills.set(x.bill.id,{...x.bill});done.push(`Added ${x.bill.name} as a bill`)}
    if(x.kind==="income"){await put("income",{...x.i,amount:x.amt});done.push(`Updated ${x.i.name||"income"} to ${$$(x.amt)}`)}
    if(x.kind==="hand"&&$("#impSave").checked){if(x.h.cat)x.t.cat=x.h.cat;handGone.push(x.h.id)}
    if(x.kind==="newincome"){await put("income",{...x.inc});done.push(`Added ${x.inc.name} as income`)}}
  for(const[id,b]of bills){const old=S.bills.find(y=>y.id===id);if(!old||JSON.stringify(old)!==JSON.stringify(b))await put("bills",b)}
  if($("#impSetBal")&&$("#impSetBal").checked){putSettings({balance:R.endBal,balanceAsOf:ymd(R.endDate)});done.push(`Balance set to ${$$(R.endBal)}`)}
  for(const x of R.items.filter(x=>x.kind==="newbill"&&!x.on))for(const t of x.txs)delete t.bill;
  for(const x of R.items.filter(x=>x.kind==="date"&&!x.on))for(const t of R.txs)if(t.bill===x.b.id&&!x.paidDates.includes(t.occ||""))delete t.bill;
  if($("#impSave").checked&&R.txs.length){const by={};for(const t of R.txs){const m=t.date.slice(0,7);(by[m]=by[m]||[]).push({id:t.id,date:t.date,desc:t.desc,amount:t.amount,acct:t.acct,...(t.bill?{bill:t.bill}:{}),...(t.cat?{cat:t.cat}:{})})}
    for(const[m,items]of Object.entries(by)){const cur=(S.tx||[]).find(x=>x.id===m),have=new Set(((cur&&cur.items)||[]).map(t=>t.id));
      await put("tx",{id:m,items:[...((cur&&cur.items)||[]),...items.filter(t=>!have.has(t.id))].sort((a,b)=>a.date<b.date?-1:1)})}
    done.push(`Saved ${R.txs.length} transactions`);
    for(const id of handGone)await removeTx(id);if(handGone.length)done.push(`Kept one copy of ${handGone.length} purchase${handGone.length>1?"s":""} you added by hand`)}
  $("#impBody").innerHTML=`<h3 style="margin-top:0">Done</h3>${done.length?`<ul>${done.map(d=>`<li>${esc(d)}</li>`).join("")}</ul>`:`<p>Nothing was changed.</p>`}<div class="acts"><button type="button" class="btn" id="impMore">Import another file</button><button type="button" class="btn solid" id="impClose2">Close</button></div>`;
  $("#impMore").onclick=impStep1;$("#impClose2").onclick=()=>$("#impDlg").close();spM=null;render()}

/* ---------- add a purchase by hand ----------
   Saved with the imported ones (same monthly "tx" docs) and marked manual:true, acct "Added by hand". */
async function addTx(t){const m=t.date.slice(0,7),cur=(S.tx||[]).find(x=>x.id===m),items=((cur&&cur.items)||[]).filter(x=>x.id!==t.id);
  await put("tx",{id:m,items:[...items,t].sort((a,b)=>a.date<b.date?-1:1)})}
async function removeTx(id){for(const m of[...(S.tx||[])])if((m.items||[]).some(x=>x.id===id)){const items=m.items.filter(x=>x.id!==id);if(items.length)await put("tx",{...m,items});else await remove("tx",m.id)}}
let buyEdit=null,buyDir="out",buyCatSet=false;
function setBuyDir(d){buyDir=d;for(const b of document.querySelectorAll("#buyFrm [data-bdir]"))b.setAttribute("aria-pressed",b.dataset.bdir===d);$("#buyCatW").hidden=d==="in";$("#buyT").textContent=buyEdit?(d==="in"?"Edit money in":"Edit purchase"):(d==="in"?"Add money in":"Add a purchase")}
function guessCat(desc){const c=categoryOf({desc,amount:-1});return CATS.includes(c)?c:"Other"}
function openBuy(t,day){const f=$("#buyFrm");f.reset();buyEdit=t||null;buyCatSet=!!t;$("#buyMsg").textContent="";
  f.cat.innerHTML=CATS.map(c=>`<option>${esc(c)}</option>`).join("");
  f.amount.value=t?Math.abs(t.amount):"";f.date.value=t?t.date:(isYMD(day)?day:ymd(today()));f.desc.value=t?t.desc:"";f.cat.value=t&&t.amount<0?categoryOf(t):"Other";
  setBuyDir(t&&t.amount>0?"in":"out");$("#buyDel").hidden=!t;$("#buyAgainW").hidden=!!t;
  const names=[...new Set(allTx().filter(x=>x.manual).sort((a,b)=>a.date<b.date?1:-1).map(x=>x.desc))].slice(0,40);
  $("#buyNames").innerHTML=names.map(d=>`<option value="${esc(d)}">`).join("");
  if(!$("#buyDlg").open)$("#buyDlg").showModal();setTimeout(()=>f.amount.focus(),50)}
document.addEventListener("click",e=>{const ab=e.target.closest("[data-act=add-buy]");if(ab)openBuy(null,ab.dataset.date);const x=e.target.closest("[data-etx]");if(x){const t=allTx().find(t=>t.id===x.dataset.etx);if(t)openBuy(t)}
  const d=e.target.closest("#buyFrm [data-bdir]");if(d)setBuyDir(d.dataset.bdir)});
$("#buyFrm").desc.addEventListener("input",e=>{if(!buyCatSet)e.target.form.cat.value=guessCat(e.target.value)});
$("#buyFrm").cat.addEventListener("change",()=>{buyCatSet=true});
$("#buyCancel").onclick=()=>$("#buyDlg").close();
$("#buyDel").onclick=e=>{twice(e.currentTarget,async()=>{const id=buyEdit&&buyEdit.id;$("#buyDlg").close();delete e.currentTarget.dataset.sure;e.currentTarget.textContent="Delete";if(id)await removeTx(id)})};
$("#buyFrm").onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,amt=Math.round((num(f.amount.value)||0)*100)/100,desc=f.desc.value.trim();
  if(!(amt>0)){$("#buyMsg").textContent="Enter an amount.";f.amount.focus();return}if(!isYMD(f.date.value)){$("#buyMsg").textContent="Pick a date.";return}
  while(mode==="loading")await new Promise(r=>setTimeout(r,200));
  const t={id:buyEdit?buyEdit.id:"m"+uid(),date:f.date.value,desc:desc||(buyDir==="in"?"Money in":"Purchase"),amount:buyDir==="in"?amt:-amt,acct:"Added by hand",manual:true};
  if(buyDir==="out"){t.cat=f.cat.value;if(desc&&f.cat.value!==guessCat(desc))putSettings({catRules:{...(S.settings.catRules||{}),[merchantKey(desc)]:f.cat.value}})}
  if(me&&me.name)t.by=me.name;
  if(buyEdit&&buyEdit.date.slice(0,7)!==t.date.slice(0,7))await removeTx(buyEdit.id);
  await addTx(t);spM=t.date.slice(0,7);renderSpending();
  if(!buyEdit&&f.again.checked){const keep=f.date.value;f.amount.value="";f.desc.value="";f.cat.value="Other";buyCatSet=false;f.date.value=keep;$("#buyMsg").textContent=`Saved ${t.desc}, ${$$(amt)}.`;f.amount.focus()}
  else $("#buyDlg").close()};

/* ---------- spending section ---------- */
let spM=null;
function renderSpending(){const tx=allTx(),el=$("#spendBody");const wasOpen=!!el.querySelector("details.txd[open]");
  if(!tx.length){$("#spTitle").textContent="";el.innerHTML=`<div class="empty"><p>No purchases yet. Add them as you spend, or import a CSV from your bank to see where your everyday money goes.</p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn solid" data-act="add-buy">Add money in or out</button><button class="btn" data-act="import-bank">Import bank transactions</button></div></div>`;return}
  if(!spM){const last=tx.reduce((m,t)=>t.date>m?t.date:m,"0000");spM=last.slice(0,7)}
  const[y,m]=spM.split("-").map(Number),label=new Date(y,m-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"});$("#spTitle").textContent=label;
  const month=tx.filter(t=>t.date.startsWith(spM)).sort((a,b)=>a.date<b.date?1:-1),every=month.filter(isEveryday),total=every.reduce((s,t)=>s-t.amount,0);
  const by={};for(const t of every){const c=categoryOf(t);by[c]=(by[c]||0)-t.amount}const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]),max=rows.length?rows[0][1]:1;
  const links=S.settings.catPlan||{},planOpts=c=>`<select data-catplan="${esc(c)}" aria-label="Plan line for ${esc(c)}"><option value="">Not linked to plan</option>${(S.plan||[]).map(p=>`<option value="${esc(p.id)}"${links[c]===p.id?" selected":""}>Counts toward: ${esc(p.name||"Untitled")}</option>`).join("")}</select>`;
  const billsPaid=month.filter(t=>t.bill).reduce((s,t)=>s-t.amount,0),moneyIn=month.filter(t=>t.amount>0).reduce((s,t)=>s+t.amount,0),ud=usualDaily();
  el.innerHTML=`<div class="pjRes"><div><span class="mute">Everyday spending</span><b class="pjBig num">${esc($$(total))}</b></div><div><span class="mute">Bills paid</span><b class="num">${esc($$(billsPaid))}</b></div><div><span class="mute">Money in</span><b class="num">${esc($$(moneyIn))}</b></div>${ud?`<div><span class="mute">Usual everyday spending</span><b class="num">${esc($$(ud.perDay*365.25/12))}</b><span class="mute">a month, from your last ${ud.days} days</span></div>`:""}</div>
   <div class="cats">${rows.map(([c,v])=>`<div class="catr"><div class="catn"><b>${esc(c)}</b><span class="num">${esc($$(v))}</span></div><div class="bar"><i style="width:${(v/max*100).toFixed(1)}%"></i></div>${planOpts(c)}</div>`).join("")||`<p class="mute">No everyday spending this month.</p>`}</div>
   <details class="txd"${wasOpen?" open":""}><summary>All ${month.length} transactions this month</summary><div class="scroll"><table class="mini tx"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="r">Amount</th></tr></thead><tbody>${month.map(t=>`<tr><td class="num">${esc(fmtD(parseYMD(t.date),{month:"short",day:"numeric"}))}</td><td>${t.manual?`<button type="button" class="lnk txe" data-etx="${esc(t.id)}" aria-label="Edit ${esc(t.desc)}">${esc(t.desc)}</button>`:esc(t.desc)}${t.acct?`<span class="cat">${esc(t.acct)}</span>`:""}</td><td>${t.bill?`<span class="mute">Bill: ${esc((S.bills.find(b=>b.id===t.bill)||{}).name||"")}</span>`:t.amount>0?`<span class="mute">Money in</span>`:`<select data-txcat="${esc(t.id)}" aria-label="Category">${CATS.map(c=>`<option${categoryOf(t)===c?" selected":""}>${c}</option>`).join("")}</select>`}</td><td class="r num${t.amount>0?" pos":""}">${t.amount<0?"−":"+"}${esc($$(Math.abs(t.amount)))}</td></tr>`).join("")}</tbody></table></div></details>
   <p class="mute" style="font-size:13px">Tap a purchase you added to change or delete it. Changing a category teaches the site: other purchases from that store get the same category.</p>`}
/* how much of each plan line has been spent this month, through linked categories */
function planSpent(){const links=S.settings.catPlan||{},out={},t=today(),mk=ymd(t).slice(0,7);
  for(const x of allTx().filter(x=>x.date.startsWith(mk)&&isEveryday(x))){const pl=links[categoryOf(x)];if(pl)out[pl]=(out[pl]||0)-x.amount}return out}

/* ---------- storage ----------
   Signed out: the budget is saved in this browser only.
   Signed in:  every person has their own budget at budgets/<their id>. A budget can be shared:
               its owner (or anyone already on it) adds an email to "invited"; when that person
               signs in they see the invite and can join. firestore.rules enforces who sees what. */
import { firebaseConfig } from "./firebase-config.js?v=34";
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
  if(i<0)arr.push(obj);else arr[i]=obj;if(me&&active===me.uid)ownEmpty=false;render();saveLocal();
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
  for(const c of["goals","debts","tx"])if(!(S[c]||[]).length&&Array.isArray(data[c]))for(const x of data[c])await put(c,{...x,id:String(x.id||uid())});
  if(data.settings){const st={...data.settings};delete st.savings;Object.assign(S.settings,DEFAULTS,st);render();saveLocal();
    if(mode==="db")try{await api.setDoc(ref.home(),{settings:{...S.settings}},{merge:true})}catch(e){fail(e,"restoring settings")}}}
function stop(...keys){for(const k of keys.length?keys:Object.keys(subs)){if(subs[k])subs[k]();delete subs[k]}}
function useLocal(note){stop();me=null;active=null;meta=null;budgets=[];invites=[];mode="local";
  S=readLocal()||{bills:[],income:[],plan:[],settings:{...DEFAULTS}};for(const k of["plan","goals","debts","tx"])if(!Array.isArray(S[k]))S[k]=[];
  where=note||"Saved in this browser only. Sign in to sync across devices and share.";renderAccount();render()}

/* which budget is open, and its label */
const others=()=>meta?Object.entries(meta.people||{}).filter(([k])=>k!==me.uid).map(([,p])=>p.email):[];
function label(){if(!meta)return"Loading your bills…";
  const o=others();
  return active===me.uid?(o.length?`Your budget · shared with ${o.join(", ")}`:"Your budget · synced to your account")
    :`${meta.name||"Shared budget"} · shared with you by ${(meta.people&&meta.people[meta.owner]||{}).email||"its owner"}`}
function openBudget(id){
  stop("bills","income","plan","goals","debts","tx","home");active=id;meta=null;mode="loading";S={bills:[],income:[],plan:[],goals:[],debts:[],tx:[],settings:{...DEFAULTS}};spM=null;render();
  try{localStorage.setItem("household-budget-active-"+me.uid,id)}catch(e){}
  const got={bills:false,income:false,plan:false,goals:false,debts:false,tx:false,home:false};
  const ready=k=>{got[k]=true;if(Object.values(got).every(Boolean)){mode="db";where=label()}render();renderAccount();renderShare()};
  const lost=e=>{if(/permission/i.test(String(e&&e.code))&&active!==me.uid)openBudget(me.uid);else fail(e,"loading the budget")};
  subs.bills=api.onSnapshot(ref.col("bills"),s=>{S.bills=s.docs.map(d=>({id:d.id,...d.data()}));ready("bills")},lost);
  for(const c of["goals","debts","tx"])subs[c]=api.onSnapshot(ref.col(c),s=>{S[c]=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready(c)},lost);
  subs.plan=api.onSnapshot(ref.col("plan"),s=>{S.plan=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready("plan")},lost);
  subs.income=api.onSnapshot(ref.col("income"),s=>{S.income=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||0)-(b.order||0));ready("income")},lost);
  subs.home=api.onSnapshot(ref.home(),s=>{if(!s.exists()){if(active!==me.uid)return openBudget(me.uid)}
    meta=s.data()||{};S.settings={...DEFAULTS,...(meta.settings||{})};ready("home")},lost)}
/* someone's own budget is hidden while it's completely empty and they're on another budget */
let ownEmpty=null;
async function checkOwnEmpty(){if(!me||budgets.length<2||!budgets.some(b=>b.id===me.uid)){ownEmpty=null;return}
  try{const res=await Promise.all(["bills","income","plan","goals","debts","tx"].map(c=>api.getDocs(api.query(api.collection(fs,"budgets",me.uid,c),api.limit(1)))));ownEmpty=res.every(r=>r.empty)}
  catch(e){ownEmpty=false}}
const visibleBudgets=()=>budgets.filter(b=>!(me&&b.id===me.uid&&ownEmpty&&budgets.length>1));
function pickDefault(){
  let saved=null;try{saved=localStorage.getItem("household-budget-active-"+me.uid)}catch(e){}
  const vis=visibleBudgets(),pick=vis.find(b=>b.id===saved)||vis.find(b=>b.owner!==me.uid)||budgets.find(b=>b.id===me.uid);
  if(pick)openBudget(pick.id)}

async function signedIn(u){
  me={uid:u.uid,email:(u.email||"").toLowerCase(),name:u.displayName||titleCase(String(u.email||"Me").split("@")[0].replace(/[._-]+/g," ")),verified:!!u.emailVerified,google:(u.providerData||[]).some(p=>p.providerId==="google.com")};
  mode="loading";render();renderAccount();
  const own=api.doc(fs,"budgets",me.uid);
  try{const snap=await api.getDoc(own);
    if(!snap.exists())await api.setDoc(own,{name:`${String(me.name).split(" ")[0]}'s budget`,owner:me.uid,members:[me.uid],invited:[],
      people:{[me.uid]:{email:me.email,name:me.name}},settings:{...DEFAULTS},created:api.serverTimestamp()})}
  catch(e){console.error(e);return useLocal(`Couldn't open your saved budget (${e.code||e.message}), so this is the copy saved in this browser.`)}
  subs.list=api.onSnapshot(api.query(api.collection(fs,"budgets"),api.where("members","array-contains",me.uid)),s=>{
    budgets=s.docs.map(d=>({id:d.id,...d.data()}));
    checkOwnEmpty().then(()=>{if(!active||!budgets.find(b=>b.id===active)||(active===me.uid&&ownEmpty&&visibleBudgets().length))pickDefault();renderAccount()})},e=>fail(e,"listing your budgets"));
  watchInvites()}
/* invites can only be read once the email address is verified (the security rules check it) */
function watchInvites(){stop("inv");if(!me||!me.email||!me.verified)return;
  subs.inv=api.onSnapshot(api.query(api.collection(fs,"budgets"),api.where("invited","array-contains",me.email)),s=>{
    invites=s.docs.map(d=>({id:d.id,...d.data()}));renderAccount()},()=>{})}

/* ---------- sign-in window: Google, or email and password ---------- */
let authApi=null,authMode="signin";
const AUTH_ERR={"auth/invalid-email":"That email address doesn't look right.","auth/missing-password":"Enter a password.","auth/weak-password":"Use a password with at least 6 characters.",
  "auth/email-already-in-use":"There's already an account with this email. Sign in instead, or use Continue with Google if that's how it was made.",
  "auth/invalid-credential":"Email or password is incorrect.","auth/wrong-password":"Email or password is incorrect.","auth/user-not-found":"There's no account with that email. Create one instead.",
  "auth/too-many-requests":"Too many tries. Wait a few minutes and try again.","auth/network-request-failed":"Couldn't connect. Check your internet connection.",
  "auth/operation-not-allowed":"Email sign-in isn't switched on for this site yet. The site owner needs to enable Email/Password in Firebase.",
  "auth/popup-blocked":"Your browser blocked the Google window. Allow pop-ups for this site and try again."};
const authErr=e=>AUTH_ERR[e&&e.code]||`Something went wrong (${(e&&(e.code||e.message))||"unknown"}).`;
function openAuth(m){authMode=m;paintAuth();$("#authMsg").textContent="";$("#authMsg").className="";if(typeof isStandalone==="function"&&isStandalone()&&isIOS){$("#authMsg").textContent="In the iPhone app, Google sign-in can open a separate window. If it doesn't come back here, sign in once in Safari, or use email and password.";$("#authMsg").className="ok"}$("#authDlg").showModal();setTimeout(()=>$("#authEmail").focus(),50)}
function paintAuth(){const c=authMode==="create";$("#authT").textContent=c?"Create an account":"Sign in";
  $("#authGo").textContent=c?"Create account":"Sign in";$("#authPw").autocomplete=c?"new-password":"current-password";
  $("#authSwitch").innerHTML=c?`Already have an account? <button type="button" class="lnk" data-am="signin">Sign in</button>`:`New here? <button type="button" class="lnk" data-am="create">Create an account</button>`;
  $("#authForgot").hidden=c;$("#authPwHint").hidden=!c}
const authSay=(t,ok)=>{$("#authMsg").textContent=t;$("#authMsg").className=ok?"ok":"neg"};
$("#authDlg").addEventListener("click",e=>{const m=e.target.closest("[data-am]");if(m){authMode=m.dataset.am;paintAuth();$("#authMsg").textContent=""}});
$("#authClose").onclick=()=>$("#authDlg").close();
$("#authShow").onchange=e=>{$("#authPw").type=e.target.checked?"text":"password"};
$("#authGoogle").onclick=async()=>{if(!authApi)return;try{await authApi.auth.signInWithPopup(authApi.authObj,authApi.provider);$("#authDlg").close()}catch(e){if(!/popup-closed|cancelled-popup/.test(e.code||""))authSay(authErr(e))}};
$("#authForm").addEventListener("submit",async e=>{e.preventDefault();if(!authApi)return;const em=$("#authEmail").value.trim(),pw=$("#authPw").value,A=authApi.auth,btn=$("#authGo");
  btn.disabled=true;try{
    if(authMode==="create"){const cr=await A.createUserWithEmailAndPassword(authApi.authObj,em,pw);try{await A.sendEmailVerification(cr.user)}catch(err){}}
    else await A.signInWithEmailAndPassword(authApi.authObj,em,pw);
    $("#authPw").value="";$("#authDlg").close()}catch(err){authSay(authErr(err))}finally{btn.disabled=false}});
$("#authForgot").onclick=async()=>{const em=$("#authEmail").value.trim();if(!em)return authSay("Type your email above first, then click Forgot password.");
  try{await authApi.auth.sendPasswordResetEmail(authApi.authObj,em);authSay(`If there's an account for ${em}, a reset link is on its way. Check your inbox and spam folder.`,true)}catch(err){authSay(authErr(err))}};
/* a reminder bar until an email-and-password account confirms its address */
function renderVerify(){const el=$("#verifyBar");if(!me||me.verified||me.google){el.hidden=true;return}el.hidden=false;
  el.innerHTML=`<span><b>Check your inbox</b> to confirm ${esc(me.email)}. Until then you can use your own budget, but can't join budgets shared with you.</span><span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" id="vDone">I've confirmed it</button><button type="button" class="btn sm" id="vResend">Resend email</button></span>`;
  $("#vDone").onclick=async()=>{const u=authApi.authObj.currentUser;if(!u)return;await u.reload();await u.getIdToken(true);
    if(authApi.authObj.currentUser.emailVerified){me.verified=true;renderVerify();watchInvites()}else $("#vDone").textContent="Not confirmed yet. Try again"};
  $("#vResend").onclick=async()=>{try{await authApi.auth.sendEmailVerification(authApi.authObj.currentUser);$("#vResend").textContent="Sent"}catch(e){$("#vResend").textContent=e.code==="auth/too-many-requests"?"Wait a bit, then retry":"Couldn't send"}}}

/* ---------- account bar, invites, sharing ---------- */
function renderAccount(){renderVerify();
  $("#who").textContent=me?me.email:"";$("#signOut").hidden=!me;$("#signIn").hidden=!!me||!api;$("#shareBtn").hidden=!me||!meta;
  const pickEl=$("#budgetPick"),vis=me?visibleBudgets():[];pickEl.hidden=!me||vis.length<2;
  pickEl.innerHTML=vis.map(b=>`<option value="${esc(b.id)}"${b.id===active?" selected":""}>${esc(b.id===me?.uid?"My budget":(b.name||"Shared budget"))}</option>`).join("");
  $("#invites").innerHTML=invites.map(b=>`<div class="invite"><span><b>${esc(b.name||"A budget")}</b> was shared with you by ${esc((b.people&&b.people[b.owner]||{}).email||"someone")}.</span><span style="display:flex;gap:8px"><button class="btn solid" data-join="${esc(b.id)}">Join</button><button class="btn" data-decline="${esc(b.id)}">No thanks</button></span></div>`).join("")}
async function join(id){try{await api.updateDoc(api.doc(fs,"budgets",id),{members:api.arrayUnion(me.uid),invited:api.arrayRemove(me.email),[`people.${me.uid}`]:{email:me.email,name:me.name}});openBudget(id)}catch(e){fail(e)}}
async function decline(id){try{await api.updateDoc(api.doc(fs,"budgets",id),{invited:api.arrayRemove(me.email)})}catch(e){fail(e)}}
const siteUrl=()=>location.origin+location.pathname;
function inviteText(email){return `I shared our budget with you: ${siteUrl()}\nSign in (with Google, or create an account with email and password) using ${email}, then click Join.`}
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
    authApi={auth,authObj,provider};
    $("#signIn").onclick=()=>openAuth("signin");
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

$("#chartwrap").addEventListener("click",e=>{const d=e.target.closest("[data-drill]");if(d)goDrill(d.dataset.drill)});
$("#chartwrap").addEventListener("keydown",e=>{const d=e.target.closest("[data-drill]");if(d&&(e.key==="Enter"||e.key===" ")){e.preventDefault();goDrill(d.dataset.drill)}});
$("#chartCrumb").addEventListener("click",e=>{const b=e.target.closest("[data-crumb]");if(!b)return;drillUp(drill.slice(0,+b.dataset.crumb===0?0:(drill[0]==="bills"?+b.dataset.crumb:0)))});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&drill.length&&!document.querySelector("dialog[open]")&&!popFor){drillUp(drill.length>1&&drill[0]==="bills"?["bills"]:[])}});
$("#chartSeg").addEventListener("click",e=>{const b=e.target.closest("[data-chart]");if(!b)return;chartMode=b.dataset.chart;drillAnim=true;
  try{localStorage.setItem("household-budget-chart",chartMode)}catch(err){}renderSummary()});

/* ---------- paid, projection, goals, debts: events ---------- */
document.addEventListener("click",e=>{const b=e.target.closest("[data-paid]");if(!b)return;const[id,key]=b.dataset.paid.split("|");togglePaid(id,key)});
$("#balAmt").addEventListener("change",e=>putSettings({balance:num(e.target.value),balanceAsOf:isYMD($("#balAsOf").value)?$("#balAsOf").value:ymd(today())}));
$("#balAsOf").addEventListener("change",e=>{if(isYMD(e.target.value))putSettings({balanceAsOf:e.target.value})});
$("#projDate").addEventListener("change",e=>{if(isYMD(e.target.value))putSettings({projDate:e.target.value})});
for(const[k,lbl]of[[30,"30 days"],[90,"3 months"],[182,"6 months"],[365,"1 year"]])$("#projQuick").insertAdjacentHTML("beforeend",`<button type="button" class="lnk" data-days="${k}">${lbl}</button>`);
$("#projQuick").addEventListener("click",e=>{const b=e.target.closest("[data-days]");if(!b)return;const v=ymd(addDays(today(),+b.dataset.days));$("#projDate").value=v;putSettings({projDate:v})});
function rowEdit(col,attr){return e=>{const row=e.target.closest(`[${attr}]`),k=e.target.dataset.k;if(!row||!k)return;
  const x=(S[col]||[]).find(y=>y.id===row.getAttribute(attr));if(!x)return;const v=e.target.value;
  const numeric=["target","saved","balance","payment","apr","day"].includes(k);
  put(col,{...x,[k]:numeric?num(v):(k==="by"||k==="asOf")?(isYMD(v)?v:null):v})}}
$("#goals").addEventListener("change",e=>{const row=e.target.closest("[data-g]"),k=e.target.dataset.k;if(!row||!k)return;
  const g=(S.goals||[]).find(y=>y.id===row.dataset.g);if(!g)return;const now=Math.round(goalSaved(g)*100)/100,t=ymd(today());
  if(k==="auto"){if(e.target.checked){const line=(S.plan||[]).find(p=>p.goal===g.id),c=goalCalc(g);
      put("goals",{...g,auto:true,saved:now,autoFrom:t,autoDay:g.autoDay||"1",autoAmt:g.autoAmt??(line?+line.amount:(c.perMonth?Math.round(c.perMonth*100)/100:null))})}
    else put("goals",{...g,auto:false,saved:now});return}
  if(k==="saved")return put("goals",{...g,saved:num(e.target.value),...(g.auto?{autoFrom:t}:{})});
  if(k==="autoAmt"||k==="autoDay")return put("goals",{...g,saved:now,autoFrom:t,[k]:k==="autoAmt"?num(e.target.value):e.target.value});
  rowEdit("goals","data-g")(e)});
$("#debts").addEventListener("change",rowEdit("debts","data-d"));
$("#addGoal").onclick=()=>{put("goals",{id:uid(),name:"",target:null,by:null,saved:null,order:(S.goals||[]).length+1});const r=$("#goals .item:last-child input");if(r)r.focus()};
$("#addDebt").onclick=()=>{put("debts",{id:uid(),name:"",balance:null,asOf:ymd(today()),payment:null,day:null,apr:null,bill:"",order:(S.debts||[]).length+1});const r=$("#debts .item:last-child input");if(r)r.focus()};
function twice(btn,fn){if(btn.dataset.sure)fn();else{btn.dataset.sure=1;btn.textContent="Tap again"}}
$("#goals").addEventListener("click",e=>{const x=e.target.closest("[data-xg]"),p=e.target.closest("[data-gplan]");
  if(x)twice(x,()=>remove("goals",x.dataset.xg));
  if(p){const g=(S.goals||[]).find(y=>y.id===p.dataset.gplan);if(!g)return;const c=goalCalc(g),amt=Math.round(c.perMonth*100)/100,line=(S.plan||[]).find(l=>l.goal===g.id);
    if(line)put("plan",{...line,amount:amt,unit:"$",name:line.name||g.name||"Savings goal"});
    else put("plan",{id:uid(),name:g.name||"Savings goal",amount:amt,unit:"$",color:randomUnused(),goal:g.id,order:(S.plan||[]).length+1})}});
$("#debts").addEventListener("click",e=>{const x=e.target.closest("[data-xd]");if(x)twice(x,()=>remove("debts",x.dataset.xd))});

/* ---------- import & spending: events ---------- */
document.addEventListener("click",e=>{if(e.target.closest("[data-act=import-bank]")){impStep1();$("#impDlg").showModal()}});
$("#impClose").onclick=()=>$("#impDlg").close();
$("#spPrev").onclick=()=>{if(!spM)return;const[y,m]=spM.split("-").map(Number);spM=ymd(new Date(y,m-2,1)).slice(0,7);renderSpending()};
$("#spNext").onclick=()=>{if(!spM)return;const[y,m]=spM.split("-").map(Number);spM=ymd(new Date(y,m,1)).slice(0,7);renderSpending()};
$("#spendBody").addEventListener("change",e=>{const c=e.target.closest("[data-txcat]"),p=e.target.closest("[data-catplan]");
  if(c){const t=allTx().find(x=>x.id===c.dataset.txcat);if(t){if(t.manual)addTx({...t,cat:c.value});putSettings({catRules:{...(S.settings.catRules||{}),[merchantKey(t.desc)]:c.value}})}}
  if(p)putSettings({catPlan:{...(S.settings.catPlan||{}),[p.dataset.catplan]:p.value}})});
$("#spClear").onclick=e=>{const b=e.currentTarget;twice(b,async()=>{for(const m of[...(S.tx||[])])await remove("tx",m.id);spM=null;b.textContent="Remove all transactions";delete b.dataset.sure;render()})};

/* ---------- install as an app ---------- */
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const UA=navigator.userAgent,isIOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),isAndroid=/Android/.test(UA);
let installEvt=null;
function paintInstall(){$("#installBtn").hidden=isStandalone()||!(installEvt||isIOS||isAndroid||/Firefox/.test(UA))}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;paintInstall()});
window.addEventListener("appinstalled",()=>{installEvt=null;paintInstall()});
const isFirefox=/Firefox|FxiOS/.test(UA),isSamsung=/SamsungBrowser/.test(UA),isDesktop=!isIOS&&!isAndroid;
const steps=(intro,list,note)=>`<p>${intro}</p><ol>${list.map(x=>`<li>${x}</li>`).join("")}</ol>${note?`<p class="mute" style="font-size:14px">${note}</p>`:""}`,K=t=>`<span class="key">${t}</span>`;
function installHelp(){
  if(isIOS)return steps(`On iPhone and iPad, add it from the Share menu${/CriOS|FxiOS|EdgiOS/.test(UA)?" (this works in Safari, Chrome, Firefox and Edge on iOS 16.4 or later)":""}:`,
    [`Tap the ${K("Share")} button (the square with an arrow). In Firefox or Chrome it's in the ${K("☰")} or ${K("⋯")} menu.`,`Scroll down and tap ${K("Add to Home Screen")}.`,`Make sure <b>Open as Web App</b> is on, if you see it, then tap ${K("Add")}.`],
    "It opens full-screen like any other app. You may need to sign in once inside the app.");
  if(isAndroid&&isFirefox)return steps("In Firefox for Android:",[`Tap the ${K("⋮")} menu (top right or bottom right).`,`Tap ${K("Add app to Home screen")} (it may say ${K("Install")}).`,`Tap ${K("Add")} to confirm.`],
    `If you only see a plain "Add to Home screen", reload the page once and open the menu again. Firefox shows the app option after it has loaded the site's app details.`);
  if(isAndroid&&isSamsung)return steps("In Samsung Internet:",[`Tap the ${K("☰")} menu at the bottom right.`,`Tap ${K("Add page to")} → ${K("Home screen")}.`,`Tap ${K("Add")}.`]);
  if(isAndroid)return steps("Your browser didn't offer the install prompt yet. You can install it from the browser menu:",[`Open this page in <b>Chrome</b>.`,`Tap the ${K("⋮")} menu at the top right.`,`Tap ${K("Add to Home screen")} or ${K("Install app")}, then ${K("Install")}.`],
    `If you only see "Add to Home screen" and it makes a plain shortcut, reload the page once and try again.`);
  if(isFirefox)return `<p>Desktop Firefox can't install sites as apps on its own yet. You can:</p><ul><li>Install the free <a href="https://addons.mozilla.org/en-US/firefox/addon/pwas-for-firefox/" target="_blank" rel="noopener">PWAs for Firefox</a> add-on, then use its button in the toolbar to install this site, or</li><li>Open this page in <b>Chrome</b> or <b>Edge</b> and click the install icon at the right end of the address bar, or</li><li>Simply bookmark it, or right-click the tab and choose <b>Pin Tab</b>.</li></ul>`;
  return steps("Install it from your browser:",[`In <b>Chrome</b> or <b>Edge</b>, click the install icon at the right end of the address bar (a screen with a down arrow), or open the ${K("⋮")} / ${K("⋯")} menu.`,`Choose ${K("Install Household Budget")} or ${K("Apps → Install this site as an app")}.`],
    "Safari on a Mac: File → Add to Dock.")}
$("#installBtn").onclick=async()=>{
  if(installEvt){installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;paintInstall();return}
  $("#instBody").innerHTML=installHelp();$("#installDlg").showModal()};
$("#instClose").onclick=()=>$("#installDlg").close();
paintInstall();
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
/* shortcuts from the app icon: #coming-up, #calendar, #import */
function openHash(){const h=location.hash.slice(1);if(h==="import"){impStep1();$("#impDlg").showModal()}else if(h==="add"){openBuy();history.replaceState(null,"",location.pathname+location.search)}else if(h){const el=document.getElementById(h);if(el)setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"start"}),300)}}
window.addEventListener("hashchange",openHash);setTimeout(openHash,400);
/* app icon badge: bills due today or overdue this month and not marked paid (where the device supports badges) */
function paintBadge(){if(!("setAppBadge" in navigator)||!isStandalone())return;const t=today(),n=occurrences(new Date(t.getFullYear(),t.getMonth(),1),t).filter(o=>!isPaid(o.b,o.d)).length;
  (n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{})}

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
  const data={app:"household-budget",version:1,exported:new Date().toISOString(),settings:S.settings,income:S.income,plan:S.plan||[],goals:S.goals||[],debts:S.debts||[],tx:S.tx||[],bills:S.bills};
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
  f.amount.value=editing.amount??"";f.day.value=editing.day??"";f.date.value=isYMD(editing.date)?editing.date:"";f.autopay.checked=!!editing.autopay;syncWhen();f.notes.value=editing.notes||"";f.paused.checked=!!editing.paused;
  $("#del").style.visibility=b?"visible":"hidden";$("#dlg").showModal();f.name.focus()}
$("#frm").addEventListener("submit",e=>{e.preventDefault();const f=e.target;
  const day=num(f.day.value),date=isYMD(f.date.value)?f.date.value:null;
  put("bills",{...editing,name:f.name.value.trim(),category:f.category.value.trim(),freq:f.freq.value,amount:num(f.amount.value),day:day?Math.min(31,Math.max(1,Math.round(day))):null,date,notes:f.notes.value.trim(),autopay:f.autopay.checked,paused:f.paused.checked});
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
document.querySelector(".paycheck").addEventListener("click",e=>{const c=e.target.closest(".cn[data-e]");
  if(c){const b=S.bills.find(x=>x.id===c.dataset.e);if(b)openBill(b)}});
$("#income").addEventListener("change",e=>{const row=e.target.closest("[data-i]"),k=e.target.dataset.k;if(!row||!k)return;
  const i=S.income.find(x=>x.id===row.dataset.i);if(!i)return;
  const v=e.target.value,t=today();let patch;
  if(k==="amount")patch={amount:num(v)};
  else if(k==="wday")patch={anchor:ymd(addDays(t,-((t.getDay()-(+v)+7)%7)))};
  else if(k==="dom"){const d=Math.min(31,Math.max(1,Math.round(+v)||1));patch={payDom:d}}
  else if(k==="pd1"||k==="pd2"){const ds=(Array.isArray(i.payDays)&&i.payDays.length?i.payDays:[15,31]).map(Number);ds[k==="pd1"?0:1]=+v;patch={payDays:ds}}
  else if(k==="wknd")patch={weekend:v}
  else if(k==="anchor"){if(!v)return;patch={anchor:v}}
  else if(k==="freq")patch={freq:v,anchor:i.anchor||S.settings.anchor||DEFAULTS.anchor,...(v==="Twice a month"&&!Array.isArray(i.payDays)?{payDays:[15,31],weekend:i.weekend||"before"}:{})};
  else patch={[k]:v};
  put("income",{...i,...patch})});
$("#income").addEventListener("click",e=>{const x=e.target.closest("[data-x]");if(!x)return;
  if(x.dataset.sure){remove("income",x.dataset.x);renderIncome()}else{x.dataset.sure=1;x.textContent="Tap again"}});
$("#addInc").onclick=()=>{const t=today();put("income",{id:uid(),name:"",freq:"Bi-Weekly",amount:null,anchor:ymd(addDays(t,-((t.getDay()-5+7)%7))),order:S.income.length+1});renderIncome();const r=$("#income .inc:last-child input");if(r)r.focus()};

render();