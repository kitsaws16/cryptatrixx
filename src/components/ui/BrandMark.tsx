import { KeyRound } from 'lucide-react'

interface BrandMarkProps {
  subtitle?: string
}

function BrandMark({ subtitle = "Crypt Team" }: BrandMarkProps) {
  return (
    <div className="brand-mark">
      <span className="brand-mark-icon" aria-hidden="true"><KeyRound size={18} /></span>
      <span className="brand-mark-copy">
        <strong><span className="brand-crypt">CRYP</span><span>TIX</span></strong>
        {subtitle && <span>{subtitle}</span>}
      </span>
    </div>
  )
}

export default BrandMark