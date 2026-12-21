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
eq("Pay-down: $10,000 comes back in 5 payments", q.n, 5);
eq("Pay-down: first payment at day 60", q.min.rows[0].day, 60);
eq("Pay-down: last payment at day 180", q.min.rows[4].day, 180);
eq("Pay-down: $2,000 of capital each payment", q.min.rows[2].capital, 2000);
eq("Pay-down: nothing owed after the last payment", q.min.rows[4].balance, 0);
eq("Pay-down, minimum: first payment $2,150 (two months' interest)", q.firstMin, 2150);
eq("Pay-down, minimum: last payment $2,015", q.lastMin, 2015);
eq("Pay-down, minimum: $300 interest, $10,300 back", q.totMin, 10300);
eq("Pay-down, average ($150,000 of sales): reaches the 1.5% top rate", q.rate.avg, 0.015);
eq("Pay-down, average: first payment $2,300", q.firstAvg, 2300);
eq("Pay-down, average: $10,600 back", q.totAvg, 10600);
eq("Pay-down, most: $10,600 back", q.totMax, 10600);
eq("Pay-down: strong month ($200,000) at the 1.5% cap", q.rate.strong, 0.015);
eq("Pay-down: slow month ($82,000) 1.16% a month", q.rate.slow, 0.0116);
eq("Pay-down, slow month: $10,464 back", T.qcCalc(10000, { sales_avg: 82000 }).totAvg, 10464);
eq("Pay-down: 9% / 18% / 18% a year on what's owed", q.yrMin + q.yrAvg + q.yrMax, 0.09 + 0.18 + 0.18);
eq("Pay-down: owner can lower the share to 0.025% ($150,000 -> 1.125%, $10,450)", T.qcCalc(10000, { share_pct: 0.00025 }).totAvg, 10450);
eq("Pay-down: dates from the deposit (Jan 1 -> Mar 2)", +(T.qcCalc(10000, {}, 6, "2027-01-01").min.rows[0].date === "2027-03-02"), 1);
eq("Pay-down: owner can set the first payment to 30 days (6 payments)", T.qcCalc(10000, { first_payment_delay_days: 30 }).n, 6);

const b = T.position({ amount: 50000 }, { kind: "property", rate: 0.12, term_months: 12 }, "2026-12-20");
eq("Not yet funded: nothing earned", b.earned, 0);
eq("Not yet funded: projected uses the commitment", b.projectedTotal, 56000);

console.log(fail ? `\n${fail} failed` : "\nAll terms cases pass");
process.exit(fail ? 1 : 0);
