import { useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { loanSummary, stepUpEmi, stepUpYears, trueRate, formatINR } from '../lib/finance.js'
import { Field, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { IncomeBar, LoanRing, YearBars } from '../components/visuals.jsx'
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

function Expand({ show, id, children }) {
  const t = useMotionTokens()
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.div key={id} className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: t.enter }}
          exit={{ height: 0, opacity: 0, transition: t.exit }}>
          {children}
        </m.div>
      )}
    </AnimatePresence>
  )
}

/* Copies a link that opens the site with these same loan numbers. */
function ShareLink({ loan }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    const url = `${location.origin}${location.pathname}?amount=${loan.amount}&rate=${loan.rate}&years=${loan.years}`
    try { await navigator.clipboard.writeText(url) } catch { prompt('Copy this link', url) }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button type="button" onClick={copy}
      className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 text-[15px] font-medium text-head transition-colors duration-150 hover:border-head">
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {copied ? <path d="m4 10.5 4 4 8-9" /> : <><path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1" /><path d="M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1" /></>}
      </svg>
      <span aria-live="polite">{copied ? 'Link copied' : 'Copy link to these numbers'}</span>
    </button>
  )
}

// Excel number format with Indian digit grouping (12,34,56,789)
const INR_FORMAT = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0'

/* Downloads the step-up EMI for every year of the loan as an Excel file. */
function StepUpDownload({ loan, growth }) {
  const [state, setState] = useState('idle') // idle | busy | done
  const download = async () => {
    setState('busy')
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser')
      const rows = stepUpYears(loan.amount, loan.rate, loan.years, growth)
      const money = (v) => ({ value: Math.round(v), format: INR_FORMAT })
      const head = (v) => ({ value: v, fontWeight: 'bold' })
      const sum = (k) => rows.reduce((s, r) => s + r[k], 0)
      const data = [
        [head('Loan amount'), money(loan.amount)],
        [head('Interest rate (% per year)'), { value: loan.rate }],
        [head('Tenure (years)'), { value: loan.years }],
        [head('EMI rises each year by (%)'), { value: growth }],
        [],
        ['Year', 'Monthly EMI', 'Paid this year', 'Interest', 'Principal', 'Balance at year end'].map(head),
        ...rows.map((r) => [{ value: r.year }, money(r.emi), money(r.paid), money(r.interest), money(r.principal), money(r.balance)]),
        [head('Total'), null, money(sum('paid')), money(sum('interest')), money(sum('principal')), null],
      ]
      await writeExcelFile(data, { sheet: 'Step-up EMI', columns: [{ width: 26 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 20 }] })
        .toFile(`step-up-emi-${loan.amount}-${loan.rate}pct-${loan.years}y-${growth}pct.xlsx`)
      setState('done')
      setTimeout(() => setState('idle'), 2200)
    } catch {
      setState('idle')
    }
  }
  return (
    <button type="button" onClick={download} disabled={state === 'busy'}
      className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 text-[15px] font-medium text-head transition-colors duration-150 hover:border-head disabled:opacity-60">
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {state === 'done' ? <path d="m4 10.5 4 4 8-9" /> : <path d="M10 3v10m0 0 4-4m-4 4-4-4M4 16h12" />}
      </svg>
      <span aria-live="polite">{state === 'busy' ? 'Preparing…' : state === 'done' ? 'Downloaded' : 'Download step-up EMI (Excel)'}</span>
    </button>
  )
}

