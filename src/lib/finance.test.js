import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  stepUpYears,
  loanSummary, yearlySchedule, prepaymentEffect, maxLoanForEmi, emi, formatINR,
} from './finance.js'

test('reference case: ₹25,00,000 at 8.1% for 24 years', () => {
  const s = loanSummary(2500000, 8.1, 24)
  assert.equal(formatINR(s.emi), '₹19,715')
  assert.equal(formatINR(s.totalInterest), '₹31,78,023')
  assert.equal(formatINR(s.totalPayable), '₹56,78,023')
})

test('yearly schedule repays the loan exactly', () => {
  const rows = yearlySchedule(2500000, 8.1, 24)
  assert.equal(rows.length, 24)
  const principal = rows.reduce((a, r) => a + r.principal, 0)
  const interest = rows.reduce((a, r) => a + r.interest, 0)
  assert.ok(Math.abs(principal - 2500000) < 0.01)
  assert.equal(formatINR(interest), '₹31,78,023')
  assert.ok(rows.at(-1).balance < 0.01)
})

test('prepayment saves interest and months', () => {
  const p = prepaymentEffect(2500000, 8.1, 24, 500000, 36)
  assert.ok(p.interestSaved > 0)
  assert.ok(p.monthsSaved > 0)
  assert.equal(p.newMonths + p.monthsSaved, 288)
  const none = prepaymentEffect(2500000, 8.1, 24, 0, 36)
  assert.ok(Math.abs(none.interestSaved) < 0.01)
})

test('max loan is the inverse of EMI', () => {
  const budget = emi(2500000, 8.1, 288)
  assert.ok(Math.abs(maxLoanForEmi(budget, 8.1, 288) - 2500000) < 0.01)
})

test('Indian digit grouping', () => {
  assert.equal(formatINR(2500000), '₹25,00,000')
  assert.equal(formatINR(123456789), '₹12,34,56,789')
})

import { educationLoan, rateForYear, rateForMonth, tax80E, npv, irr, presentValue, mbaReturn } from './finance.js'

const lump = (amount) => [{ month: 1, amount }]

test('education loan: one amount, interest paid every month = plain EMI, EMIs from year 4', () => {
  const e = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(1000000), payMonthly: 7500, repayYears: 10 })
  assert.equal(e.startYear, 4)
  assert.ok(Math.abs(e.addedToLoan) < 0.01)
  assert.ok(Math.abs(e.startBalance - 1000000) < 0.01)
  assert.equal(formatINR(e.firstEmi), formatINR(emi(1000000, 9, 120)))
  // simple interest over course + 1 year = 3 years, all paid
  assert.ok(Math.abs(e.interestDuringStudy - 1000000 * 0.09 * 3) < 1)
  assert.ok(Math.abs(e.paidDuringStudy - 270000) < 1)
  assert.ok(e.years.at(-1).balance < 1)
})

test('education loan: unpaid interest is simple (no compounding) and added once', () => {
  const e = educationLoan({ rate: 7, courseYears: 2, oneOffs: lump(2620000), repayYears: 15 })
  assert.ok(Math.abs(e.addedToLoan - 2620000 * 0.07 * 3) < 1)
  assert.ok(Math.abs(e.startBalance - 2620000 * 1.21) < 1)
})

test('education loan: interest only on money taken out so far', () => {
  // ₹10,000 at the start of each of 24 months; simple interest to month 36
  const e = educationLoan({ rate: 12, courseYears: 2, regular: 10000, repayYears: 5 })
  let expected = 0
  for (let k = 0; k < 24; k++) expected += 10000 * 0.01 * (36 - k)
  assert.equal(e.taken, 240000)
  assert.ok(Math.abs(e.interestDuringStudy - expected) < 0.01)
  // every 15 days: twice as much money, a little less than twice the interest
  const f = educationLoan({ rate: 12, courseYears: 2, regular: 5000, frequency: 'fortnightly', repayYears: 5 })
  assert.equal(f.taken, 240000)
  assert.ok(f.interestDuringStudy < e.interestDuringStudy)
})

test('education loan: paying more than the interest reduces the loan', () => {
  const e = educationLoan({ rate: 12, courseYears: 1, oneOffs: lump(100000), payMonthly: 2000, repayYears: 5 })
  assert.ok(e.principalPaidDuringStudy > 0)
  assert.ok(e.startBalance < 100000)
})

