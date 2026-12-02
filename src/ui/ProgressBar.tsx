export function ProgressBar({ value, label, max = 100 }: { value: number; label: string; max?: number }) {
  return <div className="progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
    <div style={{ width: (100 * value / max) + '%' }} />
  </div>
}
