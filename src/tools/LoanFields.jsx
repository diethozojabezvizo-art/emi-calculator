import { Field } from '../components/ui.jsx'
import { LIMITS } from '../lib/limits.js'

export default function LoanFields({ loan, setLoan }) {
  const set = (key) => (v) => setLoan((l) => ({ ...l, [key]: v }))
  return (
    <>
      <Field label="Loan amount" value={loan.amount} onChange={set('amount')} {...LIMITS.amount} kind="money" />
      <Field label="Interest rate (per year)" value={loan.rate} onChange={set('rate')} {...LIMITS.rate} kind="percent" />
      <Field label="Loan tenure" value={loan.years} onChange={set('years')} {...LIMITS.years} kind="years" />
    </>
  )
}
