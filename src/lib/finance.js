// Core loan maths. Totals use the unrounded EMI (as banks quote them);
// only the displayed EMI is rounded to the nearest rupee.

export function emi(principal, annualRate, months) {
  if (principal <= 0 || months <= 0) return 0
  const r = annualRate / 12 / 100
  if (r === 0) return principal / months
  const f = Math.pow(1 + r, months)
  return (principal * r * f) / (f - 1)
}

export function loanSummary(principal, annualRate, years) {
  const months = Math.round(years * 12)
  const monthly = emi(principal, annualRate, months)
  const total = monthly * months
  return { emi: monthly, months, principal, totalInterest: total - principal, totalPayable: total }
}

// Month-by-month amortisation with an optional one-time part payment
// made right after the EMI of month `prepayMonth`. The EMI stays the same,
// so a part payment shortens the loan.
export function amortise(principal, annualRate, months, prepay = 0, prepayMonth = 0) {
  const r = annualRate / 12 / 100
  const monthly = emi(principal, annualRate, months)
  const rows = []
  let balance = principal
  for (let m = 1; balance > 0.005 && m <= months; m++) {
    const interest = balance * r
    let principalPaid = Math.min(monthly - interest, balance)
    balance -= principalPaid
    let extra = 0
    if (prepay > 0 && m === prepayMonth) {
      extra = Math.min(prepay, balance)
      balance -= extra
    }
    rows.push({ month: m, interest, principal: principalPaid + extra, prepaid: extra, balance: Math.max(balance, 0) })
  }
  return rows
}

export function yearlySchedule(principal, annualRate, years) {
  const rows = amortise(principal, annualRate, Math.round(years * 12))
  const out = []
  rows.forEach((row) => {
    const y = Math.ceil(row.month / 12)
    if (!out[y - 1]) out[y - 1] = { year: y, principal: 0, interest: 0, balance: 0 }
    out[y - 1].principal += row.principal
    out[y - 1].interest += row.interest
    out[y - 1].balance = row.balance
  })
  return out
}

export function prepaymentEffect(principal, annualRate, years, amount, month) {
  const months = Math.round(years * 12)
  const base = amortise(principal, annualRate, months)
  const withPrepay = amortise(principal, annualRate, months, amount, month)
  const sum = (rows) => rows.reduce((s, r) => s + r.interest, 0)
  const baseInterest = sum(base)
  const newInterest = sum(withPrepay)
  return {
    emi: emi(principal, annualRate, months),
    baseInterest,
    newInterest,
    interestSaved: baseInterest - newInterest,
    newMonths: withPrepay.length,
    monthsSaved: months - withPrepay.length,
  }
}

