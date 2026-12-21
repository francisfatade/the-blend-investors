/* FatAtelier investor portal.
   Loaded after index.html's main script and reuses its helpers (h, S, icon, usd, usdK, fdate, openSheet, closeSheet,
   toast, field, empty, render, go, schedule, M, CONTACT, passwordSheet, makePassword). Money math lives in terms.js.
   Data: Supabase tables inv_offerings, inv_investments, inv_messages, inv_introductions, inv_touches and members. */

const P = { offerings:[], investments:[], past:[], payments:[], files:[], messages:[], intros:[], touches:[], totals:{}, loaded:false,
  opp:null, inv:null, person:null, topic:null, personTab:"timeline", seenTopics:{} };
S.P = P;

/* ---------- vocabulary ---------- */
const PHASE_RAIL = ["Permits","Foundation","Frame","Rough-in","Finish","Sale or Refi"];
const STAGE = { interested:["Interested","warn"], call_done:["Call done","ink"], docs_out:["Docs out","ink"], funding:["Funding","warn"],
  active:["Active","good"], paid_out:["Paid out","good"], declined:["Declined","bad"], withdrawn:["Withdrawn",""] };
const STAGE_ORDER = ["interested","call_done","docs_out","funding","active"];
const BOARD = [["introduced","Introduced"],["invited","Invited"],["interested","Interested"],["call_done","Call done"],["docs_out","Docs out"],["funding","Funding"],["active","Active"]];
const OPEN_STAGES = ["interested","call_done","docs_out","funding","active"];
Object.assign(ICONS,{
  portfolio:'<path d="M4 20V10l8-6 8 6v10z"/><path d="M9 20v-5h6v5"/>',
  home:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  opps:'<path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M10 21v-6h4v6"/><path d="M9 10h6"/>',
  messages:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  pipeline:'<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  investors:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.8.3 5 2.7 5 5.8"/>',
  followups:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  offerings:'<path d="M4 4h10l6 6v10H4z"/><path d="M14 4v6h6M8 14h8M8 17h5"/>' });
const chip = (text,tone)=>h("span",{class:"badge "+(tone||""),text});
const stageChip = st => chip((STAGE[st]||[st])[0],(STAGE[st]||[])[1]);
const offById = id => P.offerings.find(o=>o.id===id) || {id,name:id,details:{}};
const det = o => { const d=(o&&o.details)||{}; return o&&o.kind==="quick_capital"&&(Object.assign({},TERMS.calcDefaults("quick_capital"),d.calc||{}).model==="sales_share")?qcWords(d):d; };
/* Quick Capital in the pay-as-you-go plan: working capital for jobs in production. Never a cash advance, never shares or ownership. */
function qcWords(d){ const c=Object.assign({},TERMS.calcDefaults("quick_capital"),d.calc||{}), n=TERMS.qcCalc(10000,c).n, W=["","one","two","three","four","five","six","seven","eight"][n]||n;
  return Object.assign({},d,{
    what:"Short-term working capital for Xtrim Cabinets’ jobs in production, as a loan to the business",
    term:"6 months from the day your money arrives",
    money_back:`In ${W} payments, starting ${c.first_payment_delay_days} days after you invest. Each one returns part of your money plus interest on what’s still owed.`,
    about:"Xtrim Cabinets is our cabinet brand: kitchens, vanities and closets made in our own Newark shop. Your money pays for materials and production on jobs we’re building, and comes back as our customers pay us. It’s a loan: it carries no ownership and no vote.",
    risks:(d.risks||[]).map(r=>/tied up for each 6-month term/.test(r)?`Your money comes back in ${W} payments over 6 months, not all at once, and can’t be taken back early.`:r)}); }
const ratePct = r => (Math.round((+r||0)*1000)/10)+"%";
const termsChip = o => chip(o.kind==="quick_capital" ? "Monthly "+ratePct(o.rate/12) : "Loan "+ratePct(o.rate), "");
const daysSince = iso => iso ? Math.floor((Date.now()-Date.parse(iso))/864e5) : 0;
const me = () => (S.me&&S.me.email)||"";
const firstName = n => (n||"").trim().split(/\s+/)[0]||"";
const memberName = email => { const m=(S.members||[]).find(x=>x.email===email); return (m&&m.display_name)||email; };
const isInvestorView = () => !S.isOwner || S.preview;
const isStaff = m => m&&(m.role==="owner"||m.role==="admin");
/* whose portfolio the investor view shows: yours, or the investor you chose with "See what they see" */
const viewEmail = () => S.preview ? (S.previewAs||"") : me();

/* ---------- data ---------- */
async function pLoad(){
  const sb=S.sb; if(!sb) return;
  const q=[sb.from("inv_offerings").select("*").order("sort"), sb.from("inv_investments").select("*").order("created_at"),
    sb.from("inv_messages").select("*").order("created_at"), sb.from("inv_introductions").select("*").order("created_at",{ascending:false}),
    sb.rpc("inv_offering_totals"), sb.from("inv_access").select("*")];
  if(S.isOwner) q.push(sb.from("inv_touches").select("*").order("at",{ascending:false}).limit(2000), sb.from("inv_settings").select("*"));
  const [o,i,m,n,t,ac,tc,st]=await Promise.all(q);
  P.access=(ac&&ac.data)||[]; if(st) P.settings=Object.fromEntries((st.data||[]).map(x=>[x.key,x.value]));
  if(o.error){ console.warn("portal load",o.error); }
  P.offerings=o.data||[]; P.investments=i.data||[]; P.messages=m.data||[]; P.intros=n.data||[];
  P.totals=Object.fromEntries((t.data||[]).map(x=>[x.offering_id,x])); if(tc) P.touches=tc.data||[];
  const [pa,py,fi]=await Promise.all([sb.from("inv_past").select("*").order("start_date"),sb.from("inv_payments").select("*").order("paid_on"),sb.from("inv_files").select("*").order("created_at",{ascending:false})]);
  P.past=(pa&&pa.data)||[]; P.payments=(py&&py.data)||[]; P.files=(fi&&fi.data)||[];
  P.loaded=true; schedule();
}
async function rpc(name,args,ok){
  if(S.preview&&S.isOwner){ toast("Preview only. Switch back to Developer to make changes."); return false; }
  const {error}=await S.sb.rpc(name,args||{});
  if(error){ toast(friendly(error),"bad"); return false; }
  if(ok) toast(ok); await pLoad(); return true;
}
async function ownerWrite(promise,ok){
  const {error}=await promise; if(error){ toast(friendly(error),"bad"); return false; }
  if(ok) toast(ok); await pLoad(); if(S.isOwner) await loadMembers(); return true;
}
function friendly(e){ const m=(e&&e.message)||"";
  if(/minimum/.test(m)) return "That amount is below the minimum for this offering.";
  if(/not open/.test(m)) return "This offering isn’t taking new interest right now.";
  if(/past the interest|at this stage/.test(m)) return "This step is already done. Send us a message to change it.";
  if(/duplicate|23505/.test(m+(e.code||""))) return "That’s already on the list.";
  return "That didn’t save. Check your connection and try again."; }
function liveSubscribe(){
  const ch=S.sb.channel("portal-live");
  ch.on("postgres_changes",{event:"*",schema:"public",table:"inv_messages"},()=>pLoad());
  ch.on("postgres_changes",{event:"*",schema:"public",table:"inv_investments"},()=>pLoad());
  ch.subscribe();
}

/* ---------- unread ---------- */
function unreadCount(){
  if(isInvestorView()) return P.messages.filter(m=>m.email===me()&&m.sender!==me()&&!m.read_at).length;
  return threads().filter(t=>t.waiting).length;
}
function threads(){
  const map={};
  for(const m of P.messages){ const k=m.email+"|"+m.topic; (map[k]=map[k]||{email:m.email,topic:m.topic,msgs:[]}).msgs.push(m); }
  return Object.values(map).map(t=>{ const last=t.msgs[t.msgs.length-1]; return Object.assign(t,{last,waiting:last.sender===t.email}); })
    .sort((a,b)=>b.last.created_at.localeCompare(a.last.created_at));
}

/* ---------- reminders: the design doc's follow-up rules ---------- */
function bizDaysSince(iso){ if(!iso) return 0; let d=new Date(iso), n=0; const now=new Date(); while(d<now){ d.setDate(d.getDate()+1); if(d<=now&&d.getDay()%6) n++; } return n; }
function reminders(){
  const out=[], t=today(), add=(o)=>out.push(o);
  const people=(S.members||[]).filter(m=>!isStaff(m));
  for(const m of people) if(m.next_follow_up) add({due:m.next_follow_up, rank:1, kind:"Follow-up", title:m.follow_up_note||"Follow up", who:m.email, go:()=>openPerson(m.email)});
  for(const th of threads()) if(th.waiting) add({due:bizDaysSince(th.last.created_at)>=1?t:th.last.created_at.slice(0,10), rank:2, kind:"Reply", title:"Reply to "+memberName(th.email)+" about "+topicName(th.topic), who:th.email, go:()=>{P.topic=th.email+"|"+th.topic; go("messages");}});
  for(const i of P.investments){ const o=offById(i.offering_id), nm=memberName(i.email), age=daysSince(i.stage_at);
    if(i.stage==="funding"&&i.wire_sent_at) add({due:t, rank:3, kind:"Funding", title:`Confirm ${nm}’s wire for ${o.name} arrived`, who:i.email, go:()=>investmentSheet(i)});
    else if(i.stage==="funding") add({due:addDays(i.stage_at,3), rank:3, kind:"Funding", title:`Check the wire from ${nm} (${usd(i.amount)}, ${o.name})`, who:i.email, go:()=>investmentSheet(i)});
    if(i.stage==="docs_out") add({due:addDays(i.stage_at,5), rank:4, kind:"Documents", title:`Check in: ${nm} hasn’t signed ${o.name} papers`, who:i.email, go:()=>openPerson(i.email)});
    if(i.stage==="interested"){ const called=P.touches.some(x=>x.email===i.email&&x.kind==="call"&&x.at>i.created_at);
      if(!called) add({due:addDays(i.created_at,2), rank:5, kind:"Call", title:`Call ${nm} about ${o.name} (${usd(i.amount)})`, who:i.email, go:()=>openPerson(i.email)}); }
    if(i.stage==="active"&&i.funded_at){ const pos=TERMS.position(i,o,t);
      if(pos.qc&&pos.nextPay) add({due:addDays(pos.nextPay,-10), rank:7, kind:"Payment", title:`Plan ${nm}’s ${usd(pos.monthlyPay)} Quick Capital payment, due ${fdate(pos.nextPay)}`, who:i.email, go:()=>investmentSheet(i)});
      if(!pos.qc&&pos.maturity) add({due:addDays(pos.maturity,-10), rank:7, kind:"Payment", title:`${nm}’s ${o.name} loan matures ${fdate(pos.maturity)}`, who:i.email, go:()=>investmentSheet(i)}); } }
  for(const p of P.past) if(p.status==="paying"){ const x=pastPos(p); if(x.next) add({due:addDays(x.next,-5), rank:7, kind:"Payment", title:`Pay ${memberName(p.email)} ${usd(x.monthly)} interest on ${p.program}, due ${fdate(x.next)}`, who:p.email, go:()=>openPerson(p.email)}); }
  const reqs=(S.draws||[]).filter(d=>d.status==="requested");
  for(const d of reqs) add({due:addDays(d.requestedAt||t,2), rank:6, kind:"Draw", title:"Nudge investors on a draw waiting for approval", go:()=>go("draws")});
  for(const n of P.intros) if(n.status==="new") add({due:addDays(n.created_at,2), rank:5, kind:"Introduction", title:`Review ${memberName(n.introduced_by)}’s introduction of ${n.name}`, go:()=>go("pipeline")});
  for(const m of people){ const base=m.last_seen||m.invited_at; if(daysSince(base)>=30) add({due:t, rank:8, kind:"Check-in", title:`${m.display_name||m.email} hasn’t opened the portal in ${daysSince(base)} days`, who:m.email, go:()=>openPerson(m.email)}); }
  const mon=t.slice(0,7), posted=(S.updates||[]).some(u=>(u.date||"").slice(0,7)===mon);
  if(!posted) add({due:mon+"-01", rank:9, kind:"Update", title:+t.slice(8)>5?"Monthly update is overdue":"Write this month’s update", go:()=>go("updates")});
  for(const o of P.offerings){ const firsts=P.investments.filter(i=>i.offering_id===o.id&&i.funded_at).map(i=>i.funded_at).sort();
    if(firsts.length&&!det(o).form_d_filed) add({due:addDays(firsts[0],15), rank:3, kind:"Form D", title:`File Form D for ${o.name} (15 days after first money, ${fdate(addDays(firsts[0],15))})`, go:()=>offeringSheet(o)}); }
  return out.sort((a,b)=>a.due.localeCompare(b.due)||a.rank-b.rank);
}
function addDays(iso,n){ const d=new Date(String(iso).slice(0,10)+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
const topicName = t => t==="general"?"general questions":offById(t).name;

/* ---------- shared pieces ---------- */
function phaseRail(o){
  const i=Math.max(0,Math.min(PHASE_RAIL.length-1,+det(o).phase||0));
  return h("div",{class:"prail",role:"img","aria-label":`Phase ${i+1} of ${PHASE_RAIL.length}: ${PHASE_RAIL[i]}`},
    h("div",{class:"prail-bar"},...PHASE_RAIL.map((p,k)=>h("i",{class:k<i?"done":k===i?"now":""}))),
    h("div",{class:"prail-lbl"},...PHASE_RAIL.map((p,k)=>h("span",{class:k===i?"now":"",text:p}))),
    det(o).next?h("div",{class:"small muted",text:"Next: "+det(o).next+(det(o).next_date?" · "+fdate(det(o).next_date):"")}):null);
}
/* Quick Capital rounds: each investment is its own round with its own schedule */
function qcRoundNo(i){ const mine=P.investments.filter(x=>x.offering_id===i.offering_id&&x.email===i.email&&!["declined","withdrawn"].includes(x.stage)).sort((a,b)=>(a.created_at||"").localeCompare(b.created_at||"")); return mine.findIndex(x=>x.id===i.id)+1||1; }
function qcPlan(i,o){ const c=Object.assign({},calcCfg(o),(i&&i.terms&&i.terms.calc)||{}); return TERMS.qcCalc(+(i&&(i.funded||i.amount))||10000,c,o.term_months||6,(i&&i.funded_at)||today()); }
function termRail(inv,o){
  if(qcSales(o)){ const r=qcPlan(inv,o), rows=r.min.rows, t=today(), funded=!!(inv&&inv.funded_at);
    const done=funded?rows.filter(x=>x.date<=t).length:0, next=rows.find(x=>x.date>t);
    return h("div",{class:"prail"},h("div",{class:"prail-bar"},...rows.map((_,k)=>h("i",{class:k<done?"done":k===done&&funded?"now":""}))),
      h("div",{class:"small muted",text:funded?(next?`Payment ${done+1} of ${rows.length} on ${fdate(next.date)}`:"All payments made · round complete"):`${rows.length} payments, starting ${r.delay} days after you invest · ends with the last payment`})); }
  const months=+(inv&&inv.terms&&inv.terms.term_months)||o.term_months||6; const pos=TERMS.position(inv,o,today());
  const done=inv&&inv.funded_at?Math.min(months,Math.max(0,pos.monthNo-1)):0;
  return h("div",{class:"prail"},h("div",{class:"prail-bar"},...Array.from({length:months},(_,k)=>h("i",{class:k<done?"done":k===done&&inv&&inv.funded_at?"now":""}))),
    h("div",{class:"small muted",text:inv&&inv.funded_at?`Month ${Math.min(months,done+1)} of ${months} · next payment ${fdate(pos.nextPay)}`:`${months}-month term`}));
}
function art(o,cls){
  if(o.kind==="property") return h("div",{class:"art "+(cls||"")},h("img",{src:IMG("front"),decoding:"async",alt:"Rendering of "+o.name,loading:"lazy"}));
  return h("div",{class:"art qc "+(cls||"")},h("img",{src:CLD("xtrim/01_hero",900),alt:"Xtrim Cabinets millwork, made in our Newark shop",loading:"lazy",decoding:"async"}));
}
const headline = o => o.kind==="quick_capital" ? (qcSales(o)?`$10,000 comes back as ${usd(TERMS.qcCalc(10000,calcCfg(o)).totMin)} to ${usd(TERMS.qcCalc(10000,calcCfg(o)).totMax)} in ${o.term_months} months`:`$10,000 pays ${usd(TERMS.monthly(10000,o.rate))} every month`) : `$10,000 becomes ${usd(TERMS.atTerm(10000,o.rate,o.term_months))} at sale`;
const howPaid = o => o.kind==="quick_capital" ? "Every month" : "At sale or refi";
function commitBar(o){
  const t=P.totals[o.id]||{}; if(!o.show_commitments||!o.raise) return null;
  const c=+t.committed||0, f=+t.funded||0; if(c+f<=0) return null; const w=v=>Math.min(100,v/o.raise*100)+"%";
  return h("div",{class:"cbar"},h("div",{class:"raisebar"},h("i",{style:`width:${w(f)};background:var(--good)`}),h("i",{style:`width:${w(Math.max(0,c-f))};background:var(--bronze)`})),
    h("div",{class:"small muted",text:`${usdK(c+f)} committed of ${usdK(o.raise)}`}));
}
const statusChip = o => ({coming_soon:chip("Coming soon",""),open:chip("Open now","good"),closing:chip("Closing","warn"),full:chip("Full",""),closed:chip("Closed",""),draft:chip("Draft, hidden from investors","bad")})[o.status];

/* ================= INVESTOR: PORTFOLIO ================= */
function vPortfolio(){
  if(!P.loaded) return noDb();
  const mine=P.investments.filter(i=>i.email===viewEmail()&&OPEN_STAGES.concat(["paid_out"]).includes(i.stage));
  const pos=mine.map(i=>({i,o:offById(i.offering_id),p:TERMS.position(i,offById(i.offering_id),today())}));
  const sum=f=>pos.reduce((a,x)=>a+f(x),0);
  const figs=h("div",{class:"figs figs4"},
    fig("Committed",usdK(sum(x=>x.i.stage==="active"?0:+x.i.amount)),"Not yet funded"),
    fig("Funded",usdK(sum(x=>+x.i.funded||0)),"Money at work",true),
    fig("Earned to date",usd(sum(x=>x.p.earned)),"Updates daily"),
    fig("Paid to you",usd(sum(x=>+x.i.paid_to_date||0)+P.past.filter(p=>p.email===viewEmail()&&p.visible!==false).reduce((a,p)=>a+pastPos(p).paid,0)),"So far"));
  const needs=investorNeeds(mine);
  const cards=pos.length? h("div",{class:"invcards"},...pos.map(({i,o,p})=>h("button",{class:"invcard",onclick:()=>{P.inv=i.id;go("inv");}},
      art(o,"sm"),
      h("div",{class:"ic-body"},
        h("div",{class:"card-head"},h("h3",{text:o.kind==="quick_capital"?o.name+" · Round "+qcRoundNo(i):o.name}),h("span",{style:"display:flex;gap:6px"},termsChip(o),stageChip(i.stage))),
        o.kind==="property"?phaseRail(o):termRail(i,o),
        h("div",{class:"kv2"},h("div",null,h("span",{class:"label",text:i.funded?"Your capital":"You plan to invest"}),h("b",{text:usd(i.funded||i.amount)})),
          h("div",null,h("span",{class:"label",text:"Earned to date"}),h("b",{text:usd(p.earned)})),
          h("div",null,h("span",{class:"label",text:i.stage==="active"?(p.qc?"Next payment":"Matures"):"Next step"}),h("b",{text:i.stage==="active"?(qcSales(o)?((qcPlan(i,o).min.rows.find(x=>x.date>today())||{}).date?fdate(qcPlan(i,o).min.rows.find(x=>x.date>today()).date):"Complete"):p.qc?fdate(p.nextPay):fdate(p.maturity)):nextStepText(i)})))))))
    : empty("No investments yet","Choose one of the two ways to invest. Nothing is owed until you sign the attorney’s papers and send money.",h("button",{class:"btn bronze",onclick:()=>go("opps")},"See the two ways to invest"));
  const ups=[...(S.updates||[])].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,3);
  return [figs, needs, pastCard(), h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Your investments"}),pos.length?h("button",{class:"btn ghost sm",onclick:()=>go("opps")},"Invest more"):null),cards),
    h("div",{class:"cols c2"},
      h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Latest updates"}),h("button",{class:"btn ghost sm",onclick:()=>go("updates")},"All updates")),
        ups.length?h("div",{class:"mfeed"},...ups.map(u=>h("article",null,h("time",{text:fdate(u.date)+" · The Blend"}),h("b",{text:u.title}),h("p",{text:(u.body||"").split("\n")[0]})))):h("p",{class:"muted",text:"Updates from the site and the shop appear here."})),
      introduceCard()), myFilesCard()];
}
function nextStepText(i){ return ({interested:"A call with us",call_done:"Your details",docs_out:"Sign the papers",funding:i.wire_sent_at?"Confirming arrival":"Send the wire"})[i.stage]||"—"; }
function investorNeeds(mine){
  const items=[];
  for(const i of mine){ const o=offById(i.offering_id);
    if(["interested","call_done","docs_out"].includes(i.stage)&&!det({details:i.details}).legal_name) items.push([`Add your investor details for ${o.name}`,()=>{P.inv=i.id;go("inv");}]);
    else if(["interested","call_done","docs_out"].includes(i.stage)&&!(i.suitability&&i.suitability.saved_at)) items.push([`Answer the investor questions for ${o.name}`,()=>{P.inv=i.id;go("inv");}]);
    if(i.stage==="funding"&&i.wire_info&&!i.wire_sent_at) items.push([`Wire details for ${o.name} are ready`,()=>{P.inv=i.id;go("inv");}]); }
  const un=P.messages.filter(m=>m.email===me()&&m.sender!==me()&&!m.read_at).length;
  if(un) items.push([`${un} new message${un>1?"s":""} from FatAtelier`,()=>go("messages")]);
  const dr=(S.draws||[]).filter(d=>d.status==="requested").length;
  if(dr&&mine.some(i=>i.offering_id==="the-blend"&&i.stage==="active")) items.push([`${dr} draw request${dr>1?"s":""} waiting for your approval`,()=>go("draws")]);
  if(!items.length) return null;
  return h("div",{class:"needs"},h("b",{text:"Needs you"}),...items.map(([t,f])=>h("button",{class:"needs-item",onclick:f},h("span",{text:t}),icon("ext"))));
}
function introduceCard(){
  return h("div",{class:"card"},h("h3",{text:"Introduce someone"}),
    h("p",{class:"muted",style:"margin:0",text:"Know someone who might want to invest? Send us their details. They hear nothing from the portal; we decide whether to invite them and does it personally."}),
    h("button",{class:"btn ghost",style:"align-self:flex-start",onclick:introduceSheet},icon("plus"),"Introduce someone"));
}
function introduceSheet(){
  const f={name:h("input",{id:"in-name",autocomplete:"off"}),email:h("input",{id:"in-email",type:"email",autocomplete:"off"}),phone:h("input",{id:"in-phone",type:"tel",autocomplete:"off"}),
    rel:h("input",{id:"in-rel",placeholder:"For example: college friend, cousin"}),note:h("textarea",{id:"in-note",rows:"3"})};
  const err=h("div",{class:"err"});
  const send=h("button",{class:"btn bronze",onclick:async()=>{ if(!f.name.value.trim()){ err.textContent="Add their name."; return; }
    if(!f.email.value.trim()&&!f.phone.value.trim()){ err.textContent="Add an email or a phone number so we can reach them."; return; }
    send.disabled=true; const ok=await rpc("inv_introduce",{p_name:f.name.value,p_email:f.email.value,p_phone:f.phone.value,p_relation:f.rel.value,p_note:f.note.value});
    send.disabled=false; if(ok){ closeSheet(); toast("Thanks, we have it."); } }},"Send to FatAtelier");
  openSheet("Introduce someone",h("div",{class:"form"},field("Their name",f.name,null,true),field("Email",f.email),field("Phone",f.phone),field("How you know them",f.rel,null,true),field("A short note",f.note,"Optional",true),
    h("p",{class:"fine full",text:"There is no reward or commission for introductions."}),h("div",{class:"full"},err)),[h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),send]);
}

