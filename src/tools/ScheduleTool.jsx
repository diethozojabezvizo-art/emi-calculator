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
  const SHOWN = 15
  const first = d.rows.slice(0, SHOWN)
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
        { data: monthly, sheet: 'Every month', columns: [{ width: 9 }, { width: 12 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 16 }], stickyRowsCount: 1 },
        { data: summary, sheet: 'By year', columns: [{ width: 24 }, { width: 8 }, { width: 18 }, { width: 18 }, { width: 18 }] },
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
      intro="See how much of each EMI goes to the loan and how much to interest, what is left, and the date of your last EMI."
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
              <caption className="pb-3 text-left font-sans text-xs">Month by month, {first.length < d.rows.length ? `your first ${first.length} EMIs` : 'every EMI'}. Financial years run April to March, the way your bank's interest certificate shows them for tax.</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-2.5 pr-2 text-left font-medium">No.</th>
                  <th scope="col" className="px-2 py-2.5 text-left font-medium">Month</th>
                  <th scope="col" className="hidden px-2 py-2.5 font-medium sm:table-cell">EMI</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Principal</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Interest</th>
                  <th scope="col" className="py-2.5 pl-2 font-medium">Balance left</th>
                </tr>
              </thead>
              <tbody>
                {first.flatMap((r, i) => {
                  const cells = [
                    <m.tr key={r.month} className="border-b border-line last:border-0"
                      initial={{ opacity: t.reduce ? 1 : 0 }} animate={{ opacity: 1 }}
                      transition={t.reduce ? t.enter : { duration: 0.3, delay: 0.35 + i * 0.02 }}>
                      <td className="py-2.5 pr-2 text-left">{r.month}</td>
                      <td className="px-2 py-2.5 text-left">{r.label}</td>
                      <td className="hidden px-2 py-2.5 sm:table-cell">{formatINR(r.principal + r.interest)}</td>
                      <td className="px-2 py-2.5">{formatINR(r.principal)}</td>
                      <td className="px-2 py-2.5">{formatINR(r.interest)}</td>
                      <td className="py-2.5 pl-2">{formatINR(r.balance)}</td>
                    </m.tr>,
                  ]
                  if (i === 0 || r.fy !== first[i - 1].fy) {
                    cells.unshift(
                      <tr key={`fy-${r.fy}`} className="border-b border-line">
                        <th scope="rowgroup" colSpan={6} className="pt-4 pb-1.5 text-left font-sans text-xs font-semibold uppercase tracking-wider">{r.fy}</th>
                      </tr>,
                    )
                  }
                  return cells
                })}
              </tbody>
            </table>
            {first.length < d.rows.length && (
              <p className="mt-3 text-sm">The full schedule, every month to {d.last}, is in the Excel file above.</p>
            )}
          </Reveal>
        </>
      }
    />
  )
}