test('education loan: 3% subsidy on up to ₹10 lakh during the moratorium', () => {
  const small = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(1000000), subsidy: true, repayYears: 10 })
  assert.ok(Math.abs(small.subsidy - 1000000 * 0.03 * 3) < 1)
  assert.ok(Math.abs(small.interestDuringStudy - 1000000 * 0.06 * 3) < 1)
  const big = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(2000000), subsidy: true, repayYears: 10 })
  assert.ok(Math.abs(big.subsidy - 1000000 * 0.03 * 3) < 1)
})

test('education loan: rate changes in any year, as many times as needed', () => {
  const changes = [{ year: 2, rate: 9.25 }, { year: 5, rate: 9.5 }, { year: 6, rate: 9 }, { year: 7, rate: 10 }]
  assert.equal(rateForYear(9, changes, 1), 9)
  assert.equal(rateForYear(9, changes, 4), 9.25)
  assert.equal(rateForYear(9, changes, 6), 9)
  assert.equal(rateForYear(9, changes, 20), 10)
  const e = educationLoan({ rate: 9, rateChanges: changes, courseYears: 2, oneOffs: lump(2000000), repayYears: 10 })
  assert.ok(e.rateChanges && e.maxEmi > e.firstEmi)
  assert.equal(e.maxEmiRate, 10)
  assert.ok(e.years.at(-1).balance < 1)
  // year 2 interest during the course uses 9.25%
  const flat = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(2000000), repayYears: 10 })
  assert.ok(!flat.rateChanges)
  assert.ok(Math.abs(e.interestDuringStudy - flat.interestDuringStudy - 2000000 * 0.0025 * 2) < 1)
})

test('80E: actual interest per year, 8 years from the first interest payment, cess added', () => {
  const e = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(1000000), repayYears: 15 })
  const t = tax80E(e.years, 30)
  assert.equal(t.rows.length, 8)
  assert.equal(t.firstYear, 4)
  const expected = e.years.filter((y) => y.year >= 4 && y.year <= 11).reduce((s, y) => s + y.interest, 0) * 0.312
  assert.ok(Math.abs(t.total - expected) < 0.01)
})

test('80E: paying interest while studying starts the clock; no income then means no saving', () => {
  const e = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(1000000), payMonthly: 2000, repayYears: 15 })
  const t = tax80E(e.years, 30)
  assert.equal(t.firstYear, 1)
  assert.equal(t.lostYears, 2) // the 2 course years; the moratorium year after the course counts
  assert.equal(t.rows.at(-1).year, 8)
  const withIncome = tax80E(e.years, 30, { incomeWhileStudying: true })
  assert.ok(withIncome.total > t.total)
  assert.equal(withIncome.lostYears, 0)
})

test('NPV, IRR and present value', () => {
  assert.ok(Math.abs(presentValue(110, 10, 1) - 100) < 1e-9)
  assert.ok(Math.abs(npv(10, [-100, 110])) < 1e-9)
  assert.ok(Math.abs(irr([-100, 110]) - 10) < 1e-6)
})

test('MBA return gives a payback and positive IRR when salary jumps', () => {
  const r = mbaReturn({ cost: 2600000, courseYears: 2, oldSalary: 600000, newSalary: 2000000, oldGrowth: 8, newGrowth: 10, horizon: 10, marketReturn: 12.7 })
  assert.ok(r.irr > 12.7 && r.npv > 0)
  assert.ok(r.payback > 0 && r.payback < 10)
})

import { stepUpEmi } from './finance.js'

test('step-up EMI: 0% growth equals the flat EMI; growth starts lower and ends higher', () => {
  const same = stepUpEmi(2500000, 8.1, 24, 0)
  assert.equal(formatINR(same.firstEmi), '₹19,715')
  const s = stepUpEmi(2500000, 8.1, 24, 5)
  assert.ok(s.firstEmi < s.flatEmi && s.lastEmi > s.flatEmi)
  assert.ok(Math.abs(s.lastEmi - s.firstEmi * Math.pow(1.05, 23)) < 0.01)
  assert.ok(s.totalInterest > s.flatInterest)
})

import { prepaymentPlan, trueRate, datedSchedule } from './finance.js'

test('part payment once matches the old one-time prepayment maths', () => {
  const a = prepaymentEffect(2500000, 8.1, 24, 500000, 36)
  const b = prepaymentPlan(2500000, 8.1, 24, { amount: 500000, start: 36 })
  assert.ok(Math.abs(a.interestSaved - b.interestSaved) < 1)
  assert.equal(a.newMonths, b.newMonths)
})

