// ── Shared scoring & calendar engine ──────────────────────────────────────

export const SOURCE_WEIGHTS: Record<string, number> = {
  'Official (College Board/ACT)': 1.0,
  'Official Practice Test': 0.95,
  "Barron's": 0.9,
  'Princeton Review': 0.85,
  'Teacher/School': 0.8,
  'AI Tool (Gemini/ChatGPT)': 0.7,
}

export const SOURCE_SIMILARITY: Record<string, number> = {
  'Official (College Board/ACT)': 100,
  'Official Practice Test': 95,
  "Barron's": 82,
  'Princeton Review': 76,
  'Teacher/School': 68,
  'AI Tool (Gemini/ChatGPT)': 55,
}

export function getRecencyWeight(dateStr: string): number {
  const days = (Date.now() - new Date(dateStr).getTime()) / 86400000
  if (days <= 7) return 1.0
  if (days <= 30) return 0.9
  if (days <= 90) return 0.8
  if (days <= 180) return 0.7
  return 0.6
}

export function getDaysUntil(dateStr: string): number {
  if (!dateStr) return -1
  const diff = new Date(dateStr).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)
  return Math.ceil(diff / 86400000)
}

export function getStreakDays(dates: string[]): number {
  if (!dates.length) return 0
  const sorted = [...new Set(dates.map(d => d.split('T')[0]))].sort().reverse()
  let streak = 0
  const today = new Date().toISOString().split('T')[0]
  let expected = today
  for (const d of sorted) {
    if (d === expected) {
      streak++
      const prev = new Date(expected)
      prev.setDate(prev.getDate() - 1)
      expected = prev.toISOString().split('T')[0]
    } else break
  }
  return streak
}

export function calcXP(count: number, avgSimilarity: number): number {
  return Math.round(count * 10 + avgSimilarity * 0.5)
}

export interface ScoreEntry {
  id: string
  date: string
  subject: string
  unit: string
  topic: string
  scoreType: 'percent' | 'raw'
  scoreValue: number
  scoreOutOf?: number
  source: string
  frqType?: string
  notes?: string
}

export function toPercent(e: ScoreEntry): number {
  if (e.scoreType === 'percent') return e.scoreValue
  if (e.scoreOutOf && e.scoreOutOf > 0) return Math.round((e.scoreValue / e.scoreOutOf) * 100)
  return e.scoreValue
}

export function weightedAvg(entries: ScoreEntry[]): number {
  if (!entries.length) return 0
  let total = 0, w = 0
  for (const e of entries) {
    const sw = SOURCE_WEIGHTS[e.source] ?? 0.7
    const rw = getRecencyWeight(e.date)
    const weight = sw * rw
    total += toPercent(e) * weight
    w += weight
  }
  return w > 0 ? Math.round(total / w) : 0
}

// ── AP Score Prediction (1–5) ────────────────────────────────────────────
// Uses weighted avg %, unit weights, MCQ/FRQ split
export function predictAPScore(weightedPct: number): { score: number; confidence: string; borderline: boolean } {
  let score: number
  if (weightedPct >= 80) score = 5
  else if (weightedPct >= 65) score = 4
  else if (weightedPct >= 50) score = 3
  else if (weightedPct >= 35) score = 2
  else score = 1

  const borderline = weightedPct % 15 < 4 || weightedPct % 15 > 11
  const confidence = weightedPct >= 75 || weightedPct <= 40 ? 'High' : 'Medium'
  return { score, confidence, borderline }
}

// ── SAT Score Prediction (400–1600) ─────────────────────────────────────
export function predictSATScore(mathPct: number, rwPct: number): number {
  const mathScaled = Math.round((mathPct / 100) * 800)
  const rwScaled = Math.round((rwPct / 100) * 800)
  return Math.max(400, Math.min(1600, mathScaled + rwScaled))
}

// ── ACT Score Prediction (1–36) ──────────────────────────────────────────
export function predictACTScore(pcts: number[]): number {
  if (!pcts.length) return 0
  const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length
  return Math.max(1, Math.min(36, Math.round((avg / 100) * 36)))
}

// ── Adaptive Calendar ────────────────────────────────────────────────────
export interface CalendarDay {
  date: string // YYYY-MM-DD
  task: string
  unit: string
  taskType: string
  estimatedMinutes: number
  completed: boolean
  completedScore?: number
}

export interface UnitConfig {
  name: string
  weight: number       // exam weight 0–1
  masteryPct: number   // current mastery 0–100
  daysAllocated: number
}

export function buildAdaptiveCalendar(
  units: UnitConfig[],
  examDate: string,
  taskTypes: string[],
  existingCalendar: CalendarDay[] = []
): CalendarDay[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const exam = new Date(examDate)
  exam.setHours(0, 0, 0, 0)
  const totalDays = Math.max(1, Math.ceil((exam.getTime() - today.getTime()) / 86400000))

  // Score units by need: high weight + low mastery = more days
  const scored = units.map(u => ({
    ...u,
    need: u.weight * (1 - u.masteryPct / 100),
  }))
  const totalNeed = scored.reduce((a, u) => a + u.need, 0) || 1

  // Allocate days proportionally
  const allocated = scored.map(u => ({
    ...u,
    days: Math.max(u.masteryPct >= 85 ? 0 : 1, Math.round((u.need / totalNeed) * totalDays)),
  }))

  const calendar: CalendarDay[] = []
  let dayOffset = 0

  for (const unit of allocated) {
    for (let d = 0; d < unit.days; d++) {
      const date = new Date(today)
      date.setDate(today.getDate() + dayOffset)
      if (date >= exam) break

      const taskType = taskTypes[d % taskTypes.length]
      const dateStr = date.toISOString().split('T')[0]

      // Keep completed entries from existing calendar
      const existing = existingCalendar.find(c => c.date === dateStr && c.unit === unit.name)

      calendar.push(existing ?? {
        date: dateStr,
        task: `${unit.name} — ${taskType}`,
        unit: unit.name,
        taskType,
        estimatedMinutes: 45,
        completed: false,
      })
      dayOffset++
    }
  }

  return calendar.sort((a, b) => a.date.localeCompare(b.date))
}
