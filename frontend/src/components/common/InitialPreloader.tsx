import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Activity } from 'lucide-react'
import './InitialPreloader.css'

export function InitialPreloader({ children }: { children: ReactNode }) {
  const [percent, setPercent] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [expanding, setExpanding] = useState(false)
  const [done, setDone] = useState(false)

  // Gradual 0% -> 100% progress counter mirroring After_hours Loading sequence
  useEffect(() => {
    let pct = 0
    const timer = setInterval(() => {
      const step = pct < 70 ? Math.floor(Math.random() * 7) + 4 : Math.floor(Math.random() * 5) + 3
      pct = Math.min(100, pct + step)
      setPercent(pct)
      if (pct >= 100) {
        clearInterval(timer)
      }
    }, 35)
    return () => clearInterval(timer)
  }, [])

  // Pause briefly at 100% then switch pill to "Welcome"
  useEffect(() => {
    if (percent >= 100 && !loaded) {
      const t = setTimeout(() => setLoaded(true), 220)
      return () => clearTimeout(t)
    }
  }, [percent, loaded])

  // Display "Welcome" then expand out to reveal CarePulse workspace
  useEffect(() => {
    if (!loaded || expanding) return
    const t = setTimeout(() => setExpanding(true), 650)
    return () => clearTimeout(t)
  }, [loaded, expanding])

  useEffect(() => {
    if (!expanding) return
    const t = setTimeout(() => setDone(true), 650)
    return () => clearTimeout(t)
  }, [expanding])

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const target = e.currentTarget
    const rect = target.getBoundingClientRect()
    target.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`)
    target.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`)
  }

  return (
    <>
      {!done && (
        <>
          <div className="cp-loading-header">
            <div className="cp-loader-brand">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm">
                <Activity className="h-4 w-4" />
              </span>
              <span>CarePulse · Smart Hospital</span>
            </div>
            <div className={`cp-loader-game ${expanding ? 'cp-loader-out' : ''}`}>
              <div className="cp-loader-game-container">
                <div className="cp-loader-game-in">
                  {Array.from({ length: 27 }).map((_, idx) => (
                    <div className="cp-loader-game-line" key={idx} />
                  ))}
                </div>
                <div className="cp-loader-game-ball" />
              </div>
            </div>
          </div>

          <div className="cp-loading-screen" aria-label="Loading CarePulse">
            <div
              className={`cp-loading-wrap ${expanding ? 'cp-loading-clicked' : ''}`}
              onMouseMove={handleMouseMove}
            >
              <div className="cp-loading-hover" />
              <div className={`cp-loading-button ${loaded ? 'cp-loading-complete' : ''}`}>
                <div className="cp-loading-container">
                  <div className="cp-loading-content">
                    <div className="cp-loading-content-in">
                      Loading <span>{percent}%</span>
                    </div>
                  </div>
                  <div className="cp-loading-box" />
                </div>
                <div className="cp-loading-content2">
                  <span>Welcome</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      {children}
    </>
  )
}
