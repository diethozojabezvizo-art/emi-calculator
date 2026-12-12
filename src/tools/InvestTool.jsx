import { useState } from 'react'
import { investVsPrepay, formatINR, formatMonths } from '../lib/finance.js'
import { Field, GroupLabel, Headline, Reveal, RollingINR, Row, ToolLayout } from '../components/ui.jsx'
import { CompareBars } from '../components/visuals.jsx'
import LoanFields from './LoanFields.jsx'

export default function InvestTool({ loan, setLoan }) {
  const [extra, setExtra] = useState(10000)
  const [ret, setRet] = useState(11)
  const [tax, setTax] = useState(12.5)
  const r = investVsPrepay({ amount: loan.amount, rate: loan.rate, years: loan.years, extra, returnPct: ret, taxPct: tax })
  const investWins = r.invest.corpus >= r.prepay.corpus
  const gap = Math.abs(r.invest.corpus - r.prepay.corpus)

  return (
    <ToolLayout
      title="Invest or prepay?"
      intro="Have some spare money each month? Compare putting it into your loan with investing it (for example in a mutual fund SIP)."
      inputs={
        <>
          <GroupLabel>Your loan</GroupLabel>
          <LoanFields loan={loan} setLoan={setLoan} />
          <GroupLabel>Spare money</GroupLabel>
          <Field label="Extra each month" value={extra} onChange={setExtra} min={1000} max={200000} step={1000} kind="money" />
          <Field label="Expected investment return" value={ret} onChange={setRet} min={0} max={20} step={0.5} kind="percent" />
          <Field label="Tax on investment gains" value={tax} onChange={setTax} min={0} max={30} step={0.5} kind="percent" hint="12.5% for equity funds" />
        </>
      }
      results={
        <>
          <Headline label={investWins ? 'Investing leaves you ahead by' : 'Prepaying leaves you ahead by'} note={`after ${loan.years} years, post-tax`}>
            <RollingINR value={gap} />
          </Headline>
          <Reveal className="border-t border-line">
            <CompareBars a={{ totalPayable: r.prepay.corpus, principal: r.prepay.corpus }} b={{ totalPayable: r.invest.corpus, principal: r.invest.corpus }} />
            <div className="mt-2 grid grid-cols-2 text-center text-sm"><span>Prepay first</span><span>Invest</span></div>
          </Reveal>
          <dl className="mt-4">
            <Row label="Prepay: loan closes" value={`${formatMonths(r.prepay.monthsSaved)} early`} />
            <Row label="Prepay: interest saved" value={formatINR(r.prepay.interestSaved)} />
            <Row label="Prepay: wealth at the end" value={formatINR(r.prepay.corpus)} strong />
            <Row label="Invest: wealth at the end" value={formatINR(r.invest.corpus)} strong />
          </dl>
          <p className="mt-3 text-xs">Prepay: the spare money goes into the loan; once it is closed, the EMI and spare money are invested. Invest: the EMI continues and the spare money is invested from day one. Returns are not guaranteed; prepaying is a sure saving.</p>
        </>
      }
    />
  )
}
