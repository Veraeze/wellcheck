import { RULES } from '../rules.js'
import SectionLabel from './SectionLabel.jsx'
import { SeverityMarker } from './icons.jsx'
import './EmptyState.css'

const STEPS = [
  { id: '01', title: 'Load', text: 'One CSV of well test records' },
  { id: '02', title: 'Check', text: 'Every record against rules A to H' },
  { id: '03', title: 'Review', text: 'Summary and each flagged record' },
  { id: '04', title: 'Report', text: 'Original data with results' },
]

// Shown before any file has been validated: what WellCheck does and checks.
export default function EmptyState() {
  return (
    <section className="empty-state panel" aria-labelledby="empty-heading">
      <h2 id="empty-heading" className="empty-state-title">
        Screen well test data before it reaches your analysis
      </h2>
      <p className="empty-state-lead">
        WellCheck flags missing, duplicate and suspicious measurements. It never changes your
        data, and files are processed in memory without being stored.
      </p>

      <ol className="sequence">
        {STEPS.map((step) => (
          <li key={step.id}>
            <span className="sequence-title">{step.title}</span>
            <span className="sequence-text">{step.text}</span>
          </li>
        ))}
      </ol>

      <SectionLabel as="h3">Check register</SectionLabel>
      <table className="register">
        <thead>
          <tr>
            <th scope="col">Rule</th>
            <th scope="col">Check</th>
            <th scope="col">On failure</th>
          </tr>
        </thead>
        <tbody>
          {RULES.map((rule) => (
            <tr key={rule.id}>
              <td className="register-id">{rule.id}</td>
              <td>{rule.check}</td>
              <td className="register-result">
                <SeverityMarker severity={rule.severity} />
                {rule.severity === 'error' ? 'Error' : 'Warning'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="register-note">
        <SeverityMarker severity="error" /> Any error makes a record invalid.{' '}
        <SeverityMarker severity="warning" /> Warnings alone never do. The 50% limit is a
        screening assumption, not an engineering standard.
      </p>
    </section>
  )
}
