import { getQuiz, listQuizzes, scoreQuiz } from './quiz-catalog.js'

const main = document.querySelector('#quiz')
const requested = new URLSearchParams(location.search).get('test') ||
  document.body.dataset.quizSlug || location.pathname.match(/\/quiz-([a-z0-9-]+)\.html$/)?.[1]
const quiz = requested ? getQuiz(requested) : listQuizzes()[0]
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const arrow = '<span aria-hidden="true">→</span>'

// All answers live in this module only. No scores, choices or query strings in events.
function milestone(stage) {
  document.dispatchEvent(new CustomEvent('umforma:quiz', {detail:{slug:quiz.slug,stage}}))
}

function page(name, markup, focus = true) {
  main.className = name
  main.innerHTML = markup
  if (focus) {
    const title = main.querySelector('h1')
    title.tabIndex = -1
    title.focus({preventScroll:true})
    window.scrollTo(0,0)
  }
}

// A different print for each cover. Only the local, fixed artwork is interpolated.
function print(slug) {
  const motifs = {
    logic:'<circle cx="94" cy="94" r="72"/><path d="M182 166 254 22 326 166Z"/><rect x="22" y="182" width="144" height="144"/><text x="254" y="309" class="spot">?</text>',
    math:'<path d="M78 20h32v58h58v32h-58v58H78v-58H20V78h58zM182 78h144v32H182zM22 218h144v28H22zM22 262h144v28H22z"/><path class="spot" transform="rotate(45 254 254)" d="M238 179h32v59h59v32h-59v59h-32v-59h-59v-32h59z"/>',
    attention:Array.from({length:16},(_,i)=>'<path d="M-25 16 0-23 25 16Z" transform="translate('+(48+i%4*84)+' '+(48+Math.floor(i/4)*84)+') rotate('+(i===10?90:0)+')"'+(i===10?' class="spot"':'')+'/>').join(''),
    language:'<text x="98" y="154">А</text><text x="252" y="154">Б</text><text x="98" y="309">В</text><text x="252" y="309" class="spot">?</text>',
    habits:Array.from({length:8},(_,i)=>'<circle cx="174" cy="52" r="42" transform="rotate('+45*i+' 174 174)"'+(i===1?' class="spot"':'')+'/>').join(''),
    focus:'<g fill="none" stroke="currentColor" stroke-width="24"><circle cx="174" cy="174" r="146"/><circle cx="174" cy="174" r="98"/><circle cx="174" cy="174" r="50"/></g><circle cx="174" cy="174" r="18" class="spot"/>'
  }
  return '<svg class="print" aria-hidden="true" viewBox="0 0 348 348">'+(motifs[slug]||motifs.logic)+'</svg>'
}

function run() {
  const {slug,title,tagline,description,minutes,questions,kind} = quiz
  const total = questions.length
  const reflection = kind === 'reflection'
  let index = 0
  let answers = []
  document.title = title+' | Umforma'

  function cover(focus) {
    page('cover', `
      ${print(slug)}
      <div>
        <p class="kicker">${total} вопросов <span aria-hidden="true">/</span> около ${Number(minutes)} мин</p>
        <h1>${esc(tagline)}</h1>
        <p class="lead">${esc(title)}</p>
        <p class="description">${esc(description)}</p>
        <button class="primary" data-action="begin">Начать бесплатно ${arrow}</button>
        <p class="small">${reflection?'Результат и совет':'Результат и пример решения'} сразу. Без карты и регистрации.</p>
      </div>`,focus)
  }

  function question() {
    const {prompt,choices} = questions[index]
    const selected = answers[index]
    const next = index+1 === total ? 'Получить результат' : 'Дальше'
    page('question', `
      <div class="status">
        <button class="back" data-action="previous"><span aria-hidden="true">←</span> Назад</button>
        <span>Вопрос ${index+1} из ${total}</span>
      </div>
      <progress value="${index}" max="${total}" aria-label="Пройдено вопросов"></progress>
      <form autocomplete="off">
        <h1 id="prompt"><span class="sr">Вопрос ${index+1} из ${total}. </span>${esc(prompt)}</h1>
        <fieldset aria-labelledby="prompt">
          <legend class="sr">Выберите один вариант</legend>
          ${choices.map((choice,i)=>`<label><input type="radio" name="choice" value="${i}" required ${selected===i?'checked':''}><span>${esc(choice)}</span></label>`).join('')}
        </fieldset>
        <button type="submit" class="primary" ${selected==null?'disabled':''}>${next} ${arrow}</button>
      </form>`)
    const form = main.querySelector('form')
    form.addEventListener('change',()=>{
      answers[index] = Number(form.elements.choice.value)
      form.querySelector('button').disabled = false
    })
    form.addEventListener('submit',event=>{
      event.preventDefault()
      if (answers[index]==null) return
      if (index+1===total) return result()
      index++
      question()
    })
  }

  function result() {
    const score = scoreQuiz(quiz,answers)
    // Practice begins with a topic tally, followed by worked examples.
    // Reflection puts the recommended experiment directly in its summary.
    const tip = reflection ? score.detail[0] : score.detail[1]
    const duplicate = reflection && score.summary.includes(tip.substring(tip.indexOf('. ',tip.indexOf('. ')+2)+2))
    page('result',`
      <p class="kicker">Ваш результат · ${esc(title)}</p>
      <h1>${esc(score.title)}</h1>
      <p class="lead">${esc(score.summary)}</p>
      ${duplicate?'':`<aside><h2>${reflection?'Что попробовать':'Разбор одного задания'}</h2><p>${esc(tip)}</p></aside>`}
      <p class="small">Краткий результат бесплатный. Подписка не оформлена.</p>
      <section class="preview">
        <h2>Подробный разбор</h2>
        <p>Пока не продаётся. Вот что планируем включить:</p>
        <ul>
          <li>${reflection?'Как ваши ответы связаны между собой':'Решения заданий по шагам'}</li>
          <li>${reflection?'Как проверить свои привычки в обычный день':'Где легко ошибиться и как себя проверить'}</li>
          <li>Упражнения по теме «${esc(title)}»</li>
        </ul>
      </section>
      <div class="actions">
        <a class="primary" href="./#catalog">Другие тесты ${arrow}</a>
        <a href="./training.html#games">Перейти к тренировкам</a>
      </div>
      <button class="back" data-action="restart">Пройти заново</button>`)
    milestone('completed')
  }

  main.addEventListener('click',event=>{
    const action = event.target.closest('[data-action]')?.dataset.action
    if (action==='previous') {
      if (index===0) cover(true)
      else { index--; question() }
    } else if (action==='begin'||action==='restart') {
      if (action==='restart') answers=[]
      index=0
      question()
      milestone(action==='begin'?'started':'restarted')
    }
  })
  cover(false)
  milestone('viewed')
}

if (quiz) run()
else page('result','<h1>Тест не найден</h1><p>Проверьте ссылку или выберите другой тест.</p><a class="primary" href="./#catalog">Все тесты '+arrow+'</a>',false)