/* ================= INVESTOR: OPPORTUNITIES ================= */
const COMPARE=[["UK best 1-year fixed bond","5.38%","about £538","Moneyfacts, Dec 10"],["US best 1-year CD","5.00%","about $500","Bankrate"],
  ["US high-yield savings, no conditions","4.60%","about $460","NerdWallet"],["Nigeria 364-day Treasury bill","17.75% before tax","about 3% after 14.06% inflation, plus naira risk","Nairametrics, allAfrica"]];
const WHY=[["One firm, no markups","FatAtelier is the architect, the fabricator and the general contractor, so no outside markups sit between your money and the building. Outside general contractors on a new home usually charge 10% to 20% of the construction budget (HomeGuide)."],
  ["Our own Newark shop","Wall panels, stairs, kitchens, vanities and closets are built at cost in FatAtelier’s 10,000 sq ft shop at 115 Hanford St. You can tour it before you commit."],
  ["Your money stays in the project","For property, each project has its own LLC and bank account. You wire there, never to the app, and every draw shows photos and receipts before money is released."],
  ["You see every dollar","Portfolio, build phase, draws, ledger, what’s earned and what’s paid, all in one place, without asking."]];
const BRANDS={xtrim:{name:"Xtrim Cabinets",kicker:"Working capital",img:"cld:xtrim/01_hero"},fatatelier:{name:"FatAtelier",kicker:"Projects",img:"front"}};
const QC_WORDS="Short-term working capital for jobs in production. Your money pays for materials and production up front, and we pay you back as our customers pay us, starting 60 days after you invest.";
/* One choice per screen: Opportunities -> Xtrim Cabinets (Quick Capital) or FatAtelier -> its projects -> one project */
const brandOf=o=>o.brand||(o.kind==="quick_capital"?"xtrim":"fatatelier");
function oppList(){ const own=S.isOwner&&!S.preview; return P.offerings.filter(o=>own?true:o.status!=="draft"); }
function openBrand(k){ const l=oppList().filter(o=>brandOf(o)===k&&o.status!=="coming_soon");
  if(k==="xtrim"&&l.length===1){ P.opp=l[0].id; go("opp"); } else { P.brand=k; go("projects"); } }
/* back + quick access to every open option */
function oppNav(back,cur){
  const l=oppList().filter(o=>o.status!=="coming_soon");
  const pill=(t,on,fn)=>h("button",{type:"button",class:"qpill"+(on?" on":""),"aria-current":on?"page":null,onclick:fn},t);
  return h("nav",{class:"oppnav","aria-label":"Investment options"},
    h("button",{type:"button",class:"btn ghost sm back",onclick:back[1]},"← "+back[0]),
    h("div",{class:"qpills"},...l.map(o=>pill(brandOf(o)==="xtrim"?"Xtrim Cabinets":o.name,cur===o.id,()=>{P.opp=o.id;go("opp");})),
      l.some(o=>brandOf(o)==="fatatelier")?pill("All FatAtelier projects",cur==="fatatelier",()=>{P.brand="fatatelier";go("projects");}):null));
}
function vOpps(){
  if(!P.loaded) return noDb();
  const list=oppList(), xt=list.filter(o=>brandOf(o)==="xtrim"), fa=list.filter(o=>brandOf(o)==="fatatelier");
  const live=fa.filter(o=>o.status!=="coming_soon");
  const qc=xt.find(o=>o.kind==="quick_capital");
  const choice=(k,kick,name,line,img)=>h("button",{type:"button",class:"choice "+k,onclick:()=>openBrand(k)},
    h("img",{src:IMG(img,1400),alt:"",loading:"lazy",decoding:"async"}),
    h("span",{class:"choice-t"},h("span",{class:"choice-k",text:kick}),
      k==="xtrim"?h("span",{class:"choice-n"},xLogoImg(44,true),h("span",{class:"vh",text:name})):h("span",{class:"choice-n",text:name}),
      h("span",{class:"choice-l",text:line}),h("span",{class:"choice-go",text:"See it →"})));
  return [h("section",{class:"opp-hero"},h("h2",{text:"Build with us. Get paid as we deliver."}),h("p",{class:"muted",style:"margin:0",text:"Two ways in. Pick one."})),
    (xt.length||fa.length)?h("div",{class:"choices"},
      xt.length?choice("xtrim","Short-term loan","Xtrim Cabinets",qc?headline(qc):"Working capital","cld:xtrim/01_hero"):null,
      fa.length?choice("fatatelier","Projects","FatAtelier",live.length?live.map(o=>o.name).join(" · ")+" · Open now":"Coming soon","front"):null)
      :empty("Nothing open for you yet","We’ll let you know when an opportunity opens for you."),
    h("p",{class:"fine",text:"Private offering, shared with you personally. Nothing here is an offer to sell securities; investments are made only through the signed documents."})];
}
function vProjects(){
  if(!P.loaded) return noDb();
  const k=P.brand||"fatatelier", fa=oppList().filter(o=>brandOf(o)===k);
  const live=fa.filter(o=>o.status!=="coming_soon"), soon=fa.filter(o=>o.status==="coming_soon");
  const row=o=>h("button",{type:"button",class:"projrow",onclick:()=>{P.opp=o.id;go("opp");}},
    h("img",{src:IMG(o.id==="the-blend"?"front":(det(o).img||"aerial"),900),alt:"",loading:"lazy"}),
    h("span",{class:"pr-t"},statusChip(o),h("b",{text:o.name}),h("span",{class:"muted",text:det(o).status_line||det(o).address||""}),h("span",{class:"pr-n",text:headline(o)})),
    h("span",{class:"choice-go",text:"→"}));
  return [oppNav(["Both ways to invest",()=>go("opps")],"fatatelier"),
    h("section",{class:"opp-hero"},h("h2",{text:"FatAtelier projects"}),h("p",{class:"muted",style:"margin:0",text:"Drawing to keys, by one team. Pick a project."})),
    live.length?h("div",{class:"projlist"},...live.map(row)):null,
    h("div",{class:"soon"},h("span",{class:"label",text:"Coming soon"}),
      soon.length?h("ul",{class:"soon-list"},...soon.map(o=>h("li",null,h("b",{text:o.name}),o.pitch?h("span",{class:"small muted",text:o.pitch}):null))):
        h("p",{class:"small muted",style:"margin:0",text:"More projects will open here. We’ll let you know."}))];
}
function oppCard(o){
  return h("article",{class:"opp"},art(o),
    h("div",{class:"opp-body"},
      h("div",{class:"card-head"},h("span",{class:"label",text:o.kind==="quick_capital"?"Quick Capital · "+o.company:"Property Development · "+o.company}),statusChip(o)),
      h("h3",{text:o.name}),h("p",{class:"muted",style:"margin:0",text:o.pitch}),
      h("div",{class:"headline",text:headline(o)}),
      h("div",{class:"facts4"},kv("Raise",o.raise?usdK(o.raise):"Ongoing"),kv("Minimum",usdK(o.minimum)),kv("How you get paid",howPaid(o)),kv("Term",o.term_months+" months")),
      commitBar(o),
      h("button",{class:"btn bronze",style:"align-self:flex-start",onclick:()=>{P.opp=o.id;go("opp");}},"See details")));
}
function whyBand(reviewed){
  return h("section",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Why invest with FatAtelier"}),!reviewed?chip("Only you see this until an offering is marked attorney reviewed","warn"):null),
    h("div",{class:"whygrid"},...WHY.map(([t,b])=>h("button",{class:"whytile",onclick:()=>openSheet(t,h("p",{style:"margin:0;line-height:1.6",text:b}),[h("button",{class:"btn ghost",onclick:closeSheet},"Close")])},h("b",{text:t}),h("span",{class:"small muted",text:"Read more"})))));
}
function compareCard(){
  const q=P.offerings.find(o=>o.kind==="quick_capital"), b=P.offerings.find(o=>o.id==="the-blend");
  const qq=q&&qcSales(q)?TERMS.qcCalc(10000,calcCfg(q)):null;
  const rows=COMPARE.concat(q?[qq?["Xtrim Cabinets Quick Capital",pctx(qq.yrMin)+"–"+pctx(qq.yrMax)+" on what’s owed",`${usd(qq.min.interest)}–${usd(qq.max.interest)} over 6 months, paid back as you go`,"This portal"]:["FatAtelier Quick Capital",ratePct(q.rate),`${usd(TERMS.monthly(10000,q.rate)*12)}, paid as ${usd(TERMS.monthly(10000,q.rate))} a month`,"This portal"]]:[])
    .concat(b?[["The Blend",ratePct(b.rate),usd(TERMS.interest(10000,b.rate,12))+", paid at sale","This portal"]]:[]);
  return h("div",{class:"card"},h("h3",{text:"What 10,000 earns in a year elsewhere"}),
    h("div",{class:"tbl"},h("table",{style:"min-width:520px"},h("thead",null,h("tr",null,...["Where","Rate","On 10,000 for a year","Source"].map((x,i)=>h("th",{class:i===1?"n":null,text:x})))),
      h("tbody",null,...rows.map(r=>h("tr",{class:r[3]==="This portal"?"us":null},h("td",{text:r[0]}),h("td",{class:"n",text:r[1]}),h("td",{text:r[2]}),h("td",{class:"muted",text:r[3]})))))),
    h("p",{class:"fine",text:"Rates read Dec 8 to 15, 2026. Bank and savings deposits are protected by deposit insurance (FSCS in the UK, FDIC in the US). A loan to FatAtelier is not. That is why it pays more."}));
}

/* ---------- opportunity detail ---------- */
function vOpp(){
  const o=P.offerings.find(x=>x.id===P.opp); if(!o) return vOpps();
  const d=det(o), qc=o.kind==="quick_capital", brand=brandOf(o);
  const mine=P.investments.filter(i=>i.offering_id===o.id&&i.email===me()&&OPEN_STAGES.includes(i.stage));
  const open=o.status==="open"||o.status==="closing";
  const sec=(t,...k)=>h("section",{class:"dsec"},h("h4",{text:t}),...k);
  const terms=[["What it is",d.what],["Term",d.term],["How it pays",paysText(o)],["Money back",d.money_back],["Security",d.security],["Where your money goes",d.where]].filter(x=>x[1]);
  const q=qcSales(o)?TERMS.qcCalc(10000,calcCfg(o)):null;
  const key=q?[usd(q.totMin)+" – "+usd(q.totMax),"back on $10,000, in "+q.n+" payments from day "+q.delay]:[ratePct(o.rate)+" a year",headline(o)];
  const line=qc?QC_WORDS:(d.status_line||o.pitch);
  const alloc=+d.allocation_left>0?"Limited allocation · "+usdK(+d.allocation_left)+" left":"";
  const urgency=[alloc,o.kind==="property"&&d.next?d.next:""].filter(Boolean).join(" · ");
  const back=brand==="fatatelier"?["FatAtelier projects",()=>{P.brand="fatatelier";go("projects");}]:["Both ways to invest",()=>go("opps")];
  const rounds=qc&&mine.length?h("section",{class:"card rounds"},h("h3",{text:"Your rounds"}),
      ...mine.map(i=>h("button",{type:"button",class:"round",onclick:()=>{P.inv=i.id;go("inv");}},h("b",{text:"Round "+qcRoundNo(i)}),h("span",{text:usd(i.funded||i.amount)}),stageChip(i.stage),termRail(i,o)))):null;
  const cta=qc?(open?h("button",{class:"btn bronze big",onclick:()=>interestSheet(o)},mine.length?"Start another round":"Invest"):chip("Not taking new rounds now","")):
    mine.length?h("button",{class:"btn bronze big",onclick:()=>{P.inv=mine[0].id;go("inv");}},"See your progress"):
    open?h("button",{class:"btn bronze big",onclick:()=>interestSheet(o)},"Invest"):chip("Not taking interest now","");
  return [oppNav(back,o.id),
    h("section",{class:"ohero"},art(o,"hero"),h("div",{class:"ohero-t"},
      h("span",{class:"label",text:brand==="xtrim"?"Xtrim Cabinets · Short-term loan":"FatAtelier · Project"}),h("h2",{class:"oh",text:o.name}),h("p",{class:"oline",text:line}),statusChip(o))),
    h("div",{class:"keyfig"},h("b",{text:key[0]}),h("span",{text:key[1]})),
    h("section",{class:"card raised calc-card"},h("h3",{text:"Try an amount"}),calcPanel(o),
      qc?h("p",{class:"small muted rounds-note",style:"margin:0",text:"You can start another round at any time; each one pays back on its own schedule."}):null),
    rounds,
    h("details",{class:"more"},h("summary",null,"See details"),
      sec("About",h("p",{text:d.about||o.pitch}),o.id==="the-blend"?h("button",{class:"btn ghost sm",onclick:()=>go("design")},"See the drawings"):null),
      sec("Plan",o.kind==="property"?phaseRail(o):termRail(null,o)),
      sec("Terms",h("dl",{class:"terms"},...terms.flatMap(([k,v])=>[h("dt",{text:k}),h("dd",{text:v})]))),
      sec("Risks",h("ul",{class:"risks"},...(d.risks||[]).map(r=>h("li",{text:r})))),
      sec("Documents",h("p",{class:"muted",text:o.id==="the-blend"&&typeof docsCommitted==="function"&&docsCommitted()?"Your project documents are in Documents.":"The terms and the agreement you sign come to you before you commit. Project documents unlock after you commit."}),
        o.id==="the-blend"&&typeof docsCommitted==="function"&&docsCommitted()?h("button",{class:"btn ghost sm",onclick:()=>go("docs")},"Open Documents"):null),
      sec("Questions",h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},h("a",{class:"btn ghost sm",href:"tel:"+CONTACT.tel},"Call "+CONTACT.phone),h("button",{class:"btn ghost sm",onclick:()=>{P.topic=me()+"|"+o.id;go("messages");}},"Send a message")))),
    h("div",{class:"stickybar"},h("div",null,h("b",{text:o.name}),h("span",{class:"small muted",text:urgency||headline(o)})),cta)];
}
/* ---- Investment calculator: slider + typed amount. Settings live in offering.details.calc (owner-editable). ---- */
const calcCfg = o => { const c=Object.assign(TERMS.calcDefaults(o.kind),(det(o).calc)||{}); c.min_amt=Math.max(+c.min_amt||0,+o.minimum||0); c.max_amt=Math.max(c.min_amt,+c.max_amt||c.min_amt); c.default_amt=Math.min(c.max_amt,Math.max(c.min_amt,+c.default_amt||c.min_amt)); return c; };
const qcSales = o => o.kind==="quick_capital" && calcCfg(o).model==="sales_share";
const paysText = o => { if(!qcSales(o)) return o.pays; const r=TERMS.qcCalc(10000,calcCfg(o)); const W=["","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"]; return `Your money comes back in ${W[r.n]||r.n} payments, starting ${r.delay} days after you invest.`; };
const pctx = (x,dp) => (Math.round(x*100*Math.pow(10,dp==null?1:dp))/Math.pow(10,dp==null?1:dp)).toLocaleString("en-US")+"%";
function calcPanel(o){
  const c=calcCfg(o), qc=o.kind==="quick_capital", sales=qcSales(o);
  const typed=h("input",{id:"calc-amt",inputmode:"numeric",value:c.default_amt.toLocaleString("en-US"),"aria-label":"Amount to invest, in dollars"});
  const slide=h("input",{type:"range",class:"calc-range",min:String(c.min_amt),max:String(c.max_amt),step:String(c.step||1000),value:String(c.default_amt),"aria-label":"Amount to invest"});
  const ends=h("div",{class:"calc-ends"},h("span",{text:usdK(c.min_amt)}),h("span",{text:usdK(c.max_amt)}));
  const out=h("div",{class:"calcout"});
  const row=(k,v,cls)=>h("div",{class:"row"+(cls?" "+cls:"")},h("span",{text:k}),h("b",{text:v}));
  const fill=()=>{ const lo=+slide.min, hi=+slide.max; slide.style.setProperty("--p",((+slide.value-lo)/Math.max(1,hi-lo)*100)+"%"); };
  const draw=a=>{
    if(qc&&sales){ const r=TERMS.qcCalc(a,c,o.term_months||6,today()), W=["","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
      const sch=h("div",{class:"calc-sched",role:"list","aria-label":"Payment schedule"},
        h("div",{class:"cs-head"},h("span",{text:"Payment schedule"}),h("span",{text:"Minimum · average"})),
        ...r.min.rows.map((x,k)=>{ const v=r.avg.rows[k]; return h("div",{class:"cs-row",role:"listitem"},
          h("div",{class:"cs-when"},h("b",{text:fdate(x.date)}),h("span",{text:`Payment ${x.n} · day ${x.day}`})),
          h("div",{class:"cs-amt"},h("b",{text:usd(x.payment)}),h("span",{text:usd(v.payment)})),
          h("div",{class:"cs-split",text:`${usd(x.capital)} of your money + ${usd(x.interest)} interest (${usd(v.interest)} average) · ${usd(x.balance)} still owed`})); }),
        h("div",{class:"cs-row cs-tot"},h("div",{class:"cs-when"},h("b",{text:"Total back"})),h("div",{class:"cs-amt"},h("b",{text:usd(r.totMin)}),h("span",{text:usd(r.totAvg)}))));
      out.replaceChildren(
        h("div",{class:"calc-big"},h("span",{class:"label",text:"Total back, at our average sales"}),h("b",{text:usd(r.totAvg)}),
          h("span",{class:"small muted",text:`At least ${usd(r.totMin)}. At most ${usd(r.totMax)}.`})),
        h("div",{class:"ret"},row("First payment",fdate(r.min.rows[0].date)+" · "+usd(r.firstMin)+"–"+usd(r.firstMax||r.firstAvg))),
        h("details",{class:"calc-more"},h("summary",null,"Payment schedule"),sch,
          h("p",{class:"small",style:"margin:0",text:`Interest on what you’re still owed: ${pctx(r.yrMin)} a year at the minimum, ${pctx(r.yrAvg)} at average sales, ${pctx(r.yrMax)} at most.`}),
          h("p",{class:"fine",text:`Each payment returns part of your money plus interest on what’s still owed: ${pctx(c.min_pct,2)} a month, plus ${pctx(c.share_pct,3)} of that month’s sales for every $10,000 owed, up to ${pctx(c.cap_pct,2)}. A slow month (${usdK(c.sales_slow)}) pays ${pctx(r.rate.slow,2)}; average (${usdK(c.sales_avg)}) ${pctx(r.rate.avg,2)}; strong (${usdK(c.sales_strong)}) ${pctx(r.rate.strong,2)}. Dates assume you invest today.`})));
    } else if(qc){ const m=TERMS.monthly(a,o.rate);
      out.replaceChildren(h("div",{class:"calc-big"},h("span",{class:"label",text:"Paid to you every month"}),h("b",{text:usd(m)})),
        h("div",{class:"ret"},row(`Over one ${o.term_months}-month term`,usd(m*o.term_months)),row(`Back after ${o.term_months} months`,usd(a+m*o.term_months),"total")));
    } else { const back=TERMS.atTerm(a,o.rate,o.term_months), slow=TERMS.atTerm(a,o.rate,o.term_months+6);
      out.replaceChildren(
        h("div",{class:"calc-big"},h("span",{class:"label",text:"Total back at sale or refinance"}),h("b",{text:usd(back)}),h("span",{class:"small muted",text:`${ratePct(o.rate)} a year over ${o.term_months} months`})),
        h("div",{class:"ret"},row("You put in",usd(a)),row("Interest",usd(back-a))),
        h("p",{class:"small muted",style:"margin:0",text:`Paid in one go at sale. If that takes until month ${o.term_months+6}, interest keeps counting: ${usd(slow)}.`}));
    }
    out.append(h("p",{class:"fine calc-note",text:"Estimates only. Sales go up and down month to month, and the signed agreement alone sets your terms."}));
  };
  const fromSlide=()=>{ const a=+slide.value; typed.value=a.toLocaleString("en-US"); fill(); draw(a); };
  const fromTyped=()=>{ const a=Math.max(0,num(typed.value)); const cl=Math.min(+slide.max,Math.max(+slide.min,a)); slide.value=String(cl); fill(); draw(a); };
  slide.addEventListener("input",fromSlide); typed.addEventListener("input",fromTyped);
  typed.addEventListener("blur",()=>{ const a=num(typed.value); if(a) typed.value=a.toLocaleString("en-US"); });
  fill(); draw(c.default_amt);
  return h("div",{class:"calc"},h("label",{class:"label",for:"calc-amt"},"How much"),h("div",{class:"amt-in"},h("span",{text:"$"}),typed),slide,ends,out);
}
const table2 = rows => h("div",{class:"ret"},...rows.map(([k,v],i)=>h("div",{class:"row"+(i===rows.length-1?" total":"")},h("span",{text:k}),h("b",{text:v}))));
function interestSheet(o,existing){
  const a=h("input",{id:"is-amt",inputmode:"numeric",value:existing?Math.round(existing.amount).toLocaleString("en-US"):Math.max(o.minimum,o.kind==="quick_capital"?10000:50000).toLocaleString("en-US")});
  const opts=det(o).options||[]; const pref=opts.length?h("select",{id:"is-pref"},...opts.map(x=>h("option",{value:x,text:x}))):null;
  const qs=h("textarea",{id:"is-q",rows:"3",placeholder:"Anything you’d like us to answer on the call"}); if(existing&&existing.questions) qs.value=existing.questions;
  const err=h("div",{class:"err"}), hint=h("div",{class:"small muted"});
  const upd=()=>{ const v=num(a.value); hint.textContent=v? (o.kind==="quick_capital"?(qcSales(o)?`${usd(v)} comes back in ${TERMS.qcCalc(v,calcCfg(o)).n} payments starting ${calcCfg(o).first_payment_delay_days} days after you invest: about ${usd(TERMS.qcCalc(v,calcCfg(o)).totAvg)} in all at our average sales.`:`${usd(v)} would pay ${usd(TERMS.monthly(v,o.rate))} every month.`):`${usd(v)} would become ${usd(TERMS.atTerm(v,o.rate,o.term_months))} at a ${o.term_months}-month sale.`):""; };
  a.addEventListener("input",upd); upd();
  const send=h("button",{class:"btn bronze",onclick:async()=>{ const v=Math.round(num(a.value)); if(v<o.minimum){ err.textContent=`The minimum is ${usd(o.minimum)}.`; return; }
    if(S.preview&&S.isOwner){ closeSheet(); startDemo(o,v,pref?pref.value:null,qs.value||null); return; }
    send.disabled=true; const ok=await rpc("inv_express_interest",{p_offering:o.id,p_amount:v,p_pref:pref?pref.value:null,p_questions:qs.value||null},"Sent. We’ll call you to talk it through.");
    send.disabled=false; if(ok){ closeSheet(); const i=P.investments.find(x=>x.offering_id===o.id&&x.email===me()&&OPEN_STAGES.includes(x.stage)); if(i){ P.inv=i.id; go("inv"); } } }},existing?"Update":"Send to FatAtelier");
  openSheet(existing?"Change your amount":"I’m interested in "+o.name,h("div",{class:"form"},
    h("p",{class:"muted full",style:"margin:0",text:"This tells us you’d like to talk. It isn’t a commitment: nothing is owed until you sign the attorney’s papers and send money."}),
    h("label",{class:"field full",for:"is-amt"},"How much are you thinking of investing?",h("div",{class:"amt-in"},h("span",{text:"$"}),a),hint),
    pref?field("Which terms do you prefer?",pref,null,true):null, field("Questions",qs,null,true), h("div",{class:"full"},err)),
    [h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),send]);
}

