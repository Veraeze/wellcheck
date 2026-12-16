import './SectionLabel.css'

// Small technical section heading, with optional text aligned to the right.
export default function SectionLabel({ children, aside, as: Tag = 'h2', id }) {
  return (
    <div className="section-label">
      <Tag id={id} className="section-label-title">
        {children}
      </Tag>
      {aside && <span className="section-label-aside">{aside}</span>}
    </div>
  )
}
