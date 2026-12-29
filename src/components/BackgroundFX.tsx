const PARTICLES: Array<{ left: string; top: string; delay: string; duration: string; opacity: number }> = [
  { left: '8%', top: '22%', delay: '0s', duration: '17s', opacity: 0.5 },
  { left: '18%', top: '68%', delay: '-4s', duration: '21s', opacity: 0.35 },
  { left: '32%', top: '34%', delay: '-9s', duration: '19s', opacity: 0.45 },
  { left: '54%', top: '14%', delay: '-2s', duration: '23s', opacity: 0.4 },
  { left: '66%', top: '58%', delay: '-12s', duration: '18s', opacity: 0.5 },
  { left: '78%', top: '30%', delay: '-6s', duration: '22s', opacity: 0.35 },
  { left: '88%', top: '72%', delay: '-15s', duration: '20s', opacity: 0.4 },
  { left: '44%', top: '82%', delay: '-8s', duration: '24s', opacity: 0.3 },
];

/** Fixed, GPU-friendly layered background: gradient, glowing orbs, grid, rings, particles and noise. */
export function BackgroundFX() {
  return (
    <div className="app-bg" aria-hidden="true">
      <div className="bg-orb orb-ember" />
      <div className="bg-orb orb-arcane" />
      <div className="bg-orb orb-gold" />
      <div className="bg-orb orb-violet" />
      <div className="bg-ring bg-ring-1" />
      <div className="bg-ring bg-ring-2" />
      <div className="bg-grid" />
      {PARTICLES.map((particle, index) => (
        <span
          key={index}
          className="bg-particle"
          style={{
            left: particle.left,
            top: particle.top,
            opacity: particle.opacity,
            animationDelay: particle.delay,
            animationDuration: particle.duration,
          }}
        />
      ))}
      <div className="bg-vignette" />
      <div className="bg-noise" />
    </div>
  );
}
