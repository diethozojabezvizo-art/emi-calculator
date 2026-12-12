import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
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

import { educationLoan, tax80E, npv, irr, presentValue, mbaReturn, investVsPrepay } from './finance.js'

test('education loan: one part, no grace, paying all interest = plain EMI', () => {
  const e = educationLoan({ amount: 1000000, parts: 1, courseYears: 2, graceMonths: 0, rate: 9, payDuringStudy: 100, repayYears: 10 })
  assert.ok(Math.abs(e.addedToLoan) < 0.01)
  assert.ok(Math.abs(e.startBalance - 1000000) < 0.01)
  assert.equal(formatINR(e.firstEmi), formatINR(emi(1000000, 9, 120)))
  assert.ok(Math.abs(e.interestDuringStudy - 1000000 * 0.09 * 2) < 1)
  assert.ok(e.years.at(-1).balance < 1)
})

test('education loan: two parts means less study interest than one', () => {
  const base = { amount: 2620000, courseYears: 2, graceMonths: 12, rate: 7, payDuringStudy: 0, repayYears: 15 }
  const one = educationLoan({ ...base, parts: 1 })
  const two = educationLoan({ ...base, parts: 2 })
  // one part: 26.2L × 7% × 3 yrs; two parts: 13.1L × 7% × 3 + 13.1L × 7% × 2
  assert.ok(Math.abs(one.interestDuringStudy - 2620000 * 0.07 * 3) < 1)
  assert.ok(Math.abs(two.interestDuringStudy - (1310000 * 0.07 * 3 + 1310000 * 0.07 * 2)) < 1)
})

test('education loan: rising rate raises the EMI and still repays', () => {
  const e = educationLoan({ amount: 2000000, parts: 2, courseYears: 2, rate: 8, repayYears: 10, risePerYear: 0.25, riseForYears: 4 })
  assert.ok(e.lastEmi > e.firstEmi)
  assert.ok(e.years.at(-1).balance < 1)
  assert.equal(e.years.at(-1).rate, 9)
})

test('80E caps at 8 years and adds cess', () => {
  const t = tax80E([100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000], 30)
  assert.equal(t.rows.length, 8)
  assert.ok(Math.abs(t.total - 8 * 100000 * 0.312) < 0.01)
})

test('NPV, IRR and present value', () => {
  assert.ok(Math.abs(presentValue(110, 10, 1) - 100) < 1e-9)
  assert.ok(Math.abs(npv(10, [-100, 110])) < 1e-9)
  assert.ok(Math.abs(irr([-100, 110]) - 10) < 1e-6)
})

test('MBA return gives a payback and positive IRR when salary jumps', () => {
  const r = mbaReturn({ cost: 2600000, courseYears: 2, oldSalary: 600000, newSalary: 2000000, oldGrowth: 8, newGrowth: 10, horizon: 10, discountRate: 10 })
  assert.ok(r.irr > 10)
  assert.ok(r.payback > 0 && r.payback < 10)
})

test('invest vs prepay: zero return means prepaying wins', () => {
  const r = investVsPrepay({ amount: 2000000, rate: 9, years: 15, extra: 10000, returnPct: 0, taxPct: 0 })
  assert.ok(r.prepay.corpus > r.invest.corpus)
  assert.ok(r.prepay.monthsSaved > 0)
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
