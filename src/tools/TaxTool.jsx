import { useState } from 'react'
import { educationLoan, tax80E, formatINR } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { YearBars } from '../components/visuals.jsx'

export default function TaxTool({ edu }) {
  const [slab, setSlab] = useState(30)
  const [discount, setDiscount] = useState(6)
  const r = educationLoan({ ...edu, parts: Math.min(edu.parts, edu.courseYears) })
  const t = tax80E(r.years.map((y) => y.interest), slab, 4, discount)

  return (
    <ToolLayout
      title="Tax saving (Section 80E)"
      intro="Under the old tax regime, all the interest you pay on an education loan can be deducted from your income for 8 years, with no upper limit. Uses the loan from the Education loan tab."
      inputs={
        <>
          <GroupLabel>Your tax</GroupLabel>
          <Field label="Your income tax slab" value={slab} onChange={setSlab} min={5} max={30} step={5} kind="percent" hint="4% cess is added" />
          <Field label="Today's value at" value={discount} onChange={setDiscount} min={0} max={15} step={0.5} kind="percent" hint="for present value" />
          <GroupLabel>Loan used</GroupLabel>
          <dl className="pt-2">
            <Row label="Loan balance when EMIs start" value={formatINR(r.startBalance)} />
            <Row label="Rate" value={`${edu.rate}%`} />
            <Row label="Repay over" value={`${edu.repayYears} years`} />
          </dl>
          <p className="pt-3 text-xs">Change these on the Education loan tab.</p>
        </>
      }
      results={
        <>
          <Headline label="Total tax saved over 8 years" note={`in the ${slab}% slab`}>
            <RollingINR value={t.total} />
          </Headline>
          <Reveal className="border-t border-line py-6">
            <YearBars values={t.rows.map((x) => x.saved)} />
          </Reveal>
          <dl>
            {t.rows.map((x) => <Row key={x.year} label={`Year ${x.year}: interest ${formatINR(x.interest)}`} value={formatINR(x.saved)} />)}
            <Row label="Present value of the tax saved" value={formatINR(t.presentValue)} strong />
          </dl>
          <p className="mt-3 text-xs">Only the interest part counts, not the principal. The deduction is not available in the new tax regime. Interest you pay during the course is not counted here.</p>
        </>
      }
    />
  )
}
