import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandMark from '../../../components/ui/BrandMark'

const glassImage = 'https://images.pexels.com/photos/7836295/pexels-photo-7836295.jpeg?auto=compress&cs=tinysrgb&w=1920'

function LandingPage() {
  return (
    <main className="landing-page">
      <img className="landing-image" src={glassImage} alt="" aria-hidden="true" fetchPriority="high" />
      <div className="landing-atmosphere" aria-hidden="true" />
      <nav className="landing-nav" aria-label="Main navigation">
        <BrandMark subtitle="Crypt Team" />
        <Link className="landing-nav-link" to="/login">Student access <ArrowUpRight size={15} /></Link>
      </nav>
      <section className="landing-content" aria-labelledby="landing-title">
        <span className="landing-kicker">BY THE CRYPT TEAM OF TISVV</span>
        <span className="landing-mock">mock</span>
        <h1 id="landing-title"><span>Crypt</span>@trix</h1>
        <p className="landing-tagline">Some truths are hidden in plain sight.<br />Follow the clues. Find what lies beneath.</p>
        <Link className="landing-enter" to="/login">Enter the Hunt <ArrowRight size={17} /></Link>
      </section>
      <footer className="landing-footer">
        <span>CRYPT@TRIX · SELECTION</span>
        <span>THE HUNT IS WAITING</span>
      </footer>
    </main>
  )
}

export default LandingPage