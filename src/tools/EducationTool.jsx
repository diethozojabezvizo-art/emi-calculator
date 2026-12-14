import { useId, useState } from 'react'
import { educationLoan, rateForMonth, tax80E, formatMonths, formatINR, SUBSIDY_CAP, TERMS_PER_YEAR } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { LoanTimeline, YearBars } from '../components/visuals.jsx'
import { LIMITS } from '../lib/limits.js'

const boxCls = 'flex h-11 items-center rounded-lg border border-line px-3 transition-colors duration-150 focus-within:border-accent hover:border-body'
const inputCls = 'num w-full min-w-0 bg-transparent text-right font-medium text-body outline-none'
const selectCls = 'h-11 rounded-lg border border-line bg-surface px-2 text-[15px] text-body outline-none transition-colors duration-150 hover:border-body focus:border-accent'

/* A small number box (no slider) for rows that can be added and removed. */
function NumberBox({ value, onChange, min, max, kind = 'money', label, className = '' }) {
  const [draft, setDraft] = useState(null)
  const show = (v) => (kind === 'money' ? formatINR(v) : String(Number(v.toFixed(2))))
  const commit = (text) => {
    const n = parseFloat(String(text).replace(/[^\d.]/g, ''))
    if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, kind === 'money' ? Math.round(n) : n)))
    setDraft(null)
  }
  return (
    <div className={`${boxCls} ${className}`}>
      <input aria-label={label} inputMode="decimal" autoComplete="off" className={inputCls}
        value={draft ?? show(value)}
        onFocus={(e) => { setDraft(show(value)); requestAnimationFrame(() => e.target.select()) }}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.,₹]/g, ''))}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      {kind === 'percent' && <span className="pl-1" aria-hidden="true">%</span>}
    </div>
  )
}

function RemoveButton({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-full text-body transition-colors duration-150 hover:text-head">
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
    </button>
  )
}

function AddButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className="mt-1 flex min-h-11 items-center gap-2 text-[15px] font-medium text-accent">
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
      {children}
    </button>
  )
}

function Check({ checked, onChange, children }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3 py-3">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 shrink-0 accent-[var(--c-accent)]" />
      <label htmlFor={id} className="text-[15px]">{children}</label>
    </div>
  )
}

