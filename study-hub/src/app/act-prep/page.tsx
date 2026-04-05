'use client'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import {
  SOURCE_WEIGHTS, SOURCE_SIMILARITY, getDaysUntil, getStreakDays, calcXP,
  weightedAvg, predictACTScore, buildAdaptiveCalendar,
  ScoreEntry, CalendarDay, UnitConfig,
} from '@/lib/scoring'

const COLOR = '#8b5cf6'
const SK_ENTRIES = 'act_entries'
const SK_EXAM = 'act_examdate'
const SK_GOAL = 'act_goal'
const SK_CAL = 'act_calendar'

const SECTIONS: Record<string, Omit<UnitConfig, 'masteryPct' | 'daysAllocated'>[]> = {
  English: [
    { name: 'Conventions of Standard English', weight: 0.50 },
    { name: 'Production of Writing', weight: 0.25 },
    { name: 'Knowledge of Language', weight: 0.25 },
  ],
  Math: [
    { name: 'Pre-Algebra & Elementary Algebra', weight: 0.40 },
    { name: 'Intermediate Algebra & Coordinate Geometry', weight: 0.30 },
    { name: 'Plane Geometry & Trigonometry', weight: 0.30 },
  ],
  Reading: [
    { name: 'Key Ideas & Details', weight: 0.55 },
    { name: 'Craft & Structure', weight: 0.25 },
    { name: 'Integration of Knowledge', weight: 0.20 },
  ],
  Science: [
    { name: 'Interpretation of Data', weight: 0.40 },
    { name: 'Scientific Investigation', weight: 0.30 },
    { name: 'Evaluation of Models', weight: 0.30 },
  ],
}

