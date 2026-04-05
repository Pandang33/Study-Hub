'use client'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import {
  SOURCE_WEIGHTS, SOURCE_SIMILARITY, getDaysUntil, getStreakDays, calcXP,
  weightedAvg, predictAPScore, buildAdaptiveCalendar,
  ScoreEntry, CalendarDay, UnitConfig,
} from '@/lib/scoring'

const COLOR = '#f59e0b'
const SUBJECT = 'AP Physics 1'
const SK_ENTRIES = 'ap_physics1_entries'
const SK_EXAM = 'ap_physics1_examdate'
const SK_GOAL = 'ap_physics1_goal'
const SK_CAL = 'ap_physics1_calendar'

const UNITS: Omit<UnitConfig, 'masteryPct' | 'daysAllocated'>[] = [
  { name: 'Kinematics', weight: 0.12 },
  { name: 'Forces & Newton\'s Laws', weight: 0.16 },
  { name: 'Work, Energy & Power', weight: 0.16 },
  { name: 'Systems & Center of Mass', weight: 0.06 },
  { name: 'Momentum', weight: 0.12 },
  { name: 'Torque & Rotation', weight: 0.12 },
  { name: 'Oscillations', weight: 0.06 },
  { name: 'Fluids', weight: 0.08 },
  { name: 'Electric Charge & Force', weight: 0.06 },
  { name: 'DC Circuits', weight: 0.06 },
]

const FRQ_TYPES = ['Math Routines', 'Translation', 'Experimental Design', 'Qualitative Argument']
const TASK_TYPES = ['MCQ Practice', 'FRQ Practice', 'Review Notes', 'Timed MCQ', 'Full FRQ Set']

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span style={{ fontSize: '10px', padding: '3px 10px', borderRadius: '20px', border: `1px solid ${color}40`, color, fontWeight: 600, letterSpacing: '1px' }}>
      {label}
    </span>
  )
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
      <p style={{ fontSize: '10px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '8px' }}>{label}</p>
      <p style={{ fontSize: '24px', fontWeight: 700, color }}>{value}</p>
    </div>
  )
}

