export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <a aria-label="PhysioProof home" className="brand" href="#home">
      <span aria-hidden="true" className="brand-mark">
        <svg fill="none" viewBox="0 0 44 44">
          <path
            d="M22 4.5 37 10v10.1c0 9.2-6.1 15.8-15 19.4C13.1 35.9 7 29.3 7 20.1V10L22 4.5Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M11 22h6l3-7 4 14 3-7h6"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </span>
      <span className="brand-copy">
        <span className="brand-name">PhysioProof</span>
        {!compact && <span className="brand-department">PHYSIOLOGY</span>}
      </span>
    </a>
  )
}
