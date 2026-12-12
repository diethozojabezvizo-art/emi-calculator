import { useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { loanSummary, stepUpEmi, formatINR } from '../lib/finance.js'
import { Field, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { LoanRing, YearBars } from '../components/visuals.jsx'
import { useMotionTokens } from '../components/motion.js'
import LoanFields from './LoanFields.jsx'

function Toggle({ on, onChange, label, hint }) {
  const t = useMotionTokens()
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-4">
      <div>
        <p className="text-[15px] text-head">{label}</p>
        {hint && <p className="mt-0.5 text-xs">{hint}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-accent' : 'bg-line'}`}>
        <m.span className="absolute top-1 left-1 size-5 rounded-full bg-surface shadow-sm"
          animate={{ x: on ? 20 : 0 }} transition={t.spring} />
      </button>
    </div>
  )
}

export default function EmiTool({ loan, setLoan }) {
  const [stepUp, setStepUp] = useState(false)
  const [growth, setGrowth] = useState(1)
  const t = useMotionTokens()
  const flat = loanSummary(loan.amount, loan.rate, loan.years)
  const su = stepUpEmi(loan.amount, loan.rate, loan.years, growth)
  const interest = stepUp ? su.totalInterest : flat.totalInterest
  const shown = { principal: loan.amount, interest, total: loan.amount + interest }

  return (
    <ToolLayout
      title="Monthly EMI"
      intro="Work out the monthly instalment for a home, car, personal or education loan."
      inputs={
        <>
          <LoanFields loan={loan} setLoan={setLoan} />
          <Toggle on={stepUp} onChange={(on) => { setStepUp(on); if (on) setGrowth(1) }} label="Step-up EMI" hint="Start lower; the EMI rises every year as your salary grows" />
          <AnimatePresence initial={false}>
            {stepUp && (
              <m.div key="growth" className="overflow-hidden"
                initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: t.enter }}
                exit={{ height: 0, opacity: 0, transition: t.exit }}>
                <Field label="EMI rises each year by" value={growth} onChange={setGrowth} min={1} max={15} step={1} kind="percent" hint="5–10% is common" />
              </m.div>
            )}
          </AnimatePresence>
        </>
      }
      results={
        <>
          <Headline label={stepUp ? 'First-year EMI' : 'Monthly EMI'}
            note={stepUp ? `rises ${growth}% a year · flat EMI would be ${formatINR(flat.emi)}` : null}>
            <RollingINR value={stepUp ? su.firstEmi : flat.emi} />
          </Headline>
          <Reveal className="flex items-center gap-6 border-t border-line py-6 sm:gap-8">
            <LoanRing principal={shown.principal} interest={shown.interest} />
            <dl className="min-w-0 flex-1 space-y-4">
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-accent" />Principal amount</dt>
                <dd className="num mt-1 font-medium">{formatINR(shown.principal)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-body" />Total interest</dt>
                <dd className="num mt-1 font-medium">{formatINR(shown.interest)}</dd>
              </div>
            </dl>
          </Reveal>
          <AnimatePresence initial={false}>
            {stepUp && (
              <m.div key="bars" className="overflow-hidden"
                initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: t.enter }}
                exit={{ height: 0, opacity: 0, transition: t.exit }}>
                <div className="border-t border-line py-6">
                  <YearBars values={su.emis} />
                  <p className="mt-2 text-xs">EMI in each year of the loan.</p>
                </div>
              </m.div>
            )}
          </AnimatePresence>
          <dl>
            {stepUp && <Row label="Last-year EMI" value={formatINR(su.lastEmi)} />}
            {stepUp && <Row label="Extra interest vs a flat EMI" value={formatINR(su.totalInterest - su.flatInterest)} />}
            <Row label="Total amount payable" value={formatINR(shown.total)} strong />
          </dl>
          {stepUp && <p className="mt-3 text-xs">Paying less early on means more interest overall. Not every bank offers step-up EMIs; ask yours.</p>}
        </>
      }
    />
  )
}
