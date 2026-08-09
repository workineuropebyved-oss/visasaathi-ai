export function formatUsdRange(min: number | null, max: number | null): string {
  if (min == null && max == null) return "Not available"
  const fmt = (n: number) =>
    n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 })
  if (min != null && max != null) return `${fmt(min)}–${fmt(max)}/yr`
  return `${fmt((min ?? max)!)}/yr`
}

export function formatMonthRange(min: number | null, max: number | null): string {
  if (min == null && max == null) return "Varies"
  if (min != null && max != null) {
    return min === max ? `${min} months` : `${min}–${max} months`
  }
  return `${min ?? max} months`
}
