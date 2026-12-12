// Shared snapshot contract. Reject incomplete backups instead of dropping sections
// and silently replacing a user's good copy. No browser APIs required here.
import { GAME_META } from './games.js'
import { REFLECTIONS } from './content.js'

const domains = [...new Set(Object.values(GAME_META).map(g=>g.domain))]
const record = x => x !== null && typeof x==='object' && !Array.isArray(x)
const between = (x,min,max) => Number.isSafeInteger(x) && x>=min && x<=max
const text = x => typeof x==='string' && x.length>0 && x.length<=4096
const game = x => text(x) && Object.hasOwn(GAME_META,x)
const day = x => text(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10)===x
const unique = items => new Set(items.map(x=>x.id)).size===items.length
function safeTree(x,depth=0) {
  if (depth>24) return false
  if (x==null || typeof x!=='object') return typeof x!=='number' || Number.isFinite(x)
  return Object.keys(x).every(k => !['__proto__','constructor','prototype'].includes(k)
    && k.length<=256 && safeTree(x[k],depth+1))
}
function metric(m,max) {
  return record(m) && between(m.total,0,max) && between(m.correct,0,m.total)
    && m.percent===(m.total ? Math.round(100*m.correct/m.total) : 0)
}
function item(q) {
  return record(q) && domains.includes(q.domain) && text(q.id) && /^[a-z]+-\d+-\d+$/.test(q.id)
    && text(q.prompt) && text(q.explanation) && between(q.difficulty,1,3)
    && Array.isArray(q.options) && q.options.length===4 && q.options.every(text)
    && new Set(q.options).size===4 && between(q.answer,0,3)
    && (q.domain==='memory' ? text(q.stimulus) && between(q.stimulusMs,1,60000)
                            : q.stimulus==null && q.stimulusMs==null)
}
function attempt(a) {
  return record(a) && Array.isArray(a.items) && between(a.items.length,1,90)
    && a.items.every(item) && unique(a.items) && between(a.index,0,a.items.length-1)
    && record(a.answers) && Object.keys(a.answers).length===a.index
    && a.items.slice(0,a.index).every(q=>between(a.answers[q.id],0,3))
}
function assessment(a) {
  if (!metric(a,90) || !a.total || !record(a.domains) || !Array.isArray(a.review)
    || a.review.length!==a.total || !a.review.every(r=>item(r)
      && (r.selected===null || between(r.selected,0,3)) && r.correct===(r.selected===r.answer))
    || !unique(a.review) || a.review.filter(r=>r.correct).length!==a.correct) return false
  return domains.every(d=>{
    const m=a.domains[d], items=a.review.filter(r=>r.domain===d)
    return metric(m,90) && m.total===items.length && m.correct===items.filter(r=>r.correct).length
  })
}
function plan(p) {
  return record(p) && day(p.date) && between(p.minutes,1,30) && domains.includes(p.focus)
    && text(p.title) && text(p.reason) && Array.isArray(p.tasks) && between(p.tasks.length,1,5)
    && p.tasks.every(t=>record(t) && game(t.game) && GAME_META[t.game].domain===t.domain
      && between(t.difficulty,1,5) && between(t.rounds,1,50) && between(t.minutes,1,30)
      && text(t.title) && text(t.reason))
    && p.tasks.reduce((n,t)=>n+t.minutes,0)===p.minutes
}
function session(r) {
  return metric(r,50) && r.total>0 && game(r.game) && r.domain===GAME_META[r.game].domain
    && text(r.id) && day(r.date) && between(r.difficulty,1,5)
    && Number.isSafeInteger(r.completedAt) && r.completedAt>=0
    && Number.isFinite(r.durationMs) && r.durationMs>=0
    && (r.task===null || (text(r.task) && /^\d{4}-\d{2}-\d{2}:[0-4]$/.test(r.task)))
}
function library(content) {
  return record(content) && Object.entries(content).every(([id,x])=>{
    if (!record(x)) return false
    const quiz=REFLECTIONS.find(q=>q.id===id)
    if (!quiz) return x.read===true && x.answers==null
    return Array.isArray(x.answers) && x.answers.length===quiz.questions.length
      && x.answers.every((v,i)=>between(v,0,quiz.questions[i].choices.length-1))
  })
}
const profileDomains = ['logic','memory','attention','speed','arithmetic']
function validOnlineSummary(s) {
  if (!metric(s,30) || s.total!==30) return false
  const allowed=['total','correct','percent','domains']
  if (Object.keys(s).some(k=>!allowed.includes(k))) return false
  if (!Object.hasOwn(s,'domains')) return Object.keys(s).length===3
  const profile=s.domains
  if (!record(profile) || Object.keys(profile).length!==profileDomains.length) return false
  let total=0,correct=0
  for (const domain of profileDomains) {
    if (!Object.hasOwn(profile,domain)) return false
    const m=profile[domain]
    if (!record(m) || Object.keys(m).length!==2 || !Object.hasOwn(m,'correct') ||
      !Object.hasOwn(m,'total') || !between(m.total,1,30) || !between(m.correct,0,m.total)) return false
    total+=m.total; correct+=m.correct
  }
  return total===s.total && correct===s.correct
}
function validTestMeta(s) {
  const pointer = id => typeof id==='string' && /^[A-Za-z0-9_-]{10,100}$/.test(id)
  const o = s.onlineResult
  if (s.onlineAttemptId!=null && !pointer(s.onlineAttemptId)) return false
  if (o!=null && (!record(o) || !pointer(o.attemptId) || !validOnlineSummary(o.summary) || Object.keys(o).length!==2)) return false
  return s.testLog===undefined || (Array.isArray(s.testLog) && s.testLog.length<=50 &&
    s.testLog.every(r=>record(r) && (r.attemptId===undefined ? Object.keys(r).length===3 : Object.keys(r).length===4 && pointer(r.attemptId) && r.total===30) && [15,30].includes(r.total) &&
      between(r.correct,0,r.total) && between(r.completedAt,1,8640000000000000)))
}
export function validState(s) {
  if (!record(s) || s.version!==1 || !safeTree(s)) return false
  const {onboarding:o,settings:t,assessment:a,assessmentAttempt:b,dailyPlan:p}=s
  return validTestMeta(s) && record(t) && record(s.programs) && library(s.content)
    && (t.difficulty===undefined || between(t.difficulty,1,5))
    && (t.rounds===undefined || between(t.rounds,1,50))
    && (o===null || (record(o) && (o.goal==='balanced'||domains.includes(o.goal)) && [5,10,15].includes(o.minutes)))
    && (a===null || assessment(a)) && (b===null || attempt(b)) && (p==null || plan(p))
    && Array.isArray(s.history) && s.history.length<=10000 && s.history.every(session)
}
