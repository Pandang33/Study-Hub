'use client'
import Link from 'next/link'

const apps = [
  {
    href: '/ap-prep',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.07)',
    border: 'rgba(245,158,11,0.25)',
    icon: '📚',
    title: 'AP Prep Pro',
    sub: 'Physics 1 · Statistics · Precalculus',
    desc: 'MCQ · FRQ · Predicted Score 1–5',
    tags: ['PRACTICE', 'TRACK', 'PREDICT'],
  },
  {
    href: '/sat-prep',
    color: '#06b6d4',
    bg: 'rgba(6,182,212,0.07)',
    border: 'rgba(6,182,212,0.25)',
    icon: '📝',
    title: 'SAT Prep',
    sub: 'Math · Reading & Writing',
    desc: 'Score 400–1600 · Digital SAT',
    tags: ['TRACK', 'PREDICT', 'CALENDAR'],
  },
  {
    href: '/act-prep',
    color: '#8b5cf6',
    bg: 'rgba(139,92,246,0.07)',
    border: 'rgba(139,92,246,0.25)',
    icon: '🎯',
    title: 'ACT Prep',
    sub: 'English · Math · Reading · Science',
    desc: 'Composite Score 1–36',
    tags: ['TRACK', 'PREDICT', 'CALENDAR'],
  },
]

export default function Home() {
  return (
    <main style={{
      minHeight: '100vh',
      background: 'var(--bg)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 20px',
    }}>
      <div style={{ textAlign: 'center', marginBottom: '56px' }}>
        <p style={{ fontFamily: 'Space Mono, monospace', fontSize: '10px', letterSpacing: '6px', color: 'var(--muted)', marginBottom: '16px' }}>
          S T U D Y &nbsp; H U B
        </p>
        <h1 style={{ fontFamily: 'Space Mono, monospace', fontSize: 'clamp(32px, 5vw, 56px)', color: '#f59e0b', fontWeight: 700 }}>
          Study Apps
        </h1>
        <p style={{ fontFamily: 'Space Mono, monospace', fontSize: '10px', letterSpacing: '4px', color: 'var(--muted)', marginTop: '12px' }}>
          AP EXAMS · SAT · ACT
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '20px',
        maxWidth: '880px',
        width: '100%',
      }}>
        {apps.map((app) => (
          <Link key={app.href} href={app.href} style={{ textDecoration: 'none' }}>
            <div className="card-hover" style={{
              background: app.bg,
              border: `1px solid ${app.border}`,
              borderRadius: '16px',
              padding: '28px',
              minHeight: '180px',
            }}>
              <div style={{ fontSize: '34px', marginBottom: '14px' }}>{app.icon}</div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: app.color, marginBottom: '6px' }}>{app.title}</h2>
              <p style={{ fontSize: '13px', color: 'var(--text)', marginBottom: '4px' }}>{app.sub}</p>
              <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '20px' }}>{app.desc}</p>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {app.tags.map((tag, i) => (
                  <span key={i} style={{ fontSize: '10px', letterSpacing: '2px', color: app.color, opacity: 0.7 }}>
                    {tag}{i < app.tags.length - 1 ? ' ·' : ' →'}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <p style={{
        fontFamily: 'Space Mono, monospace',
        fontSize: '10px',
        letterSpacing: '3px',
        color: 'var(--muted)',
        marginTop: '56px',
      }}>
        APRIL 5, 2026
      </p>
    </main>
  )
}
