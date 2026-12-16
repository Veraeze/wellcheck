// Small inline SVG icons and severity markers, so no icon package is needed.

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': true,
  focusable: false,
}

export function UploadIcon({ size = 22, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} {...props}>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4 14v6h16v-6" />
    </svg>
  )
}

export function FileIcon({ size = 20, ...props }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} {...props}>
      <path d="M14 3H5v18h14V8z" />
      <path d="M14 3v5h5" />
      <path d="M8.5 12.5h7M8.5 16h7" />
    </svg>
  )
}

// Severity is shown by shape as well as colour, so it still reads for
// colour-blind users and in greyscale: square = error, triangle = warning.
export function SeverityMarker({ severity, size = 12, ...props }) {
  if (severity === 'error') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" focusable="false" {...props}>
        <rect x="1" y="1" width="10" height="10" fill="var(--alarm)" />
      </svg>
    )
  }
  if (severity === 'warning') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" focusable="false" {...props}>
        <path d="M6 0.8 11.5 11H0.5z" fill="var(--caution)" />
      </svg>
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" focusable="false" {...props}>
      <circle cx="6" cy="6" r="4.5" fill="var(--normal)" />
    </svg>
  )
}

// Logo: a pressure-gauge dial with its needle in the normal band.
export function LogoMark(props) {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true" focusable="false" {...props}>
      <rect x="0.5" y="0.5" width="29" height="29" rx="2" fill="#2a2f35" stroke="#4a515a" />
      <path d="M7 19a8 8 0 0 1 16 0" fill="none" stroke="#6f7780" strokeWidth="2" />
      <path d="M17.6 12.1A8 8 0 0 1 23 19" fill="none" stroke="#e09a00" strokeWidth="2" />
      <path d="m15 19 -3.6-5.4" stroke="#e6e9ec" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15" cy="19" r="1.8" fill="#e6e9ec" />
      <path d="M7 23.5h16" stroke="#4a515a" strokeWidth="1.5" />
    </svg>
  )
}
