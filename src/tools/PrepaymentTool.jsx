import { useState } from 'react'
import { prepaymentPlan, formatINR, formatMonths, formatSooner } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { TearCalendar } from '../components/visuals.jsx'
import LoanFields from './LoanFields.jsx'

function Segmented({ value, onChange, options, label }) {
  return (
    <div className="pt-4">
      <p className="pb-2 text-[15px]">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-line p-1">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className={`min-h-9 flex-1 rounded-md px-2 text-sm font-medium transition-colors duration-150 ${value === v ? 'bg-accent text-on-accent' : 'hover:text-head'}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

const EVERY = { once: 'one time', year: 'every year', month: 'every month' }

export default function PrepaymentTool({ loan, setLoan }) {
  const [amount, setAmount] = useState(0)
  const [month, setMonth] = useState(36)
  const [every, setEvery] = useState('once')
  const [lower, setLower] = useState('tenure')
  const [chargePct, setChargePct] = useState(0)
  const months = loan.years * 12
  const maxMonth = Math.max(1, months - 1)
  const when = Math.min(month, maxMonth)
  const payment = Math.min(amount, loan.amount)
  const p = prepaymentPlan(loan.amount, loan.rate, loan.years, { amount: payment, start: when, every, lower, chargePct })
  const hasCharge = chargePct > 0 && payment > 0
  const net = payment > 0 ? (hasCharge ? p.netSaved : Math.max(0, p.interestSaved)) : 0
  const loss = net < 0
  const lowerEmi = lower === 'emi'

  return (
    <ToolLayout
      title="Prepayment planner"
      intro="Pay extra towards your loan, once or regularly, and see how much interest and time you save."
      inputs={
        <>
          <GroupLabel>Your loan</GroupLabel>
          <LoanFields loan={loan} setLoan={setLoan} />
          <GroupLabel>Extra payment</GroupLabel>
          <Segmented label="How often" value={every} onChange={(v) => { setEvery(v); if (v === 'month' && amount > 50000) setAmount(5000) }}
            options={[['once', 'Once'], ['year', 'Every year'], ['month', 'Every month']]} />
          <Field label={every === 'once' ? 'Amount' : `Amount ${EVERY[every]}`} value={payment} onChange={setAmount}
            min={0} max={loan.amount} step={every === 'month' ? 1000 : 10000} kind="money" />
          <Field label={every === 'once' ? 'Paid after EMI number' : 'Starting after EMI number'} value={when} onChange={setMonth}
            min={1} max={maxMonth} step={1} kind="months" hint={`after ${formatMonths(when)}`} />
          <Field label="Prepayment charge" value={chargePct} onChange={setChargePct}
            min={0} max={5} step={0.5} kind="percent" hint="Fixed-rate loans may charge this, plus 18% GST. Floating-rate home loans for individuals usually don't." />
          <Segmented label="What do you want the extra payment to do?" value={lower} onChange={setLower}
            options={[['tenure', 'Finish loan sooner'], ['emi', 'Pay less each month']]} />
          <p className="pt-2 text-sm">
            {payment <= 0
              ? <>Add an extra payment above to see how it changes your loan.</>
              : lowerEmi
              ? <>Same end date, smaller EMI. Your EMI drops from <span className="num">{formatINR(p.emi)}</span> to <span className="num">{formatINR(p.newEmi)}</span>.</>
              : <>Same EMI, loan ends earlier (saves more interest). It ends in {formatMonths(p.newMonths)} instead of {formatMonths(months)}.</>}
          </p>
        </>
      }
      results={
        <>
          <Headline label={loss ? 'You lose after the charge and GST' : hasCharge ? 'Interest saved after charge and GST' : 'Interest saved'} note={payment > 0 ? `by paying ${formatINR(payment)} ${EVERY[every]}, from ${formatMonths(when)} in` : 'Move the amount slider to add an extra payment'}>
            <RollingINR value={Math.abs(net)} />
          </Headline>
          {lowerEmi ? (
            <Reveal className="border-t border-line py-6">
              <p className="text-sm">EMI after your extra payments</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                <span className="num text-accent">{formatINR(p.newEmi)}</span>
                <span className="num ml-3 text-base font-medium line-through opacity-70">{formatINR(p.emi)}</span>
              </p>
            </Reveal>
          ) : (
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
          )}
          <dl>
            {lowerEmi
              ? <Row label="Monthly EMI drops by" value={formatINR(p.emi - p.newEmi)} strong />
              : <Row label="Time saved" value={formatMonths(p.monthsSaved)} strong />}
            {!lowerEmi && <Row label="Loan now ends after" value={formatMonths(p.newMonths)} />}
            {hasCharge && <Row label="Interest saved before charge" value={formatINR(Math.max(0, p.interestSaved))} />}
            {hasCharge && <Row label={`Prepayment charge (${chargePct}%)`} value={formatINR(p.charge)} />}
            {hasCharge && <Row label="GST on charge (18%)" value={formatINR(p.gst)} />}
            {every !== 'once' && <Row label="Total extra you pay" value={formatINR(p.totalPrepaid)} />}
            <Row label="Interest without extra payments" value={formatINR(p.baseInterest)} />
            <Row label="Interest with extra payments" value={formatINR(p.newInterest)} />
          </dl>
          <p className="mt-3 text-xs">Floating-rate home loans for individuals usually have no prepayment charge. Fixed-rate loans may charge a few percent of each extra payment; enter it above if your bank does. Banks add 18% GST on top of the charge, and the saving above already takes both off.</p>
        </>
      }
    />
  )
}
