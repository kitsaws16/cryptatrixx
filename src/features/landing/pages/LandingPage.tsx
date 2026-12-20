import { ArrowRight } from 'lucide-react'
import { useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import BrandMark from '../../../components/ui/BrandMark'

const glassImage = 'https://images.pexels.com/photos/7836295/pexels-photo-7836295.jpeg?auto=compress&cs=tinysrgb&w=1920'

function LandingPage() {
  const navigate = useNavigate()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [transitioning, setTransitioning] = useState(false)
  const [transitionStyle, setTransitionStyle] = useState<CSSProperties>({})

  function beginTransition(event: MouseEvent<HTMLButtonElement>) {
    if (transitioning) return
    const rect = event.currentTarget.getBoundingClientRect()
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const destinationWidth = Math.max(centerX, window.innerWidth - centerX) * 2
    const destinationHeight = Math.max(centerY, window.innerHeight - centerY) * 2
    const transitionDx = window.innerWidth / 2 - centerX
    const transitionDy = window.innerHeight / 2 - centerY
    setTransitionStyle({
      '--transition-left': `${rect.left}px`,
      '--transition-top': `${rect.top}px`,
      '--transition-width': `${rect.width}px`,
      '--transition-height': `${rect.height}px`,
      '--transition-scale-x': String(destinationWidth / rect.width),
      '--transition-scale-y': String(destinationHeight / rect.height),
      '--transition-dx': `${transitionDx}px`,
      '--transition-dy': `${transitionDy}px`,
      '--transition-dx-small': `${transitionDx * .12}px`,
      '--transition-dy-small': `${transitionDy * .12}px`,
    } as CSSProperties)
    setTransitioning(true)
    window.setTimeout(() => navigate('/login'), 1500)
  }

  return (
    <main className={`landing-page${transitioning ? ' is-transitioning' : ''}`}>
      <img className="landing-image" src={glassImage} alt="" aria-hidden="true" fetchPriority="high" />
      <div className="landing-atmosphere" aria-hidden="true" />
      <nav className="landing-nav" aria-label="Main navigation">
        <BrandMark subtitle="Crypt Team" />
      </nav>
      <section className="landing-content" aria-labelledby="landing-title">
        <span className="landing-kicker">BY THE CRYPT TEAM OF TISVV</span>
        <span className="landing-mock">mock</span>
        <h1 id="landing-title"><span>Crypt</span>@trix</h1>
        <p className="landing-tagline">Some truths are hidden in plain sight.<br />Follow the clues. Find what lies beneath.</p>
        <button ref={buttonRef} className="landing-enter" type="button" onClick={beginTransition}>
          Enter the Hunt <ArrowRight size={17} />
        </button>
      </section>
      <footer className="landing-footer">
        <span>CRYPT@TRIX · SELECTION</span>
        <span>THE HUNT IS WAITING</span>
      </footer>
      {transitioning && (
        <div className="landing-transition" style={transitionStyle} aria-hidden="true" />
      )}
    </main>
  )
}

export default LandingPage