import { useState } from 'react'
import { prepaymentEffect, formatINR, formatMonths, formatSooner } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { TearCalendar } from '../components/visuals.jsx'
import LoanFields from './LoanFields.jsx'

export default function PrepaymentTool({ loan, setLoan }) {
  const [amount, setAmount] = useState(500000)
  const [month, setMonth] = useState(36)
  const months = loan.years * 12
  const maxMonth = Math.max(1, months - 1)
  const when = Math.min(month, maxMonth)
  const payment = Math.min(amount, loan.amount)
  const p = prepaymentEffect(loan.amount, loan.rate, loan.years, payment, when)

  return (
    <ToolLayout
      title="Prepayment planner"
      intro="Make a one-time part payment and see how much interest and time it saves. Your EMI stays the same; the loan ends sooner."
      inputs={
        <>
          <GroupLabel>Your loan</GroupLabel>
          <LoanFields loan={loan} setLoan={setLoan} />
          <GroupLabel>Part payment</GroupLabel>
          <Field label="Part payment amount" value={payment} onChange={setAmount}
            min={10000} max={loan.amount} step={10000} kind="money" />
          <Field label="Paid after month" value={when} onChange={setMonth}
            min={1} max={maxMonth} step={1} kind="months" hint={`after ${formatMonths(when)}`} />
        </>
      }
      results={
        <>
          <Headline label="Interest saved" note={`by paying ${formatINR(payment)} after ${formatMonths(when)}`}>
            <RollingINR value={p.interestSaved} />
          </Headline>
          <Reveal className="border-t border-line pt-7 pb-6">
            <TearCalendar months={p.newMonths} />
            <p className="mt-6 text-xl font-semibold tracking-tight sm:text-2xl" aria-live="polite">
              {p.monthsSaved > 0 ? (
                <><span className="num text-accent">{p.monthsSaved}</span> EMIs gone · debt-free {formatSooner(p.monthsSaved)} sooner</>
              ) : (
                <span className="sr-only">No EMIs saved</span>
              )}
            </p>
            <p className="mt-2 text-xs">Dates assume your first EMI is next month.</p>
          </Reveal>
          <dl>
            <Row label="Time saved" value={formatMonths(p.monthsSaved)} strong />
            <Row label="New loan tenure" value={formatMonths(p.newMonths)} />
            <Row label="Monthly EMI (unchanged)" value={formatINR(p.emi)} />
            <Row label="Interest without part payment" value={formatINR(p.baseInterest)} />
            <Row label="Interest with part payment" value={formatINR(p.newInterest)} />
          </dl>
        </>
      }
    />
  )
}
