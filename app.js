import {mountJourneys} from './journeys-ui.js'
import {loadState,saveState,resetState,localDay} from './storage.js'
import {assessmentMode,mountOnlineAssessment} from './online-assessment-ui.js'
import {mountOffer,isReportUnlocked,readUnlockedReport} from './offer.js'
import {skillExamples,publicReport} from './assessment-presentation.js'
import {buildPlan,summarizeProgress} from './coach.js'
import {mountGame,GAME_META as games} from './games.js'

const $ = s=>document.querySelector(s)
const main=$('main')
const labels={logic:'Логика',memory:'Память',attention:'Внимание',speed:'Скорость',arithmetic:'Счёт'}
const hues={logic:'#bdb0ff',attention:'#ffd38c',memory:'#96f3cf',arithmetic:'#ffa99d',speed:'#96ccff'}
const goals={balanced:'Все навыки',...labels}
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const today=()=>localDay()
const fmt=(d,opts={day:'numeric',month:'long'})=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',opts)
const num=i=>String(i).padStart(2,'0')
const arrow='<span aria-hidden="true">→</span>'
const link=(route,title,cl='pill')=>'<a class="'+cl+'" href="#'+route+'">'+title+'</a>'
const action=(id,title,cl='pill')=>'<button type="button" class="'+cl+'" data-act="'+id+'">'+title+'</button>'
const small=(txt)=>'<div class="eyebrow">'+txt+'</div>'
const row=(left,right='')=>'<div class="between">'+left+right+'</div>'
const page=(tag,title,sub='')=>'<section class="intro">'+small(tag)+'<h1>'+title+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</section>'
const progress=(p,color='var(--mint)')=>'<div class="track"><i style="width:'+Math.min(100,Math.max(0,+p||0))+'%;background:'+color+'"></i></div>'
const icon=(game)=>'<span class="gameIcon" aria-hidden="true" style="--hue:'+hues[games[game].domain]+'">'+games[game].glyph+'</span>'
const group=(html)=>'<div class="stack">'+html+'</div>'
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
// Only typed state may be interpolated in views. Backup copies can be older or malformed.
function checked(s){
 const own=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k)
 const numbers=(item,keys)=>keys.every(k=>Number.isFinite(item?.[k]))
 const measure=x=>numbers(x,['total','correct','percent'])
 const item=q=>q&&own(labels,q.domain)&&typeof q.prompt==='string'&&Array.isArray(q.options)&&q.options.every(t=>typeof t==='string')&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length&&(!q.stimulus||Number.isFinite(q.stimulusMs))
 const a=s.assessmentAttempt,b=s.assessment,p=s.dailyPlan
 if(!own(goals,s.onboarding?.goal)||![5,10,15].includes(s.onboarding?.minutes))s.onboarding=null
 if(!Array.isArray(a?.items)||!a.items.every(item)||!Number.isInteger(a.index)||!a.items[a.index]||!a.answers||typeof a.answers!=='object')s.assessmentAttempt=null
 if(!measure(b)||!Object.keys(labels).every(d=>measure(b.domains?.[d]))||!Array.isArray(b.review)||!b.review.every(item))s.assessment=null
 if(!Array.isArray(p?.tasks)||!p.tasks.length||!Number.isFinite(p.minutes)||!p.tasks.every(t=>own(games,t?.game)&&numbers(t,['rounds','difficulty','minutes'])))s.dailyPlan=null
 s.history=s.history.filter(r=>measure(r)&&own(games,r.game)&&typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date))
 return s
}
let state=checked(loadState()),dispose,activeResult,route,filter='all'
function stale(){
 if(document.querySelector('#reload-progress'))return
 dispose?.(); dispose=null
 document.querySelectorAll('dialog[open]').forEach(d=>d.close())
 const dialog=document.createElement('dialog')
 dialog.className='um-account'
 dialog.id='reload-progress'
 dialog.setAttribute('aria-labelledby','reload-title')
 dialog.innerHTML='<h2 id="reload-title">Прогресс изменился</h2><p>В другой вкладке появились изменения. Обновите страницу, чтобы их увидеть. Незавершённая игра не сохранится.</p><button>Обновить страницу</button>'
 document.body.append(dialog)
 dialog.querySelector('button').onclick=()=>location.reload()
 dialog.oncancel=e=>e.preventDefault()
 dialog.showModal()
}
window.addEventListener('umforma-storage-change',stale)
function persist(){
  try{if(saveState(state)===false) throw Error()}
  catch(e){if(e.message==='stale_local_state')return stale();$('#notice').textContent='Браузер не сохранил изменения. Не закрывайте вкладку.'}
}
function go(s){if(location.hash==='#'+s) render();else location.hash=s}
const nav={iq:'IQ-тест',home:'Сегодня',plan:'План',games:'Игры',library:'Чтение',progress:'Прогресс'}
function header(){
 const active=({journeys:'plan',challenge:'home',play:'games',setup:'plan',test:'iq','online-test':'iq',unlock:'iq',report:'progress',review:'progress',result:'progress'})[route]||route
 $('#top').innerHTML='<div class="head"><a href="#iq" class="brand"><svg viewBox="0 0 34 34" width="32" height="32" aria-hidden="true"><rect width="34" height="34" rx="11" fill="var(--mint)"/><path d="M8 8v10a9 9 0 0 0 18 0V8M17 8v11" fill="none" stroke="#10161b" stroke-width="4"/></svg>Umforma</a><nav aria-label="Основное меню">'+Object.entries(nav).map(([id,t])=>'<a href="#'+id+'" '+(active===id?'aria-current="page"':'')+'>'+t+'</a>').join('')+'</nav><a class="config" href="#settings" aria-label="Настройки"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" width="22" aria-hidden="true"><path d="M3 8h4m4 0h10M3 16h10m4 0h4"/><circle cx="9" cy="8" r="2"/><circle cx="15" cy="16" r="2"/></svg></a></div>'
}
// A deformed sphere traced by meridians, drawn without bitmap assets.
function atlas(){
 const {sin,cos,PI}=Math
 const stars=range(86,i=>'<circle cx="'+(i*719%493)+'" cy="'+(i*i*73%391)+'" r="'+(i%8===0?1.35:.65)+'" opacity="'+(.15+i%7*.1)+'"/>')
 const lines=range(78,i=>{
   const a=i/78*2*PI
   const path=range(84,j=>{
     const u=j/83*PI,b=a+1.24*sin(2*u+.6)+.25*sin(4*u+a),r=142+11*cos(3*b+4*u)*sin(u)
     const x=r*sin(u)*cos(b),y=r*cos(u),z=r*sin(u)*sin(b)
     return (j?'L':'M')+(251+x*.86-y*.51).toFixed(1)+' '+(194+x*.44+y*.75-z*.49).toFixed(1)
   })
   return '<path d="'+path+'" opacity="'+(.38+.55*(1+sin(a))/2)+'"/>'
 })
 return '<svg class="atlas" viewBox="0 0 500 390" fill="#cdfaea" aria-hidden="true"><defs><linearGradient id="glow" x1="0" x2="1" y1=".15" y2=".8"><stop stop-color="#cdfbea"/><stop offset=".46" stop-color="#68eaca"/><stop offset="1" stop-color="#8f80e2"/></linearGradient></defs>'+stars+'<g stroke="#98c3ce" stroke-width=".75" fill="none" opacity=".58"><circle cx="250" cy="194" r="175" stroke-dasharray="2 6"/><ellipse cx="250" cy="194" rx="232" ry="76" transform="rotate(-23 250 194)"/></g><g stroke="url(#glow)" stroke-width="1.1" fill="none">'+lines+'</g><circle cx="436" cy="84" r="6"/><circle fill="#c6adff" cx="89" cy="305" r="4"/></svg>'
}
let orb
// The local calendar day, not the clock offset, determines the same five rounds.
function challenge(day=today()){
 const ids=['sequence','memory','matrix','focus','arithmetic','speed','calm']
 const id='challenge-'+day
 const game=ids[Math.floor(Date.parse(day)/86400000)%ids.length]
 return {day,id,game,difficulty:2,rounds:5,seed:'umforma-v1:'+day,record:state.history.find(r=>r.id===id)}
}
function challengeCard(){
 const c=challenge(), game=games[c.game], r=c.record
 const note=r?'Верно '+r.correct+' из '+r.total+' · Новое задание завтра.':'5 раундов · Уровень 2 · Отдельно от плана'
 return '<section class="panel task challenge">'+icon(c.game)+'<div>'+small('Задача дня · '+fmt(c.day))+'<h3>'+game.title+'</h3><p>'+note+'</p></div>'+(r?link('challenge','✓ Итоги','soft'):link('challenge','Попробовать '+arrow,'soft'))+'</section>'
}
function challengePage(){
 const c=challenge(), g=games[c.game], r=c.record
 return '<div class="narrow">'+link('home','← Главная','textlink')+page('Задача дня · '+fmt(c.day),g.title,g.description)+(r?'<section class="panel">'+small('Задача выполнена')+'<h2>'+r.correct+' из '+r.total+' верно</h2>'+progress(r.percent)+'<p>Зачтена первая завершённая попытка. Новая задача откроется завтра.</p></section><div class="actions">'+link('progress','Мой прогресс')+link('game/'+c.game,'Играть вне зачёта','soft')+'</div>':'<section class="panel">'+small('5 раундов · Уровень 2')+'<p>Сегодняшний набор фиксирован. В зачёт идёт только первая завершённая попытка. Можно играть без регистрации, отдельно от плана.</p>'+link('play/'+c.game+'/challenge/'+c.day,'Начать '+arrow)+'</section>')+'</div>'
}
function journeysCard(){
 return '<a class="panel journeyBanner" href="#journeys"><span>'+small('Программы тренировок')+'<strong>Выберите маршрут или короткую практику</strong></span><span class="soft">Открыть '+arrow+'</span></a>'
}
function home(){
 const a=state.onlineAttemptId, b=state.onboarding
 const complete=b&&state.dailyPlan?.date===today()&&state.dailyPlan.tasks.every((_,i)=>done(state.dailyPlan,i))
 const cta=a?link(state.onlineAttemptId?'online-test':'test','Продолжить тест '+arrow):complete?link('progress','Посмотреть прогресс '+arrow):b?link('plan','К плану на сегодня '+arrow):link('setup','Составить план '+arrow)
 const title=a?'Тест можно<br>продолжить':complete?'На сегодня<br><em>всё готово</em>':b?'Время для<br>тренировки':'Тренируйте<br><em>мышление</em>'
 const sub=state.onlineAttemptId?'Откройте сохранённую попытку, чтобы продолжить с последнего вопроса.':complete?'Все задания плана выполнены. Новая тренировка появится завтра.':b?'Ваш фокус: '+goals[b.goal].toLowerCase()+'. В плане на сегодня около '+b.minutes+' минут практики.':'Проверьте пять навыков и получите свой план коротких тренировок на каждый день.'
 return '<section class="hero"><div>'+small('<i></i> Лаборатория мышления')+'<h1>'+title+'</h1><p>'+sub+'</p><div class="actions">'+cta+link('games','Все игры','soft')+'</div></div>'+(orb??=atlas())+'</section>'+challengeCard()+journeysCard()+row('<h2>Быстрый старт</h2>',link('games','Все игры '+arrow,'textlink'))+'<div class="grid">'+['memory','matrix','focus'].map(gameCard).join('')+'</div>'
}
function gameCard(id){
 const g=games[id]
 return '<a class="panel gameCard" href="#game/'+id+'" style="--hue:'+hues[g.domain]+'">'+row(icon(id),small(labels[g.domain]))+'<h3>'+g.title+'</h3><p>'+g.description+'</p><span class="playlink">Играть '+arrow+'</span></a>'
}
function options(name,map,val){
 return '<div class="choices">'+Object.entries(map).map(([k,t])=>'<label><input type="radio" name="'+name+'" value="'+k+'" '+(String(val)===k?'checked':'')+'><span>'+t+'</span></label>').join('')+'</div>'
}
function setup(edit=false){
 const o=state.onboarding||{goal:'balanced',minutes:10}
 return '<div class="narrow">'+page('Персональный план',edit?'Ваши предпочтения':'С чего начнём?',edit?'Новые настройки применятся к следующему плану.':latest()?'Выберите цель и время. На следующих тренировках учтём ваши результаты.':'Выберите цель и время. Тест из 30 заданий займёт примерно 8–12 минут. Результат бесплатный, подробный разбор за 19 ₽. Можно сразу начать практику.')+'<form id="prefs" class="panel"><fieldset><legend>На чём сделать акцент?</legend>'+options('goal',goals,o.goal)+'</fieldset><fieldset><legend>Сколько времени в день?</legend>'+options('minutes',{5:'5 минут',10:'10 минут',15:'15 минут'},o.minutes)+'</fieldset><div class="actions">'+(edit||latest()?'<button class="pill" value="plan">'+(edit?'Сохранить':'Составить план')+'</button>':'<button class="pill" value="test">Пройти тест '+arrow+'</button><button class="soft" value="plan">Сразу к плану</button>')+'</div></form></div>'
}
let creatingOnline=false,runId=0
let selectedReport=null
function reportRoute(name){return name+(selectedReport?'/'+selectedReport.completedAt:'')}
function currentOnline(){return selectedReport||state.onlineResult}
function validEntry(x){
 return x&&Number.isSafeInteger(x.completedAt)&&x.completedAt>0&&x.completedAt<9e14&&[15,30].includes(x.total)&&Number.isInteger(x.correct)&&x.correct>=0&&x.correct<=x.total
}
function reusable(x){return x?.total===30&&typeof x.attemptId==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(x.attemptId)}
function logScore(a,attemptId){
 state.testLog=[...(Array.isArray(state.testLog)?state.testLog:[]).slice(-49),{completedAt:Date.now(),total:a.total,correct:a.correct,...(attemptId?{attemptId}:{})}]
}
function latest(){return currentOnline()?.summary??state.assessment}
function detailScore(){
 const o=currentOnline()
 if(o)return readUnlockedReport(o.summary,o.attemptId)
 return state.assessment&&hasAccess(state.assessment)?state.assessment:null
}
function unavailable(){
 main.innerHTML='<div class="narrow">'+page('Тест','Не удалось открыть задания','Сервис тестирования сейчас недоступен. Проверьте подключение и повторите попытку.')+link('iq','Вернуться к тесту')+'</div>'
}
async function prepareTest(create){
 const current=++runId
 if(create&&!state.onlineAttemptId&&!state.onlineResult&&latest()&&!confirm('После завершения новой попытки прежний результат в этом браузере заменится. Начать?'))return
 main.innerHTML='<p role="status">Загружаем тест…</p>'
 try{
  const mode=await assessmentMode()
  if(current!==runId)return
  if(mode==='server'){
   if(!create&&!state.onlineAttemptId&&!creatingOnline){main.innerHTML=testIntro();return}
   if(route!=='online-test'){creatingOnline=create;return go('online-test')}
   creatingOnline=false
   dispose=mountOnlineAssessment(main,{
    attemptId:state.onlineAttemptId,
    onAttempt(id){if(state.onlineAttemptId!==id){state.onlineAttemptId=id;persist()}},
    onComplete({summary,attemptId}){
      if(state.onlineResult?.attemptId!==attemptId)logScore(summary,attemptId)
      state.onlineAttemptId=null
      state.onlineResult={summary,attemptId}
      persist();go('report')
    }
   })
   return
  }
  unavailable()
 }catch{if(current===runId)unavailable()}
}
function testIntro(){
 return '<div class="narrow">'+page('30 заданий · 8–12 минут','Тест в формате IQ','Проверьте логику, память, внимание, скорость и устный счёт. В заданиях на память образец исчезнет через несколько секунд. Ответы сохраняются после каждого шага. Игровой тест не измеряет IQ.')+priceNote()+beginCTA()+'</div>'
}
function bars(domains){
 return Object.entries(labels).map(([k,l])=>{
 const d=domains[k]
 return '<div class="domain">'+row('<strong>'+l+'</strong>',d?.total?d.correct+' / '+d.total+' · '+d.percent+'%':'Нет данных')+progress(d?.percent||0,hues[k])+'</div>'
 }).join('')
}
function hasAccess(a){return currentOnline()?isReportUnlocked(a,currentOnline().attemptId):a.total===15||isReportUnlocked(a)}
function preview(a){
 const r=publicReport(a)
 return '<div class="narrow"><section class="summaryBox"><div class="scoreRing" style="--pct:'+r.percent+'%"><b>'+r.percent+'%</b><span>точность</span></div><div>'+small(selectedReport?'Попытка · '+fmt(localDay(new Date(selectedReport.completedAt))):'Тест завершён')+'<h1>Верно '+r.correct+' из '+r.total+'</h1><p>Это доля верных ответов в этой попытке, не балл IQ.</p></div></section><section class="panel payTeaser">'+small('Подробный разбор')+'<h2>Какой навык оказался сильнее?</h2><p>Сравните точность по пяти навыкам и посмотрите, как решается каждое из '+r.total+' заданий.</p><div class="skillTags">'+Object.values(labels).map(l=>'<span>'+l+'</span>').join('')+'</div>'+link(reportRoute('unlock'),(selectedReport?'Проверить доступ · 19 ₽ ':'Открыть разбор за 19 ₽ ')+arrow)+'</section><div class="actions">'+link(state.onboarding?'plan':'setup','Перейти к тренировкам','soft')+link('iq','К тесту','textlink')+'</div></div>'
}
function report(){
 const a=detailScore()
 if(!a)return latest()?preview(latest()):testIntro()
 return '<div class="narrow">'+page('Итоги теста','Верно '+a.correct+' из '+a.total,'Точность в этой попытке: '+a.percent+'%. Это результат конкретных заданий, а не балл IQ.')+'<div class="panel">'+bars(a.domains)+'</div><div class="actions">'+link(state.onboarding?'plan':'setup','Персональный план '+arrow)+link(reportRoute('review'),'Разобрать ответы','soft')+link('test',state.onlineAttemptId?'Продолжить тест':'Новая попытка','textlink')+'</div></div>'
}
function review(){
 const a=detailScore()
 if(!a)return latest()?preview(latest()):testIntro()
 return '<div class="narrow">'+page('Тест','Разбор ответов')+row(link(reportRoute('report'),'← Профиль навыков','textlink'),link('plan','К тренировкам '+arrow,'textlink'))+group(a.review.map((r,i)=>'<details class="panel"><summary>'+num(i+1)+' · '+labels[r.domain]+' · '+(r.correct?'Верно':'Ошибка')+'</summary>'+(r.stimulus?'<p>'+esc(r.stimulus)+'</p>':'')+'<h3>'+esc(r.prompt)+'</h3><p>Ваш ответ: '+esc(r.options[r.selected])+'</p><strong>Правильный ответ: '+esc(r.options[r.answer])+'</strong><p>'+esc(r.explanation)+'</p></details>').join(''))+'</div>'
}
function daily(){
 if(state.dailyPlan?.date!==today()){
  state.dailyPlan=buildPlan({...state.onboarding,history:state.history,assessment:state.onlineResult?detailScore():state.assessment,date:today()})
  persist()
 }
 return state.dailyPlan
}
function done(plan,i){return state.history.some(r=>r.task===plan.date+':'+i)}
function plan(){
 if(!state.onboarding)return setup()+journeysCard()
 const p=daily(), count=p.tasks.filter((_,i)=>done(p,i)).length
 return page('План · '+fmt(today())+' · ~'+p.minutes+' мин',count===p.tasks.length?'План выполнен!':esc(p.title),count===p.tasks.length?'Новая подборка появится завтра. А пока можно посмотреть, как меняется точность.':esc(p.reason))+row('<strong>Выполнено '+count+' из '+p.tasks.length+'</strong>',link('settings','Изменить цель','textlink'))+progress(count*100/p.tasks.length)+group(p.tasks.map((t,i)=>{
 const ok=done(p,i)
 return '<article class="panel task">'+icon(t.game)+'<div>'+small('~'+t.minutes+' мин · Уровень '+t.difficulty+' · '+'Раунды: '+t.rounds)+'<h3>'+esc(t.title)+'</h3><p>'+esc(t.reason)+'</p></div>'+(ok?'<strong class="ok">✓ Готово</strong>':link('play/'+t.game+'/daily/'+i,'Начать '+arrow))+'</article>'
 }).join(''))+'<div class="actions">'+link('progress','Мой прогресс','soft')+link(latest()?'report':'test',latest()?'Итоги теста':'Пройти тест','textlink')+'</div>'+journeysCard()
}
function catalogue(){
 return page('Свободная практика','Тренажёры','Выберите навык или сыграйте в любую игру вне плана.')+'<div class="actions">'+Object.entries({all:'Все',...labels}).map(([k,t])=>action('filter:'+k,t,filter===k?'pill':'soft')).join('')+'</div><div class="grid">'+Object.keys(games).filter(k=>filter==='all'||games[k].domain===filter).map(gameCard).join('')+'</div>'
}
function details(id){
 if(!Object.hasOwn(games,id))return catalogue()
 const g=games[id]
 return '<div class="narrow">'+link('games','← Все игры','textlink')+page(labels[g.domain],g.title,g.description)+'<form id="free" data-game="'+id+'" class="panel"><fieldset><legend>Сложность</legend>'+options('difficulty',{1:'1',2:'2',3:'3',4:'4',5:'5'},state.settings.difficulty||2)+'</fieldset><fieldset><legend>Раунды</legend>'+options('rounds',{3:'3',5:'5',10:'10'},state.settings.rounds||5)+'</fieldset><button class="pill">Начать игру '+arrow+'</button></form></div>'
}
function play(id,mode,i){
 const isPlan=mode==='daily', c=mode==='challenge'?challenge():null
 if(c&&(c.game!==id||c.record||c.day!==i))return go('challenge')
 const p=isPlan&&state.onboarding?daily():null
 const task=p?.tasks[i]
 if(!Object.hasOwn(games,id)||isPlan&&(!task||task.game!==id||done(p,i)))return go(isPlan?'plan':'games')
 const options=c||task||state.settings
 main.innerHTML='<div id="playarea" class="narrow"></div>'
 let finished=false
 dispose=mountGame($('#playarea'),{game:id,seed:c?.seed,difficulty:options.difficulty||2,rounds:options.rounds||5,onComplete(result){
  if(finished)return
  finished=true
  const completedAt=Date.now()
  if(c&&challenge(c.day).record)return go('challenge')
  activeResult={...result,game:id,domain:games[id].domain,date:c?.day||today(),completedAt,id:c?.id||id+'-'+completedAt,difficulty:options.difficulty||2,task:isPlan?p.date+':'+i:null}
  state.history.push(activeResult)
  persist()
  go('result')
 },onExit(){go(c?'challenge':isPlan?'plan':'game/'+id)}})
}
function result(){
 const r=activeResult
 if(!r)return stats()
 return '<div class="narrow">'+page((r.id.startsWith('challenge-')?'Задача дня · ':'')+games[r.game].title,'Точность '+r.percent+'%',r.correct+' из '+r.total+' верно · '+Math.round(r.durationMs/1000)+' с · Уровень '+r.difficulty)+progress(r.percent)+'<div class="actions">'+(r.id.startsWith('challenge-')?link('challenge','Задача дня '+arrow):r.task?link('plan','Дальше по плану '+arrow):link('game/'+r.game,'Ещё раз '+arrow))+link('progress','Мой прогресс','soft')+'</div></div>'
}
function reportHistory(){
 const entries=Array.isArray(state.testLog)?state.testLog.filter(validEntry):[]
 if(!entries.length)return ''
 return '<h2>История тестов</h2><p>Здесь видны последние 50 попыток. Для онлайн-тестов можно проверить доступ к разбору.</p><div class="panel history">'+entries.slice(-50).reverse().map(x=>{
  const date=new Date(x.completedAt).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  const result='<strong>'+x.correct+'/'+x.total+' · '+Math.round(x.correct*100/x.total)+'%</strong>'
  return reusable(x)?link('report/'+x.completedAt,row('<span>'+date+'</span>',result+arrow),'historyLink'):row('<span>'+date+'</span>',result)
 }).join('')+'</div>'
}
function stats(){
 const s=summarizeProgress(state.history,{today:today()})
 const max=Math.max(1,...s.week.map(x=>x.sessions))
 return page('Статистика игр','Прогресс',s.sessions?'Точность учитывает все ответы в завершённых играх. Тест считается отдельно.':'Завершите первую игру, чтобы увидеть статистику.')+'<div class="grid">'+[['Завершено игр',s.sessions],['Точность',s.total?s.percent+'%':'—'],['Дней подряд',s.streak]].map(([k,v])=>'<div class="panel">'+small(k)+'<div class="number">'+v+'</div></div>').join('')+'</div><div class="split"><section class="panel"><h2>Игры за неделю</h2><div class="week">'+s.week.map(d=>'<div><b>'+d.sessions+'</b><i style="height:'+Math.max(1,d.sessions*115/max)+'px"></i>'+fmt(d.date,{weekday:'short'})+'</div>').join('')+'</div></section><section class="panel"><h2>Навыки</h2>'+bars(s.domains)+'</section></div><div class="actions">'+link('plan','К плану '+arrow)+link(latest()?'report':'test',latest()?'Результаты теста':'Стартовый тест','soft')+'</div>'+reportHistory()+(s.sessions?'<h2>История игр</h2><div class="panel history">'+state.history.slice().reverse().map(r=>row('<span>'+fmt(r.date)+' · '+(r.id?.startsWith?.('challenge-')?'Задача дня · ':'')+esc(games[r.game]?.title)+'</span>','<strong>'+r.correct+'/'+r.total+' · '+r.percent+'%</strong>')).join('')+'</div>':'')
}
function settings(){
 return '<div class="narrow">'+page('Профиль','Настройки')+action('account','Аккаунт и прогресс','soft')+group('<div class="panel"><h3>Цель и время</h3><p>'+(state.onboarding?goals[state.onboarding.goal]+' · '+state.onboarding.minutes+' мин в день':'План ещё не настроен')+'</p>'+link(state.onboarding?'edit':'setup','Настроить','soft')+'</div><div class="panel"><h3>Данные браузера</h3><p>Удалить план, тесты, ответы и историю игр только на этом устройстве. Восстановить локальную копию нельзя.</p>'+action('reset','Удалить местные данные','danger')+'</div>')+'</div>'
}
import {openAccountDialog} from './account.js'
async function library(id){
 const hash=location.hash
 const {CONTENT,REFLECTIONS,reflectionResult}=await import('./content.js')
 if(location.hash!==hash)return
 const ref=REFLECTIONS.find(r=>r.id===id), c=CONTENT.find(r=>r.id===id)
 const back=link('library','← Библиотека','textlink')
 let html=''
 if(ref){
  const answers=state.content[id]?.answers||[]
  const result=reflectionResult(id,answers)
  html='<div class="narrow">'+back+page('Самонаблюдение',esc(ref.title),esc(ref.description))+(result.complete?'<div class="panel"><h2>'+esc(result.title)+'</h2><p>'+esc(result.body)+'</p><p>'+esc(result.nextStep)+'</p>'+action('redo:'+id,'Пройти ещё раз','soft')+'</div>':'<form id="reflection" data-id="'+esc(id)+'" class="panel">'+ref.questions.map((q,i)=>'<fieldset><legend>'+esc(q.prompt)+'</legend>'+options('q'+i,q.choices.map(esc),answers[i])+'</fieldset>').join('')+'<button class="pill">Узнать результат</button></form>')+'</div>'
 }else if(c){
  html='<div class="narrow">'+back+page(c.minutes+' мин',esc(c.title),esc(c.description))+c.sections.map(s=>'<section class="reading"><h2>'+esc(s.title)+'</h2><p>'+esc(s.body)+'</p></section>').join('')+action('read:'+id,state.content[id]?.read?'✓ Прочитано':'Отметить прочитанным')+'</div>'
 }else{
  const cards=list=>'<div class="grid">'+list.map(x=>'<a class="panel gameCard" href="#library/'+esc(x.id)+'">'+small(state.content[x.id]?'Пройдено':x.minutes?x.minutes+' мин':'Опрос')+'<h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><span class="playlink">Открыть '+arrow+'</span></a>').join('')+'</div>'
  html=page('Библиотека','Практика и знания','Попробуйте приёмы из коротких уроков и присмотритесь к своим привычкам.')+cards(CONTENT)+'<h2>Опросы для самонаблюдения</h2>'+cards(REFLECTIONS)
 }
 main.innerHTML=html
 for(const el of main.querySelectorAll('input[type=radio]'))el.required=true
}
function render(){
 ++runId
 if(document.querySelector('#reload-progress'))return
 dispose?.(); dispose=null
 const [name,...args]=location.hash.slice(1).split('/')
 route=name||'iq'
 selectedReport=null
 if(['report','review','unlock'].includes(route)&&args.length){
  const entry=Array.isArray(state.testLog)&&state.testLog.find(x=>validEntry(x)&&reusable(x)&&String(x.completedAt)===args[0])
  if(!entry)return go('progress')
  selectedReport={summary:publicReport(entry),attemptId:entry.attemptId,completedAt:entry.completedAt}
 }
 if(route!=='online-test')creatingOnline=false
 header()
 const pages={iq,home,challenge:challengePage,setup:()=>setup(),edit:()=>setup(true),plan,report,review,games:catalogue,game:details,progress:stats,settings,result}
 document.title=route==='iq'?'Онлайн-тест в формате IQ · 30 заданий | Umforma':(nav[route]||({journeys:'Программы',unlock:'Подробный разбор','online-test':'Тест',test:'Тест',game:'Игра',play:'Тренировка',report:'Результаты',settings:'Настройки'})[route]||'Тренировки мышления')+' · Umforma'
 window.scrollTo(0,0)
 main.focus({preventScroll:true})
 if(route==='online-test'||route==='test')return prepareTest(false)
 if(route==='unlock'&&latest()){
  if(detailScore())return go(reportRoute('review'))
  dispose=mountOffer(main,{assessment:latest(),attemptId:currentOnline()?.attemptId,receipt:currentOnline()?null:state.assessmentReceipt??null,backHref:'#'+reportRoute('report'),reviewHref:'#'+reportRoute('review'),onUnlocked:()=>go(reportRoute('review'))})
  if(typeof dispose!=='function')dispose=null
  return
 }
 if(route==='unlock')return go('iq')
 if(route==='journeys'){
  dispose=mountJourneys(main,{segments:args,state,onSave:persist})
  return
 }
 if(route==='play')return play(...args)
 if(route==='library'){
  main.innerHTML='<p>Загружаем библиотеку…</p>'
  library(...args).catch(()=>{if(route==='library')main.innerHTML='<p>Не удалось загрузить библиотеку. Обновите страницу.</p>'})
  return
 }
 main.innerHTML=Object.hasOwn(pages,route)?pages[route](...args):home()
}
main.addEventListener('submit',e=>{
 e.preventDefault()
 const form=e.target
 const values=Object.fromEntries(new FormData(form))
 if(form.id==='prefs'){
  state.onboarding={goal:values.goal,minutes:+values.minutes}
  persist()
  if(e.submitter?.value==='test'&&!state.onlineAttemptId)go('iq')
  else if(e.submitter?.value==='plan')go('plan')
  else go('test')
 }else if(form.id==='free'){
  Object.assign(state.settings,{difficulty:+values.difficulty,rounds:+values.rounds})
  persist();go('play/'+form.dataset.game)
 }else if(form.id==='reflection'){
  state.content[form.dataset.id]={answers:Object.values(values).map(Number)}
  persist();render()
 }
})
main.addEventListener('click',e=>{
 const button=e.target.closest('button[data-act]')
 if(route==='play'||route==='journeys'||!button||button.closest('#playarea'))return
 const [name,id]=button.dataset.act.split(':')
 if(name==='filter'){filter=id; render();main.querySelector('[data-act="filter:'+filter+'"]').focus({preventScroll:true})}
 if(name==='account')openAccountDialog()
 if(name==='sample')answerSample(+id)
 if(name==='start')prepareTest(true)
 if(name==='read'){state.content[id]={read:true};persist();go('library')}
 if(name==='redo'){delete state.content[id];persist();render()}
 if(name==='reset'&&confirm('Удалить все местные данные Umforma? Действие необратимо.')){
  activeResult=null
  state=resetState();go('home')
 }
})
document.addEventListener('keydown',e=>{
 if((route==='test'||route==='online-test')&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&/^[1-9]$/.test(e.key))main.querySelectorAll('.answer')[Number(e.key)-1]?.click()
})
$('.skip').addEventListener('click',e=>{e.preventDefault();main.focus()})
window.addEventListener('hashchange',render)