export default function EmiTool({ loan, setLoan }) {
  const [stepUp, setStepUp] = useState(false)
  const [growth, setGrowth] = useState(5)
  const [fee, setFee] = useState(0)
  const [check, setCheck] = useState(false)
  const [salary, setSalary] = useState(100000)
  const [existing, setExisting] = useState(0)

  const flat = loanSummary(loan.amount, loan.rate, loan.years)
  const su = stepUpEmi(loan.amount, loan.rate, loan.years, growth)
  const interest = stepUp ? su.totalInterest : flat.totalInterest
  const monthly = stepUp ? su.firstEmi : flat.emi
  const shown = { principal: loan.amount, interest, total: loan.amount + interest }
  const cost = trueRate(loan.amount, loan.rate, flat.months, fee)

  const sharePct = ((existing + monthly) / (salary || 1)) * 100
  const thisPct = (monthly / (salary || 1)) * 100

  return (
    <ToolLayout
      title="Monthly EMI"
      intro="Your monthly instalment for a home, car, personal or education loan, and what the loan really costs."
      inputs={
        <>
          <LoanFields loan={loan} setLoan={setLoan} />
          <Field label="Processing fee and charges" value={fee} onChange={setFee} min={0} max={Math.max(100000, Math.round(loan.amount * 0.03))} step={500} kind="money" hint="₹0 if none" />
          <Toggle on={stepUp} onChange={setStepUp} label="Step-up EMI" hint="Start lower; the EMI rises every year as your salary grows" />
          <Expand show={stepUp} id="growth">
            <Field label="EMI rises each year by" value={growth} onChange={setGrowth} min={1} max={15} step={1} kind="percent" hint="5–10% is common" />
          </Expand>
          <Toggle on={check} onChange={setCheck} label="See how much of your salary goes to EMI" hint="Optional" />
          <Expand show={check} id="salary">
            <Field label="Monthly take-home salary" value={salary} onChange={setSalary} min={10000} max={1000000} step={1000} kind="money" />
            <Field label="EMIs you already pay" value={existing} onChange={setExisting} min={0} max={500000} step={500} kind="money" hint="₹0 if none" />
          </Expand>
        </>
      }
      results={
        <>
          <Headline label={stepUp ? 'First-year EMI' : 'Monthly EMI'}
            note={stepUp ? `rises ${growth}% a year · a flat EMI would be ${formatINR(flat.emi)}` : null}>
            <RollingINR value={monthly} />
          </Headline>
          <Reveal className="flex items-center gap-6 border-t border-line py-6 sm:gap-8">
            <LoanRing principal={shown.principal} interest={shown.interest} />
            <dl className="min-w-0 flex-1 space-y-4">
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-accent" />Loan amount</dt>
                <dd className="num mt-1 font-medium">{formatINR(shown.principal)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-body" />Total interest</dt>
                <dd className="num mt-1 font-medium">{formatINR(shown.interest)}</dd>
              </div>
            </dl>
          </Reveal>
          <Expand show={stepUp} id="bars">
            <div className="border-t border-line py-6">
              <YearBars values={su.emis} />
              <p className="mt-2 text-xs">EMI in each year of the loan.</p>
            </div>
          </Expand>
          <dl>
            {stepUp && <Row label="Last-year EMI" value={formatINR(su.lastEmi)} />}
            {stepUp && <Row label="Extra interest vs a flat EMI" value={formatINR(su.totalInterest - su.flatInterest)} />}
            <Row label="Total you pay the bank" value={formatINR(shown.total + fee)} strong />
            {fee > 0 && <Row label="Money you actually get (after fees)" value={formatINR(loan.amount - fee)} />}
            {fee > 0 && !stepUp && <Row label={`True interest rate with fees (bank says ${loan.rate}%)`} value={`${cost.toFixed(2)}%`} strong />}
          </dl>
          {fee > 0 && !stepUp && <p className="mt-3 text-xs">The fee is paid on day one, so you repay EMIs on money you never got. Use the true rate to compare offers.</p>}
          {stepUp && <p className="mt-3 text-xs">Paying less early on means more interest overall. Not every bank offers step-up EMIs; ask yours.</p>}

          <Expand show={check} id="afford">
            <div className="mt-6 border-t border-line pt-6">
              <p className="text-[15px] text-head">
                {existing > 0
                  ? <>Your EMIs take <span className="num font-semibold">{Math.round(sharePct)}%</span> of your salary. This loan alone takes <span className="num font-semibold">{Math.round(thisPct)}%</span>.</>
                  : <>Your EMI takes <span className="num font-semibold">{Math.round(thisPct)}%</span> of your salary.</>}
              </p>
              <div className="mt-5"><IncomeBar salary={salary} existing={existing} newEmi={monthly} /></div>
              <dl className="mt-4">
                <Row label="Left each month after EMIs" value={formatINR(salary - existing - monthly)} strong />
              </dl>
            </div>
          </Expand>

          <div className="mt-6 flex flex-wrap gap-3">
            <ShareLink loan={loan} />
            {stepUp && <StepUpDownload loan={loan} growth={growth} />}
          </div>
        </>
      }
    />
  )
}
