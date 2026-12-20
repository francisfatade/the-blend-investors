/* FatAtelier terms engine. Pure functions, no DOM. Tested by tests/terms.test.js against the
   hand-worked cases in the design doc ("FatAtelier Investor Portal: design and build plan"). */
(function(root){
  const DAY = 864e5;
  const iso = d => d.toISOString().slice(0,10);
  const at = s => Date.parse(String(s).slice(0,10)+"T12:00:00Z");
  const T = {
    days(a,b){ if(!a||!b) return 0; return Math.max(0, Math.round((at(b)-at(a))/DAY)); },
    addMonths(s,n){ const d=new Date(at(s)); const day=d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+n);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate(); d.setUTCDate(Math.min(day,last)); return iso(d); },
    /* Quick Capital, fixed: 1% of the balance every month. $10,000 pays $100. */
    monthly(amount, rate){ return (amount||0)*(rate==null?0.12:rate)/12; },
    /* Quick Capital, sales share (per $10,000): a $75 minimum plus 0.1% of the month's collected sales, capped at $150. */
    salesShare(amount, sales, o){ o=Object.assign({min:75,share:0.001,cap:150},o||{});
      const per=Math.min(o.cap, o.min + o.share*Math.max(0,sales||0)); return (amount||0)/10000*per; },
    /* Calculator settings. Stored per offering in details.calc so the owner can change them; these are the fall-backs. */
    calcDefaults(kind){ return kind==="quick_capital"
      ? {model:"sales_share",min_amt:5000,max_amt:100000,step:1000,default_amt:10000,min_pct:0.0075,share_pct:0.0005,cap_pct:0.015,sales_avg:82000,sales_slow:50000,sales_strong:150000}
      : {min_amt:10000,max_amt:150000,step:5000,default_amt:50000}; },
    /* Quick Capital with a sales share. Per month: a guaranteed minimum (min_pct of the amount) plus share_pct of the
       month's sales for every $10,000 invested, never more than cap_pct of the amount.
       $10,000 at $82,000 of sales: $75 + $41 = $116. */
    qcMonth(amount, sales, c){ c=Object.assign(T.calcDefaults("quick_capital"),c||{}); const a=Math.max(0,amount||0);
      const raw=a*c.min_pct + (a/10000)*c.share_pct*Math.max(0,sales||0); return Math.min(a*c.cap_pct, raw); },
    qcCalc(amount, c, months){ c=Object.assign(T.calcDefaults("quick_capital"),c||{}); months=months||6; const a=Math.max(0,amount||0);
      const min=a*c.min_pct, avg=T.qcMonth(a,c.sales_avg,c), slow=T.qcMonth(a,c.sales_slow,c), strong=T.qcMonth(a,c.sales_strong,c), max=a*c.cap_pct;
      return {min,avg,slow,strong,max,capped:strong>=max-1e-9,months,totMin:a+min*months,totAvg:a+avg*months,totMax:a+max*months,
        yrMin:c.min_pct*12,yrAvg:a?avg*12/a:0,yrMax:c.cap_pct*12}; },
    /* Loan paid at the end: simple interest. $50,000 at 12% for 12 months becomes $56,000. */
    atTerm(amount, rate, months){ return (amount||0)*(1+(rate||0)*(months||0)/12); },
    interest(amount, rate, months){ return (amount||0)*(rate||0)*(months||0)/12; },
    /* Simple interest counted daily from the day money arrives. */
    earned(amount, rate, from, to){ if(!from||!amount) return 0; return amount*(rate||0)*T.days(from,to)/365; },
    /* Everything the "Your position" card shows, for one investment. */
    position(inv, off, asOf){
      asOf = asOf || iso(new Date());
      const terms = Object.assign({}, off||{}, (inv&&inv.terms)||{});
      const rate = terms.rate==null?0.12:+terms.rate, months = +terms.term_months||12;
      const funded = +(inv&&inv.funded)||0, from = inv&&inv.funded_at;
      const paid = +(inv&&inv.paid_to_date)||0;
      const earned = from&&funded ? T.earned(funded, rate, from, asOf) : 0;
      const maturity = from ? T.addMonths(from, months) : null;
      const qc = (terms.kind||"")==="quick_capital";
      let nextPay=null, monthNo=0;
      if(qc && from){ for(let n=1;n<=600;n++){ const d=T.addMonths(from,n); if(d>asOf){ nextPay=d; monthNo=n; break; } } }
      const committed = +(inv&&inv.amount)||0;
      const base = funded||committed;
      return { rate, months, funded, committed, earned, paid, owed:Math.max(0,earned-paid),
        payoffToday: funded+Math.max(0,earned-paid), maturity, nextPay, monthNo,
        monthlyPay: qc ? T.monthly(base, rate) : 0,
        projected: qc ? T.monthly(base, rate)*months : T.interest(base, rate, months),
        projectedTotal: qc ? base + T.monthly(base, rate)*months : T.atTerm(base, rate, months), qc };
    }
  };
  root.TERMS = T;
  if(typeof module!=="undefined") module.exports = T;
})(typeof window!=="undefined"?window:globalThis);