/* ================= INVESTOR: INVESTMENT (flow + position) ================= */
const STEPS=["Interest","Call","Your details","Questions","Documents","Funding"];
function stepIndex(i){
  if(i.id==="demo") return P.demoStep;
  if(i.stage==="active"||i.stage==="paid_out") return 6;
  if(i.stage==="funding") return 5;
  const detailsDone=!!(i.details&&i.details.legal_name), suitDone=!!(i.suitability&&i.suitability.saved_at);
  if(i.stage==="docs_out") return detailsDone&&suitDone?4:!detailsDone?2:3;
  if(i.stage==="call_done") return !detailsDone?2:!suitDone?3:4;
  return 1;
}

/* ---- sample walk-through for the owner's investor view: nothing is saved ---- */
const DEMO_STAGE=["interested","interested","call_done","call_done","docs_out","funding","active"];
function startDemo(o,amount,pref,questions){
  P.demo={id:"demo",offering_id:o.id,email:"",amount,terms_pref:pref,questions,paid_to_date:0,funded:0,funded_at:null,stage:"interested",details:null,suitability:null,wire_info:null};
  P.demoStep=1; P.inv="demo"; go("inv"); toast("Sample walk-through. Nothing is saved.");
}
function setDemoStep(k){
  const d=P.demo; P.demoStep=Math.max(1,Math.min(6,k)); d.stage=DEMO_STAGE[P.demoStep];
  d.wire_info=P.demoStep===5?"Sample only. We confirm the real wire details with each investor by phone.":null;
  if(P.demoStep===6){ const f=new Date(); f.setMonth(f.getMonth()-2); d.funded=d.amount; d.funded_at=f.toISOString().slice(0,10); }
  else { d.funded=0; d.funded_at=null; }
  render();
}
function demoBar(){
  const k=P.demoStep, names=["","A call with us","Your details","Investor questions","Documents","Funding","Active"];
  return h("div",{class:"demobar"},h("div",null,h("b",{text:"Sample walk-through"}),h("span",{text:` Step ${k} of 6: ${names[k]}. This is what an investor sees; nothing here is saved.`})),
    h("div",{style:"display:flex;gap:8px"},h("button",{class:"btn ghost sm",disabled:k<=1?"":null,onclick:()=>setDemoStep(k-1)},"← Previous step"),
      h("button",{class:"btn bronze sm",disabled:k>=6?"":null,onclick:()=>setDemoStep(k+1)},k>=6?"Last step":"Next step →")));
}
function enterInvestorView(t){ S.preview=true; S.previewAs=null; go(t||"portfolio"); toast("Showing what your investors see."); }
function leaveInvestorView(){ const back=S.previewAs; S.preview=false; S.previewAs=null; if(back){ P.person=back; go("person"); } else go("home"); }

function vInv(){
  const i=P.inv==="demo"&&isInvestorView()?P.demo:P.investments.find(x=>x.id===P.inv); if(!i) return vPortfolio();
  const o=offById(i.offering_id), cur=stepIndex(i), pos=TERMS.position(i,o,today());
  const tracker=h("ol",{class:"steps6"},...STEPS.map((s,k)=>h("li",{class:k<cur?"done":k===cur?"now":""},h("span",{class:"dot6",text:k<cur?"✓":String(k+1)}),h("span",{text:s}))));
  const panel=h("div",{class:"card"});
  const head=(t,p)=>[h("h3",{text:t})].concat(p?[h("p",{class:"muted",style:"margin:0",text:p})]:[]);
  if(cur<=1){ panel.append(...head(cur===0?"Interest":"A call with us",`You told us you’re interested in ${usd(i.amount)}${i.terms_pref?" ("+i.terms_pref+")":""}. He’ll call you to talk it through and answer your questions.`),
      i.questions?h("div",{class:"note-line",text:"Your questions: "+i.questions}):null,
      h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},h("a",{class:"btn bronze",href:"tel:"+CONTACT.tel},"Call us now"),
        i.stage==="interested"?h("button",{class:"btn ghost",onclick:()=>interestSheet(o,i)},"Change amount"):null,
        i.stage==="interested"?h("button",{class:"btn ghost",onclick:async()=>{ if(await rpc("inv_withdraw",{p_id:i.id},"Interest withdrawn")) go("portfolio"); }},"Withdraw"):null),
      h("p",{class:"fine",text:"You can fill in your details now to save time; it doesn’t commit you to anything."}),
      h("button",{class:"btn ghost sm",style:"align-self:flex-start",onclick:()=>detailsSheet(i)},"Fill in my details")); }
  else if(cur===2){ panel.append(...head("Your investor details","Your legal name, how you’re investing and a tax form. Never type a Social Security number here: it goes on the tax form only."),h("button",{class:"btn bronze",style:"align-self:flex-start",onclick:()=>detailsSheet(i)},"Add my details")); }
  else if(cur===3){ panel.append(...head("Investor questions","A few questions your investment has to answer under the securities rules. They take two minutes."),h("button",{class:"btn bronze",style:"align-self:flex-start",onclick:()=>suitSheet(i)},"Answer the questions")); }
  else if(cur===4){ panel.append(...head("Documents",i.stage==="docs_out"?"We’ve sent the attorney’s subscription agreement and note for e-signature. Check your email for the signing link. Signed copies land in your Documents.":"Next, we send the attorney’s papers for you to sign electronically."),
      h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},h("button",{class:"btn ghost sm",onclick:()=>detailsSheet(i)},"Review my details"),h("button",{class:"btn ghost sm",onclick:()=>suitSheet(i)},"Review my answers"))); }
  else if(cur===5){ panel.append(...head("Funding"),
      i.wire_info?h("div",{class:"wire"},h("span",{class:"label",text:"Wire instructions, confirmed with you by phone"}),h("pre",{text:i.wire_info})):h("div",{class:"note-line",text:"We’ll call you to confirm the wire details. For your safety they are never sent by email."}),
      h("div",{class:"note-line warn",text:"Before you wire, call us on "+CONTACT.phone+" to confirm these details. FatAtelier never changes bank details by email."}),
      i.wire_sent_at?h("div",{class:"note-line good",text:"You said the wire was sent on "+fdate(i.wire_sent_at)+". We’ll confirm when it arrives; earnings start that day."}):
        i.wire_info?h("button",{class:"btn bronze",style:"align-self:flex-start",onclick:()=>rpc("inv_wire_sent",{p_id:i.id},"Thanks. We’ll confirm when it arrives.")},"I’ve sent it"):null); }
  else { panel.append(...head(i.stage==="paid_out"?"Paid out":"Active",i.stage==="paid_out"?"This investment has been repaid in full.":`Funded ${usd(i.funded)} on ${fdate(i.funded_at)}. Earnings started that day.`)); }
  const position=h("div",{class:"card raised"},h("h3",{text:"Your position"}),
    h("div",{class:"ret"},
      h("div",{class:"row"},h("span",{text:i.funded?"Capital funded":"Planned amount"}),h("b",{text:usd(i.funded||i.amount)})),
      i.funded_at?h("div",{class:"row"},h("span",{text:"Funded on"}),h("b",{text:fdate(i.funded_at)})):null,
      h("div",{class:"row"},h("span",{text:"Terms"}),h("b",{text:o.kind==="quick_capital"?`${ratePct(pos.rate)} a year, paid monthly`:`${ratePct(pos.rate)} a year, paid at sale`})),
      h("div",{class:"row"},h("span",{text:"Earned to date"}),h("b",{text:usd(pos.earned)})),
      h("div",{class:"row"},h("span",{text:"Paid to date"}),h("b",{text:usd(i.paid_to_date)})),
      i.funded?h("div",{class:"row"},h("span",{text:"Payoff if repaid today"}),h("b",{text:usd(pos.payoffToday)})):null,
      h("div",{class:"row total"},h("span",{text:pos.qc?`Paid over ${pos.months} months`:"Projected at sale or refi"}),h("b",{text:usd(pos.qc?pos.projected:pos.projectedTotal)}))),
    h("p",{class:"fine",text:pos.qc?`Assumes ${usd(pos.monthlyPay)} a month for one ${pos.months}-month term. Your money comes back at the end of a term when either side stops.`:`Assumes repayment at month ${pos.months}${pos.maturity?" ("+fdate(pos.maturity)+")":""}. A later sale adds interest until the loan is repaid.`}));
  return [h("div",null,h("button",{class:"btn ghost sm",onclick:()=>go(isInvestorView()?"portfolio":"pipeline")},"← Back")),
    h("div",{class:"card-head"},h("div",null,h("span",{class:"label",text:o.company}),h("h2",{class:"oh",text:o.name})),h("span",{style:"display:flex;gap:6px"},termsChip(o),stageChip(i.stage))),
    i.id==="demo"?demoBar():null,
    cur<6?tracker:null,
    h("div",{class:"cols hero"},h("div",{style:"display:flex;flex-direction:column;gap:22px;min-width:0"},panel,
        h("div",{class:"card"},h("h3",{text:o.kind==="property"?"The build":"The term"}),o.kind==="property"?phaseRail(o):termRail(i,o),
          o.id==="the-blend"?h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},h("button",{class:"btn ghost sm",onclick:()=>go("overview")},"Open The Blend room"),h("button",{class:"btn ghost sm",onclick:()=>go("draws")},"Draws"),h("button",{class:"btn ghost sm",onclick:()=>go("ledger")},"Ledger")):null)),
      h("div",{style:"display:flex;flex-direction:column;gap:22px;min-width:0"},position,
        h("div",{class:"card"},h("h3",{text:"Messages"}),h("p",{class:"muted",style:"margin:0",text:"Questions about this investment come straight to us."}),h("button",{class:"btn ghost sm",style:"align-self:flex-start",onclick:()=>{P.topic=i.email+"|"+o.id;go("messages");}},"Open the thread"))))];
}
function detailsSheet(i){
  const d=Object.assign({entity:"person",country:"US"},i.details||{});
  const f={legal_name:h("input",{id:"d-name",value:d.legal_name||""}),entity:h("select",{id:"d-ent"},h("option",{value:"person",text:"Myself"}),h("option",{value:"company",text:"A company or trust"})),
    company:h("input",{id:"d-co",value:d.company||""}),address:h("textarea",{id:"d-addr",rows:"3"}),phone:h("input",{id:"d-phone",type:"tel",value:d.phone||""}),
    country:h("select",{id:"d-country"},...[["US","United States"],["UK","United Kingdom"],["NG","Nigeria"],["CA","Canada"],["OTHER","Somewhere else"]].map(([v,t])=>h("option",{value:v,text:t}))),
    file:h("input",{id:"d-file",type:"file",accept:".pdf,.jpg,.jpeg,.png"})};
  f.entity.value=d.entity; f.country.value=d.country; f.address.value=d.address||"";
  const form=()=>f.country.value==="US"?"W-9":"W-8BEN";
  const formHint=h("span",{class:"hint"}); const sync=()=>{ formHint.textContent=`Upload a signed Form ${form()} (${f.country.value==="US"?"for US investors":"for investors outside the US"}). PDF or photo, kept in private storage.`+(i.tax_form_path?" One is already on file; upload again only to replace it.":""); };
  f.country.addEventListener("change",sync); sync();
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!f.legal_name.value.trim()){ err.textContent="Add your full legal name."; return; }
    if(f.entity.value==="company"&&!f.company.value.trim()){ err.textContent="Add the company or trust’s name."; return; }
    if(!f.address.value.trim()){ err.textContent="Add your address."; return; }
    save.disabled=true; save.textContent="Saving…"; let path=null;
    const file=f.file.files&&f.file.files[0];
    if(file){ if(file.size>25*1048576){ err.textContent="That file is over 25 MB."; save.disabled=false; save.textContent="Save"; return; }
      path=me()+"/"+(crypto.randomUUID?crypto.randomUUID():Date.now())+"-"+file.name.replace(/[^A-Za-z0-9._-]+/g,"-").slice(-60);
      if(S.preview&&S.isOwner){ toast("Sample only. Nothing is saved in the investor view."); save.disabled=false; save.textContent="Save"; return; }
      const {error}=await S.sb.storage.from("investor-files").upload(path,file,{contentType:file.type||"application/octet-stream"});
      if(error){ err.textContent="The file didn’t upload. Try again."; save.disabled=false; save.textContent="Save"; return; } }
    const ok=await rpc("inv_save_details",{p_id:i.id,p_details:{legal_name:f.legal_name.value.trim(),entity:f.entity.value,company:f.company.value.trim()||null,address:f.address.value.trim(),phone:f.phone.value.trim()||null,country:f.country.value,tax_form:form()},p_tax_form:path},"Details saved");
    save.disabled=false; save.textContent="Save"; if(ok) closeSheet(); }},"Save");
  openSheet("Your investor details",h("div",{class:"form"},field("Full legal name",f.legal_name,"As on your passport or ID",true),field("Investing as",f.entity),field("Company or trust name",f.company,"If investing through one"),
    field("Address",f.address,null,true),field("Phone",f.phone),field("Where you live for tax",f.country),field("Tax form",f.file,null,true),h("div",{class:"full"},formHint),
    h("p",{class:"fine full",text:"Never type a Social Security or tax number into the portal. It goes on the tax form only, which only you and FatAtelier can open."}),h("div",{class:"full"},err)),
    [h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}
function suitSheet(i){
  const a=Object.assign({},i.suitability||{}); const country=(i.details&&i.details.country)||"US";
  const opts=[["income","My income was over $200,000 (or $300,000 with my spouse) in each of the last two years, and I expect the same this year"],
    ["networth","My net worth, alone or with my spouse, is over $1,000,000, not counting my home"],["license","I hold a Series 7, 65 or 82 license"],
    ["entity","I’m investing through a company or trust with over $5,000,000 in assets"],["none","None of these apply to me"]];
  const boxes=opts.map(([v,t])=>{ const c=h("input",{type:"checkbox",value:v}); if((a.accredited||[]).includes(v)) c.checked=true; return [v,c,h("label",{class:"chk"},c,h("span",{text:t}))]; });
  const uk=country==="UK"?h("select",{id:"s-uk"},h("option",{value:"",text:"Choose one"}),h("option",{value:"hnw",text:"Certified high net worth: income of at least £100,000 or net assets of at least £250,000"}),h("option",{value:"soph",text:"Self-certified sophisticated investor"}),h("option",{value:"neither",text:"Neither applies"})):null;
  if(uk) uk.value=a.uk_statement||"";
  const exp=h("select",{id:"s-exp"},...["Never invested in a private deal","Once or twice","Several times"].map(t=>h("option",{value:t,text:t}))); if(a.experience) exp.value=a.experience;
  const ack=h("input",{type:"checkbox",id:"s-ack"}); if(a.ack) ack.checked=true;
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ const picked=boxes.filter(b=>b[1].checked).map(b=>b[0]);
    if(!picked.length){ err.textContent="Tick what applies, or “None of these apply to me”."; return; }
    if(uk&&!uk.value){ err.textContent="Choose the UK statement that applies to you."; return; }
    if(!ack.checked){ err.textContent="Tick the box to confirm you understand the risks."; return; }
    save.disabled=true; const ok=await rpc("inv_save_suitability",{p_id:i.id,p_answers:{accredited:picked,uk_statement:uk?uk.value:null,experience:exp.value,ack:true}},"Answers saved"); save.disabled=false; if(ok) closeSheet(); }},"Save answers");
  openSheet("Investor questions",h("div",{class:"form"},
    h("p",{class:"muted full",style:"margin:0",text:"Which of these apply to you? Your answers go only to FatAtelier and our attorney, who confirm the final wording."}),
    h("div",{class:"full chks"},...boxes.map(b=>b[2])),
    uk?field("UK investor statement",uk,"UK rules require one of these statements before an offer is made to you.",true):null,
    field("Have you invested in a private company or project before?",exp,null,true),
    h("label",{class:"chk full"},ack,h("span",{text:"I understand this is not a bank deposit, it is not insured, and I could lose some or all of the money I invest."})),
    h("div",{class:"full"},err)),[h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}

/* ================= MESSAGES (both sides) ================= */
function vMessages(){
  if(!P.loaded) return noDb();
  const investor=isInvestorView();
  let list;
  if(investor){ const topics=["general"].concat(P.offerings.map(o=>o.id));
    list=topics.map(t=>{ const msgs=P.messages.filter(m=>m.email===me()&&m.topic===t); return {email:me(),topic:t,msgs,last:msgs[msgs.length-1],unread:msgs.filter(m=>m.sender!==me()&&!m.read_at).length}; }); }
  else list=threads().map(t=>Object.assign(t,{unread:t.waiting?1:0}));
  if(!P.topic||!list.some(t=>t.email+"|"+t.topic===P.topic)) P.topic=list[0]?list[0].email+"|"+list[0].topic:null;
  const side=h("div",{class:"threads"},...(list.length?list:[]).map(t=>h("button",{class:"thread","aria-pressed":String(P.topic===t.email+"|"+t.topic),onclick:()=>{P.topic=t.email+"|"+t.topic;render();}},
      h("b",{text:investor?(t.topic==="general"?"General":offById(t.topic).name):memberName(t.email)}),
      h("span",{class:"small muted",text:investor?(t.last?t.last.body.slice(0,60):"No messages yet"):topicName(t.topic)+" · "+fdate(t.last.created_at)}),
      t.unread?h("span",{class:"ct",text:investor?t.unread:"Reply"}):null)),
    !investor?h("button",{class:"btn ghost sm",onclick:newThreadSheet},icon("plus"),"New message"):null);
  const cur=list.find(t=>t.email+"|"+t.topic===P.topic);
  if(!cur) return h("div",{class:"card"},empty("No messages yet","When an investor writes, the thread appears here."),!investor?h("button",{class:"btn bronze",style:"align-self:flex-start",onclick:newThreadSheet},"Write to an investor"):null);
  if(investor&&cur.unread&&!S.preview&&!P.seenTopics[cur.topic]){ P.seenTopics[cur.topic]=1; S.sb.rpc("inv_mark_read",{p_topic:cur.topic}).then(()=>pLoad()); }
  const box=h("textarea",{id:"msg-body",rows:"3",placeholder:investor?"Write to FatAtelier":"Reply to "+memberName(cur.email)});
  const send=h("button",{class:"btn bronze",onclick:async()=>{ const b=box.value.trim(); if(!b) return;
    if(S.preview&&S.isOwner){ toast("Preview only."); return; }
    send.disabled=true; const {error}=await S.sb.from("inv_messages").insert({email:cur.email,topic:cur.topic,sender:me(),body:b}); send.disabled=false;
    if(error){ toast(friendly(error),"bad"); return; } box.value=""; await pLoad(); }},"Send");
  const conv=h("div",{class:"conv"},...(cur.msgs||[]).map(m=>h("div",{class:"bubble"+(m.sender===me()?" mine":"")},h("p",{text:m.body}),h("time",{text:(m.sender===me()?"You":m.sender===cur.email?memberName(m.email):"FatAtelier")+" · "+new Date(m.created_at).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}))),
    !(cur.msgs||[]).length?h("p",{class:"muted",text:investor?"Ask anything. We usually reply within a business day.":"No messages in this thread yet."}):null);
  setTimeout(()=>{ conv.scrollTop=conv.scrollHeight; },0);
  return h("div",{class:"msgs"},side,h("div",{class:"card msgcard"},h("div",{class:"card-head"},h("h3",{text:investor?(cur.topic==="general"?"General":offById(cur.topic).name):memberName(cur.email)}),h("span",{class:"label",text:investor?"With FatAtelier":topicName(cur.topic)})),conv,h("div",{class:"composer"},box,send)));
}
function newThreadSheet(){
  const who=h("select",{id:"nt-who"},...(S.members||[]).filter(m=>!isStaff(m)).map(m=>h("option",{value:m.email,text:(m.display_name||m.email)})));
  const topic=h("select",{id:"nt-topic"},h("option",{value:"general",text:"General"}),...P.offerings.map(o=>h("option",{value:o.id,text:o.name})));
  const body=h("textarea",{id:"nt-body",rows:"4"});
  const send=h("button",{class:"btn bronze",onclick:async()=>{ if(!body.value.trim()) return; const ok=await ownerWrite(S.sb.from("inv_messages").insert({email:who.value,topic:topic.value,sender:me(),body:body.value.trim()}),"Sent");
    if(ok){ P.topic=who.value+"|"+topic.value; closeSheet(); go("messages"); } }},"Send");
  openSheet("New message",h("div",{class:"form"},field("To",who),field("About",topic),field("Message",body,"They see it next time they open the portal. No email is sent.",true)),[h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),send]);
}