// Largest loan whose EMI fits the given monthly budget.
export function maxLoanForEmi(monthlyBudget, annualRate, months) {
  if (monthlyBudget <= 0 || months <= 0) return 0
  const r = annualRate / 12 / 100
  if (r === 0) return monthlyBudget * months
  const f = Math.pow(1 + r, months)
  return (monthlyBudget * (f - 1)) / (r * f)
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const formatINR = (n) => '₹' + inr.format(Math.round(n || 0))
export const formatNumber = (n) => inr.format(Math.round(n || 0))

export function formatMonths(total) {
  const y = Math.floor(total / 12)
  const m = total % 12
  const parts = []
  if (y) parts.push(`${y} ${y === 1 ? 'year' : 'years'}`)
  if (m) parts.push(`${m} ${m === 1 ? 'month' : 'months'}`)
  return parts.join(' ') || '0 months'
}

// "1 yr 5 mo", "2 yr", "7 mo"
export function formatSooner(saved) {
  const y = Math.floor(saved / 12)
  const m = saved % 12
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ')
}

// ---------- Education loan ----------
// Loan paid out in equal yearly parts at the start of each course year.
// During the course and grace period, banks charge simple interest on the amount
// paid out so far. Any interest you don't pay is added to the loan when EMIs start.
// After that the EMI is worked out on the bigger balance; if the floating rate
// rises each year, the EMI is reset each year on what is still owed.
export function educationLoan({
  amount, parts, courseYears, graceMonths = 12, rate, payDuringStudy = 0,
  repayYears, risePerYear = 0, riseForYears = 0, discountRate = 0,
}) {
  const studyMonths = Math.round(courseYears * 12) + graceMonths
  const n = Math.max(1, Math.min(parts, Math.round(courseYears)))
  const part = amount / n
  const share = Math.min(1, Math.max(0, payDuringStudy / 100))
  const disc = discountRate / 1200
  let disbursed = 0, accrued = 0, paidStudy = 0, pv = 0
  const tranches = []
  for (let m = 0; m < studyMonths; m++) {
    if (m % 12 === 0 && m / 12 < n) { disbursed += part; tranches.push({ month: m, amount: part }) }
    const interest = disbursed * (rate / 1200)
    const paid = interest * share
    paidStudy += paid
    accrued += interest - paid
    pv += paid / Math.pow(1 + disc, m + 1)
  }
  const interestDuringStudy = paidStudy + accrued
  const startBalance = disbursed + accrued
  const totalMonths = Math.round(repayYears * 12)
  let balance = startBalance, repayInterest = 0, firstEmi = 0, lastEmi = 0, paidRepay = 0
  const years = []
  for (let y = 0; y < repayYears && balance > 0.005; y++) {
    const yRate = rate + risePerYear * Math.min(y, riseForYears)
    const monthly = emi(balance, yRate, totalMonths - y * 12)
    if (y === 0) firstEmi = monthly
    lastEmi = monthly
    let yInterest = 0
    for (let k = 0; k < 12 && balance > 0.005; k++) {
      const interest = balance * (yRate / 1200)
      const pay = Math.min(monthly, balance + interest)
      balance -= pay - interest
      yInterest += interest
      paidRepay += pay
      const monthIndex = studyMonths + y * 12 + k
      pv += pay / Math.pow(1 + disc, monthIndex + 1)
    }
    repayInterest += yInterest
    years.push({ year: y + 1, rate: yRate, emi: monthly, interest: yInterest, balance: Math.max(balance, 0) })
  }
  const totalInterest = interestDuringStudy + repayInterest
  return {
    tranches, studyMonths, interestDuringStudy, paidDuringStudy: paidStudy, addedToLoan: accrued,
    startBalance, firstEmi, lastEmi, repayInterest, totalInterest,
    totalPaid: paidStudy + paidRepay, years, presentValue: pv,
  }
}

// ---------- Section 80E tax saving ----------
// The whole interest paid on an education loan is deductible for the first
// year of repayment and the seven years after it (8 years in all), with no cap.
// Only interest actually paid counts.
export function tax80E(interestByYear, slabPct, cessPct = 4, discountRate = 0) {
  const rate = (slabPct / 100) * (1 + cessPct / 100)
  const rows = interestByYear.slice(0, 8).map((interest, i) => ({ year: i + 1, interest, saved: interest * rate }))
  const total = rows.reduce((s, r) => s + r.saved, 0)
  const pv = rows.reduce((s, r, i) => s + r.saved / Math.pow(1 + discountRate / 100, i + 1), 0)
  return { rows, total, presentValue: pv }
}

// ---------- Present value and ROI ----------
export const presentValue = (amount, ratePct, years) => amount / Math.pow(1 + ratePct / 100, years)

export function npv(ratePct, flows) {
  return flows.reduce((s, f, t) => s + f / Math.pow(1 + ratePct / 100, t), 0)
}

// IRR by bisection; returns null if the flows never break even.
export function irr(flows) {
  let lo = -99, hi = 1000
  const f = (r) => npv(r, flows)
  if (f(lo) * f(hi) > 0) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid
  }
  return (lo + hi) / 2
}

