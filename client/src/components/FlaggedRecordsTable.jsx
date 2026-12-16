import { RULES_BY_CODE } from '../rules.js'
import SectionLabel from './SectionLabel.jsx'
import { SeverityMarker } from './icons.jsx'
import './FlaggedRecordsTable.css'

const COLUMNS = [
  { key: 'well_id', label: 'Well ID' },
  { key: 'test_date', label: 'Test date' },
  { key: 'oil_rate', label: 'Oil rate', unit: 'STB/d', numeric: true },
  { key: 'water_rate', label: 'Water rate', unit: 'STB/d', numeric: true },
  { key: 'gas_rate', label: 'Gas rate', unit: 'scf/d', numeric: true },
  { key: 'choke_size', label: 'Choke', unit: 'in', numeric: true },
  { key: 'flowing_pressure', label: 'Flowing press.', unit: 'psi', numeric: true },
]

const SEVERITY_OF_STATUS = { INVALID: 'error', WARNING: 'warning' }

// Which severity, if any, applies to one cell. Used to mark the cells at fault.
function cellSeverity(record, key) {
  const related = record.issues.filter((issue) => issue.field.split(', ').includes(key))
  if (related.some((issue) => issue.severity === 'error')) return 'error'
  if (related.length > 0) return 'warning'
  return null
}

// Exceptions list, in the style of an alarm summary: one row per flagged
// record, its issues stacked inside the row, and the cells at fault marked.
export default function FlaggedRecordsTable({ records }) {
  const flagged = records.filter((record) => record.status !== 'VALID')

  return (
    <section className="exceptions panel" aria-labelledby="exceptions-heading">
      <div className="exceptions-header">
        <SectionLabel id="exceptions-heading" aside={`${flagged.length} / ${records.length} records`}>
          Exceptions
        </SectionLabel>
      </div>

      {flagged.length === 0 ? (
        <div className="exceptions-none">
          <SeverityMarker severity="normal" />
          <p>No exceptions. Every record passed all checks.</p>
        </div>
      ) : (
        <div className="exceptions-scroll">
          <table className="exceptions-table">
            <thead>
              <tr>
                <th scope="col">Row</th>
                {COLUMNS.map((column) => (
                  <th key={column.key} scope="col" className={column.numeric ? 'numeric' : undefined}>
                    {column.label}
                    {column.unit && <span className="unit">{column.unit}</span>}
                  </th>
                ))}
                <th scope="col">Status</th>
                <th scope="col">Issues</th>
              </tr>
            </thead>
            <tbody>
              {flagged.map((record) => {
                const severity = SEVERITY_OF_STATUS[record.status]
                return (
                  <tr key={record.rowNumber} className={`row-${severity}`}>
                    <td data-label="Row" className="row-id">
                      <span className="row-id-inner">
                        <SeverityMarker severity={severity} />
                        {record.rowNumber}
                      </span>
                    </td>
                    {COLUMNS.map((column) => (
                      <ValueCell key={column.key} record={record} column={column} />
                    ))}
                    <td data-label="Status" className="status-cell">
                      <span className={`status-tag status-tag-${severity}`}>{record.status}</span>
                    </td>
                    <td data-label="Issues" className="issues-cell">
                      <ul className="issue-list">
                        {record.issues.map((issue, index) => {
                          const rule = RULES_BY_CODE[issue.code]
                          return (
                            <li key={index} className="issue">
                              <div className="issue-heading">
                                <SeverityMarker severity={issue.severity} size={10} />
                                {rule && <span className="issue-rule">{rule.id}</span>}
                                <span className="issue-name">{rule ? rule.name : issue.code}</span>
                                <span className={`issue-severity issue-severity-${issue.severity}`}>
                                  {issue.severity}
                                </span>
                              </div>
                              <p className="issue-description">{issue.message}</p>
                            </li>
                          )
                        })}
                      </ul>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// One measurement cell. Shows the original value exactly as uploaded.
function ValueCell({ record, column }) {
  const raw = record.values[column.key]
  const isEmpty = raw === undefined || raw.trim() === ''
  const severity = cellSeverity(record, column.key)
  const label = column.unit ? `${column.label} (${column.unit})` : column.label
  const content = isEmpty ? '[blank]' : raw

  return (
    <td data-label={label} className={column.numeric ? 'numeric' : undefined}>
      {severity ? <span className={`value-flag value-flag-${severity}`}>{content}</span> : content}
    </td>
  )
}
