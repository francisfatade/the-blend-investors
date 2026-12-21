/* FatAtelier terms engine. Pure functions, no DOM. Tested by tests/terms.test.js against the
   hand-worked cases in the design doc ("FatAtelier Investor Portal: design and build plan"). */
(function(root){
  const DAY = 864e5;
  const iso = d => d.toISOString().slice(0,10);
  const at = s => Date.parse(String(s).slice(0,10)+"T12:00:00Z");
  const T = {
    days(a,b){ if(!a||!b) return 0; return Math.max(0, Math.round((at(b)-at(a))/DAY)); },
    addDays(s,n){ return iso(new Date(at(s)+n*DAY)); },
    addMonths(s,n){ const d=new Date(at(s)); const day=d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+n);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate(); d.setUTCDate(Math.min(day,last)); return iso(d); },
    /* Quick Capital, fixed: 1% of the balance every month. $10,000 pays $100. */
    monthly(amount, rate){ return (amount||0)*(rate==null?0.12:rate)/12; },
    /* Quick Capital, sales share (per $10,000): a $75 minimum plus 0.1% of the month's collected sales, capped at $150. */
    salesShare(amount, sales, o){ o=Object.assign({min:75,share:0.001,cap:150},o||{});
      const per=Math.min(o.cap, o.min + o.share*Math.max(0,sales||0)); return (amount||0)/10000*per; },
    /* Calculator settings. Stored per offering in details.calc so the owner can change them; these are the fall-backs. */
    calcDefaults(kind){ return kind==="quick_capital"
      ? {model:"sales_share",min_amt:5000,max_amt:100000,step:1000,default_amt:10000,min_pct:0.0075,share_pct:0.0005,cap_pct:0.015,
         sales_avg:150000,sales_slow:82000,sales_strong:200000,first_payment_delay_days:60,period_days:30}
      : {min_amt:10000,max_amt:150000,step:5000,default_amt:50000}; },
    /* Monthly interest rate on the balance still owed: min_pct, plus share_pct of the month's sales for every $10,000
       owed, never more than cap_pct. At $82,000 of sales: 0.75% + 0.41% = 1.16% a month. */
    qcRate(sales, c){ c=Object.assign(T.calcDefaults("quick_capital"),c||{});
      return Math.min(c.cap_pct, c.min_pct + c.share_pct*Math.max(0,sales||0)/10000); },
    /* Quick Capital pays itself off. Term months from the deposit; the first payment comes first_payment_delay_days
       after it, then every period_days. Each payment returns an equal slice of the capital plus interest on the
       balance for the days since the last payment. $10,000, 6 months, first at day 60: five payments of $2,000
       capital; at 0.75% the first carries $150 (two months), the last $15; $300 interest in all. */
    qcSchedule(amount, rate, c, months, start){ c=Object.assign(T.calcDefaults("quick_capital"),c||{}); months=months||6;
      const a=Math.max(0,amount||0), per=c.period_days||30, delay=c.first_payment_delay_days==null?60:+c.first_payment_delay_days;
      const termDays=months*per, n=Math.max(1,Math.floor((termDays-delay)/per)+1), cap=a/n;
      let bal=a, last=0; const rows=[];
      for(let k=0;k<n;k++){ const day=delay+k*per, days=day-last, interest=bal*rate*days/per, capital=k===n-1?bal:cap;
        bal=Math.max(0,bal-capital); rows.push({n:k+1,day,date:start?T.addDays(start,day):null,capital,interest,payment:capital+interest,balance:bal}); last=day; }
      const interest=rows.reduce((s,r)=>s+r.interest,0); return {rows,n,interest,total:a+interest}; },
    qcCalc(amount, c, months, start){ c=Object.assign(T.calcDefaults("quick_capital"),c||{}); months=months||6; const a=Math.max(0,amount||0);
      const rMin=c.min_pct, rAvg=T.qcRate(c.sales_avg,c), rSlow=T.qcRate(c.sales_slow,c), rStrong=T.qcRate(c.sales_strong,c), rMax=c.cap_pct;
      const S=r=>T.qcSchedule(a,r,c,months,start), min=S(rMin), avg=S(rAvg), max=S(rMax);
      return {months,n:min.n,delay:c.first_payment_delay_days,rate:{min:rMin,avg:rAvg,slow:rSlow,strong:rStrong,max:rMax},
        min,avg,max,slow:S(rSlow),strong:S(rStrong),totMin:min.total,totAvg:avg.total,totMax:max.total,
        firstMin:min.rows[0].payment,firstAvg:avg.rows[0].payment,firstMax:max.rows[0].payment,lastMin:min.rows[min.n-1].payment,
        yrMin:rMin*12,yrAvg:rAvg*12,yrMax:rMax*12}; },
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
