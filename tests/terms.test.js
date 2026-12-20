// Run: node tests/terms.test.js
// Each case is a number worked by hand in the design doc.
const T = require("../terms.js");
let fail = 0;
const eq = (name, got, want) => { const ok = Math.abs(got - want) < 0.005; if(!ok) fail++; console.log((ok ? "ok   " : "FAIL ") + name + " -> " + got + (ok ? "" : " (want " + want + ")")); };

eq("Quick Capital $10,000 pays $100 a month", T.monthly(10000, 0.12), 100);
eq("Quick Capital $50,000 pays $500 a month", T.monthly(50000, 0.12), 500);
eq("Sales share, $0 month, per $10,000", T.salesShare(10000, 0), 75);
eq("Sales share, $50,000 month, per $10,000", T.salesShare(10000, 50000), 125);
eq("Sales share, $80,000 month hits the $150 cap", T.salesShare(10000, 80000), 150);
eq("The Blend $10,000 becomes $11,200", T.atTerm(10000, 0.12, 12), 11200);
eq("The Blend $25,000 becomes $28,000", T.atTerm(25000, 0.12, 12), 28000);
eq("The Blend $50,000 becomes $56,000", T.atTerm(50000, 0.12, 12), 56000);
eq("The Blend $100,000 becomes $112,000", T.atTerm(100000, 0.12, 12), 112000);
eq("Loan $100,000 for 18 months: $18,000 interest", T.interest(100000, 0.12, 18), 18000);
eq("Loan $100,000 for 18 months: $118,000 payoff", T.atTerm(100000, 0.12, 18), 118000);
eq("$600,000 for 12 months costs $72,000", T.interest(600000, 0.12, 12), 72000);
eq("Daily accrual: $10,000 for 365 days earns $1,200", T.earned(10000, 0.12, "2026-01-01", "2027-01-01"), 1200);
eq("Daily accrual: nothing before funding", T.earned(10000, 0.12, null, "2027-01-01"), 0);

const p = T.position({ amount: 10000, funded: 10000, funded_at: "2026-01-31", paid_to_date: 100 }, { kind: "quick_capital", rate: 0.12, term_months: 6 }, "2026-03-05");
eq("Position: month-end rollover gives Feb 28 then Mar 31 next pay", +(p.nextPay === "2026-03-31"), 1);
eq("Position: maturity 6 months on", +(p.maturity === "2026-07-31"), 1);
eq("Position: monthly pay", p.monthlyPay, 100);
eq("Position: owed = earned - paid", p.owed, p.earned - 100);
eq("Position: six months of Quick Capital pays $600", p.projected, 600);

const q = T.qcCalc(10000);
eq("Calculator: $10,000 minimum $75 a month", q.min, 75);
eq("Calculator: $10,000 at average sales ($82,000) $116 a month", q.avg, 116);
eq("Calculator: slow month ($50,000) $100", q.slow, 100);
eq("Calculator: strong month ($150,000) capped at $150", q.strong, 150);
eq("Calculator: strong month is flagged as capped", +q.capped, 1);
eq("Calculator: 6 months back at minimum $10,450", q.totMin, 10450);
eq("Calculator: 6 months back at average $10,696", q.totAvg, 10696);
eq("Calculator: 6 months back at most $10,900", q.totMax, 10900);
eq("Calculator: 9% a year minimum", q.yrMin, 0.09);
eq("Calculator: 13.92% a year at average", q.yrAvg, 0.1392);
eq("Calculator: 18% a year at most", q.yrMax, 0.18);
eq("Calculator: $50,000 at average sales $580 a month", T.qcCalc(50000).avg, 580);
eq("Calculator: owner can change the sales figure", T.qcCalc(10000, { sales_avg: 100000 }).avg, 125);

const b = T.position({ amount: 50000 }, { kind: "property", rate: 0.12, term_months: 12 }, "2026-12-20");
eq("Not yet funded: nothing earned", b.earned, 0);
eq("Not yet funded: projected uses the commitment", b.projectedTotal, 56000);

console.log(fail ? `\n${fail} failed` : "\nAll terms cases pass");
process.exit(fail ? 1 : 0);