function Segmented({ value, onChange, options, label }) {
  return (
    <div>
      <p className="pb-2 text-[15px]">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-line p-1">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className={`min-h-9 flex-1 rounded-md px-2 text-sm font-medium transition-colors duration-150 ${value === v ? 'bg-accent text-on-accent' : 'hover:text-head'}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

const monthName = (m) => `Month ${m} (year ${Math.ceil(m / 12)})`

export default function EducationTool({ edu, setEdu }) {
  const set = (key) => (v) => setEdu((e) => ({ ...e, [key]: v }))
  const [slab, setSlab] = useState(30)
  const [incomeWhileStudying, setIncomeWhileStudying] = useState(false)
  const r = educationLoan(edu)
  const t = tax80E(r.years, slab, { incomeWhileStudying })
  const lastYear = r.startYear + edu.repayYears - 1
  const courseMonths = edu.courseYears * 12
  const maxTerms = edu.courseYears * TERMS_PER_YEAR

  // 1. Fees: one line per term, each with its own slider.
  const fees = edu.fees
  const setFee = (i) => (v) => set('fees')(fees.map((f, j) => (j === i ? v : f)))
  const addFee = () => set('fees')([...fees, fees.at(-1) ?? 400000])
  // 2. Other amounts taken when needed (laptop, living costs).
  const others = edu.others
  const setOther = (i, patch) => set('others')(others.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  const addOther = () => {
    const prev = others.at(-1)
    set('others')([...others, { month: Math.min(courseMonths, prev ? prev.month + 1 : 1), amount: 50000 }])
  }
  // 3. Rate changes: any number of rows, each "from year N, month M, rate X%".
  const changes = edu.rateChanges.map((c) => ({ month: c.month ?? (c.year - 1) * 12 + 1, rate: c.rate }))
  const setChange = (i, patch) => set('rateChanges')(changes.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const addChange = () => {
    // The first change starts a year into EMIs, since the choice below only matters after the first EMI.
    const prev = changes.at(-1)
    const month = Math.min(lastYear * 12, prev ? prev.month + 12 : r.startMonth + 12)
    set('rateChanges')([...changes, { month, rate: rateForMonth(edu.rate, changes, month) }])
  }
  const yearOf = (m) => Math.ceil(m / 12)
  const monthIn = (m) => ((m - 1) % 12) + 1
  const keepEmi = edu.onRateChange === 'tenure'
  const longer = r.repayMonths - r.plannedMonths

  // 5. Interest paid: one line per month, the actual amount paid that month.
  const payments = edu.payments
  const setPayment = (i) => (v) => set('payments')(payments.map((p, j) => (j === i ? v : p)))
  const addPayment = () => set('payments')([...payments, payments.at(-1) ?? 5000])
  const paidSoFar = payments.slice(0, r.moratoriumMonths).reduce((s, p) => s + p, 0)

  return (
    <ToolLayout
      title="Education loan planner"
      intro="Add your fees and anything else you borrow, as you take it. You pay no EMIs while you study or during the moratorium after the course."
      inputs={
        <>
          <GroupLabel>Fees</GroupLabel>
          {fees.map((f, i) => (
            <div key={i}>
              <Field label={`Term ${i + 1} fee`} value={f} onChange={setFee(i)} min={0} max={5000000} step={10000} kind="money"
                hint={i >= maxTerms ? 'after the course ends, not counted' : undefined} />
              {i === fees.length - 1 && fees.length > 1 && (
                <button type="button" onClick={() => set('fees')(fees.slice(0, -1))} className="-mt-2 min-h-9 text-sm text-body hover:text-head">Remove term {i + 1}</button>
              )}
            </div>
          ))}
          {fees.length < maxTerms && <AddButton onClick={addFee}>Add next term's fee</AddButton>}

          <GroupLabel>Other loans</GroupLabel>
          {others.length === 0 && <p className="pt-3 text-xs">Anything else you borrow, like a laptop or living costs. Add each amount when you take it.</p>}
          {others.map((o, i) => (
            <div key={i} className="flex items-center gap-2 py-1.5">
              <select aria-label="When" className={`${selectCls} min-w-0 flex-1`} value={o.month}
                onChange={(e) => setOther(i, { month: Number(e.target.value) })}>
                {Array.from({ length: Math.max(courseMonths, o.month) }, (_, k) => k + 1).map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
              </select>
              <NumberBox label="Amount" value={o.amount} onChange={(v) => setOther(i, { amount: v })} min={0} max={10000000} className="w-36 shrink-0 sm:w-40" />
              <RemoveButton label="Remove this amount" onClick={() => set('others')(others.filter((_, j) => j !== i))} />
            </div>
          ))}
          <AddButton onClick={addOther}>Add an amount</AddButton>
          <dl className="pt-2"><Row label="Total loan you take" value={formatINR(r.taken)} strong /></dl>

          <GroupLabel>Interest rate</GroupLabel>
          <Field label="Interest rate (per year)" value={edu.rate} onChange={set('rate')} {...LIMITS.rate} kind="percent" />
          {changes.map((c, i) => (
            <div key={i} className="flex items-center gap-2 py-1.5">
              <select aria-label="From year" className={`${selectCls} min-w-0 flex-1`} value={yearOf(c.month)}
                onChange={(e) => setChange(i, { month: (Number(e.target.value) - 1) * 12 + monthIn(c.month) })}>
                {Array.from({ length: Math.max(lastYear, yearOf(c.month)) }, (_, k) => k + 1).map((y) => (
                  <option key={y} value={y}>Year {y}{y <= edu.courseYears ? ' (studying)' : y < r.startYear ? ' (moratorium)' : ''}</option>
                ))}
              </select>
              <select aria-label="Month" className={`${selectCls} w-24 shrink-0`} value={monthIn(c.month)}
                onChange={(e) => setChange(i, { month: (yearOf(c.month) - 1) * 12 + Number(e.target.value) })}>
                {Array.from({ length: 12 }, (_, k) => k + 1).map((m) => <option key={m} value={m}>Month {m}</option>)}
              </select>
              <NumberBox label="New rate" kind="percent" value={c.rate} onChange={(v) => setChange(i, { rate: v })} min={LIMITS.rate.min} max={LIMITS.rate.max} className="w-24 shrink-0" />
              <RemoveButton label="Remove this rate change" onClick={() => set('rateChanges')(changes.filter((_, j) => j !== i))} />
            </div>
          ))}
          <AddButton onClick={addChange}>Add a rate change</AddButton>
          {changes.length > 0 && (
            <div className="pt-3">
              <Segmented label="When the rate changes" value={edu.onRateChange} onChange={set('onRateChange')}
                options={[['emi', 'Change EMI, same end date'], ['tenure', 'Keep EMI, loan ends earlier or later']]} />
              <p className="pt-2 text-sm">
                {keepEmi
                  ? r.rateChanges ? `At ${r.maxEmiRate}% your EMI no longer covers the interest, so it goes up to ${formatINR(r.maxEmi)}.`
                  : (longer > 0 ? `Your EMI stays the same and the loan runs ${formatMonths(longer)} longer.` : longer < 0 ? `Your EMI stays the same and the loan ends ${formatMonths(-longer)} sooner.` : 'Your EMI stays the same.')
                  : (r.rateChanges ? `Same end date. Your EMI goes up to ${formatINR(r.maxEmi)} at ${r.maxEmiRate}%.` : 'Same end date. Your EMI moves with the rate.')}
              </p>
              <p className="pt-1 text-xs">This applies to rate changes after your first EMI. A change before that sets your first EMI.</p>
            </div>
          )}
          <Check checked={edu.subsidy} onChange={set('subsidy')}>
            I get the PM-Vidyalaxmi 3% interest subsidy (until EMIs start, on up to {formatINR(SUBSIDY_CAP)})
          </Check>

          <GroupLabel>Course length</GroupLabel>
          <Field label="Course length" value={edu.courseYears} onChange={set('courseYears')} min={1} max={5} step={1} kind="years" />

          <GroupLabel>Interest you've paid</GroupLabel>
          {payments.length === 0 && <p className="pt-3 text-xs">Paying some interest while you study? Add what you paid each month. Interest you don't pay is added to the loan when EMIs start, and anything above the interest cuts the loan.</p>}
          {payments.map((p, i) => (
            <div key={i} className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 text-[15px]">{monthName(i + 1)}</span>
              <NumberBox label={`Interest paid in month ${i + 1}`} value={p} onChange={setPayment(i)} min={0} max={1000000} className="w-36 shrink-0 sm:w-40" />
              {i === payments.length - 1
                ? <RemoveButton label="Remove this month" onClick={() => set('payments')(payments.slice(0, -1))} />
                : <span className="size-11 shrink-0" aria-hidden="true" />}
            </div>
          ))}
          {payments.length < r.moratoriumMonths && <AddButton onClick={addPayment}>Add next month</AddButton>}
          {payments.length > 0 && <dl className="pt-2"><Row label="Total interest paid so far" value={formatINR(paidSoFar)} strong /></dl>}

          <GroupLabel>Repayment</GroupLabel>
          <Field label="Moratorium after course" value={edu.moratoriumYears ?? 1} onChange={set('moratoriumYears')} min={0} max={3} step={0.5} kind="years" hint={`EMIs start in month ${monthIn(r.startMonth)} of year ${r.startYear}`} />
          <Field label="Repay over" value={edu.repayYears} onChange={set('repayYears')} min={1} max={15} step={1} kind="years" />
        </>
      }
      results={
        <>
          <Headline label="EMI when repayment starts" note={`from year ${r.startYear}, after ${edu.courseYears} ${edu.courseYears === 1 ? 'year' : 'years'} of course${r.graceMonths ? ` and ${formatMonths(r.graceMonths)} of moratorium` : ', with no moratorium'}`}>
            <RollingINR value={r.firstEmi} />
          </Headline>
          <Reveal className="border-t border-line py-6">
            <LoanTimeline courseYears={edu.courseYears} graceMonths={r.graceMonths} repayYears={edu.repayYears} tranches={r.oneOffs.map((o) => ({ month: o.month - 1, amount: o.amount }))} />
          </Reveal>
          <dl>
            {r.rateChanges && <Row label={`Highest EMI (at ${r.maxEmiRate}%)`} value={formatINR(r.maxEmi)} strong />}
            {r.repayMonths !== r.plannedMonths && <Row label="EMIs now run for" value={`${formatMonths(r.repayMonths)} (not ${formatMonths(r.plannedMonths)})`} strong />}
            <Row label="Loan you take" value={formatINR(r.taken)} />
            <Row label="Interest before EMIs start" value={formatINR(r.interestDuringStudy)} />
            {edu.subsidy && <Row label="Saved by the subsidy" value={formatINR(r.subsidy)} />}
            {r.paidDuringStudy > 0.5 && <Row label="You paid while studying" value={formatINR(r.paidDuringStudy + r.principalPaidDuringStudy)} />}
            {r.principalPaidDuringStudy > 0.5 && <Row label="Of that, more than the interest (cuts the loan)" value={formatINR(r.principalPaidDuringStudy)} />}
            <Row label="Loan when EMIs start" value={formatINR(r.startBalance)} strong />
            <Row label="Total interest" value={formatINR(r.totalInterest)} strong />
            <Row label="Total you pay the bank" value={formatINR(r.totalPaid)} />
            <Row label="Number of EMIs you pay" value={`${r.repayMonths} EMIs`} />
          </dl>

          {/* Section 80E, worked out from the interest this loan actually charges each year. */}
          <Reveal className="mt-8 border-t border-line pt-8">
            <h3 className="text-lg font-semibold tracking-tight">Tax saving (Section 80E)</h3>
            <p className="mt-1.5 text-sm">Under the old tax regime, all the interest you pay on this loan cuts your taxable income, with no limit, for 8 years.</p>
            <Field label="Your income tax slab" value={slab} onChange={setSlab} min={5} max={30} step={5} kind="percent" hint="4% cess is added" />
            {paidSoFar > 0 && (
              <Check checked={incomeWhileStudying} onChange={setIncomeWhileStudying}>I have taxable income while studying</Check>
            )}
          </Reveal>
          <Headline label="Total tax saved" note={t.firstYear ? `loan years ${t.firstYear} to ${t.rows.at(-1).year}, in the ${slab}% slab` : 'no interest paid yet'}>
            <RollingINR value={t.total} />
          </Headline>
          {t.rows.length > 0 && (
            <Reveal className="border-t border-line py-6">
              <YearBars values={t.rows.map((x) => x.saved)} start={t.firstYear} />
            </Reveal>
          )}
          <dl>
            {t.rows.map((x) => (
              <Row key={x.year} label={`Year ${x.year}${x.phase === 'study' ? ' (studying)' : ''}: interest ${formatINR(x.interest)}`} value={formatINR(x.saved)} />
            ))}
          </dl>
          <p className="mt-3 text-xs">
            Only interest counts, not the principal. Years are loan years, not April to March.
            {t.lostYears > 0 && ` Paying interest while studying starts the 8-year clock early. With no taxable income then, ${t.lostYears} of the 8 years save nothing.`}
          </p>
        </>
      }
    />
  )
}