/* ================= OWNER: OVERVIEW ================= */
function vHome(){
  if(!P.loaded) return noDb();
  const t=today(); const act=P.investments.filter(i=>i.stage==="active");
  const target=P.offerings.filter(o=>o.status!=="closed"&&o.raise).reduce((a,o)=>a+(+o.raise),0);
  const raised=P.investments.filter(i=>["docs_out","funding","active"].includes(i.stage)).reduce((a,i)=>a+(+i.funded||+i.amount),0);
  const atWork=act.reduce((a,i)=>a+(+i.funded||0),0);
  const owed=act.reduce((a,i)=>a+TERMS.position(i,offById(i.offering_id),t).owed,0);
  const pays=act.map(i=>({i,p:TERMS.position(i,offById(i.offering_id),t)})).filter(x=>x.p.qc&&x.p.nextPay).sort((a,b)=>a.p.nextPay.localeCompare(b.p.nextPay));
  const next=pays[0];
  const rem=reminders(); const due=rem.filter(r=>r.due<=t);
  const figs=h("div",{class:"figs figs4"},fig("Raised against target",usdK(raised),target?"of "+usdK(target)+" in open offerings":"Signed, funding or funded"),
    fig("Capital at work",usdK(atWork),act.length+" active investment(s)",true),fig("Owed to investors today",usd(owed),"Earned, not yet paid"),
    fig("Next payment due",next?usd(next.p.monthlyPay):"—",next?fdate(next.p.nextPay)+" · "+memberName(next.i.email):"No monthly payments yet"));
  const needs=h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Needs you"}),h("button",{class:"btn ghost sm",onclick:()=>go("followups")},"All follow-ups")),
    due.length?h("div",{class:"todo"},...due.slice(0,12).map(reminderRow)):h("p",{class:"muted",style:"margin:0",text:"Nothing waiting on you today."}));
  const offers=h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Offerings"}),h("button",{class:"btn ghost sm",onclick:()=>go("offerings")},"Edit offerings")),
    h("div",{class:"tbl"},h("table",{style:"min-width:600px"},h("thead",null,h("tr",null,...["Offering","Status","Raise","Interested","Signed or funded","Investors"].map((x,k)=>h("th",{class:k>=2?"n":null,text:x})))),
      h("tbody",null,...P.offerings.map(o=>{ const inv=P.investments.filter(i=>i.offering_id===o.id);
        const s=st=>inv.filter(i=>st.includes(i.stage)).reduce((a,i)=>a+(+i.funded||+i.amount),0);
        return h("tr",null,h("td",{text:o.name}),h("td",null,statusChip(o)),h("td",{class:"n",text:o.raise?usd(o.raise):"Ongoing"}),h("td",{class:"n",text:usd(s(["interested","call_done"]))}),h("td",{class:"n",text:usd(s(["docs_out","funding","active"]))}),h("td",{class:"n",text:String(new Set(inv.filter(i=>OPEN_STAGES.includes(i.stage)).map(i=>i.email)).size)})); })))));
  const walk=h("div",{class:"walk"},h("div",{class:"walk-t"},h("span",{class:"label",text:"Your investors’ side"}),h("h3",{text:"See exactly what an investor sees"}),
      h("p",{class:"muted",style:"margin:0",text:"Opportunities, the calculator, and every step from “I’m interested” to funded. Walk it as a sample; nothing is saved."})),
    h("div",{class:"walk-b"},h("button",{class:"btn bronze",onclick:()=>enterInvestorView("opps")},"Walk the invest steps"),h("button",{class:"btn ghost",onclick:howItWorks},"Play “How it works”")));
  return [walk,figs,qcLimitCard(),h("div",{class:"cols hero"},needs,h("div",{class:"card"},h("h3",{text:"Pipeline at a glance"}),h("div",{class:"mini-board"},...BOARD.map(([k,l])=>h("button",{onclick:()=>go("pipeline")},h("b",{text:String(boardCards(k).length)}),h("span",{text:l})))))),offers];
}
/* Owner only: Quick Capital against its limit, and what goes out to investors in the next 90 days. */
function qcOutlook(){
  const t=today(), end=addDays(t,90), lim=+((P.settings||{}).qc_limit)||150000;
  const qcIds=P.offerings.filter(o=>o.kind==="quick_capital").map(o=>o.id);
  const inv=P.investments.filter(i=>qcIds.includes(i.offering_id));
  let open=0, out=[];
  inv.filter(i=>i.stage==="active").forEach(i=>{ const o=offById(i.offering_id), tm=Object.assign({},o,i.terms||{}), f=+i.funded||0;
    if(tm.calc&&tm.calc.model==="sales_share"){ const sc=TERMS.qcSchedule(f,TERMS.qcRate(tm.calc.sales_avg,tm.calc),tm.calc,tm.term_months||6,i.funded_at);
      const paidCap=sc.rows.filter(r=>r.date<=t).reduce((a,r)=>a+r.capital,0); open+=Math.max(0,f-paidCap);
      sc.rows.filter(r=>r.date>t&&r.date<=end).forEach(r=>out.push({date:r.date,amount:r.payment,who:i.email})); }
    else { open+=f; const m=TERMS.monthly(f,tm.rate); for(let k=1;k<=600;k++){ const d=TERMS.addMonths(i.funded_at,k); if(d>end) break; if(d>t) out.push({date:d,amount:m,who:i.email}); } } });
  const committed=inv.filter(i=>["docs_out","funding"].includes(i.stage)).reduce((a,i)=>a+(+i.amount||0),0);
  const pipeline=inv.filter(i=>["interested","call_done"].includes(i.stage)).reduce((a,i)=>a+(+i.amount||0),0);
  out.sort((a,b)=>a.date.localeCompare(b.date));
  return {lim,open,committed,pipeline,out,next90:out.reduce((a,x)=>a+x.amount,0)};
}
function qcLimitCard(){
  const q=qcOutlook(), used=q.open+q.committed, over=used+q.pipeline-q.lim;
  const lim=h("input",{id:"qc-limit",inputmode:"numeric",value:Math.round(q.lim).toLocaleString("en-US"),"aria-label":"Quick Capital limit"});
  const save=h("button",{class:"btn ghost sm",onclick:()=>ownerWrite(S.sb.from("inv_settings").upsert({key:"qc_limit",value:num(lim.value)||150000,updated_at:new Date().toISOString()}),"Limit saved")},"Save limit");
  const bar=h("div",{class:"qc-bar"},h("i",{class:"a",style:`width:${Math.min(100,q.open/q.lim*100)}%`}),h("i",{class:"c",style:`width:${Math.min(100,q.committed/q.lim*100)}%`}),h("i",{class:"p",style:`width:${Math.min(100,q.pipeline/q.lim*100)}%`}));
  return h("section",{class:"card qc-limit"},h("div",{class:"card-head"},h("h3",{text:"Quick Capital limit"}),h("span",{class:"label",text:"Only you see this"})),
    h("div",{class:"kv2"},h("div",null,h("span",{class:"label",text:"Open now"}),h("b",{text:usd(q.open)})),h("div",null,h("span",{class:"label",text:"Signed, not funded"}),h("b",{text:usd(q.committed)})),
      h("div",null,h("span",{class:"label",text:"Interested"}),h("b",{text:usd(q.pipeline)})),h("div",null,h("span",{class:"label",text:"Room left"}),h("b",{text:usd(Math.max(0,q.lim-used))}))),
    bar,
    over>0?h("div",{class:"note-line warn",text:`Taking everyone who’s interested would put Quick Capital ${usd(over)} over your ${usd(q.lim)} limit. Hold new rounds, or raise the limit.`}):null,
    h("div",{class:"qc-next"},h("span",{class:"label",text:`Paying investors, next 90 days: ${usd(q.next90)}`}),
      q.out.length?h("ul",null,...q.out.slice(0,8).map(x=>h("li",null,h("span",{text:fdate(x.date)+" · "+memberName(x.who)}),h("b",{text:usd(x.amount)})))):h("p",{class:"small muted",style:"margin:0",text:"No payments due in the next 90 days."})),
    h("div",{class:"qc-set"},h("label",{class:"label",for:"qc-limit"},"Limit"),h("div",{class:"amt-in sm"},h("span",{text:"$"}),lim),save));
}
function reminderRow(r){ const late=r.due<today();
  return h("button",{class:"todo-row",onclick:r.go},h("span",{class:"badge "+(late?"warn":""),text:r.kind}),h("span",{class:"todo-t",text:r.title}),h("span",{class:"small muted",text:r.due<=today()?(late?"Since "+fdate(r.due):"Today"):fdate(r.due)})); }
function vFollowups(){
  const rem=reminders(), t=today();
  const rules=[["Interest sent, no call logged","Call them","2 days later"],["Documents out, not signed","Check in","5 days later"],["Signed, money not received","Check the wire","3 days later"],
    ["Investor message not answered","Reply","1 business day"],["Investor hasn’t opened the portal","Personal check-in","30 days"],["Draw waiting on investor approval","Nudge","2 days"],
    ["Monthly update","Write it","On the 1st, overdue after the 5th"],["Interest payment due under the terms","Plan the payment","10 days before"],["First money received in an offering","Form D filing","Due 15 days after"],
    ["Introduction waiting on you","Review it","2 days"],["Follow-up date you set on a person","Your note","That day"]];
  return [h("div",{class:"card"},h("h3",{text:"Due now"}),rem.filter(r=>r.due<=t).length?h("div",{class:"todo"},...rem.filter(r=>r.due<=t).map(reminderRow)):h("p",{class:"muted",style:"margin:0",text:"You’re up to date."})),
    h("div",{class:"card"},h("h3",{text:"Coming up"}),rem.filter(r=>r.due>t).length?h("div",{class:"todo"},...rem.filter(r=>r.due>t).slice(0,30).map(reminderRow)):h("p",{class:"muted",style:"margin:0",text:"Nothing scheduled."})),
    h("div",{class:"card"},h("h3",{text:"The rules"}),h("p",{class:"muted",style:"margin:0",text:"Reminders go to you only. Nothing goes to an investor until you send it."}),
      h("div",{class:"tbl"},h("table",null,h("thead",null,h("tr",null,h("th",{text:"What happened"}),h("th",{text:"Reminder to you"}),h("th",{text:"When"}))),h("tbody",null,...rules.map(r=>h("tr",null,...r.map(x=>h("td",{text:x}))))))))];
}

/* ================= OWNER: PIPELINE ================= */
function boardCards(col){
  if(col==="introduced") return P.intros.filter(n=>n.status==="new"||n.status==="hold").map(n=>({kind:"intro",n,since:n.created_at}));
  if(col==="invited"){ const withInv=new Set(P.investments.filter(i=>OPEN_STAGES.includes(i.stage)).map(i=>i.email));
    return (S.members||[]).filter(m=>!isStaff(m)&&!withInv.has(m.email)).map(m=>({kind:"member",m,since:m.invited_at})); }
  return P.investments.filter(i=>i.stage===col).map(i=>({kind:"inv",i,since:i.stage_at}));
}
function vPipeline(){
  if(!P.loaded) return noDb();
  const cols=BOARD.map(([k,l])=>{ const cards=boardCards(k);
    const col=h("section",{class:"bcol","data-col":k,ondragover:e=>{ if(STAGE_ORDER.includes(k)){ e.preventDefault(); col.classList.add("over"); } },ondragleave:()=>col.classList.remove("over"),
      ondrop:async e=>{ e.preventDefault(); col.classList.remove("over"); const id=e.dataTransfer.getData("text/plain"); const i=P.investments.find(x=>x.id===id); if(i&&i.stage!==k) await moveStage(i,k); }},
      h("header",null,h("b",{text:l}),h("span",{class:"ct",text:String(cards.length)})),
      ...cards.map(boardCard), !cards.length?h("p",{class:"small muted",style:"margin:4px 2px",text:k==="introduced"?"Introductions from investors land here.":"—"}):null);
    return col; });
  return [h("p",{class:"muted",style:"margin:0",text:"Drag a card to move it, or use its menu. Every move is logged on the person’s timeline. Cards turn amber after 7 days in a column and red after 14."}),h("div",{class:"board"},...cols)];
}
function boardCard(c){
  const age=daysSince(c.since), tone=age>=14?"red":age>=7?"amber":"";
  if(c.kind==="intro") return h("div",{class:"bcard "+tone},h("b",{text:c.n.name}),h("span",{class:"small muted",text:"From "+memberName(c.n.introduced_by)+(c.n.relation?" · "+c.n.relation:"")}),
    c.n.note?h("span",{class:"small",text:c.n.note}):null, h("span",{class:"small muted",text:[c.n.email,c.n.phone].filter(Boolean).join(" · ")}),
    c.n.status==="hold"?chip("On hold",""):null,
    h("div",{class:"bact"},h("button",{class:"btn bronze sm",onclick:()=>inviteFromIntro(c.n)},"Invite"),h("button",{class:"btn ghost sm",onclick:()=>decideIntro(c.n,"hold")},"Hold"),h("button",{class:"btn ghost sm",onclick:()=>decideIntro(c.n,"declined")},"Decline")));
  if(c.kind==="member") return h("button",{class:"bcard "+tone,onclick:()=>openPerson(c.m.email)},h("b",{text:c.m.display_name||c.m.email}),h("span",{class:"small muted",text:"Invited "+age+" day(s) ago"+(c.m.last_seen?" · seen "+fdate(c.m.last_seen):" · not signed in yet")}));
  const i=c.i, o=offById(i.offering_id);
  const sel=h("select",{class:"pick","aria-label":"Move to",onclick:e=>e.stopPropagation(),onchange:async e=>{ await moveStage(i,e.target.value); }},
    ...["interested","call_done","docs_out","funding","active","declined"].map(s=>h("option",{value:s,text:"Move to: "+STAGE[s][0],selected:s===i.stage||null})));
  return h("div",{class:"bcard "+tone,draggable:"true",ondragstart:e=>e.dataTransfer.setData("text/plain",i.id)},
    h("button",{class:"blink",onclick:()=>investmentSheet(i)},h("b",{text:memberName(i.email)}),h("span",{class:"small",text:usd(i.funded||i.amount)+" · "+o.name}),h("span",{class:"small muted",text:age+" day(s) here"+(i.wire_sent_at&&i.stage==="funding"?" · says wire sent":"")})),sel);
}
function qcOverWarn(i,stage){
  const o=offById(i.offering_id); if(!o||o.kind!=="quick_capital"||!["docs_out","funding","active"].includes(stage)||["docs_out","funding","active"].includes(i.stage)) return;
  const q=qcOutlook(), after=q.open+q.committed+(+i.amount||0); if(after>q.lim) toast(`Heads up: this puts Quick Capital at ${usd(after)}, ${usd(after-q.lim)} over your ${usd(q.lim)} limit.`,"bad");
}
async function moveStage(i,stage){
  qcOverWarn(i,stage);
  if(stage==="active"){ investmentSheet(i,true); render(); return; }
  if(stage==="funding"&&!i.wire_info){ investmentSheet(i,false,true); render(); return; }
  await ownerWrite(S.sb.from("inv_investments").update({stage}).eq("id",i.id),`${memberName(i.email)} moved to ${STAGE[stage][0]}`);
}
async function decideIntro(n,status){ await ownerWrite(S.sb.from("inv_introductions").update({status,decided_at:new Date().toISOString()}).eq("id",n.id),status==="hold"?"On hold":"Declined"); }
async function inviteFromIntro(n){
  if(!n.email){ toast("Add an email for them first: call "+(n.phone||"them")+" and ask.","bad"); return; }
  const {error}=await S.sb.from("members").insert({email:n.email,role:"investor",display_name:n.name,phone:n.phone,introduced_by:n.introduced_by});
  if(error&&error.code!=="23505"){ toast(friendly(error),"bad"); return; }
  await S.sb.from("inv_introductions").update({status:"invited",decided_at:new Date().toISOString()}).eq("id",n.id);
  await S.sb.from("inv_touches").insert({email:n.email,kind:"event",body:"Invited after an introduction from "+memberName(n.introduced_by),by:me()});
  await loadMembers(); await pLoad(); passwordSheet({email:n.email,display_name:n.name});
}

/* ---------- owner: one investment ---------- */
function investmentSheet(i,activate,needWire){
  const o=offById(i.offering_id);
  const f={stage:h("select",{id:"is-stage"},...Object.keys(STAGE).map(s=>h("option",{value:s,text:STAGE[s][0]}))),amount:h("input",{id:"is-amount",inputmode:"numeric",value:Math.round(i.amount).toLocaleString("en-US")}),
    funded:h("input",{id:"is-funded",inputmode:"numeric",value:Math.round(i.funded||i.amount).toLocaleString("en-US")}),funded_at:h("input",{id:"is-fat",type:"date",value:i.funded_at||today()}),
    wire:h("textarea",{id:"is-wire",rows:"4",placeholder:"Bank, account name, routing and account number. Read them to the investor on a call first."}),paid:h("input",{id:"is-paid",inputmode:"numeric",value:Math.round(i.paid_to_date||0).toLocaleString("en-US")})};
  f.stage.value=activate?"active":needWire?"funding":i.stage; f.wire.value=i.wire_info||"";
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ const st=f.stage.value; const patch={stage:st,amount:num(f.amount.value)||i.amount,paid_to_date:num(f.paid.value),wire_info:f.wire.value.trim()||null};
    if(st==="funding"&&!patch.wire_info){ err.textContent="Add the wire instructions you confirmed by phone."; return; }
    if(st==="active"){ patch.funded=num(f.funded.value); patch.funded_at=f.funded_at.value; if(!patch.funded||!patch.funded_at){ err.textContent="Enter the amount received and the date it arrived."; return; }
      if(!i.terms) patch.terms={kind:o.kind,rate:o.rate,term_months:o.term_months,pays:paysText(o),calc:qcSales(o)?calcCfg(o):undefined,frozen_at:today()}; }
    if(await ownerWrite(S.sb.from("inv_investments").update(patch).eq("id",i.id),"Saved")){
      if(st==="active"&&i.stage!=="active") await S.sb.from("inv_touches").insert({email:i.email,kind:"event",body:`Funding of ${usd(patch.funded)} confirmed for ${o.name}`,by:me()});
      closeSheet(); } }},"Save");
  const d=i.details||{}, s=i.suitability||{};
  const tax=i.tax_form_path?h("button",{class:"btn ghost sm",onclick:async()=>{ const {data,error}=await S.sb.storage.from("investor-files").createSignedUrl(i.tax_form_path,600); if(error) toast("Couldn’t open the file.","bad"); else window.open(data.signedUrl,"_blank"); }},"Open tax form ("+(d.tax_form||"file")+")"):h("span",{class:"small muted",text:"No tax form uploaded yet"});
  openSheet(memberName(i.email)+" · "+o.name,h("div",{class:"form"},
    field("Stage",f.stage),field("Amount (committed)",f.amount),
    field("Amount received",f.funded,"When it arrives"),field("Date it arrived",f.funded_at,"Earnings start this day"),
    field("Wire instructions",f.wire,"Shown to this investor only at the Funding step. Confirm them by phone first; never email bank details.",true),
    field("Paid to date",f.paid,"Interest or capital paid out so far"),
    h("div",{class:"full detailbox"},h("b",{text:"Investor details"}),h("span",{class:"small",text:d.legal_name?[d.legal_name,d.entity==="company"?d.company:null,d.address,d.country].filter(Boolean).join(" · "):"Not filled in yet"}),
      h("b",{text:"Questions"}),h("span",{class:"small",text:s.saved_at?("Accredited: "+((s.accredited||[]).join(", ")||"—")+(s.uk_statement?" · UK: "+s.uk_statement:"")+" · "+(s.experience||"")):"Not answered yet"}),
      i.questions?h("span",{class:"small",text:"Their questions: "+i.questions}):null,tax),
    h("div",{class:"full"},err)),[h("button",{class:"btn ghost",onclick:()=>{closeSheet();openPerson(i.email);}},"Open their record"),save]);
}

