import { useState } from 'react'
import { m } from 'framer-motion'
import { loanSummary, formatINR } from '../lib/finance.js'
import { Field, GroupLabel, Reveal, RollingINR, ToolLayout } from '../components/ui.jsx'
import { CompareBars } from '../components/visuals.jsx'
import { useMotionTokens } from '../components/motion.js'
import { LIMITS } from '../lib/limits.js'

function LoanInputs({ name, loan, setLoan }) {
  const set = (key) => (v) => setLoan((l) => ({ ...l, [key]: v }))
  return (
    <>
      <GroupLabel>{name}</GroupLabel>
      <Field label="Loan amount" value={loan.amount} onChange={set('amount')} {...LIMITS.amount} kind="money" />
      <Field label="Interest rate (per year)" value={loan.rate} onChange={set('rate')} {...LIMITS.rate} kind="percent" />
      <Field label="Loan tenure" value={loan.years} onChange={set('years')} {...LIMITS.years} kind="years" />
    </>
  )
}

function Column({ name, s, cheaper }) {
  const t = useMotionTokens()
  return (
    <div className="relative rounded-xl border border-line p-4 sm:p-5">
      {/* The accent frame and badge slide over to whichever loan is cheaper. */}
      {cheaper && (
        <m.div layoutId="cheaper-frame" transition={t.spring} aria-hidden="true"
          className="pointer-events-none absolute -inset-px rounded-xl border-2 border-accent">
          <span className="absolute -top-2.5 right-3 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-on-accent">Cheaper</span>
        </m.div>
      )}
      <h3 className="font-semibold">{name}{cheaper && <span className="sr-only"> (cheaper)</span>}</h3>
      <dl className="mt-4 space-y-4 text-sm">
        <div><dt>Monthly EMI</dt><dd className="mt-1 text-lg font-semibold sm:text-xl"><RollingINR value={s.emi} /></dd></div>
        <div><dt>Total interest</dt><dd className="num mt-0.5 font-medium">{formatINR(s.totalInterest)}</dd></div>
        <div><dt>Total payable</dt><dd className="num mt-0.5 font-medium">{formatINR(s.totalPayable)}</dd></div>
      </dl>
    </div>
  )
}

export default function CompareTool() {
  const [a, setA] = useState({ amount: 2618000, rate: 6.75, years: 10 })
  const [b, setB] = useState({ amount: 2618000, rate: 6.7, years: 10 })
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
          <Reveal className="text-lg font-medium" as="p">
            <span aria-live="polite">
              {winner ? <>Loan {winner} saves you <span className="num">{formatINR(Math.abs(diff))}</span> in interest.</> : 'Both loans cost the same in interest.'}
            </span>
          </Reveal>
          <Reveal><CompareBars a={sa} b={sb} /></Reveal>
          <Reveal className="mt-2 grid grid-cols-2 gap-3 text-center text-sm sm:gap-4">
            <span>Loan A total</span><span>Loan B total</span>
          </Reveal>
          <Reveal className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
            <Column name="Loan A" s={sa} cheaper={winner === 'A'} />
            <Column name="Loan B" s={sb} cheaper={winner === 'B'} />
          </Reveal>
          <Reveal className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-accent" />Principal</span>
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-body" />Interest</span>
          </Reveal>
        </>
      }
    />
  )
}
