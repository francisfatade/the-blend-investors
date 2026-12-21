/* In-browser stand-in for supabase-js, for screen tests only (tests/ui.test.js swaps it in for supabase.js).
   Access rules are tested against the real database separately; this only lets the screens run.
   Pick the signed-in user with ?as=owner | joseph | dami | new. */
(function(){
  const who=new URLSearchParams(location.search).get("as")||"owner";
  const EMAIL={owner:"francisfatade@fatatelier.com",joseph:"josephappeah@gmail.com",dami:"damilola.a@xtrimcabinets.com",kemi:"kemi.bello@example.com",new:"new.person@example.com"}[who];
  const now=new Date(), iso=d=>new Date(d).toISOString(), ago=n=>iso(now-n*864e5), day=n=>ago(n).slice(0,10);
  const db={
    members:[{email:"francisfatade@fatatelier.com",role:"owner",display_name:"FatAtelier",invited_at:ago(57),tags:[]},
      {email:"damilola.a@xtrimcabinets.com",role:"admin",display_name:"Dami Afolabi",invited_at:ago(55),tags:[],last_seen:ago(40)},
      {email:"kemi.bello@example.com",role:"investor",display_name:"Kemi Bello",invited_at:ago(60),tags:["earlier investor"],last_seen:ago(40)},
      {email:"josephappeah@gmail.com",role:"investor",display_name:"Joseph Appeah",invited_at:ago(33),tags:["accredited confirmed"],last_seen:ago(1),phone:"(555) 201-3344",country:"US",next_follow_up:day(0),follow_up_note:"Send the term sheet"}],
    records:[
      {collection:"phases",id:"p1",data:{name:"Mobilization & permits",order:1,budget:23100,status:"upcoming"}},
      {collection:"phases",id:"p2",data:{name:"Foundation & sitework",order:2,budget:85652,status:"upcoming"}},
      {collection:"phases",id:"p3",data:{name:"Shell · prefab panels & roof",order:3,budget:126630,status:"upcoming"}},
      {collection:"gates",id:"g1",data:{order:1,label:"Land agreement signed",status:"done",note:"Oct 19, 2026"}},
      {collection:"gates",id:"g2",data:{order:2,label:"First amendment process",status:"progress"}},
      {collection:"gates",id:"g3",data:{order:3,label:"LLC agreement",status:"todo"}},
      {collection:"gates",id:"g4",data:{order:4,label:"Investors sign their contracts",status:"todo"}},
      {collection:"gates",id:"g5",data:{order:5,label:"Building permits issued",status:"progress"}},
      {collection:"gates",id:"g6",data:{order:6,label:"Construction phase 1",status:"todo",note:"Starts mid-February 2027"}},
      {collection:"project",id:"main",data:{loanAmount:723000,contingency:41000,constructionBudget:623000,landPartnerDuringConstruction:100000}},
      {collection:"updates",id:"u1",data:{title:"Investor room opened",date:"2026-10-24",body:"This page tracks the raise for The Blend."}},
      {collection:"updates",id:"u2",data:{title:"7% contingency added to the budget",date:"2026-10-25",body:"FatAtelier has added a 7% construction contingency."}},
      {collection:"docs",id:"presentation",data:{title:"The Blend design presentation",category:"Design and drawings",date:"2026-07-22",path:"files/The-Blend-Presentation.pdf",show:"after"}},
      {collection:"docs",id:"galo-agreement",data:{title:"Joint Venture Agreement, 686–688 Bergen (signed and notarized, Oct 19, 2026)",category:"Agreements",date:"2026-10-19",storagePath:"agreements/JV.pdf",show:"off"}}],
    inv_offerings:[
      {id:"quick-capital",brand:"xtrim",name:"Quick Capital",kind:"quick_capital",company:"Xtrim Cabinets and FatAtelier",pitch:"A 6-month loan to the business behind Xtrim Cabinets and FatAtelier that pays you every month.",raise:null,minimum:10000,rate:0.12,term_months:6,pays:"Every month: $100 for every $10,000",status:"open",show_commitments:false,attorney_reviewed:false,sort:1,
        details:{what:"A loan to the business behind Xtrim Cabinets and FatAtelier",term:"6 months, renewing every 6 months until either side stops",money_back:"At the end of any 6-month term, or early after month 3 if FatAtelier chooses",security:"None: the business's promise to pay",where:"You wire to the FatAtelier business account",about:"Xtrim Cabinets is our cabinet brand. Quick Capital lends to the business behind both.",risks:["This is an unsecured loan to a small business, not a bank deposit.","Payments could be late or stop, and you could lose some or all of your money."],why:["One Newark team designs, makes and builds.","Made in our own 10,000 sq ft shop at 115 Hanford St."]}},
      {id:"the-blend",brand:"fatatelier",name:"The Blend",kind:"property",company:"The Blend project LLC",pitch:"Three homes at 686–688 Bergen Street, Newark, designed, made and built by FatAtelier. A 12-month loan to the project's own LLC.",raise:600000,minimum:25000,rate:0.12,term_months:12,pays:"12% a year, paid at sale: $10,000 becomes $11,200",status:"open",show_commitments:true,attorney_reviewed:false,sort:2,
        details:{what:"A loan to The Blend's own project LLC",term:"12 months, repaid at sale or refinance",money_back:"At sale or refinance",security:"The project, and if you choose, a recorded second mortgage",where:"You wire to the project LLC's own bank account",phase:1,next:"Construction starts mid-February 2027",status_line:"Permits in progress · Construction starts mid-February 2027",about:"Three homes on Bergen Street.",sensitivity:"If the price moves: at $1,100,000 about $190,000 is left.",risks:["This is a loan to a single construction project.","Your money is tied up until the homes sell."],why:["One firm, drawing to keys.","Your money stays in the project."]}}],
    inv_access:[["josephappeah@gmail.com","brand:xtrim"],["josephappeah@gmail.com","brand:fatatelier"],["josephappeah@gmail.com","quick-capital"],["josephappeah@gmail.com","the-blend"],["josephappeah@gmail.com","next-project"],
      ["kemi.bello@example.com","brand:xtrim"],["kemi.bello@example.com","brand:fatatelier"],["kemi.bello@example.com","quick-capital"],["kemi.bello@example.com","the-blend"]].map(([email,scope])=>({email,scope})),
    inv_settings:[{key:"qc_limit",value:150000}],
    inv_investments:[
      {id:"i1",email:"josephappeah@gmail.com",offering_id:"quick-capital",stage:"active",amount:20000,funded:20000,funded_at:day(70),paid_to_date:400,details:{legal_name:"Joseph Appeah",country:"US",tax_form:"W-9"},suitability:{saved_at:ago(80),accredited:["income"]},tax_form_path:"josephappeah@gmail.com/w9.pdf",terms:{kind:"quick_capital",rate:0.12,term_months:6},stage_at:ago(70),created_at:ago(90)},
      {id:"i2",email:"josephappeah@gmail.com",offering_id:"the-blend",stage:"call_done",amount:50000,funded:0,paid_to_date:0,details:{},suitability:{},questions:"When does the permit come?",stage_at:ago(9),created_at:ago(12)},
      {id:"i3",email:"kemi.bello@example.com",offering_id:"the-blend",stage:"interested",amount:25000,funded:0,paid_to_date:0,details:{},suitability:{},stage_at:ago(3),created_at:ago(3)}],
    inv_messages:[
      {id:"m1",email:"josephappeah@gmail.com",topic:"the-blend",sender:"josephappeah@gmail.com",body:"Is the second mortgage optional or standard?",created_at:ago(2),read_at:null},
      {id:"m2",email:"josephappeah@gmail.com",topic:"general",sender:"francisfatade@fatatelier.com",body:"Welcome to the portal, Joseph. Your Quick Capital statement is in Documents.",created_at:ago(5),read_at:null}],
    inv_introductions:[{id:"n1",introduced_by:"josephappeah@gmail.com",name:"Ada Okafor",email:"ada@example.com",phone:"555-0100",relation:"college friend",note:"Interested in monthly income",status:"new",created_at:ago(3)}],
    inv_past:[{id:"pp1",email:"kemi.bello@example.com",program:"Monthly interest program",brand:"xtrim",amount:30000,rate:0.02,rate_period:"month",start_date:"2025-03-01",stopped_on:"2025-11-01",status:"paused",moved_to:null,investor_note:"Interest paused from November while we move you into the portal.",visible:true,created_at:ago(10)}],
    inv_payments:["2025-04-01","2025-05-01","2025-06-01","2025-07-01","2025-08-01","2025-09-01"].map((d,k)=>({id:"py"+k,email:"kemi.bello@example.com",past_id:"pp1",investment_id:null,paid_on:d,amount:600,kind:"interest",note:"Monthly interest",created_at:ago(10)})),
    inv_files:[{id:"f1",email:"kemi.bello@example.com",past_id:"pp1",investment_id:null,title:"Signed investment agreement, March 2025",kind:"contract",path:"kemi.bello@example.com/contracts/agreement.pdf",signed_on:"2025-02-27",visible:true,created_at:ago(10)},
      {id:"f2",email:"kemi.bello@example.com",past_id:null,investment_id:null,title:"Internal ID check",kind:"id",path:"kemi.bello@example.com/contracts/id.pdf",signed_on:null,visible:false,created_at:ago(9)}],
    inv_touches:[{id:"t1",email:"josephappeah@gmail.com",kind:"call",body:"Walked through The Blend terms.",at:ago(9),by:"francisfatade@fatatelier.com"}]
  };
  db.inv_offerings.push({id:"next-project",brand:"fatatelier",name:"Next project",kind:"property",company:"FatAtelier",pitch:"",raise:null,minimum:25000,rate:0.12,term_months:12,pays:"",status:"coming_soon",show_commitments:false,attorney_reviewed:false,sort:3,details:{}});
  const isOwner=EMAIL==="francisfatade@fatatelier.com"||EMAIL==="damilola.a@xtrimcabinets.com", member=db.members.some(m=>m.email===EMAIL);
  const visible=(t,r)=>{ if(isOwner) return true; if(!member) return false;
    if(t==="inv_investments"||t==="inv_messages") return r.email===EMAIL; if(t==="inv_introductions") return r.introduced_by===EMAIL;
    if(t==="inv_touches") return false; if(t==="inv_past"||t==="inv_files") return r.email===EMAIL&&r.visible!==false;
    if(t==="inv_payments") return r.email===EMAIL&&(!r.past_id||db.inv_past.some(p=>p.id===r.past_id&&p.visible!==false)); if(t==="members") return r.email===EMAIL; if(t==="inv_offerings") return canSee(r.id);
    if(t==="inv_access") return r.email===EMAIL; if(t==="inv_settings") return false;
    if(t==="records"&&r.collection==="docs") return isOwner||(canSee("the-blend")&&((r.data.show||"off")==="before"||((r.data.show||"off")==="after"&&db.inv_investments.some(i=>i.email===EMAIL&&i.offering_id==="the-blend"&&["funding","active","paid_out"].includes(i.stage)))));
    if(t==="records"&&["phases","gates","draws","ledger","updates","project"].includes(r.collection)) return canSee("the-blend"); return true; };
  function canSee(oid){ if(isOwner) return true; if(!member) return false; const o=db.inv_offerings.find(x=>x.id===oid); if(!o) return false;
    if(db.inv_investments.some(i=>i.offering_id===oid&&i.email===EMAIL)) return true;
    const has=s=>db.inv_access.some(a=>a.email===EMAIL&&a.scope===s); return o.status!=="draft"&&has("brand:"+o.brand)&&has(o.id); }
  let uid=100; const id=()=>"x"+(uid++);
  if(/[?&]committed=1/.test(location.search)) db.inv_investments.forEach(i=>{ if(i.email==="josephappeah@gmail.com"&&i.offering_id==="the-blend") i.stage="funding"; });
  window.__mockdb=db; window.__calls=[];
  function q(table){ const st={table,filters:[],ord:null,lim:null,op:"select",payload:null,ret:false};
    const run=()=>{ const rows=db[table]||(db[table]=[]); const match=r=>st.filters.every(([c,v])=>r[c]===v);
      window.__calls.push([st.op,table,st.payload]);
      if(st.op==="insert"){ const arr=[].concat(st.payload).map(r=>Object.assign({id:id(),created_at:iso(now),at:iso(now)},r));
        if(table==="members"&&arr.some(a=>rows.some(r=>r.email===a.email))) return {data:null,error:{code:"23505",message:"duplicate"}};
        if(!isOwner&&table==="inv_messages"&&arr.some(a=>a.email!==EMAIL||a.sender!==EMAIL)) return {data:null,error:{code:"42501",message:"row-level security"}};
        if(!isOwner&&table!=="inv_messages"&&table!=="records") return {data:null,error:{code:"42501",message:"row-level security"}};
        rows.push(...arr); return {data:arr,error:null}; }
      if(st.op==="update"){ if(!isOwner) return {data:[],error:null}; const hit=rows.filter(match);
        hit.forEach(r=>{ if(table==="inv_investments"&&st.payload.stage&&st.payload.stage!==r.stage) r.stage_at=iso(now); Object.assign(r,st.payload); }); return {data:hit,error:null}; }
      if(st.op==="delete"){ const keep=rows.filter(r=>!match(r)); db[table]=keep; return {data:rows.filter(match),error:null}; }
      if(st.op==="upsert"){ if(!isOwner&&table!=="records") return {data:null,error:{code:"42501",message:"row-level security"}};
        [].concat(st.payload).forEach(p=>{ const k=table==="inv_settings"?"key":"id"; const ex=rows.find(r=>r[k]===p[k]); if(ex) Object.assign(ex,p); else rows.push(Object.assign({},p)); }); return {data:[].concat(st.payload),error:null}; }
      let out=rows.filter(r=>visible(table,r)&&match(r)).map(r=>Object.assign({},r));
      if(st.ord){ const [c,asc]=st.ord; out.sort((a,b)=>String(a[c]??"").localeCompare(String(b[c]??""))*(asc?1:-1)); }
      if(st.lim) out=out.slice(0,st.lim); return {data:out,error:null}; };
    const api={ select(){ if(st.op!=="select") st.ret=true; return api; }, eq(c,v){ st.filters.push([c,v]); return api; },
      order(c,o){ st.ord=[c,!(o&&o.ascending===false)]; return api; }, limit(n){ st.lim=n; return api; },
      insert(p){ st.op="insert"; st.payload=p; return api; }, update(p){ st.op="update"; st.payload=p; return api; },
      upsert(p){ st.op="upsert"; st.payload=p; return api; }, delete(){ st.op="delete"; return api; },
      then(res,rej){ return Promise.resolve(run()).then(res,rej); } };
    return api; }
  const rpcs={
    member_names:()=>db.members.filter(m=>isOwner||m.email===EMAIL).map(m=>({email:m.email,display_name:m.display_name,role:m.role})),
    inv_offering_totals:()=>{ const o={}; db.inv_investments.forEach(i=>{ const t=o[i.offering_id]=o[i.offering_id]||{offering_id:i.offering_id,committed:0,funded:0,investors:0};
      if(["docs_out","funding","active"].includes(i.stage)) t.committed+=i.amount; if(["active","paid_out"].includes(i.stage)) t.funded+=i.funded; }); return Object.values(o); },
    inv_seen:()=>null, inv_mark_read:a=>{ db.inv_messages.forEach(m=>{ if(m.email===EMAIL&&m.topic===a.p_topic&&m.sender!==EMAIL) m.read_at=iso(now); }); },
    inv_express_interest:a=>{ const o=db.inv_offerings.find(x=>x.id===a.p_offering); if(!canSee(a.p_offering)||["coming_soon","draft","closed","full"].includes(o.status)) throw "offering is not open"; if(a.p_amount<o.minimum) throw "below the minimum";
      let i=db.inv_investments.find(x=>x.email===EMAIL&&x.offering_id===a.p_offering&&!["declined","withdrawn","paid_out"].includes(x.stage));
      if(i){ if(i.stage!=="interested") throw "already past the interest step"; Object.assign(i,{amount:a.p_amount,questions:a.p_questions}); }
      else db.inv_investments.push(i={id:id(),email:EMAIL,offering_id:a.p_offering,stage:"interested",amount:a.p_amount,funded:0,paid_to_date:0,details:{},suitability:{},questions:a.p_questions,terms_pref:a.p_pref,stage_at:iso(now),created_at:iso(now)}); return i.id; },
    inv_withdraw:a=>{ const i=db.inv_investments.find(x=>x.id===a.p_id); i.stage="withdrawn"; },
    inv_save_details:a=>{ const i=db.inv_investments.find(x=>x.id===a.p_id&&x.email===EMAIL); i.details=a.p_details; if(a.p_tax_form) i.tax_form_path=a.p_tax_form; },
    inv_save_suitability:a=>{ const i=db.inv_investments.find(x=>x.id===a.p_id&&x.email===EMAIL); i.suitability=Object.assign({},a.p_answers,{saved_at:iso(now)}); },
    inv_wire_sent:a=>{ const i=db.inv_investments.find(x=>x.id===a.p_id); if(i.stage!=="funding"||!i.wire_info) throw "not ready"; i.wire_sent_at=iso(now); },
    inv_introduce:a=>{ db.inv_introductions.unshift({id:id(),introduced_by:EMAIL,name:a.p_name,email:a.p_email,phone:a.p_phone,relation:a.p_relation,note:a.p_note,status:"new",created_at:iso(now)}); },
    decide_draw:()=>null };
  const png="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b89c"/><stop offset="1" stop-color="#6d5a44"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><rect x="420" y="240" width="760" height="560" fill="#efe9df"/><rect x="420" y="240" width="760" height="40" fill="#262420"/><g fill="#3a3732"><rect x="480" y="320" width="120" height="160"/><rect x="660" y="320" width="120" height="160"/><rect x="840" y="320" width="120" height="160"/><rect x="1020" y="320" width="120" height="160"/><rect x="480" y="540" width="120" height="200"/><rect x="1020" y="540" width="120" height="200"/></g><text x="800" y="860" font-family="Arial" font-size="28" fill="#fff" text-anchor="middle">Test placeholder for the Bergen Street rendering</text></svg>');
  window.supabase={ createClient(){ return {
    auth:{ getSession:async()=>({data:{session:EMAIL?{user:{email:EMAIL}}:null}}), onAuthStateChange(){ return {data:{subscription:{unsubscribe(){}}}}; },
      signOut:async()=>({}), signInWithPassword:async()=>({error:null}), signInWithOtp:async()=>({error:null}), verifyOtp:async()=>({error:null}), updateUser:async()=>({error:null}) },
    from:q,
    rpc:async(n,a)=>{ window.__calls.push(["rpc",n,a]); try{ return {data:rpcs[n]?rpcs[n](a||{}):null,error:null}; }catch(e){ return {data:null,error:{message:String(e)}}; } },
    channel(){ const c={on(){return c;},subscribe(){return c;}}; return c; },
    storage:{ from:()=>({ createSignedUrl:async()=>({data:{signedUrl:png},error:null}), createSignedUrls:async(ps)=>({data:ps.map(p=>({path:p,signedUrl:png})),error:null}), upload:async()=>({data:{},error:null}), remove:async()=>({}) }) },
    functions:{ invoke:async()=>({data:{ok:true},error:null}) } }; } };
})();
