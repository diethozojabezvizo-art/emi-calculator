import { useState } from 'react'
import { loanSummary, formatINR } from '../lib/finance.js'
import { AnimatedINR, Field, GroupLabel, ToolLayout } from '../components/ui.jsx'
import { LIMITS } from '../lib/limits.js'

function LoanInputs({ name, loan, setLoan }) {
  const set = (key) => (v) => setLoan((l) => ({ ...l, [key]: v }))
  return (
    <>
      <GroupLabel>{name}</GroupLabel>
      <Field label="Loan amount" value={loan.amount} onChange={set('amount')} {...LIMITS.amount} kind="money" />
      <Field label="Interest rate (p.a.)" value={loan.rate} onChange={set('rate')} {...LIMITS.rate} kind="percent" />
      <Field label="Loan tenure" value={loan.years} onChange={set('years')} {...LIMITS.years} kind="years" />
    </>
  )
}

function Column({ name, s, cheaper }) {
  return (
    <div className={`rounded-xl border p-4 sm:p-5 ${cheaper ? 'border-2 border-accent' : 'border-line'}`}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{name}</h3>
        {cheaper && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-on-accent">Cheaper</span>}
      </div>
      <dl className="mt-4 space-y-4 text-sm">
        <div><dt>Monthly EMI</dt><dd className="mt-0.5 text-lg font-semibold sm:text-xl"><AnimatedINR value={s.emi} /></dd></div>
        <div><dt>Total interest</dt><dd className="num mt-0.5 font-medium">{formatINR(s.totalInterest)}</dd></div>
        <div><dt>Total payable</dt><dd className="num mt-0.5 font-medium">{formatINR(s.totalPayable)}</dd></div>
      </dl>
    </div>
  )
}

export default function CompareTool() {
  const [a, setA] = useState({ amount: 2500000, rate: 8.1, years: 20 })
  const [b, setB] = useState({ amount: 2500000, rate: 8.6, years: 20 })
  const sa = loanSummary(a.amount, a.rate, a.years)
  const sb = loanSummary(b.amount, b.rate, b.years)
  const diff = Math.round(sb.totalInterest) - Math.round(sa.totalInterest)
  const winner = diff > 0 ? 'A' : diff < 0 ? 'B' : null

  return (
    <ToolLayout
      title="Compare two loans"
      intro="Put two offers side by side. The one with less total interest is marked as cheaper."
      inputs={
        <>
          <LoanInputs name="Loan A" loan={a} setLoan={setA} />
          <LoanInputs name="Loan B" loan={b} setLoan={setB} />
        </>
      }
      results={
        <>
          <p className="pb-6 text-lg font-medium" aria-live="polite">
            {winner
              ? `Loan ${winner} saves you ${formatINR(Math.abs(diff))} in interest.`
              : 'Both loans cost the same in interest.'}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <Column name="Loan A" s={sa} cheaper={winner === 'A'} />
            <Column name="Loan B" s={sb} cheaper={winner === 'B'} />
          </div>
        </>
      }
    />
  )
}
