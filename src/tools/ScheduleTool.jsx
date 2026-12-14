import { useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { loanSummary, datedSchedule, formatINR } from '../lib/finance.js'
import { Headline, Reveal, RollingINR, ToolLayout } from '../components/ui.jsx'
import { BalanceCurve } from '../components/visuals.jsx'
import { useMotionTokens } from '../components/motion.js'
import LoanFields from './LoanFields.jsx'

// Excel number format with Indian digit grouping (12,34,56,789)
const INR_FORMAT = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0'

const nextMonth = () => {
  const d = new Date()
  d.setMonth(d.getMonth() + 1, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function ScheduleTool({ loan, setLoan }) {
  const [start, setStart] = useState(nextMonth)
  const s = loanSummary(loan.amount, loan.rate, loan.years)
  const d = datedSchedule(loan.amount, loan.rate, loan.years, /^\d{4}-\d{2}$/.test(start) ? start : nextMonth())
  const rows = d.byFy
  const [state, setState] = useState('idle') // idle | busy | done
  const t = useMotionTokens()

  async function download() {
    setState('busy')
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser')
      const money = (v) => ({ value: Math.round(v), format: INR_FORMAT })
      const head = (v) => ({ value: v, fontWeight: 'bold' })
      const summary = [
        [head('Loan amount'), money(loan.amount)],
        [head('Interest rate (% per year)'), { value: loan.rate }],
        [head('Tenure (years)'), { value: loan.years }],
        [head('Monthly EMI'), money(s.emi)],
        [head('First EMI'), { value: d.rows[0].label }],
        [head('Last EMI'), { value: d.last }],
        [],
        ['Financial year', 'EMIs', 'Principal paid', 'Interest paid', 'Balance left'].map(head),
        ...rows.map((r) => [{ value: r.fy }, { value: r.emis }, money(r.principal), money(r.interest), money(r.balance)]),
        [head('Total'), null, money(s.principal), money(s.totalInterest), null],
      ]
      const monthly = [
        ['EMI no.', 'Month', 'EMI', 'Principal', 'Interest', 'Balance left'].map(head),
        ...d.rows.map((r) => [{ value: r.month }, { value: r.label }, money(r.principal + r.interest), money(r.principal), money(r.interest), money(r.balance)]),
      ]
      await writeExcelFile([
        { data: summary, sheet: 'By year', columns: [{ width: 24 }, { width: 8 }, { width: 18 }, { width: 18 }, { width: 18 }] },
        { data: monthly, sheet: 'Every month', columns: [{ width: 9 }, { width: 12 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 16 }], stickyRowsCount: 1 },
      ])
        .toFile(`emi-schedule-${loan.amount}-${loan.rate}pct-${loan.years}y.xlsx`)
      setState('done')
      setTimeout(() => setState('idle'), 2200)
    } catch {
      setState('idle')
    }
  }

  return (
    <ToolLayout
      title="Repayment schedule"
      intro="See how much of the loan and how much interest you pay each year, what is left, and the date of your last EMI."
      inputs={
        <>
          <LoanFields loan={loan} setLoan={setLoan} />
          <div className="flex items-center justify-between gap-4 py-4">
            <label htmlFor="first-emi" className="text-[15px]">First EMI month</label>
            <input id="first-emi" type="month" value={start} onChange={(e) => setStart(e.target.value)}
              className="num h-11 w-36 shrink-0 rounded-lg border border-line bg-transparent px-3 text-right font-medium text-body outline-none transition-colors duration-150 hover:border-body focus:border-accent sm:w-40" />
          </div>
        </>
      }
      results={
        <>
          <Headline label="Monthly EMI" note={`${d.rows.length} EMIs, from ${d.rows[0].label} to ${d.last}`}><RollingINR value={s.emi} /></Headline>
          <Reveal>
            <m.button
              type="button"
              onClick={download}
              disabled={state === 'busy'}
              whileHover="hover"
              whileTap={{ scale: t.reduce ? 1 : 0.97 }}
              className="flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-lg bg-accent px-5 font-medium text-on-accent disabled:opacity-60 sm:w-auto"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <m.svg key={state === 'done' ? 'tick' : 'arrow'} aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                  initial={{ y: t.reduce ? 0 : -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: t.reduce ? 0 : 14, opacity: 0, transition: t.exit }} transition={t.spring}
                  variants={{ hover: { y: t.reduce ? 0 : 2 } }}>
                  {state === 'done' ? <path d="m4 10.5 4 4 8-9" /> : <path d="M10 3v10m0 0 4-4m-4 4-4-4M4 16h12" />}
                </m.svg>
              </AnimatePresence>
              {state === 'busy' ? 'Preparing…' : state === 'done' ? 'Downloaded' : 'Download as Excel'}
            </m.button>
          </Reveal>
          <Reveal className="mt-8 border-t border-line pt-6">
            <BalanceCurve amount={loan.amount} rate={loan.rate} years={loan.years} />
          </Reveal>
          <Reveal className="mt-8">
            <table className="num w-full text-right text-sm">
              <caption className="pb-3 text-left font-sans text-xs">By financial year (April to March), the same way your bank's interest certificate shows it for tax. The Excel file also has every month.</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-2.5 pr-2 text-left font-medium">Year</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Loan repaid</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Interest</th>
                  <th scope="col" className="py-2.5 pl-2 font-medium">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <m.tr key={r.fy} className="border-b border-line last:border-0"
                    initial={{ opacity: t.reduce ? 1 : 0 }} animate={{ opacity: 1 }}
                    transition={t.reduce ? t.enter : { duration: 0.3, delay: 0.35 + i * 0.025 }}>
                    <td className="py-2.5 pr-2 text-left">{r.fy.slice(3)}{r.emis < 12 && <span className="block text-xs">{r.emis} EMIs</span>}</td>
                    <td className="px-2 py-2.5">{formatINR(r.principal)}</td>
                    <td className="px-2 py-2.5">{formatINR(r.interest)}</td>
                    <td className="py-2.5 pl-2">{formatINR(r.balance)}</td>
                  </m.tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </>
      }
    />
  )
}
