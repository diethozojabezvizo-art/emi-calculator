import { loanSummary, formatINR } from '../lib/finance.js'
import { AnimatedINR, Headline, Row, SplitBar, ToolLayout } from '../components/ui.jsx'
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
          <Headline label="Monthly EMI"><AnimatedINR value={s.emi} /></Headline>
          <dl>
            <Row label="Principal amount" value={formatINR(s.principal)} />
            <Row label="Total interest" value={formatINR(s.totalInterest)} />
            <Row label="Total amount payable" value={formatINR(s.totalPayable)} strong />
          </dl>
          <SplitBar principal={s.principal} interest={s.totalInterest} />
        </>
      }
    />
  )
}