/* ================= OWNER: INVESTORS ================= */
function vInvestors(){
  if(!P.loaded) return noDb();
  const rows=(S.members||[]).filter(m=>!isStaff(m));
  const summ=e=>{ const inv=P.investments.filter(i=>i.email===e&&OPEN_STAGES.includes(i.stage)); const past=P.past.filter(p=>p.email===e&&p.status!=="moved").map(p=>p.program+" "+PAST_STATUS[p.status][0].toLowerCase());
    const now=inv.map(i=>offById(i.offering_id).name+" "+STAGE[i.stage][0].toLowerCase()).concat(past); return now.length?now.join(", "):"Invited"; };
  return [h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Your investors"}),h("span",{class:"label",text:rows.length+" people"})),
      rows.length?h("div",{class:"tbl"},h("table",{style:"min-width:640px"},h("thead",null,h("tr",null,...["Name","Where they are","Last seen","Next follow-up",""].map(x=>h("th",{text:x})))),
        h("tbody",null,...rows.map(m=>h("tr",null,h("td",null,h("b",{text:m.display_name||"—"}),h("div",{class:"small muted",text:m.email})),h("td",{text:summ(m.email)}),
          h("td",{class:"muted",text:m.last_seen?fdate(m.last_seen):"Never"}),h("td",{text:m.next_follow_up?fdate(m.next_follow_up):"—"}),h("td",null,h("button",{class:"btn sm",onclick:()=>openPerson(m.email)},"Open"))))))):empty("No investors yet","Add the first person below."),
    ),membersCard()];
}
function openPerson(email){ P.person=email; P.personTab="timeline"; go("person"); }
function vPerson(){
  const m=(S.members||[]).find(x=>x.email===P.person); if(!m) return vInvestors();
  const inv=P.investments.filter(i=>i.email===m.email);
  const tabs=[["timeline","Timeline"],["investments","Investments"],["payments","Payments"],["documents","Contracts & files"],["messages","Messages"]];
  const tl=P.touches.filter(t=>t.email===m.email).map(t=>({at:t.at,kind:t.kind,body:t.body,by:t.by}))
    .concat(P.messages.filter(x=>x.email===m.email).map(x=>({at:x.created_at,kind:"message",body:(x.sender===m.email?"They wrote: ":"You wrote: ")+x.body})))
    .concat([{at:m.invited_at,kind:"event",body:"Added to the investor list"}]).sort((a,b)=>b.at.localeCompare(a.at));
  let body;
  if(P.personTab==="timeline") body=h("ol",{class:"timeline"},...tl.map(t=>h("li",null,h("span",{class:"badge "+(t.kind==="call"?"good":t.kind==="stage"?"ink":""),text:t.kind}),h("div",null,h("p",{text:t.body||""}),h("time",{text:new Date(t.at).toLocaleString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"})})))));
  else if(P.personTab==="investments") body=inv.length?h("div",{class:"todo"},...inv.map(i=>h("button",{class:"todo-row",onclick:()=>investmentSheet(i)},stageChip(i.stage),h("span",{class:"todo-t",text:offById(i.offering_id).name+" · "+usd(i.funded||i.amount)}),h("span",{class:"small muted",text:i.funded_at?"Funded "+fdate(i.funded_at):"Since "+fdate(i.stage_at)})))):h("p",{class:"muted",text:"No investments yet."});
  else if(P.personTab==="documents"){ const fs=filesOf(m.email);
    body=h("div",{class:"pastd"},h("div",{class:"pastd-h"},h("b",{text:"Contracts and files"}),h("button",{class:"btn bronze sm",onclick:()=>fileSheet(m)},"Upload a contract")),
      fs.length?h("div",{class:"todo"},...fs.map(fileRow)):h("p",{class:"muted",style:"margin:0",text:"No contracts yet. Upload the ones they signed; choose whether they can see each one."}),
      ...inv.filter(i=>i.tax_form_path).map(i=>h("button",{class:"todo-row",onclick:async()=>{ const {data}=await S.sb.storage.from("investor-files").createSignedUrl(i.tax_form_path,600); if(data) window.open(data.signedUrl,"_blank"); }},chip("Tax form",""),h("span",{class:"todo-t",text:(i.details&&i.details.tax_form||"Tax form")+" for "+offById(i.offering_id).name})))); }
  else if(P.personTab==="payments"){ const pays=P.payments.filter(x=>x.email===m.email).slice().reverse();
    const what=y=>y.past_id?((P.past.find(p=>p.id===y.past_id)||{}).program||"Earlier program"):offById((P.investments.find(i=>i.id===y.investment_id)||{}).offering_id).name;
    body=h("div",{class:"pastd"},h("div",{class:"pastd-h"},h("b",{text:pays.length+" payments · "+usd(pays.reduce((a,y)=>a+(+y.amount||0),0))}),
        inv.some(i=>i.stage==="active")?h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"},...inv.filter(i=>i.stage==="active").map(i=>h("button",{class:"btn ghost sm",onclick:()=>paymentSheet(m,null,i)},"Add a "+offById(i.offering_id).name+" payment"))):null),
      pays.length?h("div",{class:"tbl"},h("table",null,h("thead",null,h("tr",null,...["Date","Amount","For","What",""].map(t=>h("th",{text:t})))),
        h("tbody",null,...pays.map(y=>h("tr",null,h("td",{text:fdate(y.paid_on)}),h("td",{text:usd(y.amount)}),h("td",{text:y.kind==="principal"?"Money back":"Interest"}),h("td",{text:what(y)}),h("td",{class:"muted",text:y.note||""}))))))
      :h("p",{class:"muted",style:"margin:0",text:"No payments recorded yet. Add a past investment above to record what you paid before the portal."})); }
  else body=h("div",null,h("button",{class:"btn ghost sm",onclick:()=>{P.topic=threads().find(t=>t.email===m.email)?threads().find(t=>t.email===m.email).email+"|"+threads().find(t=>t.email===m.email).topic:null;go("messages");}},"Open messages"));
  return [h("div",null,h("button",{class:"btn ghost sm",onclick:()=>go("investors")},"← All investors")),
    h("div",{class:"card"},h("div",{class:"card-head"},h("div",null,h("h2",{class:"oh",text:m.display_name||m.email}),h("div",{class:"small muted",text:[m.email,m.phone,m.country].filter(Boolean).join(" · ")})),
        h("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},...(m.tags||[]).map(t=>chip(t,"")))),
      h("div",{class:"kv2"},h("div",null,h("span",{class:"label",text:"Last seen in the portal"}),h("b",{text:m.last_seen?fdate(m.last_seen):"Not yet"})),
        h("div",null,h("span",{class:"label",text:"Next follow-up"}),h("b",{text:m.next_follow_up?fdate(m.next_follow_up)+(m.follow_up_note?" · "+m.follow_up_note:""):"None set"})),
        h("div",null,h("span",{class:"label",text:"Introduced by"}),h("b",{text:m.introduced_by?memberName(m.introduced_by):"You"}))),
      h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},
        h("button",{class:"btn bronze sm",onclick:()=>touchSheet(m,"call")},"Log a call"),h("button",{class:"btn ghost sm",onclick:()=>touchSheet(m,"note")},"Add a note"),
        h("button",{class:"btn ghost sm",onclick:()=>followSheet(m)},"Set a follow-up"),
        m.next_follow_up?h("button",{class:"btn ghost sm",onclick:()=>ownerWrite(S.sb.from("members").update({next_follow_up:addDays(today(),7)}).eq("email",m.email),"Snoozed a week")},"Snooze 1 week"):null,
        h("button",{class:"btn ghost sm",onclick:()=>contactSheet(m)},"Edit contact"),h("button",{class:"btn ghost sm",onclick:()=>passwordSheet(m)},"Set password"))),
    accountCard(m),
    accessCard(m),
    h("div",{class:"seg",role:"tablist"},...tabs.map(([k,l])=>h("button",{"aria-pressed":String(P.personTab===k),onclick:()=>{P.personTab=k;render();}},l))),
    h("div",{class:"card"},body)];
}
function accessCard(m){
  const has=s=>(P.access||[]).some(a=>a.email===m.email&&a.scope===s);
  const flip=async s=>{ const on=has(s);
    await ownerWrite(on?S.sb.from("inv_access").delete().eq("email",m.email).eq("scope",s):S.sb.from("inv_access").insert({email:m.email,scope:s}),on?"Switched off":"Switched on"); };
  const sw=(s,label,sub,dis)=>h("button",{type:"button",class:"sw"+(has(s)?" on":""),role:"switch","aria-checked":String(has(s)),disabled:dis||null,onclick:()=>flip(s)},
    h("span",{class:"sw-t"},h("b",{text:label}),sub?h("span",{class:"small muted",text:sub}):null),h("i",{"aria-hidden":"true"}));
  const groups=["xtrim","fatatelier"].map(b=>{ const offs=P.offerings.filter(o=>(o.brand||(o.kind==="quick_capital"?"xtrim":"fatatelier"))===b&&o.status!=="draft");
    return h("div",{class:"acc-g"},sw("brand:"+b,BRANDS[b].name,b==="xtrim"?"Quick Capital and other working capital":"Projects"),
      ...offs.map(o=>h("div",{class:"acc-sub"},sw(o.id,o.name,(o.status==="coming_soon"?"Coming soon":"Open")+(has("brand:"+b)?"":" · turn on "+BRANDS[b].name+" first"))))); });
  const sees=P.offerings.filter(o=>o.status!=="draft"&&(P.investments.some(i=>i.email===m.email&&i.offering_id===o.id)||(has("brand:"+(o.brand||"fatatelier"))&&has(o.id)))).map(o=>o.name);
  return h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"What they see"}),h("span",{class:"label",text:sees.length?sees.join(", "):"Nothing yet"})),
    h("p",{class:"muted",style:"margin:0",text:"They see an offer only when its brand and the offer are both on. Anything they’ve already invested in stays visible. New invites start with everything off."}),
    h("div",{class:"acc"},...groups));
}
function touchSheet(m,kind){
  const b=h("textarea",{id:"t-body",rows:"4",placeholder:kind==="call"?"What you talked about, and what happens next":"Your note"});
  const next=h("input",{id:"t-next",type:"date"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!b.value.trim()) return;
    const ok=await ownerWrite(S.sb.from("inv_touches").insert({email:m.email,kind,body:b.value.trim(),by:me()}),kind==="call"?"Call logged":"Note added");
    if(ok&&next.value) await ownerWrite(S.sb.from("members").update({next_follow_up:next.value}).eq("email",m.email));
    if(ok){ const open=P.investments.find(i=>i.email===m.email&&i.stage==="interested"); closeSheet();
      if(kind==="call"&&open) openSheet("Mark the call done?",h("p",{style:"margin:0",text:`Move ${m.display_name||m.email}’s ${offById(open.offering_id).name} interest to Call done?`}),[h("button",{class:"btn ghost",onclick:closeSheet},"Not yet"),h("button",{class:"btn bronze",onclick:async()=>{ closeSheet(); await moveStage(open,"call_done"); }},"Move to Call done")]); } }},"Save");
  openSheet(kind==="call"?"Log a call with "+(m.display_name||m.email):"Add a note",h("div",{class:"form"},field(kind==="call"?"Call notes":"Note",b,null,true),field("Follow up on",next,"Optional")),[h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}
function followSheet(m){
  const d=h("input",{id:"f-date",type:"date",value:m.next_follow_up||addDays(today(),3)}), n=h("input",{id:"f-note",value:m.follow_up_note||""});
  openSheet("Follow-up for "+(m.display_name||m.email),h("div",{class:"form"},field("Date",d),field("What to do",n)),
    [m.next_follow_up?h("button",{class:"btn ghost",onclick:async()=>{ if(await ownerWrite(S.sb.from("members").update({next_follow_up:null,follow_up_note:null}).eq("email",m.email),"Follow-up cleared")) closeSheet(); }},"Clear"):h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),
     h("button",{class:"btn bronze",onclick:async()=>{ if(await ownerWrite(S.sb.from("members").update({next_follow_up:d.value||null,follow_up_note:n.value.trim()||null}).eq("email",m.email),"Follow-up set")) closeSheet(); }},"Save")]);
}
function contactSheet(m){
  const f={name:h("input",{id:"c-name",value:m.display_name||""}),phone:h("input",{id:"c-phone",type:"tel",value:m.phone||""}),country:h("input",{id:"c-country",value:m.country||""}),tags:h("input",{id:"c-tags",value:(m.tags||[]).join(", "),placeholder:"family friend, accredited confirmed"})};
  openSheet("Contact details",h("div",{class:"form"},field("Name",f.name),field("Phone",f.phone),field("Country",f.country),field("Tags",f.tags,"Separate with commas",true)),
    [h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),h("button",{class:"btn bronze",onclick:async()=>{ if(await ownerWrite(S.sb.from("members").update({display_name:f.name.value.trim()||null,phone:f.phone.value.trim()||null,country:f.country.value.trim()||null,tags:f.tags.value.split(",").map(x=>x.trim()).filter(Boolean)}).eq("email",m.email),"Saved")) closeSheet(); }},"Save")]);
}

/* ================= PAST INVESTORS: earlier programs, payments, contracts ================= */
/* Money that came in before the portal: what they put in, the rate, what we've paid, what's left, and the papers. */
const PAST_STATUS={paying:["Paying","good"],paused:["Payments stopped","warn"],finished:["Finished",""],moved:["Moved to the portal","ink"]};
const FILE_KIND={contract:"Contract",statement:"Statement",id:"ID",tax:"Tax form",other:"Other"};
const r2=v=>Math.round((+v||0)*100)/100;
function addMonths(iso,n){ const d=new Date(iso+"T12:00:00Z"), day=d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+n);
  const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate(); d.setUTCDate(Math.min(day,last)); return d.toISOString().slice(0,10); }
/* The rate covers a term: one month, a few months, or a year. Interest is spread evenly across the months of that term. */
const PERIODS=[["month",1,"a month"],["3m",3,"every 3 months"],["4m",4,"every 4 months"],["6m",6,"every 6 months"],["9m",9,"every 9 months"],["year",12,"a year"]];
const periodMonths=k=>(PERIODS.find(x=>x[0]===k)||PERIODS[0])[1];
const periodText=k=>(PERIODS.find(x=>x[0]===k)||PERIODS[0])[2];
const monthlyRate=p=>(+p.rate||0)/periodMonths(p.rate_period);
const pastPct=v=>Math.round(v*10000)/100+"%";
const rateText=p=>pastPct(+p.rate||0)+" "+periodText(p.rate_period)+(periodMonths(p.rate_period)>1?" ("+(Math.round(monthlyRate(p)*1000000)/10000)+"% a month)":"");
/* Interest builds monthly on what is still owed, from the start date until it stopped (or today). */
function pastPos(p,asOf){
  asOf=asOf||today(); const pays=P.payments.filter(x=>x.past_id===p.id), mr=monthlyRate(p);
  const sum=k=>r2(pays.filter(x=>x.kind===k).reduce((a,x)=>a+(+x.amount||0),0));
  const end=p.stopped_on&&p.stopped_on<asOf?p.stopped_on:asOf; let due=0,k=1,d;
  while((d=addMonths(p.start_date,k))<=end&&k<600){ const back=pays.filter(x=>x.kind==="principal"&&x.paid_on<d).reduce((a,x)=>a+(+x.amount||0),0); due+=Math.max(0,+p.amount-back)*mr; k++; }
  const interestPaid=sum("interest"), principalPaid=sum("principal"), principalLeft=r2(Math.max(0,+p.amount-principalPaid)), interestOwed=r2(Math.max(0,due-interestPaid));
  const closed=p.status==="finished"||p.status==="moved";
  return {mr,months:k-1,interestDue:r2(due),interestPaid,principalPaid,paid:r2(interestPaid+principalPaid),principalLeft,interestOwed,
    left:closed?0:r2(principalLeft+interestOwed),owedAtClose:r2(principalLeft+interestOwed),monthly:r2(principalLeft*mr),
    next:p.status==="paying"&&principalLeft>0?addMonths(p.start_date,k):null,pays,lastPaid:pays.length?pays[pays.length-1].paid_on:null};
}
async function openFile(f){ const {data,error}=await S.sb.storage.from("investor-files").createSignedUrl(f.path,600);
  if(error||!data) toast("Couldn’t open the file.","bad"); else window.open(data.signedUrl,"_blank"); }
const pastOf=email=>P.past.filter(p=>p.email===email);
const filesOf=(email,pred)=>P.files.filter(f=>f.email===email&&(!pred||pred(f)));
const guard=()=>{ if(S.preview){ toast("Preview only. Go back to their record to make changes."); return false; } return true; };

/* ---------- owner: the account card on an investor's record ---------- */
function accountCard(m){
  const past=pastOf(m.email), cur=P.investments.filter(i=>i.email===m.email&&OPEN_STAGES.concat(["paid_out"]).includes(i.stage));
  const pp=past.map(p=>[p,pastPos(p)]);
  const curPaid=P.payments.filter(x=>x.email===m.email&&x.investment_id).reduce((a,x)=>a+(+x.amount||0),0);
  const invested=pp.reduce((a,[p])=>a+(p.status==="moved"?0:+p.amount),0)+cur.reduce((a,i)=>a+(+i.funded||0),0);
  const paid=pp.reduce((a,[,x])=>a+x.paid,0)+cur.reduce((a,i)=>a+Math.max(+i.paid_to_date||0,0),0);
  const left=pp.reduce((a,[,x])=>a+x.left,0);
  const monthly=pp.reduce((a,[p,x])=>a+(p.status==="paying"?x.monthly:0),0);
  const rows=pp.map(([p,x])=>h("button",{type:"button",class:"acct-row",onclick:()=>pastSheet(m,p)},
    h("div",{class:"acct-main"},h("b",{text:p.program}),h("span",{class:"small muted",text:[BRANDS[p.brand]?BRANDS[p.brand].name:"",usd(p.amount)+" from "+fdate(p.start_date),rateText(p),p.visible?"":"Hidden from them"].filter(Boolean).join(" · ")})),
    h("div",{class:"acct-figs"},h("span",null,h("i",{text:"Paid"}),h("b",{text:usd(x.paid)})),h("span",null,h("i",{text:p.status==="moved"?"Moved over":"Left"}),h("b",{text:usd(p.status==="moved"?x.owedAtClose:x.left)}))),
    chip(PAST_STATUS[p.status][0],PAST_STATUS[p.status][1])));
  return h("div",{class:"card acct"},
    h("div",{class:"card-head"},h("h3",{text:"Their account"}),h("div",{style:"display:flex;gap:6px;flex-wrap:wrap"},
      h("button",{class:"btn bronze sm",onclick:()=>pastSheet(m)},icon("plus"),"Add a past investment"),
      h("button",{class:"btn ghost sm",onclick:()=>fileSheet(m)},"Upload a contract"),
      h("button",{class:"btn ghost sm",onclick:()=>{ S.preview=true; S.previewAs=m.email; go("portfolio"); }},"See what they see"))),
    h("div",{class:"figs figs4"},fig("Invested",usd(invested),"Earlier programs and the portal"),fig("Paid to them",usd(paid),"Interest and money back",true),
      fig("Still owed",usd(left),"Earlier programs"),fig("Monthly interest",usd(monthly),monthly?"On programs still paying":"Nothing paying now")),
    past.length?h("div",{class:"acct-list"},...rows):h("p",{class:"muted",style:"margin:0",text:"Money they invested before the portal goes here: the amount, the rate, what you’ve paid them and the contract. Then you can move what’s left into Quick Capital or a project."}),
    curPaid?null:null);
}

/* ---------- owner: add or edit a past program ---------- */
function pastSheet(m,p){
  if(p) return pastDetail(m,p);
  pastForm(m,null);
}
function pastForm(m,p){
  p=p||{}; const f={program:h("input",{id:"pp-program",value:p.program||"",placeholder:"Monthly interest program"}),
    brand:h("select",{id:"pp-brand"},h("option",{value:"xtrim",text:"Xtrim Cabinets"}),h("option",{value:"fatatelier",text:"FatAtelier"})),
    amount:h("input",{id:"pp-amount",inputmode:"decimal",value:p.amount?Math.round(p.amount).toLocaleString("en-US"):"",placeholder:"25,000"}),
    start:h("input",{id:"pp-start",type:"date",value:p.start_date||""}),
    rate:h("input",{id:"pp-rate",inputmode:"decimal",value:p.rate!=null?String(Math.round(p.rate*10000)/100):"",placeholder:"2"}),
    period:h("select",{id:"pp-period"},...PERIODS.map(x=>h("option",{value:x[0],text:x[2]}))),
    status:h("select",{id:"pp-status"},...["paying","paused","finished"].concat(p.status==="moved"?["moved"]:[]).map(k=>h("option",{value:k,text:PAST_STATUS[k][0]}))),
    stopped:h("input",{id:"pp-stopped",type:"date",value:p.stopped_on||""}),
    note:h("textarea",{id:"pp-note",rows:"2",value:p.investor_note||"",placeholder:"For example: Interest paused from November while we move you into Quick Capital."}),
    visible:h("input",{id:"pp-visible",type:"checkbox"})};
  f.brand.value=p.brand||"xtrim"; f.period.value=p.rate_period||"month";
  const perHint=h("span",{class:"hint",id:"pp-per-hint"});
  const showPer=()=>{ const r=num(f.rate.value)/100, n=periodMonths(f.period.value), a=num(f.amount.value);
    perHint.textContent=!r?"How long the rate covers":n===1?(a?"About "+usd(r2(a*r))+" each month":"Counted every month"):"Counted as "+(Math.round(r/n*1000000)/10000)+"% a month"+(a?" · about "+usd(r2(a*r/n))+" each month":""); };
  ["input","change"].forEach(ev=>{f.rate.addEventListener(ev,showPer);f.period.addEventListener(ev,showPer);f.amount.addEventListener(ev,showPer);}); showPer(); f.status.value=p.status||"paying"; f.visible.checked=p.visible!==false; f.note.value=p.investor_note||"";
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!guard()) return;
    const row={email:m.email,program:f.program.value.trim(),brand:f.brand.value,amount:num(f.amount.value),start_date:f.start.value,rate:num(f.rate.value)/100,rate_period:f.period.value,
      status:f.status.value,stopped_on:f.stopped.value||null,investor_note:f.note.value.trim()||null,visible:f.visible.checked,updated_at:new Date().toISOString()};
    if(!row.program){ err.textContent="Name the program, for example Monthly interest program."; return; }
    if(!row.amount){ err.textContent="Enter the amount they invested."; return; }
    if(!row.start_date){ err.textContent="Enter the date their money arrived."; return; }
    if(row.status==="paused"&&!row.stopped_on){ err.textContent="Enter the date interest stopped."; return; }
    save.disabled=true;
    const {data,error}=p.id?await S.sb.from("inv_past").update(row).eq("id",p.id):await S.sb.from("inv_past").insert(row).select();
    save.disabled=false; if(error){ toast(friendly(error),"bad"); return; }
    const nid=p.id||(data&&data[0]&&data[0].id);
    if(!p.id) await S.sb.from("inv_touches").insert({email:m.email,kind:"event",body:`Past investment added: ${row.program}, ${usd(row.amount)} from ${fdate(row.start_date)}`,by:me()});
    toast(p.id?"Saved":"Past investment added"); await pLoad(); closeSheet(); const fresh=P.past.find(x=>x.id===nid); if(fresh) pastDetail(m,fresh); else render(); }},p.id?"Save":"Add");
  const del=p.id?h("button",{class:"btn ghost",onclick:()=>openSheet("Delete this past investment?",h("p",{style:"margin:0",text:`This removes ${p.program} and its payment history from ${memberName(m.email)}’s record. Contracts stay under their files.`}),
    [h("button",{class:"btn ghost",onclick:()=>pastDetail(m,p)},"Keep it"),h("button",{class:"btn danger",onclick:async()=>{ if(!guard()) return; if(await ownerWrite(S.sb.from("inv_past").delete().eq("id",p.id),"Deleted")) closeSheet(); }},"Delete")])},"Delete"):null;
  openSheet(p.id?"Edit "+p.program:"Add a past investment for "+memberName(m.email),h("div",{class:"form"},
    field("Program",f.program,"What you called it with them"),field("Brand",f.brand),
    field("Amount they invested",f.amount),field("Date their money arrived",f.start,"Interest is counted monthly from this date"),
    field("Interest rate (%)",f.rate,"For example 2 for 2%"),h("label",{class:"field"},"Rate covers",f.period,perHint),
    field("Where it stands",f.status),field("Interest stopped on",f.stopped,"Leave empty if it is still paying"),
    field("Note they see",f.note,"Optional. Shown on their portfolio.",true),
    h("label",{class:"full chk"},f.visible,h("span",{text:"Show this on their portfolio"})),
    h("div",{class:"full"},err)),[del||h("button",{class:"btn ghost",onclick:()=>p.id?pastDetail(m,p):closeSheet()},"Cancel"),save].filter(Boolean));
}

