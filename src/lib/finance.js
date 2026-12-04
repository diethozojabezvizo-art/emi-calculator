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
