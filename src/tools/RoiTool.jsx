import { useState } from 'react'
import { mbaReturn, formatINR } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, Row, ToolLayout } from '../components/ui.jsx'
import { YearBars } from '../components/visuals.jsx'

const yrs = (x) => (x === null ? 'Not within this period' : `${x.toFixed(1)} years after the course`)

export default function RoiTool() {
  const [cost, setCost] = useState(2700000)
  const [courseYears, setCourseYears] = useState(2)
  const [oldSalary, setOldSalary] = useState(600000)
  const [newSalary, setNewSalary] = useState(2000000)
  const [oldGrowth, setOldGrowth] = useState(8)
  const [newGrowth, setNewGrowth] = useState(10)
  const [horizon, setHorizon] = useState(10)
  const [discount, setDiscount] = useState(10)
  const r = mbaReturn({ cost, courseYears, oldSalary, newSalary, oldGrowth, newGrowth, horizon, discountRate: discount })
  const gains = r.flows.slice(courseYears).map((f) => Math.max(f, 0))

  return (
    <ToolLayout
      title="Return on your degree (ROI)"
      intro="Is the course worth it? Counts the fees and the salary you give up while studying, against the higher salary after it."
      inputs={
        <>
          <GroupLabel>Cost</GroupLabel>
          <Field label="Total course cost (fees + living)" value={cost} onChange={setCost} min={100000} max={10000000} step={50000} kind="money" />
          <Field label="Course length" value={courseYears} onChange={setCourseYears} min={1} max={4} step={1} kind="years" />
          <Field label="Salary you give up (per year)" value={oldSalary} onChange={setOldSalary} min={0} max={5000000} step={50000} kind="money" hint="0 if you're a fresher" />
          <GroupLabel>After the course</GroupLabel>
          <Field label="Expected salary (per year)" value={newSalary} onChange={setNewSalary} min={100000} max={10000000} step={50000} kind="money" />
          <Field label="Old salary growth" value={oldGrowth} onChange={setOldGrowth} min={0} max={20} step={0.5} kind="percent" />
          <Field label="New salary growth" value={newGrowth} onChange={setNewGrowth} min={0} max={25} step={0.5} kind="percent" />
          <Field label="Years counted after the course" value={horizon} onChange={setHorizon} min={3} max={30} step={1} kind="years" />
          <Field label="Discount rate" value={discount} onChange={setDiscount} min={0} max={20} step={0.5} kind="percent" hint="return you could earn elsewhere" />
        </>
      }
      results={
        <>
          <Headline label="Return per year (IRR)" note={`over ${horizon} years after the course`}>
            <span className="num">{r.irr === null ? '—' : `${r.irr.toFixed(1)}%`}</span>
          </Headline>
          <Reveal className="border-t border-line py-6">
            <YearBars values={gains} label="Year" />
            <p className="mt-2 text-xs">Extra salary each year compared with not doing the course.</p>
          </Reveal>
          <dl>
            <Row label="Total investment (fees + salary given up)" value={formatINR(r.invested)} />
            <Row label="Net present value (NPV)" value={formatINR(r.npv)} strong />
            <Row label="Pays for itself" value={yrs(r.payback)} strong />
            <Row label="Total extra earnings minus cost" value={formatINR(r.totalGain)} />
          </dl>
          <p className="mt-3 text-xs">Positive NPV means the degree beats putting the money elsewhere at {discount}%. Before tax; salaries are estimates.</p>
        </>
      }
    />
  )
}