const TASK_TYPES: Record<string, string[]> = {
  English: ['MCQ Practice', 'Grammar Drill', 'Timed Passage', 'Full Section'],
  Math: ['MCQ Practice', 'Concept Drill', 'Timed Module', 'Full Section'],
  Reading: ['Passage Practice', 'Timed Reading', 'Analysis Practice', 'Full Section'],
  Science: ['Data Interpretation', 'Passage Analysis', 'Timed Section', 'Full Section'],
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
      <p style={{ fontSize: '10px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '8px' }}>{label}</p>
      <p style={{ fontSize: '22px', fontWeight: 700, color }}>{value}</p>
    </div>
  )
}

export default function ACTPrepPage() {
  const [entries, setEntries] = useState<ScoreEntry[]>([])
  const [examDate, setExamDate] = useState('')
  const [goal, setGoal] = useState('30')
  const [calendar, setCalendar] = useState<CalendarDay[]>([])
  const [tab, setTab] = useState<'log' | 'calendar' | 'trends' | 'settings'>('log')

  const [section, setSection] = useState('English')
  const [unit, setUnit] = useState(SECTIONS.English[0].name)
  const [topic, setTopic] = useState('')
  const [scoreType, setScoreType] = useState<'percent' | 'raw'>('percent')
  const [scoreVal, setScoreVal] = useState('')
  const [scoreOut, setScoreOut] = useState('')
  const [source, setSource] = useState('Official Practice Test')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    const e = localStorage.getItem(SK_ENTRIES); if (e) setEntries(JSON.parse(e))
    const d = localStorage.getItem(SK_EXAM); if (d) setExamDate(d)
    const g = localStorage.getItem(SK_GOAL); if (g) setGoal(g)
    const c = localStorage.getItem(SK_CAL); if (c) setCalendar(JSON.parse(c))
  }, [])

  useEffect(() => { setUnit(SECTIONS[section][0].name) }, [section])

  function saveEntries(e: ScoreEntry[]) { setEntries(e); localStorage.setItem(SK_ENTRIES, JSON.stringify(e)) }
  function saveCalendar(c: CalendarDay[]) { setCalendar(c); localStorage.setItem(SK_CAL, JSON.stringify(c)) }

  const rebuildCalendar = useCallback((entriesData: ScoreEntry[], examDateData: string) => {
    if (!examDateData) return
    const allCals: CalendarDay[] = []
    for (const sec of Object.keys(SECTIONS)) {
      const configs: UnitConfig[] = SECTIONS[sec].map(u => ({
        ...u, masteryPct: weightedAvg(entriesData.filter(e => e.unit === u.name && e.subject === sec)), daysAllocated: 2,
      }))
      allCals.push(...buildAdaptiveCalendar(configs, examDateData, TASK_TYPES[sec]))
    }
    saveCalendar(allCals.sort((a, b) => a.date.localeCompare(b.date)))
  }, [])

  function addEntry() {
    if (!scoreVal) return
    const entry: ScoreEntry = {
      id: Date.now().toString(), date: new Date().toISOString(), subject: section,
      unit, topic, scoreType, scoreValue: parseFloat(scoreVal),
      scoreOutOf: scoreType === 'raw' && scoreOut ? parseFloat(scoreOut) : undefined,
      source, notes,
    }
    const updated = [...entries, entry]
    saveEntries(updated); rebuildCalendar(updated, examDate)
    setScoreVal(''); setTopic(''); setNotes('')
  }

  function markDone(date: string, unit: string) {
    saveCalendar(calendar.map(c => c.date === date && c.unit === unit ? { ...c, completed: true } : c))
  }

  function setExam(d: string) { setExamDate(d); localStorage.setItem(SK_EXAM, d); rebuildCalendar(entries, d) }

  const sectionAvgs: Record<string, number> = {}
  for (const sec of Object.keys(SECTIONS)) {
    sectionAvgs[sec] = weightedAvg(entries.filter(e => e.subject === sec))
  }

  const sectionScores = Object.keys(SECTIONS).map(sec => {
    const avg = sectionAvgs[sec]
    return avg ? Math.max(1, Math.min(36, Math.round((avg / 100) * 36))) : 0
  }).filter(s => s > 0)

  const composite = sectionScores.length ? Math.round(sectionScores.reduce((a, b) => a + b, 0) / sectionScores.length) : 0
  const daysLeft = getDaysUntil(examDate)
  const streak = getStreakDays(entries.map(e => e.date))
  const avgSim = entries.length ? Math.round(entries.reduce((a, e) => a + (SOURCE_SIMILARITY[e.source] ?? 60), 0) / entries.length) : 0
  const xp = calcXP(entries.length, avgSim)
  const goalGap = goal && composite ? parseInt(goal) - composite : 0

  const chartData = entries.slice(-20).map((e, i) => ({
    i: i + 1,
    pct: e.scoreType === 'percent' ? e.scoreValue : e.scoreOutOf ? Math.round((e.scoreValue / e.scoreOutOf) * 100) : e.scoreValue,
  }))

  const todayStr = new Date().toISOString().split('T')[0]
  const upcomingTasks = calendar.filter(c => c.date >= todayStr && !c.completed).slice(0, 8)
  const todayTasks = calendar.filter(c => c.date === todayStr && !c.completed)

  const allUnits = Object.entries(SECTIONS).flatMap(([sec, units]) => units.map(u => ({
    name: u.name, section: sec,
    mastery: weightedAvg(entries.filter(e => e.unit === u.name && e.subject === sec)),
  })))

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '24px 20px', maxWidth: '900px', margin: '0 auto' }}>
      <Link href="/" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '13px', display: 'inline-block', marginBottom: '24px' }}>← Study Hub</Link>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontFamily: 'Space Mono, monospace', fontSize: '26px', color: COLOR, fontWeight: 700 }}>🎯 ACT Prep</h1>
          <p style={{ color: 'var(--muted)', fontSize: '13px', marginTop: '4px' }}>English · Math · Reading · Science · Score 1–36</p>
        </div>
        <div>
          {examDate ? (
            <span style={{ fontSize: '11px', fontWeight: 700, color: COLOR, padding: '3px 10px', borderRadius: '20px', border: `1px solid ${COLOR}40` }}>
              {daysLeft > 0 ? `${daysLeft} DAYS LEFT` : daysLeft === 0 ? 'EXAM TODAY' : 'EXAM PASSED'}
            </span>
          ) : (
            <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Set exam date in Settings</span>
          )}
        </div>
      </div>

      {/* Section scores */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '10px', marginBottom: '28px' }}>
        <StatCard label="COMPOSITE" value={composite ? composite + '/36' : '—'} color={COLOR} />
        {Object.keys(SECTIONS).map(sec => {
          const avg = sectionAvgs[sec]
          const scaled = avg ? Math.max(1, Math.min(36, Math.round((avg / 100) * 36))) : 0
          return <StatCard key={sec} label={sec.toUpperCase()} value={scaled ? scaled + '/36' : '—'} color={COLOR} />
        })}
        <StatCard label="STREAK" value={streak + ' d'} color={COLOR} />
      </div>

      {todayTasks.length > 0 && (
        <div style={{ background: 'rgba(139,92,246,0.08)', border: `1px solid ${COLOR}40`, borderRadius: '12px', padding: '16px 20px', marginBottom: '24px' }}>
          <p style={{ fontSize: '11px', letterSpacing: '2px', color: COLOR, marginBottom: '10px' }}>TODAY&apos;S TASKS</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {todayTasks.map(task => (
              <div key={task.unit} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p style={{ fontSize: '14px', fontWeight: 600 }}>{task.task}</p>
                <button onClick={() => markDone(task.date, task.unit)} style={{ background: COLOR, color: '#fff', border: 'none', borderRadius: '7px', padding: '6px 12px', fontWeight: 700, fontSize: '12px' }}>Done</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', background: 'var(--surface)', borderRadius: '10px', padding: '4px', width: 'fit-content' }}>
        {(['log', 'calendar', 'trends', 'settings'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '8px 18px', borderRadius: '7px', border: 'none', fontSize: '13px', fontWeight: 600, background: tab === t ? COLOR : 'transparent', color: tab === t ? '#fff' : 'var(--muted)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'log' && (
        <div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px', marginBottom: '28px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '20px' }}>Log a Score</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SECTION</label>
                <select value={section} onChange={e => setSection(e.target.value)}>
                  {Object.keys(SECTIONS).map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>TOPIC AREA</label>
                <select value={unit} onChange={e => setUnit(e.target.value)}>
                  {SECTIONS[section].map(u => <option key={u.name}>{u.name}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SPECIFIC TOPIC</label><input placeholder="e.g. Comma rules" value={topic} onChange={e => setTopic(e.target.value)} /></div>
              <div><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SCORE TYPE</label><select value={scoreType} onChange={e => setScoreType(e.target.value as 'percent' | 'raw')}><option value="percent">Percent</option><option value="raw">Raw (X/Y)</option></select></div>
              <div><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>{scoreType === 'percent' ? 'PERCENT' : 'SCORE'}</label><input type="number" value={scoreVal} onChange={e => setScoreVal(e.target.value)} /></div>
            </div>
            {scoreType === 'raw' && <div style={{ marginBottom: '14px' }}><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>OUT OF</label><input type="number" style={{ maxWidth: '120px' }} value={scoreOut} onChange={e => setScoreOut(e.target.value)} /></div>}
            <div style={{ marginBottom: '14px' }}><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SOURCE</label><select value={source} onChange={e => setSource(e.target.value)}>{Object.keys(SOURCE_WEIGHTS).map(s => <option key={s}>{s}</option>)}</select></div>
            <div style={{ marginBottom: '16px' }}><label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>NOTES</label><textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} style={{ resize: 'vertical' }} /></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Similarity: <strong style={{ color: COLOR }}>{SOURCE_SIMILARITY[source] ?? 60}/100</strong></span>
              <button onClick={addEntry} style={{ background: COLOR, color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 24px', fontWeight: 700, fontSize: '14px' }}>Save Score</button>
            </div>
          </div>
          {entries.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '14px' }}>No scores logged yet.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[...entries].reverse().slice(0, 10).map(e => {
              const pct = e.scoreType === 'percent' ? e.scoreValue : e.scoreOutOf ? Math.round((e.scoreValue / e.scoreOutOf) * 100) : e.scoreValue
              return (
                <div key={e.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: '14px' }}>[{e.subject}] {e.unit}{e.topic ? ` — ${e.topic}` : ''}</p>
                    <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>{e.source} · {new Date(e.date).toLocaleDateString()}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '20px', fontWeight: 700, color: pct >= 70 ? '#34d399' : pct >= 50 ? COLOR : '#f87171' }}>{pct}%</p>
                    <p style={{ fontSize: '11px', color: 'var(--muted)' }}>sim {SOURCE_SIMILARITY[e.source] ?? 60}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div>
          {!examDate ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--muted)' }}>
              <p style={{ fontSize: '40px', marginBottom: '16px' }}>📅</p>
              <p style={{ fontSize: '16px', marginBottom: '8px' }}>Set your ACT date to generate a study calendar</p>
              <p style={{ fontSize: '13px' }}>Go to Settings to enter your test date</p>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR }}>Adaptive Study Calendar</h3>
                <button onClick={() => rebuildCalendar(entries, examDate)} style={{ background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '8px', padding: '7px 14px', fontSize: '12px' }}>↻ Rebuild</button>
              </div>
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '20px', marginBottom: '20px' }}>
                <p style={{ fontSize: '12px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '14px' }}>TOPIC MASTERY</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {allUnits.map(u => (
                    <div key={u.name + u.section}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px' }}><span style={{ color: 'var(--muted)', fontSize: '10px' }}>[{u.section}] </span>{u.name}</span>
                        <span style={{ fontSize: '12px', color: u.mastery >= 80 ? '#34d399' : u.mastery >= 50 ? COLOR : '#f87171' }}>{u.mastery ? u.mastery + '%' : 'No data'}</span>
                      </div>
                      <div style={{ background: 'var(--border)', borderRadius: '4px', height: '4px' }}><div style={{ background: u.mastery >= 80 ? '#34d399' : u.mastery >= 50 ? COLOR : '#f87171', height: '4px', borderRadius: '4px', width: `${u.mastery}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {upcomingTasks.map((task, i) => (
                  <div key={i} style={{ background: task.date === todayStr ? 'rgba(139,92,246,0.08)' : 'var(--surface)', border: `1px solid ${task.date === todayStr ? COLOR + '50' : 'var(--border)'}`, borderRadius: '10px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '3px' }}>{task.date === todayStr ? '📌 TODAY' : new Date(task.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                      <p style={{ fontWeight: 600, fontSize: '14px' }}>{task.task}</p>
                    </div>
                    {!task.completed ? <button onClick={() => markDone(task.date, task.unit)} style={{ background: 'var(--surface2)', color: COLOR, border: `1px solid ${COLOR}40`, borderRadius: '7px', padding: '6px 12px', fontSize: '12px', fontWeight: 600 }}>Done</button> : <span style={{ color: '#34d399', fontSize: '18px' }}>✓</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'trends' && (
        <div>
          {chartData.length < 2 ? <p style={{ color: 'var(--muted)', fontSize: '14px', textAlign: 'center', padding: '60px 0' }}>Log at least 2 scores.</p> : (
            <>
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px', marginBottom: '20px' }}>
                <p style={{ fontSize: '12px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '16px' }}>SCORE TREND</p>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="#1a2640" strokeDasharray="3 3" />
                    <XAxis dataKey="i" stroke="#4a5978" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} stroke="#4a5978" tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#0d1220', border: '1px solid #1a2640', borderRadius: '8px' }} />
                    <Line type="monotone" dataKey="pct" stroke={COLOR} strokeWidth={2} dot={{ fill: COLOR, r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
                <p style={{ fontSize: '12px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '16px' }}>SECTION BREAKDOWN</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                  {Object.keys(SECTIONS).map(sec => {
                    const avg = sectionAvgs[sec]
                    const scaled = avg ? Math.max(1, Math.min(36, Math.round((avg / 100) * 36))) : 0
                    return <div key={sec} style={{ background: 'var(--surface2)', borderRadius: '10px', padding: '16px', textAlign: 'center' }}><p style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '6px' }}>{sec.toUpperCase()}</p><p style={{ fontSize: '24px', fontWeight: 700, color: scaled >= 28 ? '#34d399' : scaled >= 20 ? COLOR : '#f87171' }}>{scaled || '—'}</p></div>
                  })}
                </div>
                {goalGap > 0 && <p style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '16px' }}>🎯 Goal: <strong style={{ color: COLOR }}>{goal}</strong> composite — Need <strong style={{ color: COLOR }}>+{goalGap} points</strong></p>}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '8px' }}>ACT Test Date</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '16px' }}>Your calendar and countdown activate once you set this.</p>
            <input type="date" value={examDate} onChange={e => setExam(e.target.value)} style={{ maxWidth: '220px' }} />
            {examDate && <p style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '10px' }}>{getDaysUntil(examDate) > 0 ? `${getDaysUntil(examDate)} days until your ACT` : 'Test date has passed'}</p>}
          </div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '16px' }}>Target Composite (1–36)</h3>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {[24, 27, 30, 32, 34, 36].map(n => (
                <button key={n} onClick={() => { setGoal(n.toString()); localStorage.setItem(SK_GOAL, n.toString()) }} style={{ padding: '10px 18px', borderRadius: '8px', border: `1px solid ${goal === n.toString() ? COLOR : 'var(--border)'}`, background: goal === n.toString() ? 'rgba(139,92,246,0.15)' : 'var(--surface2)', color: goal === n.toString() ? COLOR : 'var(--muted)', fontWeight: 700, fontSize: '14px' }}>{n}</button>
              ))}
            </div>
          </div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#f87171', marginBottom: '16px' }}>Danger Zone</h3>
            <button onClick={() => { if (confirm('Delete all ACT data?')) { saveEntries([]); saveCalendar([]) } }} style={{ background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '8px', padding: '10px 20px', fontSize: '14px', fontWeight: 600 }}>Clear All Data</button>
          </div>
        </div>
      )}
    </div>
  )
}