/* ---------- owner: one past program, with payments, files and moving over ---------- */
function pastDetail(m,p){
  p=P.past.find(x=>x.id===p.id)||p; const x=pastPos(p), files=filesOf(m.email,f=>f.past_id===p.id);
  const moved=p.moved_to?P.investments.find(i=>i.id===p.moved_to):null;
  const body=h("div",{class:"pastd"},
    h("div",{class:"pastd-chips"},chip(PAST_STATUS[p.status][0],PAST_STATUS[p.status][1]),chip(rateText(p),""),p.visible?chip("They can see this","good"):chip("Hidden from them","")),
    h("div",{class:"facts4"},kv("Invested",usd(p.amount)),kv("Since",fdate(p.start_date)),kv("Interest earned",usd(x.interestDue)),kv(p.stopped_on?"Interest stopped":"Next payment",p.stopped_on?fdate(p.stopped_on):x.next?fdate(x.next)+" · "+usd(x.monthly):"—")),
    h("div",{class:"facts4"},kv("Interest paid",usd(x.interestPaid)),kv("Money back",usd(x.principalPaid)),kv("Interest still owed",usd(x.interestOwed)),kv(p.status==="moved"?"Moved over":"Left to pay",usd(p.status==="moved"?x.owedAtClose:x.left))),
    moved?h("p",{class:"small",style:"margin:0",text:`Moved to ${offById(moved.offering_id).name} (${STAGE[moved.stage]?STAGE[moved.stage][0]:moved.stage}, ${usd(moved.amount)}).`}):null,
    p.investor_note?h("p",{class:"small muted",style:"margin:0",text:"They see: "+p.investor_note}):null,
    h("div",{class:"pastd-h"},h("b",{text:"Payments"}),h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"},
      h("button",{class:"btn ghost sm",onclick:()=>paymentSheet(m,p)},icon("plus"),"Add a payment"),
      h("button",{class:"btn ghost sm",onclick:()=>monthlySheet(m,p)},"Add monthly payments"))),
    x.pays.length?h("div",{class:"tbl"},h("table",null,h("thead",null,h("tr",null,...["Date","Amount","For","Note",""].map(t=>h("th",{text:t})))),
      h("tbody",null,...[...x.pays].reverse().map(y=>h("tr",null,h("td",{text:fdate(y.paid_on)}),h("td",{text:usd(y.amount)}),h("td",{text:y.kind==="principal"?"Money back":"Interest"}),h("td",{class:"muted",text:y.note||""}),
        h("td",null,h("button",{class:"btn ghost sm","aria-label":"Remove payment",onclick:async()=>{ if(!guard()) return; if(await ownerWrite(S.sb.from("inv_payments").delete().eq("id",y.id),"Payment removed")) pastDetail(m,p); }},"Remove")))))))
      :h("p",{class:"muted small",style:"margin:0",text:"No payments recorded yet. Add each one, or add a run of monthly interest payments in one go."}),
    h("div",{class:"pastd-h"},h("b",{text:"Contract and files"}),h("button",{class:"btn ghost sm",onclick:()=>fileSheet(m,{past_id:p.id})},"Upload")),
    files.length?h("div",{class:"todo"},...files.map(fileRow)):h("p",{class:"muted small",style:"margin:0",text:"Upload the contract they signed for this program."}));
  openSheet(p.program+" · "+memberName(m.email),body,[
    h("button",{class:"btn ghost",onclick:()=>{ closeSheet(); pastForm(m,p); }},"Edit"),
    p.status!=="moved"&&p.status!=="finished"?h("button",{class:"btn bronze",onclick:()=>moveSheet(m,p)},"Move them over"):h("button",{class:"btn ghost",onclick:closeSheet},"Close")]);
}
function fileRow(f){
  return h("div",{class:"todo-row filerow"},chip(FILE_KIND[f.kind]||"File",f.kind==="contract"?"ink":""),
    h("button",{type:"button",class:"linkbtn todo-t",onclick:()=>openFile(f),text:f.title}),
    h("span",{class:"small muted",text:[f.signed_on?"Signed "+fdate(f.signed_on):"Added "+fdate(f.created_at),f.visible?"They can see it":"Only you"].join(" · ")}),
    h("button",{class:"btn ghost sm",onclick:async()=>{ if(!guard()) return; await ownerWrite(S.sb.from("inv_files").update({visible:!f.visible}).eq("id",f.id),f.visible?"Hidden from them":"They can see it now"); render(); }},f.visible?"Hide":"Show them"),
    h("button",{class:"btn ghost sm",onclick:async()=>{ if(!guard()) return; await S.sb.storage.from("investor-files").remove([f.path]); await ownerWrite(S.sb.from("inv_files").delete().eq("id",f.id),"File removed"); render(); }},"Remove"));
}
function paymentSheet(m,p,inv){
  const f={date:h("input",{id:"py-date",type:"date",value:today()}),amount:h("input",{id:"py-amount",inputmode:"decimal",value:p?String(pastPos(p).monthly||""):""}),
    kind:h("select",{id:"py-kind"},h("option",{value:"interest",text:"Interest"}),h("option",{value:"principal",text:"Money back (part of what they invested)"})),note:h("input",{id:"py-note",placeholder:"Optional, for example Zelle or check number"})};
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!guard()) return; const amt=num(f.amount.value); if(!amt||!f.date.value){ err.textContent="Enter the date and the amount."; return; }
    const ok=await ownerWrite(S.sb.from("inv_payments").insert({email:m.email,past_id:p?p.id:null,investment_id:inv?inv.id:null,paid_on:f.date.value,amount:amt,kind:f.kind.value,note:f.note.value.trim()||null}),"Payment added");
    if(ok&&inv) await ownerWrite(S.sb.from("inv_investments").update({paid_to_date:r2((+inv.paid_to_date||0)+amt)}).eq("id",inv.id));
    if(ok){ closeSheet(); if(p) pastDetail(m,p); } }},"Add payment");
  openSheet("Add a payment to "+memberName(m.email),h("div",{class:"form"},field("Date paid",f.date),field("Amount",f.amount),field("What it was",f.kind,null,true),field("Note",f.note,"They can see this note",true),h("div",{class:"full"},err)),
    [h("button",{class:"btn ghost",onclick:()=>p?pastDetail(m,p):closeSheet()},"Cancel"),save]);
}
/* Bring a payment history over in one go: the same interest paid every month between two dates. */
function monthlySheet(m,p){
  const x=pastPos(p);
  const f={from:h("input",{id:"pm-from",type:"date",value:addMonths(p.start_date,1)}),to:h("input",{id:"pm-to",type:"date",value:p.stopped_on||today()}),amount:h("input",{id:"pm-amount",inputmode:"decimal",value:String(r2(+p.amount*x.mr))})};
  const out=h("p",{class:"small",style:"margin:0"}), err=h("div",{class:"err"});
  const dates=()=>{ const d=[]; if(!f.from.value||!f.to.value) return d; for(let k=0;k<240;k++){ const t=addMonths(f.from.value,k); if(t>f.to.value) break; d.push(t); } return d; };
  const upd=()=>{ const d=dates(); out.textContent=d.length?`${d.length} payments of ${usd(num(f.amount.value))} = ${usd(d.length*num(f.amount.value))}, ${fdate(d[0])} to ${fdate(d[d.length-1])}`:"Pick the first and last payment dates."; };
  [f.from,f.to,f.amount].forEach(e=>e.addEventListener("input",upd)); upd();
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!guard()) return; const d=dates(), amt=num(f.amount.value); if(!d.length||!amt){ err.textContent="Check the dates and the amount."; return; }
    if(await ownerWrite(S.sb.from("inv_payments").insert(d.map(t=>({email:m.email,past_id:p.id,paid_on:t,amount:amt,kind:"interest",note:"Monthly interest"}))),d.length+" payments added")){ closeSheet(); pastDetail(m,p); } }},"Add them");
  openSheet("Monthly interest paid",h("div",{class:"form"},field("First payment",f.from),field("Last payment",f.to),field("Each month",f.amount,"Interest on "+usd(p.amount)+" at "+rateText(p),true),h("div",{class:"full"},out),h("div",{class:"full"},err)),
    [h("button",{class:"btn ghost",onclick:()=>pastDetail(m,p)},"Cancel"),save]);
}
/* Move what's left into a portal investment: a new investment record, plus access so they can see it. */
function moveSheet(m,p){
  const x=pastPos(p), offs=P.offerings.filter(o=>!["draft","coming_soon","closed"].includes(o.status));
  const f={off:h("select",{id:"mv-off"},...offs.map(o=>h("option",{value:o.id,text:o.name+(o.kind==="quick_capital"?" (Xtrim Cabinets)":"")}))),
    amount:h("input",{id:"mv-amount",inputmode:"decimal",value:Math.round(x.left).toLocaleString("en-US")}),
    stage:h("select",{id:"mv-stage"},h("option",{value:"docs_out",text:"New papers to sign first"}),h("option",{value:"active",text:"Already signed, starts now"})),
    date:h("input",{id:"mv-date",type:"date",value:today()})};
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!guard()) return; const o=offById(f.off.value), amt=num(f.amount.value), st=f.stage.value;
    if(!o||!amt){ err.textContent="Pick where it goes and the amount."; return; }
    const row={email:m.email,offering_id:o.id,stage:st,amount:amt,details:{from_past:p.id,from_program:p.program},suitability:{},paid_to_date:0};
    if(st==="active") Object.assign(row,{funded:amt,funded_at:f.date.value,terms:{kind:o.kind,rate:o.rate,term_months:o.term_months,pays:paysText(o),calc:qcSales(o)?calcCfg(o):undefined,frozen_at:today()}});
    save.disabled=true;
    const {data,error}=await S.sb.from("inv_investments").insert(row).select();
    if(error){ save.disabled=false; toast(friendly(error),"bad"); return; }
    const nid=data&&data[0]&&data[0].id;
    await S.sb.from("inv_past").update({status:"moved",moved_to:nid||null,stopped_on:p.stopped_on||f.date.value,updated_at:new Date().toISOString()}).eq("id",p.id);
    for(const sc of ["brand:"+brandOf(o),o.id]) if(!(P.access||[]).some(a=>a.email===m.email&&a.scope===sc)) await S.sb.from("inv_access").insert({email:m.email,scope:sc});
    await S.sb.from("inv_touches").insert({email:m.email,kind:"event",body:`Moved ${usd(amt)} from ${p.program} into ${o.name}`,by:me()});
    await pLoad(); await loadMembers(); closeSheet(); toast("Moved over. They’ll see it on their portfolio.");
    const ni=P.investments.find(i=>i.id===nid); if(ni&&st==="docs_out") investmentSheet(ni); }},"Move over");
  openSheet("Move "+memberName(m.email)+" over",h("div",{class:"form"},
    h("p",{class:"full",style:"margin:0",text:`Left on ${p.program}: ${usd(x.principalLeft)} of their money${x.interestOwed?` plus ${usd(x.interestOwed)} interest still owed`:""}. Choose how much carries into the new investment; the rest stays on record here.`}),
    field("Move it into",f.off),field("Amount",f.amount),field("Papers",f.stage),field("Start date",f.date,"Used when it starts now"),
    h("p",{class:"fine full",text:"The earlier program is marked Moved and stops counting interest on the start date. Their new investment follows the offer’s current terms, frozen when it starts."}),
    h("div",{class:"full"},err)),[h("button",{class:"btn ghost",onclick:()=>pastDetail(m,p)},"Cancel"),save]);
}
/* Upload a contract or other file into the investor's own private folder. */
function fileSheet(m,link){
  link=link||{}; const past=pastOf(m.email), inv=P.investments.filter(i=>i.email===m.email);
  const f={file:h("input",{id:"fs-file",type:"file",accept:".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx"}),title:h("input",{id:"fs-title",placeholder:"Signed loan agreement"}),
    kind:h("select",{id:"fs-kind"},...Object.entries(FILE_KIND).map(([k,v])=>h("option",{value:k,text:v}))),
    about:h("select",{id:"fs-about"},h("option",{value:"",text:"Their account in general"}),...past.map(p=>h("option",{value:"p:"+p.id,text:p.program+" (earlier)"})),...inv.map(i=>h("option",{value:"i:"+i.id,text:offById(i.offering_id).name}))),
    signed:h("input",{id:"fs-signed",type:"date"}),visible:h("input",{id:"fs-visible",type:"checkbox"})};
  f.visible.checked=true; f.about.value=link.past_id?"p:"+link.past_id:link.investment_id?"i:"+link.investment_id:"";
  f.file.addEventListener("change",()=>{ if(!f.title.value&&f.file.files[0]) f.title.value=f.file.files[0].name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," "); });
  const err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ if(!guard()) return; const file=f.file.files[0];
    if(!file){ err.textContent="Choose the file."; return; } if(file.size>25*1024*1024){ err.textContent="That file is over 25 MB."; return; }
    save.disabled=true; save.textContent="Uploading…";
    const path=m.email+"/contracts/"+Date.now()+"-"+file.name.replace(/[^A-Za-z0-9._-]+/g,"-");
    const {error}=await S.sb.storage.from("investor-files").upload(path,file,{contentType:file.type||"application/octet-stream"});
    if(error){ save.disabled=false; save.textContent="Upload"; err.textContent="The upload didn’t go through. Try again."; return; }
    const a=f.about.value;
    const ok=await ownerWrite(S.sb.from("inv_files").insert({email:m.email,title:f.title.value.trim()||file.name,kind:f.kind.value,path,signed_on:f.signed.value||null,visible:f.visible.checked,
      past_id:a.startsWith("p:")?a.slice(2):null,investment_id:a.startsWith("i:")?a.slice(2):null}),"Uploaded");
    save.disabled=false; save.textContent="Upload";
    if(ok){ closeSheet(); const p=a.startsWith("p:")&&P.past.find(x=>x.id===a.slice(2)); if(p) pastDetail(m,p); else render(); } }},"Upload");
  openSheet("Upload for "+memberName(m.email),h("div",{class:"form"},field("File",f.file,"PDF or photo, up to 25 MB",true),field("Title",f.title),field("Type",f.kind),
    field("It belongs to",f.about),field("Signed on",f.signed,"Optional"),h("label",{class:"full chk"},f.visible,h("span",{text:"They can see and download it"})),
    h("p",{class:"fine full",text:"Files are stored privately in this investor’s own folder. Only you, your staff and this investor can open them."}),h("div",{class:"full"},err)),
    [h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}

/* ---------- investor: earlier investments on their portfolio ---------- */
function pastCard(){
  const mine=P.past.filter(p=>p.email===viewEmail()&&p.visible!==false); if(!mine.length) return null;
  const files=P.files.filter(f=>f.email===viewEmail()&&f.visible!==false);
  return h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Your earlier investments"}),h("span",{class:"label",text:"Before the portal"})),
    h("div",{class:"pastlist"},...mine.map(p=>{ const x=pastPos(p), fs=files.filter(f=>f.past_id===p.id);
      const st=p.status==="moved"&&p.moved_to?"Moved to "+offById((P.investments.find(i=>i.id===p.moved_to)||{}).offering_id).name:PAST_STATUS[p.status][0];
      return h("details",{class:"pastitem"},h("summary",null,
          h("div",{class:"acct-main"},h("b",{text:p.program}),h("span",{class:"small muted",text:usd(p.amount)+" from "+fdate(p.start_date)+" · "+rateText(p)})),
          h("div",{class:"acct-figs"},h("span",null,h("i",{text:"Paid to you"}),h("b",{text:usd(x.paid)})),h("span",null,h("i",{text:p.status==="moved"?"Carried over":"Still owed to you"}),h("b",{text:usd(p.status==="moved"?x.owedAtClose:x.left)}))),
          chip(st,PAST_STATUS[p.status][1])),
        h("div",{class:"pastd"},
          h("div",{class:"facts4"},kv("Interest earned",usd(x.interestDue)),kv("Interest paid",usd(x.interestPaid)),kv("Money back",usd(x.principalPaid)),kv(p.stopped_on?"Interest stopped":"Next payment",p.stopped_on?fdate(p.stopped_on):x.next?fdate(x.next):"—")),
          p.investor_note?h("p",{class:"small",style:"margin:0",text:p.investor_note}):null,
          x.pays.length?h("div",{class:"tbl"},h("table",null,h("thead",null,h("tr",null,...["Date","Amount","For"].map(t=>h("th",{text:t})))),
            h("tbody",null,...[...x.pays].reverse().map(y=>h("tr",null,h("td",{text:fdate(y.paid_on)}),h("td",{text:usd(y.amount)}),h("td",{text:y.kind==="principal"?"Money back":"Interest"})))))):h("p",{class:"small muted",style:"margin:0",text:"No payments recorded yet."}),
          fs.length?h("div",{class:"todo"},...fs.map(f=>h("button",{class:"todo-row",onclick:()=>openFile(f)},chip(FILE_KIND[f.kind]||"File",""),h("span",{class:"todo-t",text:f.title}),icon("ext")))):null)); })),
    h("p",{class:"fine",text:"Figures are from our records. If anything looks different from yours, send us a message and we’ll check it together."}));
}
function myFilesCard(){
  const fs=P.files.filter(f=>f.email===viewEmail()&&f.visible!==false&&!f.past_id); if(!fs.length) return null;
  return h("div",{class:"card"},h("h3",{text:"Your contracts and files"}),h("div",{class:"todo"},...fs.map(f=>h("button",{class:"todo-row",onclick:()=>openFile(f)},chip(FILE_KIND[f.kind]||"File",""),h("span",{class:"todo-t",text:f.title+(f.investment_id?" · "+offById((P.investments.find(i=>i.id===f.investment_id)||{}).offering_id).name:"")}),icon("ext")))));
}

