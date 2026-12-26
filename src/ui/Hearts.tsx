const pieces = Array.from({ length: 14 }, (_, i) => ({
  left: `${8 + ((i * 37) % 84)}%`,
  delay: `${(i % 7) * 90}ms`,
  dx: `${((i * 53) % 60) - 30}px`,
  turn: `${((i * 71) % 80) - 40}deg`,
  color: ['var(--accent)', 'var(--pfirsich)', 'var(--blatt)'][i % 3],
}))

/** Kleine Feier. Bei "Bewegung reduzieren" bleibt nur der Text der Seite. */
export function Hearts() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <svg key={i} viewBox="0 0 24 24" className="aufsteigen absolute bottom-6 size-6"
          style={{ left: p.left, animationDelay: p.delay, color: p.color, ['--dx' as string]: p.dx, ['--turn' as string]: p.turn }}>
          <path fill="currentColor" stroke="#43283f" strokeWidth="1.6" d="M12 21S3 15.5 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12Z" />
        </svg>
      ))}
    </div>
  )
}
