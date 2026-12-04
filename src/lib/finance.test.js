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