test('part payments every year save more than once; lower EMI keeps the end date', () => {
  const once = prepaymentPlan(2500000, 8.1, 24, { amount: 100000, start: 12 })
  const yearly = prepaymentPlan(2500000, 8.1, 24, { amount: 100000, start: 12, every: 'year' })
  const monthly = prepaymentPlan(2500000, 8.1, 24, { amount: 5000, start: 1, every: 'month' })
  assert.ok(yearly.interestSaved > once.interestSaved && yearly.newMonths < once.newMonths)
  assert.ok(monthly.interestSaved > 0)
  const lowerEmi = prepaymentPlan(2500000, 8.1, 24, { amount: 500000, start: 36, lower: 'emi' })
  assert.equal(lowerEmi.newMonths, 288)
  assert.ok(lowerEmi.newEmi < lowerEmi.emi)
  // Keeping the EMI and cutting the tenure saves more interest.
  const lowerTenure = prepaymentPlan(2500000, 8.1, 24, { amount: 500000, start: 36 })
  assert.ok(lowerTenure.interestSaved > lowerEmi.interestSaved && lowerEmi.interestSaved > 0)
})

test('true rate: no fee = stated rate; a fee pushes it up', () => {
  assert.equal(trueRate(1000000, 10, 60, 0), 10)
  const t = trueRate(1000000, 10, 60, 20000)
  assert.ok(t > 10.8 && t < 11)
})

test('dated schedule: financial-year groups add up and the last EMI date is right', () => {
  const d = datedSchedule(2500000, 8.1, 24, '2027-01')
  assert.equal(d.rows.length, 288)
  assert.equal(d.last, 'Dec 2050')
  assert.equal(d.byFy[0].fy, 'FY 2026-27')
  assert.equal(d.byFy[0].emis, 3)
  assert.equal(d.byFy[1].emis, 12)
  const p = d.byFy.reduce((s, g) => s + g.principal, 0)
  assert.ok(Math.abs(p - 2500000) < 1)
})

test('education loan: fees one line per term, other amounts by month, varying interest payments', () => {
  // 3 terms a year: term fees in months 1 and 5
  const a = educationLoan({ rate: 12, courseYears: 2, fees: [400000, 600000], repayYears: 10 })
  const b = educationLoan({ rate: 12, courseYears: 2, oneOffs: [{ month: 1, amount: 400000 }, { month: 5, amount: 600000 }], repayYears: 10 })
  assert.equal(a.taken, 1000000)
  assert.ok(Math.abs(a.startBalance - b.startBalance) < 0.01)
  const c = educationLoan({ rate: 12, courseYears: 2, fees: [400000, 600000], others: [{ month: 8, amount: 80000 }], repayYears: 10 })
  assert.equal(c.taken, 1080000)
  // paying ₹5,000 then ₹4,000 interest in months 1 and 2 = ₹9,000 paid, loan smaller at EMI start by that much
  const d = educationLoan({ rate: 12, courseYears: 2, fees: [400000, 600000], payments: [5000, 4000], repayYears: 10 })
  assert.ok(Math.abs(d.paidDuringStudy + d.principalPaidDuringStudy - 9000) < 0.01)
  // interest is ₹4,000 then ₹3,990, so ₹1,010 of the payments cut the loan itself
  assert.ok(Math.abs(d.principalPaidDuringStudy - 1010) < 0.01)
  assert.ok(a.startBalance - d.startBalance >= 9000)
})

test('education loan: rate changes in any month; keep EMI (loan runs longer) or change EMI (same end date)', () => {
  const base = { rate: 8, courseYears: 2, fees: [500000, 500000], repayYears: 10 }
  // March of year 5 = loan month 51
  assert.equal(rateForMonth(8, [{ month: 51, rate: 9.5 }], 50), 8)
  assert.equal(rateForMonth(8, [{ month: 51, rate: 9.5 }], 51), 9.5)
  const flat = educationLoan(base)
  const emiMode = educationLoan({ ...base, rateChanges: [{ month: 51, rate: 9.5 }], onRateChange: 'emi' })
  const tenure = educationLoan({ ...base, rateChanges: [{ month: 51, rate: 9.5 }], onRateChange: 'tenure' })
  assert.equal(flat.repayMonths, 120)
  assert.equal(emiMode.repayMonths, 120)
  assert.ok(emiMode.maxEmi > flat.firstEmi)
  assert.ok(Math.abs(tenure.maxEmi - flat.firstEmi) < 0.01)
  assert.ok(tenure.repayMonths > 120)
  assert.ok(tenure.totalInterest > emiMode.totalInterest)
  assert.ok(tenure.years.at(-1).balance < 1 && emiMode.years.at(-1).balance < 1)
  // a change during the course counts as simple interest from that month
  const early = educationLoan({ ...base, rateChanges: [{ month: 7, rate: 10 }] })
  assert.ok(early.interestDuringStudy > flat.interestDuringStudy)
})