// MBA return: you pay the full cost and give up your current salary for the
// course years, then earn the post-MBA salary instead of the old one.
// Both salaries grow each year; gains are measured over the chosen horizon.
export function mbaReturn({ cost, courseYears, oldSalary, newSalary, oldGrowth, newGrowth, horizon, discountRate }) {
  const flows = []
  for (let t = 0; t < courseYears; t++) {
    const lost = oldSalary * Math.pow(1 + oldGrowth / 100, t)
    flows.push(-(cost / courseYears) - lost)
  }
  for (let k = 0; k < horizon; k++) {
    const t = courseYears + k
    const before = oldSalary * Math.pow(1 + oldGrowth / 100, t)
    const after = newSalary * Math.pow(1 + newGrowth / 100, k)
    flows.push(after - before)
  }
  const invested = -flows.slice(0, courseYears).reduce((s, f) => s + f, 0)
  let running = 0, payback = null
  flows.forEach((f, t) => {
    const prev = running
    running += f
    if (payback === null && prev < 0 && running >= 0) payback = t - 1 + (-prev / f) - courseYears + 1
  })
  return {
    flows, invested, npv: npv(discountRate, flows), irr: irr(flows),
    totalGain: flows.reduce((s, f) => s + f, 0), payback,
  }
}

// ---------- Invest or prepay ----------
// Same spare amount each month, over the loan's original tenure:
// Prepay: add it to the EMI; once the loan is closed, invest EMI + spare amount.
// Invest: keep paying the EMI and invest the spare amount from day one.
// Investment gains are taxed once at the end.
export function investVsPrepay({ amount, rate, years, extra, returnPct, taxPct }) {
  const months = Math.round(years * 12)
  const monthly = emi(amount, rate, months)
  const r = rate / 1200, g = returnPct / 1200
  let bal = amount, corpusA = 0, contribA = 0, closedAt = months, interestA = 0
  for (let m = 1; m <= months; m++) {
    if (bal > 0.005) {
      const interest = bal * r
      interestA += interest
      bal = bal + interest - monthly - extra
      if (bal <= 0.005) {
        const left = -bal
        closedAt = m
        bal = 0
        corpusA = corpusA * (1 + g) + left
        contribA += left
        continue
      }
    } else {
      corpusA = corpusA * (1 + g) + monthly + extra
      contribA += monthly + extra
      continue
    }
    corpusA *= 1 + g
  }
  let corpusB = 0
  for (let m = 1; m <= months; m++) corpusB = corpusB * (1 + g) + extra
  const contribB = extra * months
  const afterTax = (corpus, contrib) => corpus - Math.max(0, corpus - contrib) * (taxPct / 100)
  const baseInterest = monthly * months - amount
  return {
    emi: monthly,
    prepay: { closedAt, monthsSaved: months - closedAt, interest: interestA, interestSaved: baseInterest - interestA, corpus: afterTax(corpusA, contribA) },
    invest: { interest: baseInterest, corpus: afterTax(corpusB, contribB) },
  }
}

// ---------- Step-up EMI ----------
// The EMI starts lower and rises by a fixed % each year, set so the loan
// still ends on time. Finds the starting EMI by bisection.
function stepUpRun(principal, annualRate, years, growthPct, start) {
  const r = annualRate / 1200
  let bal = principal, interest = 0, paid = 0
  const emis = []
  for (let y = 0; y < years; y++) {
    const e = start * Math.pow(1 + growthPct / 100, y)
    emis.push(e)
    for (let k = 0; k < 12; k++) {
      const i = bal * r
      interest += i
      const pay = Math.min(e, bal + i)
      paid += pay
      bal = bal + i - pay
    }
  }
  return { bal, interest, paid, emis }
}

export function stepUpEmi(principal, annualRate, years, growthPct) {
  const flat = emi(principal, annualRate, Math.round(years * 12))
  let lo = 0, hi = flat
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (stepUpRun(principal, annualRate, years, growthPct, mid).bal > 0) lo = mid; else hi = mid
  }
  const run = stepUpRun(principal, annualRate, years, growthPct, hi)
  return { firstEmi: hi, lastEmi: run.emis.at(-1), emis: run.emis, totalInterest: run.interest, flatEmi: flat, flatInterest: flat * years * 12 - principal }
}
