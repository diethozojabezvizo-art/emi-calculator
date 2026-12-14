import { useState } from 'react'
import { educationLoan, mbaReturn, formatINR } from '../lib/finance.js'
import { Field, Headline, Reveal, Row, ToolLayout } from '../components/ui.jsx'
import { YearBars } from '../components/visuals.jsx'

// Nifty 50 Total Return index, yearly average since 1995 (NSE Indices, Nifty 50 white paper, Feb 2026).
const MARKET_AVERAGE = 12.7
const YEARS_COUNTED = 10 // years of work after the course that we count
const PAY_RISE = 8 // % a year, the same for both salaries

export default function RoiTool({ edu }) {
  const loan = educationLoan(edu)
  const [cost, setCost] = useState(() => Math.round(loan.taken / 10000) * 10000 || 2000000)
  const [oldSalary, setOldSalary] = useState(600000)
  const [newSalary, setNewSalary] = useState(2000000)
  const courseYears = edu.courseYears
  const r = mbaReturn({
    cost, courseYears, oldSalary, newSalary,
    oldGrowth: PAY_RISE, newGrowth: PAY_RISE, horizon: YEARS_COUNTED, marketReturn: MARKET_AVERAGE,
  })
  const gains = r.flows.slice(courseYears).map((f) => Math.max(f, 0))
  const beats = r.irr !== null && r.irr > MARKET_AVERAGE

  return (
    <ToolLayout
      title="Is the course worth it? (ROI)"
      intro="Enter three numbers to see how soon the higher salary earns back what the course cost you."
      inputs={
        <>
          <Field label="Total course cost (fees + living)" value={cost} onChange={setCost} min={100000} max={10000000} step={10000} kind="money" hint="all of it, loan or not" />
          <Field label="Salary you'd get without the course (per year)" value={oldSalary} onChange={setOldSalary} min={0} max={5000000} step={50000} kind="money" hint="your job now, or with your degree" />
          <Field label="Salary you expect after the course (per year)" value={newSalary} onChange={setNewSalary} min={100000} max={10000000} step={50000} kind="money" />
          <p className="pt-2 text-xs">
            Course length ({courseYears} {courseYears === 1 ? 'year' : 'years'}) comes from the Education loan tab. We assume both salaries rise {PAY_RISE}% a year and count {YEARS_COUNTED} years after the course.
            {oldSalary > 0 && ' The salary you miss while you study counts as part of the cost.'}
          </p>
        </>
      }
      results={
        <>
          <Headline label="The course pays for itself in" note="after you finish, from the extra salary">
            <span className="num">{r.payback === null ? `Over ${YEARS_COUNTED} years` : `${r.payback.toFixed(1)} years`}</span>
          </Headline>
          <Reveal className="border-t border-line py-6">
            <YearBars values={gains} label="Year" />
            <p className="mt-2 text-xs">Extra salary in each year after the course, compared with not doing it.</p>
          </Reveal>
          <dl>
            <Row label="What the course really costs you" value={formatINR(r.invested)} />
            <Row label={`Extra you earn in ${YEARS_COUNTED} years, after paying it back`} value={formatINR(r.totalGain)} strong />
            <Row label="Yearly return on the course" value={r.irr === null ? '—' : `${r.irr.toFixed(1)}%`} strong />
            <Row label="Yearly return of the stock market (Nifty 50)" value={`${MARKET_AVERAGE}%`} />
          </dl>
          <p className="mt-3 text-xs">
            {beats
              ? `The course earns ${r.irr.toFixed(1)}% a year, more than the ${MARKET_AVERAGE}% the same money has earned in the Nifty 50 on average since 1995.`
              : `On these numbers, putting the money in the Nifty 50 (${MARKET_AVERAGE}% a year on average since 1995) would earn more.`}
            {' '}Before tax. Loan interest is on the Education loan tab. Past market returns are no promise.
          </p>
        </>
      }
    />
  )
}