test('education loan: moratorium after the course can be 0 to 3 years, simple interest throughout', () => {
  const base = { rate: 10, courseYears: 2, oneOffs: lump(1000000), repayYears: 10 }
  const none = educationLoan({ ...base, moratoriumYears: 0 })
  const one = educationLoan({ ...base })
  const three = educationLoan({ ...base, moratoriumYears: 3 })
  const half = educationLoan({ ...base, moratoriumYears: 0.5 })
  assert.equal(none.startYear, 3)
  assert.equal(one.startYear, 4)
  assert.equal(three.startYear, 6)
  assert.equal(half.startYear, 3)
  assert.equal(half.startMonth, 31)
  // simple interest: 10% a year on ₹10 lakh, no compounding
  assert.ok(Math.abs(none.interestDuringStudy - 200000) < 1)
  assert.ok(Math.abs(one.interestDuringStudy - 300000) < 1)
  assert.ok(Math.abs(three.interestDuringStudy - 500000) < 1)
  assert.ok(Math.abs(half.interestDuringStudy - 250000) < 1)
  assert.ok(Math.abs(three.startBalance - 1500000) < 1)
  // each loan year appears once, even when EMIs start mid-year
  const ys = half.years.map((y) => y.year)
  assert.deepEqual(ys, [...new Set(ys)])
  assert.equal(half.years[2].phase, 'emi')
})

test('80E: interest paid in moratorium years after the course counts', () => {
  const e = educationLoan({ rate: 10, courseYears: 2, oneOffs: lump(1000000), payMonthly: 8334, moratoriumYears: 2, repayYears: 10 })
  const t = tax80E(e.years, 30)
  assert.equal(t.firstYear, 1)
  assert.equal(t.rows[0].saved, 0) // studying, no income
  assert.ok(t.rows[2].saved > 0) // year 3: moratorium after the course
})

test('education loan: keep EMI with a falling rate ends the loan sooner', () => {
  const e = educationLoan({ rate: 9, courseYears: 2, oneOffs: lump(1000000), repayYears: 10, rateChanges: [{ month: 49, rate: 7 }], onRateChange: 'tenure' })
  assert.ok(e.repayMonths < e.plannedMonths)
})

test('keep EMI: a rate change after EMIs start leaves the EMI unchanged', () => {
  const base = { rate: 7, courseYears: 2, fees: [400000, 600000], repayYears: 15, moratoriumYears: 1, onRateChange: 'tenure' }
  const plain = educationLoan(base)
  for (const newRate of [6, 8, 9]) {
    const r = educationLoan({ ...base, rateChanges: [{ month: 49, rate: newRate }] })
    assert.ok(Math.abs(r.firstEmi - plain.firstEmi) < 0.01)
    assert.ok(Math.abs(r.maxEmi - r.firstEmi) < 0.01)
    r.years.filter((y) => y.phase === 'emi').forEach((y) => assert.ok(Math.abs(y.emi - r.firstEmi) < 0.01))
  }
  // A change before EMIs start sets the first EMI, then it stays.
  const early = educationLoan({ ...base, rateChanges: [{ month: 13, rate: 9 }] })
  assert.ok(early.firstEmi > plain.firstEmi)
  assert.ok(Math.abs(early.maxEmi - early.firstEmi) < 0.01)
})

test('step-up year table: EMI rises each year, principal adds up, loan cleared', () => {
  const rows = stepUpYears(2618000, 6.75, 10, 5)
  assert.equal(rows.length, 10)
  for (let i = 1; i < rows.length; i++) assert.ok(Math.abs(rows[i].emi / rows[i - 1].emi - 1.05) < 1e-9)
  const principal = rows.reduce((s, r) => s + r.principal, 0)
  assert.ok(Math.abs(principal - 2618000) < 1)
  assert.ok(rows.at(-1).balance < 1)
})

test('prepayment charge: a % of each extra payment plus 18% GST, taken off the interest saved', () => {
  const free = prepaymentPlan(2618000, 6.75, 10, { amount: 500000, start: 36 })
  const p = prepaymentPlan(2618000, 6.75, 10, { amount: 500000, start: 36, chargePct: 2 })
  assert.ok(Math.abs(p.charge - 10000) < 1e-6)
  assert.ok(Math.abs(p.gst - 1800) < 1e-6)
  assert.ok(Math.abs(p.totalCharge - 11800) < 1e-6)
  assert.ok(Math.abs(p.netSaved - (free.interestSaved - 11800)) < 1e-6)
  const big = prepaymentPlan(2618000, 6.75, 10, { amount: 100000, start: 117, chargePct: 5 })
  assert.ok(big.netSaved < 0)
})