export default function Physics1Page() {
  const [entries, setEntries] = useState<ScoreEntry[]>([])
  const [examDate, setExamDate] = useState('')
  const [goal, setGoal] = useState('4')
  const [calendar, setCalendar] = useState<CalendarDay[]>([])
  const [tab, setTab] = useState<'log' | 'calendar' | 'trends' | 'settings'>('log')

  // Log form state
  const [unit, setUnit] = useState(UNITS[0].name)
  const [topic, setTopic] = useState('')
  const [scoreType, setScoreType] = useState<'percent' | 'raw'>('percent')
  const [scoreVal, setScoreVal] = useState('')
  const [scoreOut, setScoreOut] = useState('')
  const [source, setSource] = useState('Official Practice Test')
  const [frqType, setFrqType] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    const e = localStorage.getItem(SK_ENTRIES); if (e) setEntries(JSON.parse(e))
    const d = localStorage.getItem(SK_EXAM); if (d) setExamDate(d)
    const g = localStorage.getItem(SK_GOAL); if (g) setGoal(g)
    const c = localStorage.getItem(SK_CAL); if (c) setCalendar(JSON.parse(c))
  }, [])

  function saveEntries(e: ScoreEntry[]) {
    setEntries(e); localStorage.setItem(SK_ENTRIES, JSON.stringify(e))
  }

  function saveCalendar(c: CalendarDay[]) {
    setCalendar(c); localStorage.setItem(SK_CAL, JSON.stringify(c))
  }

  const rebuildCalendar = useCallback((entriesData: ScoreEntry[], examDateData: string) => {
    if (!examDateData) return
    const unitConfigs: UnitConfig[] = UNITS.map(u => {
      const unitEntries = entriesData.filter(e => e.unit === u.name)
      const mastery = unitEntries.length ? weightedAvg(unitEntries) : 0
      return { ...u, masteryPct: mastery, daysAllocated: 3 }
    })
    const newCal = buildAdaptiveCalendar(unitConfigs, examDateData, TASK_TYPES, calendar)
    saveCalendar(newCal)
  }, [calendar])

  function addEntry() {
    if (!scoreVal) return
    const entry: ScoreEntry = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      subject: SUBJECT,
      unit, topic, scoreType,
      scoreValue: parseFloat(scoreVal),
      scoreOutOf: scoreType === 'raw' && scoreOut ? parseFloat(scoreOut) : undefined,
      source, frqType, notes,
    }
    const updated = [...entries, entry]
    saveEntries(updated)
    rebuildCalendar(updated, examDate)
    setScoreVal(''); setTopic(''); setNotes(''); setFrqType('')
  }

  function markCalendarDone(date: string, score?: number) {
    const updated = calendar.map(c =>
      c.date === date ? { ...c, completed: true, completedScore: score } : c
    )
    saveCalendar(updated)
  }

  function setExam(d: string) {
    setExamDate(d); localStorage.setItem(SK_EXAM, d)
    rebuildCalendar(entries, d)
  }

  const daysLeft = getDaysUntil(examDate)
  const wAvg = weightedAvg(entries)
  const { score: predicted, confidence, borderline } = wAvg ? predictAPScore(wAvg) : { score: 0, confidence: '-', borderline: false }
  const streak = getStreakDays(entries.map(e => e.date))
  const avgSim = entries.length ? Math.round(entries.reduce((a, e) => a + (SOURCE_SIMILARITY[e.source] ?? 60), 0) / entries.length) : 0
  const xp = calcXP(entries.length, avgSim)
  const goalGap = goal ? parseInt(goal) - predicted : 0

  const chartData = entries.slice(-20).map((e, i) => ({
    i: i + 1,
    pct: e.scoreType === 'percent' ? e.scoreValue : e.scoreOutOf ? Math.round((e.scoreValue / e.scoreOutOf) * 100) : e.scoreValue,
  }))

  const unitMastery = UNITS.map(u => ({
    name: u.name,
    mastery: weightedAvg(entries.filter(e => e.unit === u.name)),
    count: entries.filter(e => e.unit === u.name).length,
  }))

  const todayStr = new Date().toISOString().split('T')[0]
  const todayTask = calendar.find(c => c.date === todayStr)
  const upcomingTasks = calendar.filter(c => c.date >= todayStr && !c.completed).slice(0, 7)

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '24px 20px', maxWidth: '900px', margin: '0 auto' }}>
      <Link href="/ap-prep" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '13px', display: 'inline-block', marginBottom: '24px' }}>
        ← AP Prep
      </Link>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontFamily: 'Space Mono, monospace', fontSize: '26px', color: COLOR, fontWeight: 700 }}>⚡ AP Physics 1</h1>
          <p style={{ color: 'var(--muted)', fontSize: '13px', marginTop: '4px' }}>Algebra-Based · May Exam</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
          {examDate ? (
            <>
              <Badge label={daysLeft > 0 ? `${daysLeft} DAYS LEFT` : daysLeft === 0 ? 'EXAM TODAY' : 'EXAM PASSED'} color={COLOR} />
              <span style={{ fontSize: '11px', color: 'var(--muted)' }}>{new Date(examDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
            </>
          ) : (
            <Badge label="SET EXAM DATE →" color={COLOR} />
          )}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px', marginBottom: '28px' }}>
        <StatCard label="WEIGHTED AVG" value={wAvg ? wAvg + '%' : '—'} color={COLOR} />
        <StatCard label="PREDICTED" value={predicted ? predicted + '/5' : '—'} color={borderline ? '#f87171' : COLOR} />
        <StatCard label="CONFIDENCE" value={confidence} color={COLOR} />
        <StatCard label="STREAK" value={streak + ' d'} color={COLOR} />
        <StatCard label="XP" value={xp.toString()} color={COLOR} />
      </div>

      {/* Today's Task Banner */}
      {todayTask && !todayTask.completed && (
        <div style={{ background: `rgba(245,158,11,0.08)`, border: `1px solid ${COLOR}40`, borderRadius: '12px', padding: '16px 20px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: '11px', letterSpacing: '2px', color: COLOR, marginBottom: '4px' }}>TODAY&apos;S TASK</p>
            <p style={{ fontSize: '15px', fontWeight: 600 }}>{todayTask.task}</p>
            <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>~{todayTask.estimatedMinutes} min</p>
          </div>
          <button onClick={() => markCalendarDone(todayStr)} style={{
            background: COLOR, color: '#000', border: 'none', borderRadius: '8px',
            padding: '8px 16px', fontWeight: 700, fontSize: '13px',
          }}>Mark Done</button>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '24px', background: 'var(--surface)', borderRadius: '10px', padding: '4px', width: 'fit-content' }}>
        {(['log', 'calendar', 'trends', 'settings'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '8px 18px', borderRadius: '7px', border: 'none', fontSize: '13px', fontWeight: 600,
            background: tab === t ? COLOR : 'transparent',
            color: tab === t ? '#000' : 'var(--muted)',
          }}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {/* ── LOG TAB ── */}
      {tab === 'log' && (
        <div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px', marginBottom: '28px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '20px' }}>Log a Score</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>UNIT</label>
                <select value={unit} onChange={e => setUnit(e.target.value)}>
                  {UNITS.map(u => <option key={u.name}>{u.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>TOPIC / TASK (optional)</label>
                <input placeholder="e.g. WEP MCQ Set 3" value={topic} onChange={e => setTopic(e.target.value)} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SCORE TYPE</label>
                <select value={scoreType} onChange={e => setScoreType(e.target.value as 'percent' | 'raw')}>
                  <option value="percent">Percent (%)</option>
                  <option value="raw">Raw (X/Y)</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>{scoreType === 'percent' ? 'PERCENT' : 'SCORE'}</label>
                <input type="number" placeholder={scoreType === 'percent' ? '85' : '34'} value={scoreVal} onChange={e => setScoreVal(e.target.value)} />
              </div>
              {scoreType === 'raw' && (
                <div>
                  <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>OUT OF</label>
                  <input type="number" placeholder="40" value={scoreOut} onChange={e => setScoreOut(e.target.value)} />
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>SOURCE</label>
                <select value={source} onChange={e => setSource(e.target.value)}>
                  {Object.keys(SOURCE_WEIGHTS).map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>FRQ TYPE (optional)</label>
                <select value={frqType} onChange={e => setFrqType(e.target.value)}>
                  <option value="">— Not FRQ —</option>
                  {FRQ_TYPES.map(f => <option key={f}>{f}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>NOTES (optional)</label>
              <textarea rows={2} placeholder="What was hard? What clicked?" value={notes} onChange={e => setNotes(e.target.value)} style={{ resize: 'vertical' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                Similarity to real AP: <strong style={{ color: COLOR }}>{SOURCE_SIMILARITY[source] ?? 60}/100</strong>
              </span>
              <button onClick={addEntry} style={{
                background: COLOR, color: '#000', border: 'none', borderRadius: '8px',
                padding: '10px 24px', fontWeight: 700, fontSize: '14px',
              }}>Save Score</button>
            </div>
          </div>

          {/* Recent Entries */}
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--muted)', marginBottom: '12px', letterSpacing: '1px' }}>RECENT ENTRIES</h3>
          {entries.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '14px' }}>No scores logged yet.</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[...entries].reverse().slice(0, 10).map(e => {
              const pct = e.scoreType === 'percent' ? e.scoreValue : e.scoreOutOf ? Math.round((e.scoreValue / e.scoreOutOf) * 100) : e.scoreValue
              return (
                <div key={e.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: '14px' }}>{e.unit}{e.topic ? ` — ${e.topic}` : ''}</p>
                    <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>{e.source} · {new Date(e.date).toLocaleDateString()}{e.frqType ? ` · ${e.frqType}` : ''}</p>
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

      {/* ── CALENDAR TAB ── */}
      {tab === 'calendar' && (
        <div>
          {!examDate ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--muted)' }}>
              <p style={{ fontSize: '40px', marginBottom: '16px' }}>📅</p>
              <p style={{ fontSize: '16px', marginBottom: '8px' }}>Set your exam date to generate a study calendar</p>
              <p style={{ fontSize: '13px' }}>Go to Settings tab to set the date</p>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR }}>Adaptive Study Calendar</h3>
                <button onClick={() => rebuildCalendar(entries, examDate)} style={{
                  background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border)',
                  borderRadius: '8px', padding: '7px 14px', fontSize: '12px',
                }}>↻ Rebuild</button>
              </div>

              {/* Unit Mastery */}
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '20px', marginBottom: '20px' }}>
                <p style={{ fontSize: '12px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '14px' }}>UNIT MASTERY (drives calendar)</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {unitMastery.map(u => (
                    <div key={u.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontSize: '13px' }}>{u.name}</span>
                        <span style={{ fontSize: '13px', color: u.mastery >= 80 ? '#34d399' : u.mastery >= 50 ? COLOR : '#f87171' }}>
                          {u.mastery ? u.mastery + '%' : 'No data'} {u.mastery >= 85 ? '✓' : ''}
                        </span>
                      </div>
                      <div style={{ background: 'var(--border)', borderRadius: '4px', height: '4px' }}>
                        <div style={{ background: u.mastery >= 80 ? '#34d399' : u.mastery >= 50 ? COLOR : '#f87171', height: '4px', borderRadius: '4px', width: `${u.mastery}%`, transition: 'width 0.5s' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming Tasks */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {upcomingTasks.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '14px' }}>No upcoming tasks. Rebuild the calendar.</p>}
                {upcomingTasks.map(task => (
                  <div key={task.date} style={{
                    background: task.date === todayStr ? `rgba(245,158,11,0.08)` : 'var(--surface)',
                    border: `1px solid ${task.date === todayStr ? COLOR + '50' : 'var(--border)'}`,
                    borderRadius: '10px', padding: '14px 18px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}>
                    <div>
                      <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '3px' }}>
                        {task.date === todayStr ? '📌 TODAY' : new Date(task.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </p>
                      <p style={{ fontWeight: 600, fontSize: '14px' }}>{task.task}</p>
                      <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '2px' }}>~{task.estimatedMinutes} min</p>
                    </div>
                    {!task.completed && (
                      <button onClick={() => markCalendarDone(task.date)} style={{
                        background: 'var(--surface2)', color: COLOR, border: `1px solid ${COLOR}40`,
                        borderRadius: '7px', padding: '6px 12px', fontSize: '12px', fontWeight: 600,
                      }}>Done</button>
                    )}
                    {task.completed && <span style={{ color: '#34d399', fontSize: '18px' }}>✓</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TRENDS TAB ── */}
      {tab === 'trends' && (
        <div>
          {chartData.length < 2 ? (
            <p style={{ color: 'var(--muted)', fontSize: '14px', textAlign: 'center', padding: '60px 0' }}>Log at least 2 scores to see trends.</p>
          ) : (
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

              {/* What-if */}
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
                <p style={{ fontSize: '12px', letterSpacing: '2px', color: 'var(--muted)', marginBottom: '16px' }}>WHAT-IF ANALYSIS</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                  {[5, 10, 15].map(boost => {
                    const boosted = Math.min(100, wAvg + boost)
                    const { score } = predictAPScore(boosted)
                    return (
                      <div key={boost} style={{ background: 'var(--surface2)', borderRadius: '10px', padding: '16px', textAlign: 'center' }}>
                        <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '6px' }}>If +{boost}% avg</p>
                        <p style={{ fontSize: '26px', fontWeight: 700, color: COLOR }}>{score}/5</p>
                      </div>
                    )
                  })}
                </div>
                {goalGap > 0 && (
                  <p style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '16px' }}>
                    🎯 Goal: <strong style={{ color: COLOR }}>{goal}/5</strong> — You need <strong style={{ color: COLOR }}>+{goalGap} point{goalGap !== 1 ? 's' : ''}</strong> from current prediction.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── SETTINGS TAB ── */}
      {tab === 'settings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '16px' }}>Exam Date</h3>
            <input type="date" value={examDate} onChange={e => setExam(e.target.value)} style={{ maxWidth: '220px' }} />
            {examDate && <p style={{ fontSize: '13px', color: 'var(--muted)', marginTop: '10px' }}>
              {getDaysUntil(examDate) > 0 ? `${getDaysUntil(examDate)} days until exam` : 'Exam has passed'}
            </p>}
          </div>

          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: COLOR, marginBottom: '16px' }}>Target Score</h3>
            <div style={{ display: 'flex', gap: '10px' }}>
              {[3, 4, 5].map(n => (
                <button key={n} onClick={() => { setGoal(n.toString()); localStorage.setItem(SK_GOAL, n.toString()) }} style={{
                  padding: '10px 24px', borderRadius: '8px', border: `1px solid ${goal === n.toString() ? COLOR : 'var(--border)'}`,
                  background: goal === n.toString() ? `rgba(245,158,11,0.15)` : 'var(--surface2)',
                  color: goal === n.toString() ? COLOR : 'var(--muted)', fontWeight: 700, fontSize: '16px',
                }}>{n}</button>
              ))}
            </div>
          </div>

          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#f87171', marginBottom: '16px' }}>Danger Zone</h3>
            <button onClick={() => { if (confirm('Delete all Physics 1 data?')) { saveEntries([]); saveCalendar([]) } }} style={{
              background: 'rgba(248,113,113,0.1)', color: '#f87171', border: '1px solid rgba(248,113,113,0.3)',
              borderRadius: '8px', padding: '10px 20px', fontSize: '14px', fontWeight: 600,
            }}>Clear All Data</button>
          </div>
        </div>
      )}
    </div>
  )
}
