import { useState } from 'react'
import { loanSummary, formatINR } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { ChangeBeam } from '../components/visuals.jsx'
import LoanFields from './LoanFields.jsx'
import { LIMITS } from '../lib/limits.js'

const signed = (n) => (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + formatINR(Math.abs(n))

export default function RateChangeTool({ loan, setLoan }) {
  const [newRate, setNewRate] = useState(8.6)
  const now = loanSummary(loan.amount, loan.rate, loan.years)
  const next = loanSummary(loan.amount, newRate, loan.years)
  const change = newRate - loan.rate
  const diff = next.emi - now.emi
  const label = Math.abs(change) < 0.001
    ? 'Same rate as today'
    : `Rate ${change > 0 ? 'up' : 'down'} by ${Math.abs(change).toFixed(2)}%`

  return (
    <ToolLayout
      title="Rate change check"
      intro="Banks move floating rates with the repo rate. See what a rise or cut does to your EMI if the tenure stays the same."
      inputs={
        <>
          <GroupLabel>Your loan today</GroupLabel>
          <LoanFields loan={loan} setLoan={setLoan} />
          <GroupLabel>New rate</GroupLabel>
          <Field label="New interest rate (p.a.)" value={newRate} onChange={setNewRate} {...LIMITS.rate} kind="percent" hint={label} />
        </>
      }
      results={
        <>
          <Headline label={`New EMI at ${newRate}%`} note={label}><RollingINR value={next.emi} /></Headline>
          <Reveal className="border-t border-line py-6">
            <ChangeBeam pct={(diff / (now.emi || 1)) * 100} />
          </Reveal>
          <dl>
            <Row label={`Current EMI at ${loan.rate}%`} value={formatINR(now.emi)} />
            <Row label="Change per month" value={signed(diff)} strong />
            <Row label="Change in total interest" value={signed(next.totalInterest - now.totalInterest)} />
            <Row label="New total payable" value={formatINR(next.totalPayable)} />
          </dl>
        </>
      }
    />
  )
}
