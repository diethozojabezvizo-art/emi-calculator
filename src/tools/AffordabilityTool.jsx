import { useState } from 'react'
import { maxLoanForEmi, formatINR } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { IncomeBar } from '../components/visuals.jsx'
import { LIMITS } from '../lib/limits.js'

export default function AffordabilityTool() {
  const [salary, setSalary] = useState(100000)
  const [existing, setExisting] = useState(10000)
  const [share, setShare] = useState(40)
  const [rate, setRate] = useState(8.5)
  const [years, setYears] = useState(20)

  const budget = (salary * share) / 100 - existing
  const affordableEmi = Math.max(0, budget)
  const maxLoan = maxLoanForEmi(affordableEmi, rate, years * 12)

  return (
    <ToolLayout
      title="Affordability check"
      intro="Find the largest loan you can take while keeping all your EMIs within a safe share of your take-home pay."
      inputs={
        <>
          <GroupLabel>Your income</GroupLabel>
          <Field label="Monthly take-home salary" value={salary} onChange={setSalary} min={10000} max={1000000} step={1000} kind="money" />
          <Field label="Existing EMIs per month" value={existing} onChange={setExisting} min={0} max={500000} step={500} kind="money" />
          <Field label="Safe share of salary for EMIs" value={share} onChange={setShare} min={20} max={60} step={1} kind="percent" hint="40% is a safe limit" />
          <GroupLabel>New loan</GroupLabel>
          <Field label="Interest rate (p.a.)" value={rate} onChange={setRate} {...LIMITS.rate} kind="percent" />
          <Field label="Loan tenure" value={years} onChange={setYears} {...LIMITS.years} kind="years" />
        </>
      }
      results={
        <>
          <Headline label="Maximum loan you can safely take"
            note={budget > 0 ? null : 'Your existing EMIs already use up this share of your salary.'}>
            <RollingINR value={maxLoan} />
          </Headline>
          <Reveal className="border-t border-line py-6">
            <IncomeBar salary={salary} existing={existing} newEmi={affordableEmi} share={share} />
          </Reveal>
          <dl>
            <Row label={`EMI budget (${share}% of salary)`} value={formatINR((salary * share) / 100)} />
            <Row label="Less existing EMIs" value={formatINR(existing)} />
            <Row label="EMI available for new loan" value={formatINR(affordableEmi)} strong />
            <Row label="Left each month after all EMIs" value={formatINR(salary - existing - affordableEmi)} />
          </dl>
        </>
      }
    />
  )
}