/* ================= OWNER: OFFERINGS ================= */
function vOfferings(){
  if(!P.loaded) return noDb();
  const add=h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:"Add a FatAtelier project"}),chip("Starts as Coming soon","")),
    h("p",{class:"muted",style:"margin:0",text:"Each project is its own record, so several can run at once and an investor can join more than one. A new project shows to investors only after you switch it on for them."}),
    h("button",{class:"btn bronze sm",style:"align-self:flex-start",onclick:newProject},"Add a project"));
  return [add,...P.offerings.map(o=>h("div",{class:"card"},h("div",{class:"card-head"},h("h3",{text:o.name}),h("span",{style:"display:flex;gap:6px;flex-wrap:wrap"},statusChip(o),o.attorney_reviewed?chip("Attorney reviewed","good"):chip("Not attorney reviewed","warn"))),
      h("div",{class:"facts4"},kv("Raise",o.raise?usd(o.raise):"Ongoing"),kv("Minimum",usd(o.minimum)),kv("Rate",ratePct(o.rate)+" a year"),kv("Term",o.term_months+" months")),
      h("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},h("button",{class:"btn bronze sm",onclick:()=>offeringSheet(o)},"Edit"),h("button",{class:"btn ghost sm",onclick:()=>{S.preview=true;P.opp=o.id;go("opp");toast("Showing what your investor sees.");}},"Preview as investor")))),
    h("p",{class:"fine",text:"Terms are frozen into each investment when you confirm its funding, so a later edit never changes a signed deal. The Why FatAtelier reasons show to investors only once Attorney reviewed is on."})];
}
function newProject(){
  const n=h("input",{id:"np-name",placeholder:"Project name"}), p=h("input",{id:"np-pitch",placeholder:"Optional: one short line"}), err=h("div",{class:"err"});
  const save=h("button",{class:"btn bronze",onclick:async()=>{ const name=n.value.trim(); if(!name){ err.textContent="Give the project a name."; return; }
    let id=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"project"; if(P.offerings.some(o=>o.id===id)) id+="-"+Date.now().toString(36).slice(-4);
    if(await ownerWrite(S.sb.from("inv_offerings").insert({id,name,brand:"fatatelier",kind:"property",company:"FatAtelier",pitch:p.value.trim(),status:"coming_soon",minimum:25000,rate:0.12,term_months:12,pays:"",sort:(P.offerings.length+1)*10,details:{}}),"Project added as Coming soon")) closeSheet(); }},"Add");
  openSheet("Add a FatAtelier project",h("div",{class:"form"},field("Name",n,null,true),field("Short line",p,"Leave empty until you have real details",true),err),[h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}
function offeringSheet(o){
  const d=det(o);
  const f={name:h("input",{value:o.name}),status:h("select",null,...["draft","coming_soon","open","closing","full","closed"].map(s=>h("option",{value:s,text:({coming_soon:"Coming soon"})[s]||s[0].toUpperCase()+s.slice(1)}))),pitch:h("textarea",{rows:"2"}),
    raise:h("input",{inputmode:"numeric",value:o.raise?Math.round(o.raise).toLocaleString("en-US"):""}),minimum:h("input",{inputmode:"numeric",value:Math.round(o.minimum).toLocaleString("en-US")}),
    rate:h("input",{inputmode:"decimal",value:String(Math.round(o.rate*10000)/100)}),term:h("input",{inputmode:"numeric",value:String(o.term_months)}),pays:h("input",{value:o.pays||""}),
    show:h("input",{type:"checkbox"}),att:h("input",{type:"checkbox"}),phase:h("select",null,...PHASE_RAIL.map((p,k)=>h("option",{value:String(k),text:p}))),
    next:h("input",{value:d.next||""}),sline:h("input",{value:d.status_line||"",placeholder:"e.g. Permits in progress · Construction starts mid-February 2027"}),alloc:h("input",{inputmode:"numeric",value:d.allocation_left?(+d.allocation_left).toLocaleString("en-US"):"",placeholder:"Leave empty to hide"}),nextd:h("input",{type:"date",value:d.next_date||""}),options:h("input",{value:(d.options||[]).join("; "),placeholder:"e.g. 12% loan; 8% pref plus 30% of profit"}),
    risks:h("textarea",{rows:"5"}),why:h("textarea",{rows:"5"}),formd:h("input",{type:"checkbox"})};
  const cc=Object.assign(TERMS.calcDefaults(o.kind),d.calc||{}); const pc=x=>String(Math.round(x*100000)/1000), dol=x=>Math.round(x).toLocaleString("en-US");
  const k={min_amt:h("input",{inputmode:"numeric",value:dol(cc.min_amt)}),max_amt:h("input",{inputmode:"numeric",value:dol(cc.max_amt)}),step:h("input",{inputmode:"numeric",value:dol(cc.step)}),default_amt:h("input",{inputmode:"numeric",value:dol(cc.default_amt)})};
  if(o.kind==="quick_capital") Object.assign(k,{sales:h("input",{type:"checkbox"}),min_pct:h("input",{inputmode:"decimal",value:pc(cc.min_pct)}),share_pct:h("input",{inputmode:"decimal",value:pc(cc.share_pct)}),cap_pct:h("input",{inputmode:"decimal",value:pc(cc.cap_pct)}),
    delay:h("input",{inputmode:"numeric",value:String(cc.first_payment_delay_days)}),sales_avg:h("input",{inputmode:"numeric",value:dol(cc.sales_avg)}),sales_slow:h("input",{inputmode:"numeric",value:dol(cc.sales_slow)}),sales_strong:h("input",{inputmode:"numeric",value:dol(cc.sales_strong)})});
  if(k.sales) k.sales.checked=cc.model==="sales_share";
  const readCalc=()=>{ const r={min_amt:num(k.min_amt.value)||cc.min_amt,max_amt:num(k.max_amt.value)||cc.max_amt,step:num(k.step.value)||cc.step,default_amt:num(k.default_amt.value)||cc.default_amt};
    if(k.sales) Object.assign(r,{model:k.sales.checked?"sales_share":"fixed",min_pct:(parseFloat(k.min_pct.value)||0)/100,share_pct:(parseFloat(k.share_pct.value)||0)/100,cap_pct:(parseFloat(k.cap_pct.value)||0)/100,
      first_payment_delay_days:Math.max(0,parseInt(k.delay.value,10)||0),sales_avg:num(k.sales_avg.value),sales_slow:num(k.sales_slow.value),sales_strong:num(k.sales_strong.value)}); return r; };
  f.status.value=o.status; f.pitch.value=o.pitch||""; f.show.checked=o.show_commitments; f.att.checked=o.attorney_reviewed; f.phase.value=String(d.phase||0);
  f.risks.value=(d.risks||[]).join("\n"); f.why.value=(d.why||[]).join("\n"); f.formd.checked=!!d.form_d_filed;
  const chk=(c,t)=>h("label",{class:"chk full"},c,h("span",{text:t}));
  const save=h("button",{class:"btn bronze",onclick:async()=>{ const nd=Object.assign({},d,{phase:+f.phase.value,next:f.next.value.trim(),next_date:f.nextd.value,status_line:f.sline.value.trim(),allocation_left:num(f.alloc.value)||0,options:f.options.value.split(";").map(x=>x.trim()).filter(Boolean),
      risks:f.risks.value.split("\n").map(x=>x.trim()).filter(Boolean),why:f.why.value.split("\n").map(x=>x.trim()).filter(Boolean),form_d_filed:f.formd.checked||undefined,calc:readCalc()});
    if(await ownerWrite(S.sb.from("inv_offerings").update({name:f.name.value.trim()||o.name,status:f.status.value,pitch:f.pitch.value.trim(),raise:num(f.raise.value)||null,minimum:num(f.minimum.value)||o.minimum,
      rate:(parseFloat(f.rate.value)||12)/100,term_months:parseInt(f.term.value)||o.term_months,pays:f.pays.value.trim(),show_commitments:f.show.checked,attorney_reviewed:f.att.checked,details:nd,updated_at:new Date().toISOString()}).eq("id",o.id),"Offering saved")) closeSheet(); }},"Save");
  openSheet("Edit "+o.name,h("div",{class:"form"},field("Name",f.name),field("Status",f.status,"Draft hides it; Coming soon shows a placeholder"),field("One-line pitch",f.pitch,null,true),
    field("Raise ($)",f.raise,"Leave empty for ongoing"),field("Minimum ($)",f.minimum),field("Rate, % a year",f.rate,o.kind==="quick_capital"?"12 means $100 a month per $10,000":"Simple interest"),field("Term, months",f.term),
    field("How it pays",f.pays,null,true),field("Terms options investors can choose",f.options,"Separate with semicolons; leave empty for one set of terms",true),
    o.kind==="property"?field("Current phase",f.phase):null,o.kind==="property"?field("Status line investors see",f.sline):null,o.kind==="property"?field("Next finish point",f.next):null,o.kind==="property"?field("Allocation left ($)",f.alloc,"When set, investors see “Limited allocation · $X left” by the Invest button"):null,o.kind==="property"?field("Its date",f.nextd):null,
    field("Risks, one per line",f.risks,null,true),field("Why FatAtelier, one per line",f.why,null,true),
    h("h3",{class:"full",style:"margin:8px 0 0",text:"Calculator"}),
    field("Slider from ($)",k.min_amt,"Never below the minimum above"),field("Slider to ($)",k.max_amt),field("Step ($)",k.step),field("Starts at ($)",k.default_amt),
    k.sales?chk(k.sales,"Pay back as you go: capital in equal parts plus interest on what’s owed"):null,
    k.sales?field("First payment, days after the deposit",k.delay,"60 means five payments over 6 months"):null,
    k.sales?field("Minimum interest, % a month on what’s owed",k.min_pct,"0.75 means $75 a month per $10,000 owed"):null,
    k.sales?field("Sales share, % of the month’s sales per $10,000",k.share_pct,"0.05 adds 0.75% a month at $150,000 of sales (reaching the 1.5% top rate); 0.025 adds 0.375%"):null,
    k.sales?field("Top interest rate, % a month",k.cap_pct,"1.5 means at most $150 a month per $10,000 owed"):null,
    k.sales?field("Average monthly sales ($)",k.sales_avg,"Last 12 months"):null,k.sales?field("Slow month ($)",k.sales_slow):null,k.sales?field("Strong month ($)",k.sales_strong):null,
    chk(f.show,"Show the commitments bar to investors"),chk(f.att,"Attorney reviewed: show Why FatAtelier to investors"),chk(f.formd,"Form D filed for this offering")),
    [h("button",{class:"btn ghost",onclick:closeSheet},"Cancel"),save]);
}

/* ================= HOW IT WORKS (still frames) ================= */
/* ---- How it works: a photographic story (FatAtelier's own renders and shop photos). No return figures. ---- */
const CLD=(id,w)=>`https://res.cloudinary.com/veez5nrw/image/upload/f_auto,q_auto,w_${w||1600}/${id}`;
/* Xtrim Cabinets logo, the company’s own file (dark ink on transparent); white for dark grounds */
const XLOGO=(hgt,white,stacked)=>`https://res.cloudinary.com/veez5nrw/image/upload/f_auto,q_auto,h_${hgt*2}${white?",e_colorize:100,co_white":""}/brand/xtrim-logo-dark-${stacked?"stacked":"horizontal"}.png`;
const xLogoImg=(hgt,white,cls)=>h("img",{class:"xlogo "+(cls||""),src:XLOGO(hgt,white),alt:"Xtrim Cabinets",height:hgt,style:`height:${hgt}px;width:auto`,decoding:"async"});
const IMG=(n,w)=>n.startsWith("cld:")?CLD(n.slice(4),w):"img/"+n+".jpg";
const HIW_SCENES=[
  {img:"cld:xtrim/01_hero",kicker:"Xtrim Cabinets",t:"Two companies, one Newark team",p:"Xtrim Cabinets makes kitchens, vanities and closets in our own shop."},
  {img:"front",kicker:"FatAtelier",t:"Architecture, fabrication and building",p:"Our property projects, from the first drawing to the keys."},
  {img:"cld:closet-render-view4-final",kicker:"The shop",t:"Made at 115 Hanford St, Newark",p:"Our own 10,000 sq ft shop. You’re welcome to visit before you invest."},
  {split:["cld:xtrim/02_island","aerial"],labels:["Quick Capital","Property projects"],kicker:"You choose",t:"Two ways in",p:"Working capital for the jobs in our shop, or our property projects. Or both."},
  {img:"cld:shaker-china-cabinet-render-v2",kicker:"We talk, we sign",t:"A call, then the attorney’s papers",p:"We answer every question first. Papers are drawn up by our attorney, and your money goes to the right account."},
  {img:"aerial",kicker:"You get paid",t:"Follow every phase and every dollar",p:"Your private portal shows every payment, statement and build stage as it happens.",ui:true},
  {img:"cld:xtrim/06_evening",kicker:"Bring someone",t:"Know someone who should be here?",p:"Introduce them from your portal, and we send the invitation."}];
function hxTrack(){ const phases=["Permits","Foundation","Frame","Rough-in","Finish","Sale"];
  return h("div",{class:"hx-ui"},h("span",{class:"hx-ui-k",text:"Your project · build progress"}),
    h("div",{class:"hx-ui-rail"},...phases.map((x,i)=>h("i",{style:`--i:${i}`}))),
    h("div",{class:"hx-ui-lab"},...phases.map(x=>h("span",{text:x}))),
    h("div",{class:"hx-ui-rows"},...[["Draw 3 · framing lumber","Approved"],["Receipt · windows deposit","Posted"],["Draw 4 · rough-in","In review"]].map(([a,b],i)=>h("div",{style:`--i:${i}`},h("span",{text:a}),h("b",{text:b})))));
}
function hiwPlayer(opts){
  const o=opts||{}, SLIDE=o.slide||6500, scenes=HIW_SCENES; let k=0, timer=0, paused=false;
  const stage=h("div",{class:"hx-stage"}), cap=h("div",{class:"hx-cap"}), dots=h("div",{class:"hx-dots"});
  const box=h("div",{class:"hx"+(o.inline?" inline":"")},stage,cap,dots);
  const frame=sc=>{ const f=h("div",{class:"hx-frame"+(sc.split?" split":"")});
    if(sc.split) sc.split.forEach((n,i)=>f.append(h("figure",null,h("img",{src:IMG(n),alt:sc.labels[i],decoding:"async"}),h("figcaption",{text:sc.labels[i]}))));
    else f.append(h("img",{src:IMG(sc.img),alt:sc.t,class:sc.fit==="contain"?"contain":"",decoding:"async"}));
    if(sc.ui) f.append(hxTrack()); return f; };
  const tick=()=>{ clearTimeout(timer); if(paused) return; const last=k>=scenes.length-1; if(last&&!o.loop) return; timer=setTimeout(()=>{ if(!box.isConnected) return; k=last?0:k+1; show(); },SLIDE); };
  const show=()=>{ const sc=scenes[k], f=frame(sc); stage.append(f); requestAnimationFrame(()=>requestAnimationFrame(()=>f.classList.add("on")));
    [...stage.children].slice(0,-1).forEach(x=>{ x.classList.remove("on"); x.classList.add("off"); setTimeout(()=>x.remove(),1100); });
    cap.replaceChildren(h("span",{class:"hx-k",text:`${String(k+1).padStart(2,"0")} / ${String(scenes.length).padStart(2,"0")} · ${sc.kicker}`}),h("h3",{text:sc.t}),h("p",{text:sc.p}));
    dots.replaceChildren(...scenes.map((_,j)=>h("button",{type:"button",class:j<k?"past":j===k?"on":"","aria-label":`Scene ${j+1}: ${scenes[j].t}`,style:`--t:${SLIDE}ms`,onclick:()=>{k=j;show();}},h("i"))));
    box.classList.toggle("paused",paused); if(o.onScene) o.onScene(k,scenes.length); tick(); };
  box.addEventListener("mouseenter",()=>{paused=true;box.classList.add("paused");clearTimeout(timer);});
  box.addEventListener("mouseleave",()=>{paused=false;box.classList.remove("paused");tick();});
  return {el:box,show,next:()=>{ if(k<scenes.length-1){k++;show();} },replay:()=>{k=0;show();},stop:()=>clearTimeout(timer),get k(){return k;},n:scenes.length};
}
window.hiwPlayer=hiwPlayer;
function howItWorks(){
  const done=()=>{ pl.stop(); closeSheet(); try{localStorage.setItem("fa-hiw","1");}catch(_){} };
  const nextB=h("button",{class:"btn bronze",onclick:()=>{ if(pl.k<pl.n-1) pl.next(); else done(); }},"Next");
  const replayB=h("button",{class:"btn ghost",hidden:true,onclick:()=>pl.replay()},"Replay");
  const pl=hiwPlayer({onScene:(k,n)=>{ nextB.textContent=k===n-1?"Enter your portal":"Next"; replayB.hidden=k!==n-1; }});
  pl.show();
  openSheet("How it works",pl.el,[h("button",{class:"btn ghost",onclick:done},"Skip"),replayB,nextB]);
}


/* ---- signed-out app: Home (sign in), Invest, Why us, How it works. Speaks as the business.
   No rates, minimums or amounts (Rule 506(b): no public offer). Works as an app: fixed bars, screens swap in place. ---- */
const FA_LOGO="https://res.cloudinary.com/veez5nrw/image/upload/f_auto,q_auto,h_120/brand/fatatelier-logo";
/* the real FatAtelier logo once it is in Cloudinary as brand/fatatelier-logo; until then, the name set cleanly */
const faWord=(dark)=>{ const w=h("span",{class:"fa-word"+(dark?" on-dark":"")}); const im=h("img",{src:FA_LOGO,alt:"FatAtelier"});
  im.onload=()=>w.classList.add("has-img"); im.onerror=()=>im.remove(); w.append(im,h("b",{text:"FatAtelier"})); return w; };
const faLogo=()=>h("span",{class:"lx-logo"},faWord(),h("i",null,xLogoImg(22)));
const lxW=()=>Math.min(2400,Math.ceil((window.innerWidth||1400)*(window.devicePixelRatio||1)/400)*400);
const LX_REEL=[
  {ch:0,img:"cld:xtrim/01_hero"},{ch:0,img:"cld:xtrim/02_island"},{ch:0,img:"cld:xtrim/06_evening"},{ch:0,img:"cld:xtrim/04_drawer"},
  {ch:1,img:"cld:shaker-china-cabinet-render-v2"},{ch:1,img:"cld:closet-render-view4-final"},{ch:1,img:"cld:fatatelier/pantry_wall2_render_v1"},{ch:1,img:"cld:vanity_render_v1"},
  {ch:2,img:"front"},{ch:2,img:"aerial"}];
const LX_CH=[
  {k:"Xtrim Cabinets",t:"Kitchens, vanities and closets, made in our own shop.",p:"Our cabinet brand. Designed, cut and assembled in Newark."},
  {k:"Our Newark shop",t:"Made by our own hands, at 115 Hanford St.",p:"10,000 sq ft where our millwork, cabinetry, stairs and wall panels are made, at cost. You’re welcome to visit."},
  {k:"FatAtelier",t:"Architecture, fabrication and building.",p:"Homes and buildings designed, made and built by us, from the first drawing to the keys."}];
const LX_STEPS=[
  {n:"01",t:"We talk",p:"A call to answer your questions. Nothing is owed until you sign.",img:"cld:shaker-china-cabinet-render-v2"},
  {n:"02",t:"You choose",p:"Quick Capital, our property projects, or both.",img:"cld:xtrim/02_island"},
  {n:"03",t:"We sign",p:"Papers drawn up by our attorney. Your money goes to the right account.",img:"cld:xtrim/03_macro"},
  {n:"04",t:"You get paid",p:"And you follow it all in your private portal.",img:"front",ui:true}];
const LX_ICON={
  home:'<path d="M4 11.5 12 5l8 6.5V20h-5v-5h-6v5H4z"/>',
  invest:'<path d="M4 18h16M6 18v-5M10 18V9M14 18v-7M18 18V6"/>',
  why:'<path d="M12 3.5 14.6 9l5.9.6-4.4 4 1.3 5.9L12 16.6l-5.4 2.9 1.3-5.9-4.4-4L9.4 9z"/>',
  how:'<path d="M5 6h14M5 12h14M5 18h9"/><circle cx="19" cy="18" r="1.6"/>',
  signin:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>'};
const lxIcon=k=>{ const s=document.createElementNS("http://www.w3.org/2000/svg","svg"); s.setAttribute("viewBox","0 0 24 24"); s.setAttribute("aria-hidden","true"); s.innerHTML=LX_ICON[k]; return s; };
let lxTab="home";
/* ================= Intro film (public home): built in code, no video file =================
   Real photos with slow motion, captions, the device's own voice for the voiceover, and a soft
   chord pad generated in the browser (nothing licensed). No figures, rates or names: public page. */
/* Intro film on the public home page. Off at Francis’s request (Dec 21); set to true to bring it back. */
const FILM_ON=false;
const FILM=[
  {img:"cld:xtrim/01_hero",pos:"55% 50%",cap:"Kitchens, vanities and closets",vo:"This is Xtrim Cabinets. Kitchens, vanities and closets, made by our own hands."},
  {img:"cld:closet-render-view4-final",pos:"50% 50%",cap:"Made in our own Newark shop",vo:"Every piece is built in our own ten-thousand-square-foot shop, on Hanford Street in Newark."},
  {img:"elevations",pos:"14% 22%",zoom:2.1,paper:true,cap:"From the first drawing",vo:"FatAtelier takes a project from the first drawing,"},
  {img:"front",pos:"50% 45%",cap:"…to the keys",vo:"to the keys. One team designs it, makes it, and builds it."},
  {split:["cld:xtrim/02_island","aerial"],labels:["Xtrim Cabinets","FatAtelier projects"],cap:"Two ways to invest",vo:"There are two ways to invest with us: working capital for the jobs in our shop, or our property projects."},
  {img:"cld:xtrim/06_evening",pos:"50% 50%",cap:"Build with us. Get paid as we deliver.",vo:"Build with us. Get paid as we deliver."},
  {end:true,cap:"If you’ve been invited, sign in.",vo:"Investing with us is by invitation only. If you’ve been invited, sign in."}];
const filmDur=s=>Math.max(4.6,s.vo.split(/\s+/).length/2.55+1.1);
function lxFilm(panel,W){
  const reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone=W<700, iw=phone?900:1400;
  const durs=FILM.map(filmDur), total=durs.reduce((a,b)=>a+b,0), starts=durs.map((_,k)=>durs.slice(0,k).reduce((a,b)=>a+b,0));
  const stage=h("div",{class:"fm-stage"});
  const layers=FILM.map((s,k)=>{ let el;
    if(s.end) el=h("div",{class:"fm-l fm-end"},h("b",null,faWord(true)),h("div",{class:"fm-x"},xLogoImg(40,true)),h("i",{text:"By invitation only"}));
    else if(s.split) el=h("div",{class:"fm-l fm-split"},...s.split.map((n,j)=>h("div",{class:"fm-half"},h("img",{"data-src":IMG(n,Math.round(iw/2)),alt:"",decoding:"async"}),h("span",{text:s.labels[j]}))));
    else el=h("div",{class:"fm-l"+(s.paper?" paper":"")},h("img",{"data-src":IMG(s.img,iw),alt:"",decoding:"async",style:`object-position:${s.pos};--z:${s.zoom||1.06}`}));
    stage.append(el); return el; });
  const cap=h("p",{class:"fm-cap","aria-live":"polite"});
  const bar=h("div",{class:"fm-bar"},...FILM.map(()=>h("i",null,h("b"))));
  const soundBtn=h("button",{type:"button",class:"fm-btn fm-sound","aria-pressed":"false"},h("span",{class:"fm-ico",text:"🔈"}),h("span",{class:"fm-t",text:"Tap for sound"}));
  const replayBtn=h("button",{type:"button",class:"fm-btn",text:"Replay"}), skipBtn=h("button",{type:"button",class:"fm-btn",text:"Skip"});
  const ui=h("div",{class:"fm-ui"},bar,h("div",{class:"fm-bot"},cap,h("div",{class:"fm-ctrl"},soundBtn,replayBtn,skipBtn)));
  const film=h("div",{class:"fm",role:"region","aria-label":"Intro film, about 40 seconds"},stage,ui);
  panel.append(film); panel.classList.add("filming");
  const load=k=>{ const l=layers[k]; if(!l) return; l.querySelectorAll("img[data-src]").forEach(i=>{ i.src=i.dataset.src; i.removeAttribute("data-src"); }); };
  load(0); load(1);
  let t0=performance.now(), cur=-1, raf=0, done=false, sound=false, paused=false, pauseAt=0;
  /* sound: voice + pad */
  let ac=null, pad=null;
  const voice=()=>{ const vs=(window.speechSynthesis&&speechSynthesis.getVoices())||[]; const en=vs.filter(v=>/^en(-|_)/i.test(v.lang));
    return en.find(v=>/natural|neural|aria|jenny|guy|samantha|daniel|google us english/i.test(v.name))||en.find(v=>/en-US/i.test(v.lang))||en[0]||null; };
  const say=k=>{ if(!sound||!window.speechSynthesis) return; speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(FILM[k].vo); const v=voice(); if(v) u.voice=v; u.rate=0.98; u.pitch=1; u.volume=1; speechSynthesis.speak(u); };
  function padStart(){ try{ ac=ac||new (window.AudioContext||window.webkitAudioContext)(); if(ac.state==="suspended") ac.resume(); }catch(_){ return; }
    const out=ac.createGain(); out.gain.value=0; out.gain.linearRampToValueAtTime(0.055,ac.currentTime+2.5);
    const lp=ac.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=1100; lp.connect(out); out.connect(ac.destination);
    const chords=[[261.63,329.63,392,493.88],[220,261.63,329.63,392],[174.61,220,261.63,329.63],[196,246.94,293.66,392]];
    const oscs=[]; let ci=0;
    const play=()=>{ const t=ac.currentTime; chords[ci%4].forEach((f,j)=>{ ["sine","triangle"].forEach((type,q)=>{ const o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.value=f*(q?0.5:1); o.detune.value=(j-1.5)*4;
          g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(q?0.10:0.16,t+1.6); g.gain.linearRampToValueAtTime(0,t+6.4); o.connect(g); g.connect(lp); o.start(t); o.stop(t+6.6); oscs.push(o); }); }); ci++; };
    play(); const iv=setInterval(play,5600);
    pad={stop(){ clearInterval(iv); try{ out.gain.cancelScheduledValues(ac.currentTime); out.gain.setValueAtTime(out.gain.value,ac.currentTime); out.gain.linearRampToValueAtTime(0,ac.currentTime+0.8); }catch(_){} }}; }
  function padStop(){ if(pad){ pad.stop(); pad=null; } }
  function setSound(on){ sound=on; soundBtn.setAttribute("aria-pressed",String(on)); soundBtn.querySelector(".fm-t").textContent=on?"Sound on":"Tap for sound"; soundBtn.querySelector(".fm-ico").textContent=on?"🔊":"🔈";
    if(on){ if(done) restart(); padStart(); if(cur>=0) say(cur); } else { padStop(); if(window.speechSynthesis) speechSynthesis.cancel(); } }
  function show(k){ cur=k; layers.forEach((l,j)=>l.classList.toggle("on",j===k)); load(k+1); cap.textContent=FILM[k].cap;
    bar.querySelectorAll("i").forEach((x,j)=>x.classList.toggle("done",j<k)); say(k); }
  function frameF(now){ if(paused||done) return; const t=(now-t0)/1000;
    if(t>=total){ finish(); return; }
    let k=0; while(k<FILM.length-1&&t>=starts[k+1]) k++; if(k!==cur) show(k);
    const p=Math.min(1,(t-starts[k])/durs[k]); const b=bar.querySelectorAll("i b")[k]; if(b) b.style.transform=`scaleX(${p})`;
    if(!reduce) layers[k].style.setProperty("--p",p.toFixed(4));
    raf=requestAnimationFrame(frameF); }
  function finish(){ done=true; cancelAnimationFrame(raf); film.classList.add("ended"); padStop(); if(window.speechSynthesis) setTimeout(()=>{ if(done) speechSynthesis.cancel(); },4000);
    bar.querySelectorAll("i").forEach(x=>x.classList.add("done")); cap.textContent=""; replayBtn.textContent="Replay the film"; }
  function restart(){ done=false; film.classList.remove("ended"); replayBtn.textContent="Replay"; cur=-1; t0=performance.now(); bar.querySelectorAll("i b").forEach(b=>b.style.transform="scaleX(0)"); bar.querySelectorAll("i").forEach(x=>x.classList.remove("done")); cancelAnimationFrame(raf); raf=requestAnimationFrame(frameF); if(sound) padStart(); }
  soundBtn.onclick=()=>setSound(!sound);
  replayBtn.onclick=()=>{ restart(); };
  skipBtn.onclick=()=>{ finish(); if(window.speechSynthesis) speechSynthesis.cancel(); };
  const vis=()=>{ const hidden=document.visibilityState!=="visible"||!panel.isConnected||!panel.offsetParent;
    if(hidden&&!paused&&!done){ paused=true; pauseAt=performance.now(); cancelAnimationFrame(raf); if(window.speechSynthesis) speechSynthesis.cancel(); padStop(); }
    else if(!hidden&&paused){ paused=false; t0+=performance.now()-pauseAt; if(sound) padStart(); raf=requestAnimationFrame(frameF); } };
  document.addEventListener("visibilitychange",vis); const iv=setInterval(()=>{ if(!panel.isConnected){ clearInterval(iv); padStop(); if(window.speechSynthesis) speechSynthesis.cancel(); return; } vis(); },500);
  if(window.speechSynthesis) speechSynthesis.getVoices();
  raf=requestAnimationFrame(frameF);
  return {total,restart,finish,setSound};
}
window.portalGate=function(g,art,box){
  g.classList.add("landing"); document.body.classList.add("lx-on");
  const W=lxW(), src=n=>IMG(n,W), half=n=>IMG(n,Math.min(1600,Math.ceil(W/2/200)*200+200));
  const reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  // the public page carries no phone number or personal address: help points to an email instead
  box.querySelectorAll(".gatehelp").forEach(x=>x.replaceChildren("Need access or help signing in? ",h("a",{href:"mailto:francisfatade@fatatelier.com?subject=Investor%20sign-in%20help",text:"Email us"}),"."));
  const btn=(cls,label,fn)=>h("button",{type:"button",class:"lx-btn "+cls,onclick:fn},label);
  const note=()=>h("p",{class:"lx-legal",text:"Private offerings under SEC Rule 506(b), made only to people we know personally. Nothing here is an offer to sell or a solicitation of an offer to buy securities. Terms are shared only inside the portal."});

  /* Home: the promise and sign in, on one screen */
  const homePhoto=h("div",{class:"lx-home-photo"},h("img",{src:half("front"),alt:"A FatAtelier building in Newark",fetchpriority:"high",decoding:"async"}),h("span",{class:"lx-tag",text:"FatAtelier · Newark"}));
  if(FILM_ON) window.__film=lxFilm(homePhoto,W);
  const home=h("section",{class:"lx-screen lx-home-s","data-tab":"home"},
    homePhoto,
    h("div",{class:"lx-home-main"},
      h("div",{class:"lx-hero-top"},h("span",{class:"lx-kick",text:"Private investors · By invitation"}),
        h("h1",null,...["Invest with the team that","designs it, makes it","and builds it."].map((l,i)=>h("span",{class:"lx-line",style:`--i:${i}`},h("span",{text:l})))),
        h("p",{text:"Two companies, one Newark team, and two simple ways for your money to work with us."})),
      h("div",{class:"lx-signin",id:"lx-signin"},box),
      h("div",{class:"lx-quick"},
        btn("ghost","Two ways to invest",()=>show("invest")),btn("ghost","How it works",()=>show("how"))),
      note()));

  /* Invest: the two ways, no terms */
  const way=(img,k,t,p,id)=>h("article",{class:"lx-way",id},h("img",{src:half(img),alt:t,loading:"lazy"}),
    h("div",{class:"lx-way-t"},h("span",{class:"lx-kick",text:k}),h("h2",{text:t}),h("p",{text:p}),btn("go","Sign in to see terms",()=>show("home",true))));
  const invest=h("section",{class:"lx-screen lx-invest-s","data-tab":"invest"},
    h("header",{class:"lx-shead"},h("span",{class:"lx-kick",text:"Two ways to invest"}),h("h2",{text:"Choose how your money works with us."})),
    h("div",{class:"lx-ways"},
      way("cld:xtrim/05_tall","Quick Capital","Fund the work in our shop","Working capital for Xtrim Cabinets jobs in production. Paid back as we deliver.","lx-qc"),
      way("aerial","Property projects","Fund our buildings","Homes and buildings designed, made and built by us. Each project stands on its own, and more are on the way.","lx-blend")),
    note());

  /* Why us: one screen, no scrolling. The photographs change by themselves beside the facts. */
  const frames=LX_REEL.map((f,i)=>h("div",{class:"lx-wframe"+(i?"":" on")},h("img",{src:half(f.img),alt:"",decoding:"async",loading:i<2?"eager":"lazy"})));
  const caps=LX_CH.map((c,i)=>h("div",{class:"lx-wcap"+(i?"":" on")},h("span",{text:c.k}),h("b",{text:c.t})));
  let whyN=0, whyTimer=null;
  const whyShow=i=>{ whyN=i; frames.forEach((f,j)=>f.classList.toggle("on",j===i)); const ch=LX_REEL[i].ch; caps.forEach((c,j)=>c.classList.toggle("on",j===ch)); };
  const whyRestart=()=>{ clearInterval(whyTimer); if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    whyTimer=setInterval(()=>{ if(lxTab==="why"&&!document.hidden) whyShow((whyN+1)%LX_REEL.length); },3200); };
  const why=h("section",{class:"lx-screen lx-why-s","data-tab":"why"},
    h("div",{class:"lx-why1"},
      h("div",{class:"lx-wimg"},...frames,h("div",{class:"lx-wcaps"},...caps)),
      h("div",{class:"lx-why"},h("header",{class:"lx-shead"},h("span",{class:"lx-kick",text:"Why invest with us"}),h("h2",{text:"Facts you can check."}),
          h("p",{class:"lx-wsub",text:"Xtrim Cabinets and FatAtelier: two companies, one Newark team."})),
        h("div",{class:"lx-why-grid"},...[
          ["One firm","drawing to keys","We are the architect, the fabricator and the builder. No outside markup sits between your money and the building."],
          ["10,000","sq ft shop","Our own shop at 115 Hanford St, Newark. You’re welcome to visit."],
          ["10+","years of work","AIA member. Our work includes the RIMOWA stores in SoHo and on Madison Avenue."],
          ["Every","dollar in view","Your private portal shows every payment, statement and build stage."]].map(([a,b,c])=>
          h("div",{class:"lx-why-i"},h("strong",{text:a,"data-n":/^\d/.test(a)?a:""}),h("span",{text:b}),h("p",{text:c})))),
        h("div",{class:"lx-next"},btn("go","See how it works",()=>show("how"))))));
  whyRestart();

  /* How it works: one screen, no scrolling. All four steps in view, the picture moves on by itself, sign-in right there. */
  const stepImgs=LX_STEPS.map((s,i)=>h("div",{class:"lx-sframe"+(i?"":" on")},h("img",{src:half(s.img),alt:"",loading:i?"lazy":"eager"}),s.ui?hxTrack():null));
  let howStep=0, howTimer=null;
  const setStep=i=>{ howStep=i; steps.forEach((s,j)=>s.classList.toggle("on",j===i)); stepImgs.forEach((s,j)=>s.classList.toggle("on",j===i)); };
  const steps=LX_STEPS.map((s,i)=>h("li",{class:i?"":"on",tabindex:"0",onclick:()=>{ setStep(i); howRestart(); },onkeydown:e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); setStep(i); howRestart(); } }},
    h("span",{class:"lx-sn",text:s.n}),h("div",null,h("h3",{text:s.t}),h("p",{text:s.p}))));
  const howRestart=()=>{ clearInterval(howTimer); if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    howTimer=setInterval(()=>{ if(lxTab==="how"&&!document.hidden) setStep((howStep+1)%LX_STEPS.length); },3800); };
  const how=h("section",{class:"lx-screen lx-how-s","data-tab":"how"},
    h("div",{class:"lx-how1"},
      h("div",{class:"lx-how-t"},h("span",{class:"lx-kick",text:"How it works"}),h("h2",{text:"Four steps. No surprises."}),
        h("ol",{class:"lx-steps"},...steps),
        h("div",{class:"lx-ready-in"},h("b",{text:"Ready when you are."}),h("p",{text:"Sign in with the email we invited you with, or ask us for an invitation."}),
          h("div",{class:"lx-row"},btn("go","Sign in",()=>show("home",true)),h("a",{class:"lx-btn ghost",href:"mailto:francisfatade@fatatelier.com?subject=Investor%20invitation"},"Request an invitation")),note())),
      h("div",{class:"lx-how-img"},...stepImgs)));
  howRestart();

  const screens={home,invest,why,how}, order=["home","invest","why","how"];
  const TABS_LX=[["home","Home"],["invest","Invest"],["why","Why us"],["how","How it works"]];
  const tabBtn=(k,l,cls)=>h("button",{type:"button",class:cls,"data-tab":k,onclick:()=>show(k)},lxIcon(k),h("span",{text:l}));
  const top=h("header",{class:"lx-top"},h("button",{type:"button",class:"lx-home","aria-label":"Home",onclick:()=>show("home")},faLogo()),
    h("nav",{class:"lx-toptabs","aria-label":"Sections"},...TABS_LX.map(([k,l])=>tabBtn(k,l,"lx-tt"))),
    h("button",{type:"button",class:"lx-btn go lx-topsign",onclick:()=>show("home",true)},"Sign in"));
  const tabbar=h("nav",{class:"lx-tabbar","aria-label":"Sections"},...TABS_LX.map(([k,l])=>tabBtn(k,l==="How it works"?"How":l,"lx-tb")),
    h("button",{type:"button",class:"lx-tb sign","data-tab":"signin",onclick:()=>show("home",true)},lxIcon("signin"),h("span",{text:"Sign in"})));
  const page=h("div",{class:"lx"},top,h("div",{class:"lx-screens"},...order.map(k=>screens[k])),tabbar);
  g.replaceChildren(page);

  function show(k,focus){
    const prev=lxTab, el=screens[k]; lxTab=k;
    order.forEach(x=>{ const s=screens[x]; if(x!==k){ s.classList.remove("on","enter"); } });
    el.style.setProperty("--dx",(order.indexOf(k)<order.indexOf(prev)?-1:1)*28+"px");
    el.classList.add("on"); if(prev!==k&&!reduce){ el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter"); }
    const active=focus&&k==="home"?"signin":k;
    page.querySelectorAll("button[data-tab]").forEach(b=>{ const on=b.dataset.tab===active||(active==="signin"&&b.dataset.tab==="home"&&b.classList.contains("lx-tt")); b.classList.toggle("on",on); if(on) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current"); });
    if(prev!==k) el.scrollTop=0;
    if(focus){ el.scrollTo({top:0,behavior:"smooth"}); const i=box.querySelector("input"); if(i) setTimeout(()=>i.focus({preventScroll:true}),350); }
    measure(); tick(); if(k==="why") revealIn(el);
  }
  // pinned sections size themselves to the screen
  function measure(){ const s=screens[lxTab]; if(s) page.style.setProperty("--sh",s.clientHeight+"px"); }

  /* scroll-driven motion inside Why us and How it works */
  let lastCh=-1, lastStep=-1, ticking=false;
  function frame(){
    ticking=false;
  }
  function tick(){ if(!ticking){ ticking=true; requestAnimationFrame(frame); } }
  window.addEventListener("resize",()=>{ measure(); tick(); },{passive:true});
  LX_REEL.forEach(r=>{ const im=new Image(); im.decoding="async"; im.src=half(r.img); });
  // count-up on the facts
  const rv=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) return; const el=e.target; el.classList.add("in"); rv.unobserve(el);
    el.querySelectorAll("strong[data-n]").forEach(s=>{ const raw=s.dataset.n; if(!raw||reduce) return; const target=parseInt(raw.replace(/\D/g,""),10), suf=raw.replace(/[\d,]/g,""); const t0=performance.now();
      const step=t=>{ const k=clamp((t-t0)/1400,0,1); s.textContent=Math.round(target*(1-Math.pow(1-k,3))).toLocaleString("en-US")+suf; if(k<1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); }),{root:why,threshold:.25});
  function revealIn(){ why.querySelectorAll(".lx-why-grid:not(.in)").forEach(el=>{ el.classList.add("rv"); rv.observe(el); }); }
  show(location.hash==="#signin"?"home":lxTab,location.hash==="#signin");
};
/* ================= wiring into index.html ================= */
const PORTAL_TABS={
  portfolio:["Portfolio","Everything you hold with FatAtelier."],
  opps:["Opportunities","Xtrim Cabinets and FatAtelier, shown in dollars."],
  opp:["Opportunity",""], inv:["Your investment",""],
  messages:["Messages","Talk to us. One thread per topic."],
  home:["Overview","The raise, the money at work and what needs you today."],
  pipeline:["Pipeline","Every person from introduction to active investor."],
  investors:["Investors","Everyone on your list, their stage and their next follow-up."],
  person:["Investor record",""],
  followups:["Follow-ups","Reminders to you, from the rules in the design."],
  offerings:["Offerings","Terms, status and what investors see for each way to invest."]};
for(const [k,[l,d]] of Object.entries(PORTAL_TABS)) if(!TABS.some(t=>t[0]===k)) TABS.push([k,l,d]);
const roomTab=TABS.find(t=>t[0]==="overview"); if(roomTab){ roomTab[1]="The Blend room"; }
window.PORTAL_SHORT={portfolio:"Home",opps:"Invest",messages:"Messages",home:"Home",pipeline:"Pipeline",investors:"People",followups:"To do",offerings:"Offers"};
window.PORTAL_VIEWS={portfolio:vPortfolio,opps:vOpps,projects:vProjects,opp:vOpp,inv:vInv,messages:vMessages,home:vHome,pipeline:vPipeline,investors:vInvestors,person:vPerson,followups:vFollowups,offerings:vOfferings};
window.portalNav=function(){
  const room=["overview","docs","design","draws","budget","ledger","updates","plan"];
  if(isInvestorView()){ const blend=!P.loaded||S.preview||P.offerings.some(o=>o.id==="the-blend");
    return blend?{groups:[["",["portfolio","opps","messages"]],["The Blend",room]],prim:["portfolio","opps","messages","overview"]}:{groups:[["",["portfolio","opps","messages"]]],prim:["portfolio","opps","messages"]}; }
  return {groups:[["",["home","pipeline","investors","followups","messages","offerings"]],["The Blend",room]],prim:["home","pipeline","investors","messages"]};
};
window.portalTitle=function(k){
  if(k==="portfolio"){ const hr=new Date().getHours(); const n=firstName(S.me&&S.me.name&&S.me.name!=="FatAtelier"?S.me.name:"");
    return [k,(hr<12?"Good morning":hr<18?"Good afternoon":"Good evening")+(n?", "+n:""),new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})]; }
  if(k==="opp"){ return [k,"Opportunities","Private offering, shared with you personally"]; }
  if(k==="projects") return [k,"Opportunities","FatAtelier projects"];
  if(k==="inv"){ const i=P.investments.find(x=>x.id===P.inv); return [k,"Your investment",i?offById(i.offering_id).name:""]; }
  if(k==="person"){ const m=(S.members||[]).find(x=>x.email===P.person); return [k,"Investor record",m?(m.display_name||m.email):""]; }
  return null;
};
window.portalActions=function(k,actions){
  if(S.isOwner&&!S.preview&&k==="home") actions.append(h("button",{class:"btn ghost",onclick:()=>enterInvestorView("portfolio")},"Investor view"));
  if(isInvestorView()&&k==="portfolio") actions.append(h("button",{class:"btn ghost",onclick:howItWorks},"How it works"));
  if(!isInvestorView()&&k==="messages") actions.append(h("button",{class:"btn bronze",onclick:newThreadSheet},icon("plus"),"New message"));
};
window.portalBoot=async function(sb,email,meRow){
  S.me.email=email;
  if(!location.hash||location.hash==="#"||!TABS.some(t=>"#"+t[0]===location.hash)||["#opp","#inv","#person"].includes(location.hash)) tab=S.isOwner?"home":"portfolio";
  if(S.isOwner&&!S.members) await loadMembers();
  try{ await pLoad(); }catch(e){ console.warn(e); }
  liveSubscribe();
  sb.rpc("inv_seen").then(()=>{},()=>{});
  setInterval(()=>{ if(document.visibilityState==="visible") pLoad(); },60000);
  if(!S.isOwner){ let seen=null; try{ seen=localStorage.getItem("fa-hiw"); }catch(_){} if(!seen) setTimeout(howItWorks,600); }
};
/* the preview switch must fall back to a page both sides have */
const _render=render; let lastTab=null, enterT=0;
render=function(){ const inv=["portfolio","opps","projects","opp","inv"], own=["home","pipeline","investors","person","followups","offerings"];
  if(isInvestorView()&&own.includes(tab)) tab="portfolio"; if(!isInvestorView()&&inv.includes(tab)&&tab!=="opp") tab="home";
  _render();
  const main=document.getElementById("main");
  if(S.isOwner&&S.preview&&main) main.prepend(h("div",{class:"previewbar"},h("span",null,h("b",{text:S.previewAs?"Seeing what "+memberName(S.previewAs)+" sees. ":"Investor view. "}),S.previewAs?"Their portfolio, as they see it. Nothing you do here is saved.":"This is what your investors see. Nothing you do here is saved."),h("button",{class:"btn sm",onclick:leaveInvestorView},S.previewAs?"Back to their record":"Back to owner view")));
  if(main&&tab!==lastTab){ lastTab=tab; main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter"); clearTimeout(enterT); enterT=setTimeout(()=>main.classList.remove("enter"),1400); }
  const c=unreadCount(); document.querySelectorAll('a[href="#messages"]').forEach(a=>{ let b=a.querySelector(".ct"); if(c){ if(!b){ b=h("span",{class:"ct"}); a.append(b);} b.textContent=c; } else if(b) b.remove(); }); };
boot();
