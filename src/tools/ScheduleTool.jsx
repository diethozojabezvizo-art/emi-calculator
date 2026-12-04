import { useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { loanSummary, yearlySchedule, formatINR } from '../lib/finance.js'
import { Headline, Reveal, RollingINR, ToolLayout } from '../components/ui.jsx'
import { BalanceCurve } from '../components/visuals.jsx'
import { useMotionTokens } from '../components/motion.js'
import LoanFields from './LoanFields.jsx'

// Excel number format with Indian digit grouping (12,34,56,789)
const INR_FORMAT = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0'

export default function ScheduleTool({ loan, setLoan }) {
  const s = loanSummary(loan.amount, loan.rate, loan.years)
  const rows = yearlySchedule(loan.amount, loan.rate, loan.years)
  const [state, setState] = useState('idle') // idle | busy | done
  const t = useMotionTokens()

  async function download() {
    setState('busy')
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser')
      const money = (v) => ({ value: Math.round(v), format: INR_FORMAT })
      const head = (v) => ({ value: v, fontWeight: 'bold' })
      const data = [
        [head('Loan amount'), money(loan.amount)],
        [head('Interest rate (% p.a.)'), { value: loan.rate }],
        [head('Tenure (years)'), { value: loan.years }],
        [head('Monthly EMI'), money(s.emi)],
        [],
        ['Year', 'Principal paid', 'Interest paid', 'Balance left'].map(head),
        ...rows.map((r) => [{ value: r.year }, money(r.principal), money(r.interest), money(r.balance)]),
        [head('Total'), money(s.principal), money(s.totalInterest), null],
      ]
      await writeExcelFile(data, { columns: [{ width: 22 }, { width: 18 }, { width: 18 }, { width: 18 }] })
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
      intro="See how much principal and interest you pay each year, and what is left to repay."
      inputs={<LoanFields loan={loan} setLoan={setLoan} />}
      results={
        <>
          <Headline label="Monthly EMI"><RollingINR value={s.emi} /></Headline>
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
              <caption className="sr-only">Year-by-year repayment schedule</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="py-2.5 pr-2 text-left font-medium">Year</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Principal</th>
                  <th scope="col" className="px-2 py-2.5 font-medium">Interest</th>
                  <th scope="col" className="py-2.5 pl-2 font-medium">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <m.tr key={r.year} className="border-b border-line last:border-0"
                    initial={{ opacity: t.reduce ? 1 : 0 }} animate={{ opacity: 1 }}
                    transition={t.reduce ? t.enter : { duration: 0.3, delay: 0.35 + i * 0.025 }}>
                    <td className="py-2.5 pr-2 text-left">{r.year}</td>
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
