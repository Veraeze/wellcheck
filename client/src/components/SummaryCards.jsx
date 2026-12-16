import SectionLabel from './SectionLabel.jsx'
import { SeverityMarker } from './icons.jsx'
import './SummaryCards.css'

const percent = (part, total) => (total === 0 ? '0%' : `${Number(((part / total) * 100).toFixed(1))}%`)

// Instrument-style readouts. A readout is only coloured when its value is
// abnormal (invalid records, warnings, errors above zero); otherwise it stays
// grey, so colour always points at a problem.
// Record counts and issue counts are separate groups: one record can have
// several issues.
export default function SummaryCards({ result }) {
  const total = result.totalRecords
  const thresholdPercent = Math.round(result.productionChangeThreshold * 100)

  const records = [
    { label: 'Total records', value: total },
    { label: 'Valid', value: result.validRecords, share: percent(result.validRecords, total), state: 'normal' },
    { label: 'Invalid', value: result.invalidRecords, share: percent(result.invalidRecords, total), state: 'error' },
    { label: 'With warnings', value: result.warningRecords, share: percent(result.warningRecords, total), state: 'warning' },
  ]
  const issues = [
    { label: 'Errors', value: result.totalErrors, state: 'error' },
    { label: 'Warnings', value: result.totalWarnings, state: 'warning' },
  ]

  return (
    <section className="summary" aria-labelledby="summary-heading">
      <SectionLabel id="summary-heading" aside={`Change threshold ${thresholdPercent}%`}>
        Summary
      </SectionLabel>

      <StatusBar
        total={total}
        valid={result.validRecords}
        warning={result.warningRecords}
        invalid={result.invalidRecords}
      />

      <div className="readout-groups">
        <ReadoutGroup title="Records" items={records} />
        <ReadoutGroup title="Issues detected" items={issues} />
      </div>
    </section>
  )
}

// Horizontal bar showing the share of valid, warning and invalid records.
function StatusBar({ total, valid, warning, invalid }) {
  const segments = [
    { key: 'valid', label: 'Valid', value: valid, severity: 'normal' },
    { key: 'warning', label: 'Warning', value: warning, severity: 'warning' },
    { key: 'invalid', label: 'Invalid', value: invalid, severity: 'error' },
  ]
  return (
    <div className="status-bar">
      <div
        className="status-bar-track"
        role="img"
        aria-label={`${valid} valid, ${warning} warning, ${invalid} invalid of ${total} records`}
      >
        {segments.map(
          (segment) =>
            segment.value > 0 && (
              <span
                key={segment.key}
                className={`status-bar-segment segment-${segment.key}`}
                style={{ flexGrow: segment.value }}
              />
            ),
        )}
      </div>
      <ul className="status-bar-legend">
        {segments.map((segment) => (
          <li key={segment.key}>
            <SeverityMarker severity={segment.severity} size={10} />
            {segment.label} <strong>{segment.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReadoutGroup({ title, items }) {
  return (
    <div className="readout-group">
      <h3 className="readout-group-title">{title}</h3>
      <dl className="readouts">
        {items.map((item) => {
          const active = item.state && item.value > 0
          return (
            <div
              key={item.label}
              className={`readout${active ? ` readout-${item.state}` : ''}`}
            >
              <dt>
                {active && <SeverityMarker severity={item.state} size={10} />}
                {item.label}
              </dt>
              <dd>
                <span className="readout-value">{item.value}</span>
                {item.share && <span className="readout-share">{item.share}</span>}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
