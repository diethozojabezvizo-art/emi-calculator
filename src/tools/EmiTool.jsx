import { loanSummary, formatINR } from '../lib/finance.js'
import { Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { LoanRing } from '../components/visuals.jsx'
import LoanFields from './LoanFields.jsx'

export default function EmiTool({ loan, setLoan }) {
  const s = loanSummary(loan.amount, loan.rate, loan.years)
  return (
    <ToolLayout
      title="EMI calculator"
      intro="Work out the monthly instalment for a home, car or personal loan."
      inputs={<LoanFields loan={loan} setLoan={setLoan} />}
      results={
        <>
          <Headline label="Monthly EMI"><RollingINR value={s.emi} /></Headline>
          <Reveal className="flex items-center gap-6 border-t border-line py-6 sm:gap-8">
            <LoanRing principal={s.principal} interest={s.totalInterest} />
            <dl className="min-w-0 flex-1 space-y-4">
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-accent" />Principal amount</dt>
                <dd className="num mt-1 font-medium">{formatINR(s.principal)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-body" />Total interest</dt>
                <dd className="num mt-1 font-medium">{formatINR(s.totalInterest)}</dd>
              </div>
            </dl>
          </Reveal>
          <dl>
            <Row label="Total amount payable" value={formatINR(s.totalPayable)} strong />
          </dl>
        </>
      }
    />
  )
}