// A warm-up, separate from the scored assessment.
const marks=['Круг','Треугольник','Ромб','Квадрат']
const markPaths=['<circle cx="18" cy="18" r="13"/>','<path d="M18 3 34 31H2Z"/>','<path d="M18 1 35 18 18 35 1 18Z"/>','<rect x="5" y="5" width="26" height="26" rx="4"/>']
function mark(i){
 return '<svg viewBox="0 0 36 36" role="img" width="32" aria-label="'+marks[i]+'" fill="'+['#9ef0cd','#b9acff','#ffcd88','#98d5ff'][i]+'">'+markPaths[i]+'</svg>'
}
function warmup(){
 return '<section class="panel warmup">'+small('Разминка · вне зачёта')+'<h2>Какой фигуры не хватает?</h2><div class="shapeGrid" role="group" aria-label="Три ряда фигур">'+[0,1,2,1,2,0,2,0].map(i=>'<div>'+mark(i)+'</div>').join('')+'<div id="missing">?</div></div><div class="shapeAnswers">'+[2,0,3,1].map(i=>action('sample:'+i,mark(i),'pickShape')).join('')+'</div><p id="sampleNote" role="status">Нажмите на фигуру, чтобы проверить себя.</p></section>'
}
function answerSample(id){
 $('#missing').innerHTML=mark(id)
 main.querySelectorAll('.pickShape').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.act==='sample:'+id)))
 $('#sampleNote').textContent=id===1?'Верно! В каждом ряду фигуры сдвигаются на одну позицию влево.':'Попробуйте ещё раз. Сравните набор фигур в каждой строке.'
}
function priceNote(){
 return '<p class="priceNote"><strong>Бесплатно:</strong> число верных ответов и точность.<br>Подробный разбор по навыкам <strong>за 19 ₽</strong>.</p>'
}
function beginCTA(){
 if(state.onlineAttemptId)return link('online-test','Продолжить тест '+arrow)
 return action('start',latest()?'Пройти заново '+arrow:'Начать тест '+arrow)
}
function iq(){
 const full=latest()
 const sampleNotes=Object.entries(labels).map(([domain,label])=>{
  const q=skillExamples[domain]
  return '<details class="skillSample" style="--hue:'+hues[domain]+'"><summary>'+label+'</summary>'+(q.stimulus?'<p>'+esc(q.stimulus)+'</p>':'')+'<h3>'+esc(q.prompt)+'</h3><p><strong>'+esc(q.answer)+'</strong> · '+esc(q.explanation)+'</p></details>'
 }).join('')
 return '<section class="iqLead"><div>'+small('<i></i> Тест в формате IQ')+'<h1>Как работает<br><em>ваше мышление?</em></h1><p class="lede">Найдите закономерности, удержите в памяти детали и проверьте себя в устном счёте.</p><div class="iqFacts"><span>30 заданий</span><span>≈ 8–12 минут</span><span>Без регистрации</span></div>'+priceNote()+'<div class="actions">'+beginCTA()+(full?link('report','Мой результат','soft'):'')+'</div>' +'<p class="fineprint">Это игровой тест, а не научное измерение IQ.</p></div>'+warmup()+'</section>'+
 '<section class="iqSteps"><div>'+small('01 · Тест')+'<h3>От простого к сложному</h3><p>Выбирайте один ответ из четырёх. На память даётся несколько секунд, остальные задачи решайте в своём темпе.</p></div><div>'+small('02 · Бесплатно')+'<h3>Ваш результат</h3><p>Сразу после теста вы увидите, сколько заданий решили верно и какой процент ответов точный.</p></div><div>'+small('03 · По желанию · 19 ₽')+'<h3>Разбор по пяти навыкам</h3><p>Сравните свои результаты и разберите каждое решение, в том числе задания, в которых ошиблись.</p></div></section>'+
 '<div class="split iqBelow"><section><h2>Примеры заданий</h2>'+sampleNotes+'</section><section class="panel"><h2>Можно сделать паузу</h2><p>После каждого ответа прогресс сохраняется в этом браузере. Продолжите с того же места на этом устройстве. После выбора изменить ответ нельзя.</p>'+priceNote()+'<div class="actions">'+beginCTA()+'</div></section></div>'+
 row('<h2>Тренировки без теста</h2>',link('home','Все тренировки '+arrow,'textlink'))+challengeCard()+journeysCard()+'<div class="grid">'+['memory','matrix','focus'].map(gameCard).join('')+'</div>'
}

render()
