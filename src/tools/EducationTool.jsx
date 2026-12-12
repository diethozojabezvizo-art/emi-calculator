import { useState } from 'react'
import { educationLoan, formatINR, formatMonths } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { LoanTimeline } from '../components/visuals.jsx'
import { LIMITS } from '../lib/limits.js'

export default function EducationTool({ edu, setEdu }) {
  const set = (key) => (v) => setEdu((e) => ({ ...e, [key]: v }))
  const [more, setMore] = useState(false)
  const parts = Math.min(edu.parts, edu.courseYears)
  const r = educationLoan({ ...edu, parts })
  const rises = edu.risePerYear > 0 && edu.riseForYears > 0

  return (
    <ToolLayout
      title="Education loan planner"
      intro="For MBA and other study loans: money paid out in parts, interest while you study, a grace period before EMIs, and floating rates that can rise."
      inputs={
        <>
          <GroupLabel>Your loan</GroupLabel>
          <Field label="Total loan amount" value={edu.amount} onChange={set('amount')} min={100000} max={10000000} step={10000} kind="money" />
          <Field label="Interest rate (p.a.)" value={edu.rate} onChange={set('rate')} {...LIMITS.rate} kind="percent" />
          <GroupLabel>Course and moratorium</GroupLabel>
          <Field label="Course length" value={edu.courseYears} onChange={set('courseYears')} min={1} max={5} step={1} kind="years" />
          <Field label="Paid out in" value={parts} onChange={set('parts')} min={1} max={edu.courseYears} step={1} kind="count" unit={parts === 1 ? 'part' : 'parts'} hint="one part each year" />
          <Field label="Interest you pay while studying" value={edu.payDuringStudy} onChange={set('payDuringStudy')} min={0} max={100} step={5} kind="percent" hint="the rest is added to the loan" />
          <GroupLabel>Repayment</GroupLabel>
          <Field label="Repay over" value={edu.repayYears} onChange={set('repayYears')} min={1} max={20} step={1} kind="years" />
          {/* Phones: the less-used sliders sit behind "More options". Laptops: always shown. */}
          <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more}
            className="mt-2 flex min-h-11 w-full items-center justify-between border-t border-line pt-4 text-[15px] font-medium text-accent md:hidden">
            {more ? 'Fewer options' : 'More options'}
            <svg viewBox="0 0 20 20" className={`size-4 transition-transform duration-300 ${more ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
          </button>
          <div className={`${more ? 'block' : 'hidden'} md:block`}>
            <Field label="Grace period after the course" value={edu.graceMonths} onChange={set('graceMonths')} min={0} max={24} step={1} kind="months" hint="usually 12 months" />
            <Field label="Floating rate rise each year" value={edu.risePerYear} onChange={set('risePerYear')} min={0} max={1} step={0.05} kind="percent" hint="0 = rate stays the same" />
            <Field label="Rate keeps rising for" value={edu.riseForYears} onChange={set('riseForYears')} min={0} max={10} step={1} kind="years" />
          </div>
        </>
      }
      results={
        <>
          <Headline label="EMI when repayment starts" note={`after ${formatMonths(r.studyMonths)} of study and grace`}>
            <RollingINR value={r.firstEmi} />
          </Headline>
          <Reveal className="border-t border-line py-6">
            <LoanTimeline courseYears={edu.courseYears} graceMonths={edu.graceMonths} repayYears={edu.repayYears} tranches={r.tranches} />
          </Reveal>
          <dl>
            {rises && <Row label={`Highest EMI (at ${(edu.rate + edu.risePerYear * Math.min(edu.riseForYears, edu.repayYears - 1)).toFixed(2)}%)`} value={formatINR(r.lastEmi)} strong />}
            <Row label="Interest while studying (simple interest)" value={formatINR(r.interestDuringStudy)} />
            <Row label="You pay it during the course" value={formatINR(r.paidDuringStudy)} />
            <Row label="Added to your loan when EMIs start" value={formatINR(r.addedToLoan)} />
            <Row label="Loan balance when EMIs start" value={formatINR(r.startBalance)} strong />
            <Row label="Interest during EMIs" value={formatINR(r.repayInterest)} />
            <Row label="Total interest" value={formatINR(r.totalInterest)} strong />
            <Row label="Total you pay the bank" value={formatINR(r.totalPaid)} />
          </dl>
          <Reveal className="border-t border-line pt-6">
            <Field label="Discount rate (inflation or return)" value={edu.discountRate} onChange={set('discountRate')} min={0} max={15} step={0.5} kind="percent" />
            <dl>
              <Row label="Present value of everything you pay" value={formatINR(r.presentValue)} strong />
            </dl>
            <p className="mt-2 text-xs">Present value turns future payments into today's money. Below the loan amount means inflation makes the loan cheaper in real terms.</p>
          </Reveal>
        </>
      }
    />
  )
}
