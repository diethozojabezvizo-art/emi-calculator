import { useState } from 'react'
import { loanSummary, yearlySchedule, formatINR } from '../lib/finance.js'
import { AnimatedINR, Headline, ToolLayout } from '../components/ui.jsx'
import LoanFields from './LoanFields.jsx'

// Excel number format with Indian digit grouping (12,34,56,789)
const INR_FORMAT = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0'

export default function ScheduleTool({ loan, setLoan }) {
  const s = loanSummary(loan.amount, loan.rate, loan.years)
  const rows = yearlySchedule(loan.amount, loan.rate, loan.years)
  const [busy, setBusy] = useState(false)

  async function download() {
    setBusy(true)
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
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolLayout
      title="Repayment schedule"
      intro="See how much principal and interest you pay each year, and what is left to repay."
      inputs={<LoanFields loan={loan} setLoan={setLoan} />}
      results={
        <>
          <Headline label="Monthly EMI"><AnimatedINR value={s.emi} /></Headline>
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 font-medium text-on-accent disabled:opacity-60 sm:w-auto"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v10m0 0 4-4m-4 4-4-4M4 16h12" /></svg>
            {busy ? 'Preparing…' : 'Download as Excel'}
          </button>
          <div className="mt-6">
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
                {rows.map((r) => (
                  <tr key={r.year} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-2 text-left">{r.year}</td>
                    <td className="px-2 py-2.5">{formatINR(r.principal)}</td>
                    <td className="px-2 py-2.5">{formatINR(r.interest)}</td>
                    <td className="py-2.5 pl-2">{formatINR(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
    />
  )
}
