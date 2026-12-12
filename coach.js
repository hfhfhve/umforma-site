import { GAME_META } from "./games.js"

// Calendar keys are *local* days, not instants. UTC arithmetic on keys keeps
// adjacent days adjacent over daylight-saving changes.
const DAY = 86400000
const skills = {
  logic: 'Логика', memory: 'Память', attention: 'Внимание',
  speed: 'Скорость', arithmetic: 'Устный счёт'
}
const domains = Object.keys(skills)
const games = Object.fromEntries(Object.entries(GAME_META).map(([id,x])=>[id,x.domain]))
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const ordinal = day => Date.parse(day + 'T00:00:00Z') / DAY
const key = n => new Date(n * DAY).toISOString().slice(0, 10)
function localDay(value) {
  if (typeof value === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})(?:T|$)/.exec(value)
    if (!match || !Number.isFinite(ordinal(match[1])) || key(ordinal(match[1])) !== match[1]) return
    if (value.length === 10) return value
  } else if (!(value instanceof Date || Number.isFinite(value))) return
  const d = new Date(value)
  if (Number.isFinite(d.getTime())) {
    return [String(d.getFullYear()).padStart(4,'0'), ...[d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0'))].join('-')
  }
}

function validScore(x) {
  return Number.isSafeInteger(x?.total) && x.total > 0 &&
    Number.isSafeInteger(x.correct) && x.correct >= 0 && x.correct <= x.total
}
function records(history, today) {
  const seen = new Set(), result = []
  for (const x of Array.isArray(history) ? history : []) {
    if (!validScore(x) || typeof x.game !== 'string' || !Object.hasOwn(games, x.game)) continue
    const domain = games[x.game]
    if (x.domain && domain !== x.domain) continue
    const date = localDay(x.date) || localDay(x.completedAt)
    if (!date || date > today) continue
    const stamp = [x.completedAt,x.date].find(v=>localDay(v) && !(typeof v==='string' && v.length===10))
    const time = stamp == null ? 0 : new Date(stamp).getTime()
    // A date alone isn't an identifier: a user can repeat the same exercise.
    const id = x.id != null && x.id !== '' ? 'id:'+x.id :
      stamp != null ? [time,x.game,x.correct,x.total].join(':') : null
    if (id !== null && seen.has(id)) continue
    if (id !== null) seen.add(id)
    result.push({date,time,domain,game:x.game,correct:x.correct,total:x.total,
      durationMs:Number.isFinite(x.durationMs) ? clamp(x.durationMs,0,DAY) : 0,
      difficulty:Number.isInteger(x.difficulty) ? clamp(x.difficulty,1,5) : 1})
  }
  return result.sort((a,b)=>a.date.localeCompare(b.date) || a.time-b.time)
}

function aggregate(rows) {
  let correct=0,total=0,durationMs=0
  for (const x of rows) {
    correct += x.correct
    total += x.total
    durationMs += x.durationMs
  }
  return {sessions:rows.length,correct,total,percent:total?Math.round(correct*100/total):0,
    durationMs,minutes:Math.round(durationMs/60000)}
}

/**
 * Overall, domains[id] and each week item share {sessions,correct,total,
 * percent,minutes,durationMs}. week adds date, oldest first through today.
 * streak counts days with a completed exercise, including an unbroken run
 * ending yesterday. activeDays and bestStreak cover all recorded history.
 */
export function summarizeProgress(history,{today}={}) {
  const day = localDay(today) || localDay(new Date())
  const rows = records(history,day)
  const days = new Set(rows.map(x=>x.date))
  let last, streak=0, bestStreak=0
  for (const date of days) {
    streak = ordinal(date) === last + 1 ? streak+1 : 1
    bestStreak = Math.max(bestStreak,streak)
    last = ordinal(date)
  }
  if (last < ordinal(day)-1) streak=0
  return {...aggregate(rows),activeDays:days.size,streak,bestStreak,
    week:Array.from({length:7},(_,i)=>{
      const date=key(ordinal(day)-6+i)
      return {date,...aggregate(rows.filter(x=>x.date===date))}
    }),
    domains:Object.fromEntries(domains.map(id=>[id,aggregate(rows.filter(x=>x.domain===id))]))
  }
}

// Blend assessment evidence with a neutral 75% prior. Recent attempts carry
// more weight; one unusually long exercise must not dominate the plan.
function profile(domain, rows, assessment, day) {
  const baseline = assessment?.domains?.[domain]
  const attempts = rows.filter(x=>x.domain===domain)
  const last = attempts.at(-1)
  const gap = last ? ordinal(day)-ordinal(last.date) : Infinity
  let points = 3, weight = 4
  if (validScore(baseline)) {
    const n = Math.min(6,baseline.total)
    weight += n
    points += n*baseline.correct/baseline.total
  }
  attempts.slice(-6).reverse().forEach((x,i)=>{
    const age = ordinal(day)-ordinal(x.date)
    const n = Math.min(10,x.total) * 0.78**i * 0.5**(age/21)
    weight += n
    points += n*x.correct/x.total
  })
  const accuracy = points/weight
  const priority = 1-accuracy + Math.min(gap,7)*0.012 - (gap===0 ? 0.06 : 0)
  return {domain,priority,last,accuracy,gap,baseline:validScore(baseline)?baseline:null}
}

const seconds = {matrix:18,sequence:14,calm:14,memory:12,nback:13,focus:7,stroop:7,speed:5,arithmetic:8,rotation:14,inhibit:6,pairs:16,sum:12}
function exercise(p, rows, day, minutes) {
  const {domain,last,baseline,accuracy,gap} = p
  const choices = Object.keys(games).filter(id=>games[id]===domain)
  // Rotate equivalent exercises, preferring those that haven't been tried.
  const visited = new Set()
  for (const x of rows) if (x.domain===domain) { visited.delete(x.game); visited.add(x.game) }
  const game = choices.filter(id=>!visited.has(id))[0] || visited.values().next().value
  const previous = rows.filter(x=>x.game===game).at(-1)
  const start = baseline && baseline.total>=3 && accuracy>=0.84 ? 2 : 1
  let difficulty = last?.difficulty ?? start
  let reason = GAME_META[game].description
  if (last) {
    const score = last.correct + ' из ' + last.total
    if (gap>=21) {
      difficulty = Math.max(1,difficulty-1)
      reason = 'После перерыва начнём с разминки.'
    } else if (last.total>=3 && last.correct/last.total>=0.85 && difficulty<5) {
      difficulty++
      reason = 'В прошлый раз ' + score + ' верно. Попробуем уровень выше.'
    } else if (last.total>=3 && last.correct/last.total<0.6 && difficulty>1) {
      difficulty--
      reason = 'В прошлый раз ' + score + ' верно. Закрепим основу на шаг проще.'
    } else {
      reason = 'В прошлый раз ' + score + ' верно. Закрепим результат на том же уровне.'
    }
  } else if (baseline) {
    reason = 'На старте верно: '+baseline.correct+' из '+baseline.total+'. '+reason
  }
  // Estimate total time, including reading and feedback, not a time limit.
  const base = (seconds[game] ?? 10)*(1+0.12*(difficulty-1))
  const paceEvidence = previous?.durationMs>0 && previous.total>=3 ? previous :
    last?.durationMs>0 && last.total>=3 ? last : null
  const typical = paceEvidence ?
    (seconds[paceEvidence.game] ?? 10)*(1+0.12*(paceEvidence.difficulty-1)) : base
  const pace = paceEvidence ?
    clamp(paceEvidence.durationMs/paceEvidence.total/1000/typical,0.6,2)*base : base
  const rounds = clamp(Math.round(minutes*60/(base*0.5+pace*0.5)),1,50)
  return {game,domain,rounds,minutes,difficulty,title:GAME_META[game].title,reason}
}

/** Pure for fixed inputs. Freeze a started plan in the caller until next day. */
export function buildPlan({assessment,history,minutes,goal,date}={}) {
  const day = localDay(date) || localDay(new Date())
  const rows = records(history,day)
  const budget = Number.isFinite(minutes) ? clamp(Math.round(minutes),1,30) : 10
  const count = Math.min(5,Math.ceil(budget/3))
  const offset = (ordinal(day)%domains.length+domains.length)%domains.length
  const ranked = [...domains.slice(offset),...domains.slice(0,offset)]
    .map(domain=>profile(domain,rows,assessment,day))
    .sort((a,b)=>Number(b.domain===goal)-Number(a.domain===goal) || b.priority-a.priority)
  const first = ranked[0], focus = first.domain
  const reason = goal===focus ? 'Начнём с выбранной цели, пока внимание свежее.' :
    first.last && first.accuracy<0.75 ? 'Сначала поработаем над точностью по результатам последних игр.' :
    first.baseline && first.accuracy<0.75 ? 'Начнём с навыка, которому стоит уделить время по итогам теста.' :
    first.last ? 'Вернёмся к знакомому навыку и закрепим результат.' :
    'Начнём с короткой практики. Следующий план учтёт ваши ответы.'
  const tasks = ranked.slice(0,count).map((skill,i)=>{
    const allocation = Math.floor(budget/count) + Number(i<budget%count)
    return exercise(skill,rows,day,allocation)
  })
  return {date:day,minutes:budget,focus,title:'В фокусе: '+skills[focus].toLowerCase(),reason,tasks}
}
