import {listQuizzes, scoreQuiz} from './quiz-catalog.js'

const byId = id => document.getElementById(id)
const catalog = listQuizzes()
const first = catalog[0]
const campaign = new URLSearchParams(location.search)
const attributionKeys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','yclid']

function launchURL(slug) {
  const params = new URLSearchParams({test:slug})
  for (const key of attributionKeys) {
    const value = campaign.get(key)
    if (value) params.set(key,value)
  }
  return './quiz.html?' + params.toString()
}

const drawings = {
  logic:'<path d="M5 9H41V45H5Z" fill="#233cbb"/><circle cx="41" cy="45" r="18" fill="#ce4224"/><path d="M41 27V45H23A18 18 0 0 1 41 27Z" fill="#1c2231"/>',
  math:'<path d="M5 33H59M32 6V60" fill="none" stroke="#1c2231" stroke-width="9"/><circle cx="12" cy="12" r="8" fill="#ce4224"/><circle cx="52" cy="52" r="8" fill="#233cbb"/>',
  attention:'<path d="M1 32Q32 -8 63 32Q32 72 1 32" fill="#ce4224"/><circle cx="32" cy="32" r="17" fill="#f6f2e7"/><circle cx="32" cy="32" r="11" fill="#1c2231"/><circle cx="28" cy="29" r="3" fill="#fff"/>',
  language:'<path d="M3 9H46V43H26L9 55V43H3Z" fill="#233cbb"/><path d="M24 24H61V50H55V61L41 50H24Z" fill="#ce4224"/><path d="M24 24H46V43H24Z" fill="#1c2231"/>',
  habits:'<path d="M11 40A22 22 0 0 1 45 14M53 24A22 22 0 0 1 19 50" fill="none" stroke="#233cbb" stroke-width="8"/><path d="M31 19L50 21 49 1ZM33 45L14 43 15 63Z" fill="#233cbb"/><circle cx="32" cy="32" r="8" fill="#ce4224"/>',
  focus:'<circle cx="32" cy="32" r="27" fill="none" stroke="#1c2231" stroke-width="6"/><path d="M32 0V64M0 32H64" stroke="#1c2231" stroke-width="3"/><circle cx="32" cy="32" r="12" fill="#ce4224"/>'
}

function text(tag, value, className) {
  const el = document.createElement(tag)
  el.textContent = value
  if (className) el.className = className
  return el
}
function duration(quiz) {
  const count = quiz.questions.length
  const word = count%100>=11 && count%100<=14 ? 'вопросов' :
    count%10===1 ? 'вопрос' : count%10>=2 && count%10<=4 ? 'вопроса' : 'вопросов'
  return count+' '+word+' · около '+quiz.minutes+' мин'
}
function card(quiz) {
  const link = document.createElement('a')
  link.href = launchURL(quiz.slug)
  const illustration = document.createElement('span')
  illustration.setAttribute('aria-hidden','true')
  // Only local, static drawing fragments. Quiz fields are text nodes.
  const path = Object.hasOwn(drawings,quiz.slug) ? drawings[quiz.slug] : drawings.logic
  illustration.innerHTML = '<svg viewBox="0 0 64 64" width="56" height="56">'+path+'</svg>'
  const marker = text('span','↗','arrow')
  marker.setAttribute('aria-hidden','true')
  link.append(illustration,marker,text('h3',quiz.title),text('p',quiz.tagline),text('small',duration(quiz)))
  return link
}
if (first) {
  if (first.slug==='logic') {
    byId('headline').innerHTML='Как у вас<br><em>с логикой?</em>'
    byId('featuredLabel').textContent='Тест на логику'
    byId('promise').textContent='Проверьте, где вы легко находите ответ, а где упускаете вариант. В конце увидите, какие задачи дались лучше.'
  } else {
    byId('featuredLabel').textContent=first.title
    byId('promise').textContent=first.description
  }
  byId('timing').textContent=duration(first)
  byId('start').href=launchURL(first.slug)
  byId('start').firstElementChild.textContent='Начать тест'
  byId('quizzes').replaceChildren(...catalog.map(card))
} else {
  byId('quizzes').textContent='Не удалось загрузить тесты. Обновите страницу.'
}

// A reproducible example, independent of user input and never persisted.
const logic = catalog.find(q=>q.slug==='logic')
if (logic?.questions.length===8) {
  const sample = scoreQuiz(logic,[1,3,0,1,2,0,3,2])
  byId('sampleTopic').textContent=logic.title
  byId('sampleTitle').textContent=sample.title
  byId('sampleSummary').textContent=sample.summary
  byId('sampleDetail').textContent=sample.detail[0]
  byId('context').textContent='Вот фрагмент разбора теста на логику с условными ответами. Ваш результат будет зависеть от того, как вы решите задачи.'
  byId('example').hidden=false
  document.querySelector('[data-example-link]').hidden=false
}
