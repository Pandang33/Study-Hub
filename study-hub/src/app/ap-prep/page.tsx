'use client'
import Link from 'next/link'
import { getDaysUntil } from '@/lib/scoring'
import { useEffect, useState } from 'react'

const subjects = [
  {
    href: '/ap-prep/physics-1',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.07)',
    border: 'rgba(245,158,11,0.25)',
    icon: '⚡',
    title: 'AP Physics 1',
    desc: 'Mechanics · Waves · Energy',
    storageKey: 'ap_physics1_examdate',
  },
  {
    href: '/ap-prep/ap-stats',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.07)',
    border: 'rgba(52,211,153,0.25)',
    icon: '📊',
    title: 'AP Statistics',
    desc: 'Data · Probability · Inference',
    storageKey: 'ap_stats_examdate',
  },
  {
    href: '/ap-prep/ap-precalc',
    color: '#f472b6',
    bg: 'rgba(244,114,182,0.07)',
    border: 'rgba(244,114,182,0.25)',
    icon: '📐',
    title: 'AP Precalculus',
    desc: 'Functions · Trig · Polynomial',
    storageKey: 'ap_precalc_examdate',
  },
]

function CountdownBadge({ storageKey, color }: { storageKey: string; color: string }) {
  const [days, setDays] = useState<number | null>(null)
  useEffect(() => {
    const d = localStorage.getItem(storageKey)
    if (d) setDays(getDaysUntil(d))
  }, [storageKey])
  if (days === null) return <span style={{ fontSize: '11px', color: 'var(--muted)' }}>No exam date set</span>
  if (days < 0) return <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Exam passed</span>
  return (
    <span style={{
      fontSize: '11px', fontWeight: 700, color,
      background: `rgba(${color}, 0.1)`, padding: '3px 10px',
      borderRadius: '20px', border: `1px solid ${color}40`,
    }}>
      {days === 0 ? '🎯 EXAM TODAY' : `${days} days until exam`}
    </span>
  )
}

export default function APPrepPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '40px 20px', maxWidth: '860px', margin: '0 auto' }}>
      <Link href="/" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '13px', display: 'inline-block', marginBottom: '32px' }}>
        ← Back to Study Hub
      </Link>

      <div style={{ marginBottom: '40px' }}>
        <p style={{ fontFamily: 'Space Mono, monospace', fontSize: '10px', letterSpacing: '5px', color: 'var(--muted)', marginBottom: '10px' }}>A P &nbsp; P R E P</p>
        <h1 style={{ fontFamily: 'Space Mono, monospace', fontSize: '36px', color: '#f59e0b', fontWeight: 700 }}>AP Prep Pro</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: '8px' }}>Select a course to track scores, view your adaptive calendar, and get your predicted score.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
        {subjects.map(s => (
          <Link key={s.href} href={s.href} style={{ textDecoration: 'none' }}>
            <div className="card-hover" style={{
              background: s.bg,
              border: `1px solid ${s.border}`,
              borderRadius: '16px',
              padding: '28px',
            }}>
              <div style={{ fontSize: '32px', marginBottom: '12px' }}>{s.icon}</div>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: s.color, marginBottom: '6px' }}>{s.title}</h2>
              <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '16px' }}>{s.desc}</p>
              <CountdownBadge storageKey={s.storageKey} color={s.color} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
