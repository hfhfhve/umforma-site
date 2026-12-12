// Original exercises. Models are independent of presentation and reproducible by seed.
export const GAME_META = {
  matrix: {title:'Числовая сетка', domain:'logic', description:'Найдите общее правило строк и заполните пропуск.', glyph:'▦'},
  sequence: {title:'Следующий шаг', domain:'logic', description:'Разгадайте закономерность числового ряда.', glyph:'↗'},
  memory: {title:'Созвездия', domain:'memory', description:'Запомните расположение звёзд и восстановите рисунок.', glyph:'✦'},
  focus: {title:'Лишний знак', domain:'attention', description:'Найдите единственный отличающийся фрагмент.', glyph:'◎'},
  speed: {title:'Сверка', domain:'speed', description:'Сравните два кода, пока не истекло время.', glyph:'ϟ'},
  arithmetic: {title:'Счёт в уме', domain:'arithmetic', description:'Решите примеры без калькулятора.', glyph:'±'},
  calm: {title:'Равновесие', domain:'logic', description:'Уравняйте две чаши весов без спешки.', glyph:'◒'},
  nback: {title:'Эхо букв', domain:'memory', description:'Листайте карточки и вспомните букву за несколько шагов до конца.', glyph:'↶'},
  stroop: {title:'Форма или слово', domain:'attention', description:'Выберите фигуру или подпись по подсказке, не отвлекаясь на соседей.', glyph:'◇'},
  rotation: {title:'Поворот',domain:'logic',description:'Мысленно поверните узор на сетке и найдите его среди четырёх вариантов.',glyph:'⟳'},
  inhibit: {title:'Стоп-сигнал',domain:'speed',description:'Реагируйте на подходящее число. Если правило не выполнено, удержитесь от нажатия.',glyph:'⊘'},
  pairs: {title:'Связи',domain:'memory',description:'Запомните, какой предмет достался каждому герою. Восстановите одну из пар.',glyph:'⇄'},
  sum: {title:'Точная сумма',domain:'arithmetic',description:'Найдите единственную пару чисел, которая даёт нужную сумму.',glyph:'∑'}
}
// The central shape and printed word are independent cues. No colour decoding.
const signs = {
  Круг:'<circle cx="32" cy="32" r="26"/>',
  Ромб:'<path d="M32 2 55 32 32 62 9 32Z"/>',
  Квадрат:'<rect x="7" y="7" width="50" height="50" rx="3"/>',
  Звезда:'<path d="M32 1 41 21 63 23 46 39 51 61 32 49 13 61 18 39 1 23 23 21Z"/>'
}
const signNames=Object.keys(signs)
const bound = (x, fallback, hi) => Math.min(hi,Math.max(1,Math.trunc(Number(x)) || fallback))
function randomSource(seed) {
  let s = 123456789
  for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0),16777619)
  return (a,b) => {
    s = (Math.imul(s,1664525) + 1013904223) >>> 0
    return a + Math.floor(s / 4294967296 * (b-a+1))
  }
}
// Rotate a row-major binary pattern clockwise by a quarter turn.
function turn(bits,size){
  return Array.from(bits,(_,i)=>bits[(size-1-i%size)*size+Math.floor(i/size)]).join('')
}
function generate(id,d,r,shouldPress) {
  const shuffle = xs => {
    const list = [...xs]
    for (let i=list.length-1;i>0;i--) {
      const j=r(0,i)
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const numbers = (answer,fields,variants=[]) => {
    const pool = new Set([answer])
    for (const v of [...variants,...shuffle([1,-1,2,-2,3,-3,5,-5,10,-10].map(i=>answer+i))]){
      if (v>=0) pool.add(v)
      if (pool.size===4) break
    }
    return {...fields,answer,options:shuffle(pool)}
  }
  if(id==='rotation'){
    const size=[3,3,4,4,5][d-1], turns=d===1?1:d===2?r(1,2):r(1,3)
    const cells=Array.from({length:size*size},(_,i)=>i)
    // An odd number of occupied cells with the centre excluded cannot be
    // invariant under 180° (or 90°), so there are four distinct rotations.
    const filled=shuffle(cells.filter(i=>i!==(cells.length-1)/2)).slice(0,[3+2*r(0,1),5,5,7,9][d-1])
    const bits=cells.map(i=>Number(filled.includes(i))).join('')
    const variants=[bits]
    while(variants.length<4) variants.push(turn(variants.at(-1),size))
    const answer=variants[turns], options=shuffle(variants)
    const direction=['','90° вправо','180°','90° влево'][turns]
    const rule=['','Верхний край становится правым.','Верх и низ, левый и правый края меняются местами.','Верхний край становится левым.'][turns]
    return {size,turns,bits,answer,options,question:'Поверните на '+direction,hint:'Выберите тот же узор после поворота всей сетки.',
      why:'Вариант '+(options.indexOf(answer)+1)+'. '+rule}
  }
  if(id==='pairs'){
    const names=shuffle('Аня Боря Вера Глеб Даша Егор Жанна Зоя Ира Кирилл Лена Макс Нина Олег Паша Рита Соня Тимур Федя Юля'.split(' '))
    const things=shuffle('ключ зонт мел мяч флаг книга лампа скрепка билет кубик чашка перо маска ручка лента шарф конверт кольцо карта компас'.split(' '))
    const links=names.slice(0,d+3).map((name,i)=>[name,things[i]])
    const probe=r(0,links.length-1), reverse=d>=3&&!!r(0,1)
    const cue=Number(reverse), target=1-cue, answer=links[probe][target]
    const options=shuffle([answer,...shuffle(links.map(pair=>pair[target]).filter(x=>x!==answer)).slice(0,3)])
    return {links,probe,reverse,options,answer,question:reverse?'У кого этот предмет?':'Какой предмет у героя?',
      prompt:links[probe][cue],why:'В паре были «'+links[probe][0]+'» и «'+links[probe][1]+'».'}
  }
  if(id==='inhibit'){
    const rule=['число чётное','число больше 50','первая цифра меньше последней','первая и последняя цифры одной чётности','сумма первой и последней цифр больше 9'][d-1]
    let value, first, last, press
    do{
      value=r(...[[10,99],[10,99],[100,999],[1000,9999],[10000,99999]][d-1])
      first=Number(String(value)[0])
      last=value%10
      press=[value%2===0,value>50,first<last,first%2===last%2,first+last>9][d-1]
    }while(press!==shouldPress)
    const detail=['Последняя цифра: '+last+'.',value+(press?' > 50.':' ≤ 50.'),first+(press?' < ':' ≥ ')+last+'.',
      first+' и '+last+(press?' одной чётности.':' разной чётности.'),first+' + '+last+' = '+(first+last)+'.'][d-1]
    return {value,answer:press,ms:[4700,4200,3900,3700,3400][d-1],rule,question:'Нажмите, если '+rule,hint:'Иначе дождитесь конца отсчёта.',
      why:detail+(press?' Нужно было нажать.':' Нужно было подождать.')}
  }
  if(id==='sum'){
    const options=shuffle(Array.from({length:12+d*8},(_,i)=>i+1+(d-1)**2*3)).slice(0,6)
    const sums=new Map()
    for(let i=0;i<options.length;i++)for(let j=i+1;j<options.length;j++){
      const target=options[i]+options[j]
      sums.set(target,sums.has(target)?null:[i,j])
    }
    // The smallest and largest sums are always unique with distinct choices.
    const [target,answer]=shuffle([...sums].filter(([,solution])=>solution))[0]
    return {options,target,answer,question:'Соберите сумму '+target,hint:'Выберите два числа. Повторное нажатие отменяет выбор.',
      why:options[answer[0]]+' + '+options[answer[1]]+' = '+target+'.'}
  }
  if (id==='nback'){
    // One finite stream per probe. Target N cards before the visible reference;
    // all four choices occurred in that stream, never the final reference.
    const lag=[1,1,2,2,3][d-1]
    const values=shuffle('АБВГДЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ').slice(0,d+4)
    const at=values.length-1-lag, answer=values[at]
    const others=values.slice(0,-1).filter(ch=>ch!==answer)
    const steps=lag===1?'1 шаг':lag+' шага'
    return {lag,values,answer,options:shuffle([answer,...shuffle(others).slice(0,3)]),
      question:'Какая буква была '+steps+' назад?',
      hint:'Считайте от последней карточки. Она сама не входит в отсчёт.',
      why:values.join(' → ')+'. За '+steps+' до «'+values.at(-1)+'» была «'+answer+'».'}
  }
  if (id==='stroop'){
    const symbol=signNames[r(0,3)]
    const conflict=r(1,100)<=[30,55,80,85,90][d-1]
    const word=conflict?shuffle(signNames.filter(s=>s!==symbol))[0]:symbol
    const cue=d>=4&&r(1,100)<=(d===4?30:50)?'word':'symbol'
    const flankers=Array.from({length:d===5?4:2},()=>signNames[r(0,3)])
    const answer=cue==='word'?word:symbol
    return {symbol,word,flankers,cue,answer,options:[...signNames],
      question:cue==='word'?'Какое слово написано?':'Какая фигура в центре?',
      hint:cue==='word'?'Прочитайте подпись. Фигуры не учитывайте.':'Смотрите на фигуру в рамке. Подпись не учитывайте.',
      why:'В рамке — '+symbol.toLowerCase()+', внизу написано «'+word.toLowerCase()+'».'}
  }
  if (id==='matrix') {
    const op=r(0,d-1)
    const rules=['Сложите два первых числа.','Вычтите второе число из первого.','Перемножьте первые два числа.','Удвойте первое число и прибавьте второе.','К первому числу прибавьте удвоенное второе.']
    const rows=[]
    for(const a of shuffle(Array.from({length:6+d*2},(_,i)=>i+3)).slice(0,3)){
      const b=r(2,op===1?a-1:4+d)
      rows.push([a,b,[a+b,a-b,a*b,2*a+b,a+2*b][op]])
    }
    // Avoid identical rules on both examples (2+2=2×2, equal operands).
    if(rows.slice(0,2).every(([a,b])=>a===b)) {
      const a=rows[1][0], b=2
      rows[1]=[a,b,[a+b,a-b,a*b,2*a+b,a+2*b][op]]
    }
    const col=d>=4?r(0,2):2
    const [a,b,c]=rows[2]
    const expression=[a+' + '+b,a+' − '+b,a+' × '+b,'2 × '+a+' + '+b,a+' + 2 × '+b][op]
    const answer=rows[2][col]
    rows[2][col]=null
    return numbers(answer,{question:'Какое число пропущено?',hint:'Во всех строках действует одно правило слева направо.',rows,ruleIndex:op,why:rules[op]+' '+expression+' = '+c+'.'})
  }
  if (id==='sequence') {
    const a=r(2,5*d+20), b=r(1,3+d), c=b+r(1,d+1)
    const n=r(0,d-1)
    const values=[n===1?a+6*b:a]
    const rule=['прибавляйте '+b,'вычитайте '+b,'чередуйте +'+b+' и +'+c,'каждый раз увеличивайте шаг на '+b,'умножайте на 2 и прибавляйте '+b][n]
    for(let i=0;i<6;i++) {
      const v=values.at(-1)
      values.push([v+b,v-b,v+(i%2?c:b),v+(i+1)*b,v*2+b][n])
    }
    const answer=values.pop(), last=values.at(-1), step=answer-last
    const action=n===4?' × 2 + '+b:(step<0?' − ':' + ')+Math.abs(step)
    return numbers(answer,{question:'Какое число идёт дальше?',values,ruleIndex:n,why:'Правило: '+rule+'. '+last+action+' = '+answer+'.'},[answer-b,answer+b,answer+c])
  }
  if (id==='memory'){
    const size=[3,3,4,4,5][d-1]
    return {question:'Восстановите созвездие',size,answer:shuffle(Array.from({length:size*size},(_,i)=>i)).slice(0,d+2).sort((a,b)=>a-b),ms:2500+d*400}
  }
  if (id==='focus'){
    const size=[3,4,4,5,5][d-1]
    const pair=shuffle(['НП','ШЩ','ВБ','РЬ','ГТ','ЦИ','ЕЁ','ЗЭ','КХ','ФО','ДЛ','УЧ'][r(0,11)])
    const prefix=d>=3?'АЕЮИК'[r(0,4)]:''
    const suffix=d>=4?'НКСТЯ'[r(0,4)]:''
    const answer=r(0,size*size-1)
    const options=Array.from({length:size*size},(_,i)=>prefix+pair[Number(i===answer)]+suffix)
    return {size,question:'Где другой фрагмент?',hint:'Только одна клетка отличается от остальных.',answer,options,why:'Отличается «'+options[answer]+'».'}
  }
  if (id==='speed'){
    const first=Array.from({length:d+2},()=>r(0,9))
    const second=[...first], different=!!r(0,1), i=r(0,first.length-1)
    if(different) second[i]=(second[i]+r(1,9))%10
    return {question:'Коды совпадают?',ms:[5500,4600,3900,3300,2800][d-1],values:[first.join(''),second.join('')],answer:different?'Нет':'Да',options:['Нет','Да'],why:different?'Различие на позиции '+(i+1)+': '+first[i]+' и '+second[i]+'.':'Все цифры совпадают.'}
  }
  if (id==='calm'){
    const a=r(2,6+d),b=r(1,d+4),k=r(1,d+1),answer=r(1,8*d)
    const left=a*k+b+answer
    return numbers(answer,{question:'Сколько весит один круг?',hint:'Весы в равновесии. Все треугольники весят одинаково.',scale:{a,b,k,left},why:left+' − '+k+' × '+a+' − '+b+' = '+answer+'.'})
  }
  const a=r(2,d*10), b=r(2,d*5+2), c=r(2,d+4)
  const [exp,answer]=[
    [a+' + '+b,a+b],[(a+b)+' − '+b,a],[b+' × '+c,b*c],[(b*c)+' ÷ '+c,b],
    [a+' + '+b+' × '+c,a+b*c],['('+a+' + '+b+') × '+c,(a+b)*c]
  ][r(0,[1,1,3,4,5][d-1])]
  const why=exp.startsWith('(')?'Сначала скобки: '+a+' + '+b+' = '+(a+b)+'. '+(a+b)+' × '+c+' = '+answer+'.':
    exp.includes(' + ')&&exp.includes(' × ')?'Сначала умножение: '+b+' × '+c+' = '+(b*c)+'. '+a+' + '+(b*c)+' = '+answer+'.':
    exp+' = '+answer+'.'
  return numbers(answer,{question:'Сколько получится?',exp,why},[answer+10,answer-10,answer+r(-3,3)])
}

export function buildGameRounds({game,difficulty,rounds,seed=Math.random()}){
  if (!Object.hasOwn(GAME_META,game)) throw new RangeError('Неизвестная игра')
  const d=bound(difficulty,1,5),r=randomSource(seed),seen=new Set()
  const length=bound(rounds,5,50)
  // Mix action and restraint even in a short two-round session.
  const signals=Array.from({length},(_,i)=>i<Math.ceil(length/2))
  if(game==='inhibit'){
    if(length===1) signals[0]=!!r(0,1)
    for(let i=length-1;i>0;i--){
      const j=r(0,i)
      ;[signals[i],signals[j]]=[signals[j],signals[i]]
    }
  }
  return Array.from({length},(_,idx)=>{
    for(let tries=0;;tries++){
      const q=generate(game,d,r,signals[idx])
      const key=JSON.stringify(q.bits?[q.bits,q.turns]:q.links??q.value??(q.symbol?[q.symbol,q.word,q.cue,q.flankers]:q.rows??q.values??q.exp??q.scale??q.options??q.answer))
      if(!seen.has(key)||tries>=100){seen.add(key);return q}
    }
  })
}

// Practice only: vary the rule within the selected level, not the level
// recorded in history. Seeded challenges still use buildGameRounds verbatim.
export function buildPracticeRounds(config) {
  const count=bound(config.rounds,5,50), game=config.game
  if(count===1||game==='inhibit') return buildGameRounds(config)
  const pool=buildGameRounds({...config,rounds:Math.min(50,count*4)})
  const groups=new Map()
  for(const q of pool){
    const type=q.exp?.replace(/\d+/g,'#') ?? q.turns ?? q.reverse ??
      (q.symbol?q.cue+':'+(q.symbol===q.word):
      q.ruleIndex!=null?q.ruleIndex:
      game==='speed'?q.answer:game==='focus'?q.options[q.answer]:0)
    if(!groups.has(type)) groups.set(type,[])
    groups.get(type).push(q)
  }
  // Deal one item per family before repeating a family. Within each
  // session, start with lighter tasks, finish with multi-step ones.
  const deck=[]
  while(deck.length<count){
    for(const group of groups.values()){
      if(group.length) deck.push(group.shift())
      if(deck.length===count) break
    }
  }
  function load(q){
    if(q.rows) return (q.rows[2][2]===null?0:1000)+Math.max(...q.rows.flat(),q.answer)
    if(q.exp) return q.exp.split(' ').length*1000+q.answer
    if(q.symbol) return Number(q.symbol!==q.word)+2*Number(q.cue==='word')
    if(q.links) return Number(q.reverse)
    if(q.bits) return q.turns===2?1:0
    if(game==='sequence') return Math.abs(q.values.at(-1)-q.answer)
    if(game==='memory') return new Set(q.answer.map(i=>Math.floor(i/q.size))).size
    if(game==='sum') return q.target
    if(q.scale) return q.scale.k
    return 0
  }
  return deck.sort((a,b)=>load(a)-load(b))
}

export function mountGame(root,config){
  const {game,onComplete=()=>{},onExit=()=>{}}=config
  const deck=config.seed===undefined?buildPracticeRounds(config):buildGameRounds(config), total=deck.length, meta=GAME_META[game]
  const nback=game==='nback', pairs=game==='pairs', sum=game==='sum', inhibit=game==='inhibit'
  const rotation=game==='rotation'
  const memory=game==='memory', focus=game==='focus', speed=game==='speed'
  const doc=root.ownerDocument
  const section=doc.createElement('section')
  section.className='game um-game ug-'+game
  section.setAttribute('aria-label',meta.title)
  root.replaceChildren(section)
  let index=0, correct=0, phase, timer, deadline, started, duration=0
  let card=0, chosen, q, pausedAt, extended=false, evaluated=false
  const $=selector=>section.querySelector(selector)
  const all=selector=>Array.from(section.querySelectorAll(selector))
  const now=()=>performance.now()
  const stop=()=>{ clearTimeout(timer); timer=null; deadline=null }
  function cleanup(){
    stop()
    phase='closed'
    section.removeEventListener('keydown',key)
    section.removeEventListener('click',click)
    doc.removeEventListener('visibilitychange',visibility)
    section.remove()
  }
  function begin(){
    q=deck[index]
    chosen=new Set()
    evaluated=false
    card=0
    phase=pairs?'study':nback?'stream':memory||speed||inhibit?'ready':'play'
    started=phase==='ready'?null:now()
    render()
  }
  function gridMarkup(){
    const cells=Array.from({length:q.size*q.size},(_,i)=>{
      const actual=memory?q.answer.includes(i):q.answer===i
      const picked=chosen.has(i)
      const show=memory && (phase==='show'||evaluated) && actual
      const mark=evaluated?(actual?' good':picked?' bad':''):''
      const name='Строка '+(1+Math.floor(i/q.size))+', столбец '+(1+i%q.size)
      const title=memory?(show?'звезда':picked?'отмечено':'пусто'):q.options[i].split('').join(' ')
      const text=memory?show||picked?'✦':'·':q.options[i]
      const outcome=evaluated?(actual?picked?', верно':', пропуск':picked?', ошибка':''):''
      return '<button class="game-choice'+mark+'" data-pick="'+i+'" aria-label="'+name+', '+title+outcome+'" '+
        (memory?'aria-pressed="'+picked+'" ':'')+(phase!=='play'?'disabled ':'')+'tabindex="'+(i===0?0:-1)+'">'+text+'</button>'
    })
    return '<div class="game-grid ug-board" role="group" aria-label="Поле '+q.size+' на '+q.size+'" style="--ug-columns:'+q.size+'">'+cells.join('')+'</div>'
  }
  function echo(){
    const label='Карточка '+(card+1)+' из '+q.values.length
    return '<div class="ug-echo" role="status" aria-atomic="true"><span>'+label+'</span>'+
      '<strong>'+q.values[card]+'</strong></div>'
  }
  function tile(bits){
    const labels=[]
    for(let i=0;i<q.size;i++){
      const row=bits.slice(i*q.size,(i+1)*q.size)
      labels.push('Ряд '+(i+1)+': '+(Array.from(row,(v,j)=>v==='1'?j+1:null).filter(Boolean).join(', ')||'пусто'))
    }
    return '<span class="ug-tile" role="img" aria-label="Закрашенные столбцы. '+labels.join('. ')+
      '" style="--cells:'+q.size+'">'+Array.from(bits,v=>'<i class="'+(v==='1'?'on':'off')+'"></i>').join('')+'</span>'
  }
  function puzzle(){
    if(rotation) return '<div class="ug-original">'+tile(q.bits)+'</div>'
    if(pairs) return '<div class="ug-sum">'+q.prompt+'</div>'
    if(inhibit) return '<div class="ug-sum" role="status">'+q.value+'</div>'
    if(sum) return '<div class="ug-equation" role="status">'+equation()+'</div>'
    if(nback) return echo()
    if(q.symbol){
      const shape=(symbol,main=false)=>'<svg '+(main?'role="img" aria-label="В рамке: '+symbol+'"':'aria-hidden="true"')+
        ' viewBox="0 0 64 64" fill="currentColor">'+signs[symbol]+'</svg>'
      const around=q.flankers.map(s=>shape(s))
      around.splice(around.length/2,0,shape(q.symbol,true))
      return '<div class="ug-signs">'+around.join('')+'</div><div class="ug-word">'+q.word+'</div>'
    }
    if(q.rows) return '<div class="ug-matrix">'+q.rows.flat().map(n=>n==null?'<strong aria-label="Пропуск">?</strong>':'<span>'+n+'</span>').join('')+'</div>'
    if(q.scale){
      const {a,b,k,left}=q.scale
      return '<div class="ug-scale"><p aria-label="Один треугольник весит '+a+'">▲ = '+a+'</p><div><span>'+left+'</span><span aria-label="'+k+' треугольников, плюс '+b+', плюс один круг">'+('▲'.repeat(k))+'<br>+ '+b+' + ●</span></div></div>'
    }
    if(speed) return '<div class="ug-code">'+q.values.map(v=>'<div aria-label="'+v.split('').join(' ')+'">'+
      Array.from(v,(digit,i)=>evaluated&&q.values[0][i]!==q.values[1][i]?'<mark>'+digit+'</mark>':digit).join('')+'</div>').join('')+'</div>'
    if(q.values) return '<div class="ug-series">'+q.values.map(n=>'<span>'+n+'</span>').join('')+'<strong>?</strong></div>'
    return '<div class="ug-sum">'+q.exp+'</div>'
  }
  function equation(){
    const [a,b]=[...chosen].map(i=>q.options[i])
    return (a??'…')+' + '+(b??'…')+' = '+(evaluated?a+b:q.target)
  }
  function choices(){
    if(inhibit) return '<button class="btn ug-cta" data-pick="0" '+(evaluated?'disabled':'')+'>Нажать · Пробел</button>'
    return '<div class="game-grid ug-choices">'+q.options.map((v,i)=>{
      const correctOption=sum?q.answer.includes(i):v===q.answer
      const mark=evaluated?correctOption?' good':chosen.has(i)?' bad':'':''
      const pressed=sum?'aria-pressed="'+chosen.has(i)+'" ':''
      return '<button class="game-choice'+mark+'" data-pick="'+i+'" '+pressed+(evaluated?'disabled':'')+'><kbd aria-hidden="true">'+(i+1)+'</kbd>'+(rotation?tile(v):v)+'</button>'
    }).join('')+'</div>'
  }
  function feedback(){
    const {ok,timeout}=evaluated
    const picked=[...chosen]
    if(memory){
      const matches=q.answer.filter(x=>chosen.has(x)).length
      return 'Совпадений: '+matches+' из '+q.answer.length+'.'+(ok?'':' Плюс — пропущенная звезда, крестик — лишняя.')
    }
    if(focus) return q.why+' Ряд '+(1+Math.floor(q.answer/q.size))+', столбец '+(1+q.answer%q.size)+'.'
    if(sum) return (ok?'':'Ваша сумма: '+picked.reduce((acc,i)=>acc+q.options[i],0)+'. ')+q.why
    if(inhibit) return q.why
    if(rotation) return (ok?'':'Вы выбрали №'+(picked[0]+1)+'. ')+q.why
    const yours=timeout||ok?'':'Ваш ответ: '+q.options[picked[0]]+'. '
    return yours+(q.rows?'Пропущено число '+q.answer+'. ':'')+q.why
  }
  function render(){
    const ready=phase==='ready', showing=phase==='show', stream=phase==='stream', study=phase==='study'
    const title=study?'Запомните пары':stream?'Запомните последние буквы':ready?meta.title:showing?'Запомните звёзды':q.question
    const hint=study?'Свяжите каждого героя с предметом. Когда будете готовы, спрячьте список.':inhibit&&ready?'Нажмите, если '+q.rule+'. Иначе не нажимайте до конца отсчёта.':stream?'В конце вспомните букву за '+q.lag+(q.lag===1?' шаг':' шага')+' до последней. Листайте в своём темпе.':ready?(memory?'Посмотрите на поле, затем отметьте те же клетки по памяти.':'Если цифры совпадают, выбирайте «Да», иначе «Нет».') : showing?'Звёзды скоро исчезнут.':memory?'Отметьте клетки, в которых были звёзды.':q.hint||''
    let html='<header><button class="ug-exit" data-act="exit">← Выйти</button><span>'+meta.title+'</span><b>'+(index+1)+' / '+total+'</b></header>'+
      '<progress max="'+total+'" value="'+(index+Number(evaluated))+'" aria-label="Завершено заданий"></progress>'+
      '<h2 id="ug-question" tabindex="-1">'+title+'</h2>'+(hint?'<p id="ug-instruction">'+hint+'</p>':'')
    if(study){
      html+='<dl class="ug-links">'+q.links.map(([name,thing])=>'<div><dt>'+name+'</dt><dd>'+thing+'</dd></div>').join('')+
        '</dl><button class="btn ug-cta" data-act="hidepairs">Спрятать пары</button>'
    }else if(stream){
      html+=echo()+'<button class="btn ug-cta" data-act="advance" aria-label="Карточка '+(card+1)+' из '+q.values.length+
        ': '+q.values[card]+'. Следующая буква">Следующая буква</button>'
    }else if(ready){
      html+='<div class="ug-ready"><span aria-hidden="true">'+meta.glyph+'</span><p>'+(memory?'На запоминание: ':'На ответ: ')+'<b id="ug-sec">'+seconds()+'</b></p>'+
        '<label><input type="checkbox" '+(extended?'checked':'')+'> Удвоить время</label></div>'+
        '<button class="btn ug-cta" data-act="start">'+(inhibit?'Показать число':memory?'Показать поле':'Показать коды')+'</button>'
    } else {
      if(showing||(speed||inhibit)&&!evaluated) html+='<div class="ug-clock"><progress aria-label="Осталось времени" max="1" value="1"></progress><span>'+seconds()+'</span></div>'
      html+=memory||focus?gridMarkup():puzzle()+choices()
      if(sum&&phase==='play') html+='<button class="btn ug-cta" data-act="check" aria-live="polite" disabled>Выберите два числа</button>'
      if(memory&&phase==='play') html+='<button class="btn ug-cta" data-act="check" aria-live="polite" disabled>Отмечено: 0 из '+q.answer.length+'</button>'
      if(evaluated){
        const {ok,timeout}=evaluated
        const msg=feedback()
        html+='<div id="ug-feedback" class="ug-note '+(ok?'good':'bad')+'" role="status"><b>'+(ok?'Верно!':timeout?'Время вышло':'Не совсем')+'</b> '+msg+'</div>'+
          '<button class="btn ug-cta" data-act="next" aria-describedby="ug-feedback">'+(index+1===total?'Результат':'Дальше')+'</button>'
      }
    }
    if(!ready&&!showing&&!evaluated&&(focus||memory)){
      html+='<small class="ug-keys">Стрелки для перемещения · Пробел для выбора</small>'
    }
    section.innerHTML=html
    const target=study?$('[data-act=hidepairs]'):stream?$('[data-act=advance]'):evaluated?$('[data-act=next]'):ready?$('[data-act=start]'):showing?$('h2'):$('[data-pick]')
    if(!evaluated&&target&&target!==$('h2')){
      target.setAttribute('aria-describedby','ug-question'+(hint?' ug-instruction':''))
    }
    target?.focus({preventScroll:true})
    if(evaluated) target?.scrollIntoView?.({block:'nearest'})
    else if(!stream&&section.getBoundingClientRect?.().top<0) section.scrollIntoView?.({block:'start'})
  }
  const seconds=()=>((q.ms*(extended?2:1))/1000).toLocaleString('ru-RU')+' с'
  function tick(){
    if(pausedAt!=null||deadline==null) return
    const left=deadline-now()
    if(left<=0){
      stop()
      if(memory){phase='play';render()}
      else finish(true)
      return
    }
    $('.ug-clock progress').value=left/(q.ms*(extended?2:1))
    $('.ug-clock span').textContent=(Math.ceil(left/100)/10).toFixed(1).replace('.',',')+' с'
    timer=setTimeout(tick,Math.min(80,left))
  }
  function visibility(){
    if(doc.hidden){
      if(pausedAt==null) pausedAt=now()
      clearTimeout(timer)
    }else if(pausedAt!=null){
      const offset=now()-pausedAt
      pausedAt=null
      if(started!=null) started+=offset
      if(deadline!=null){deadline+=offset;tick()}
    }
  }
  function finish(timeout=false){
    if(phase!=='play') return
    stop()
    const spent=now()-started
    duration+=Math.max(0,spent)
    started=null
    const idx=[...chosen][0]
    const ok=inhibit?(!timeout===q.answer):sum?chosen.size===2&&q.answer.every(i=>chosen.has(i)):!timeout&&(memory?q.answer.every(i=>chosen.has(i)):focus?idx===q.answer:q.options[idx]===q.answer)
    if(ok) correct++
    phase='result'
    evaluated={ok,timeout}
    render()
  }
  function pick(i){
    if(phase!=='play') return
    if((speed||inhibit)&&now()>=deadline) return finish(true)
    if(!memory&&!sum){chosen.add(i);finish();return}
    const button=$('[data-pick="'+i+'"]')
    if(chosen.has(i)) chosen.delete(i)
    else if(chosen.size<q.answer.length) chosen.add(i)
    else {
      $('[data-act=check]').textContent='Проверить · для замены снимите отметку'
      return
    }
    button.setAttribute('aria-pressed',String(chosen.has(i)))
    if(memory){
      const selected=chosen.has(i)
      button.textContent=selected?'✦':'·'
      button.setAttribute('aria-label','Строка '+(1+Math.floor(i/q.size))+', столбец '+(1+i%q.size)+', '+(selected?'отмечено':'пусто'))
    }
    if(sum) $('.ug-equation').textContent=equation()
    const check=$('[data-act=check]')
    check.disabled=chosen.size!==q.answer.length
    check.textContent=check.disabled?'Отмечено: '+chosen.size+' из '+q.answer.length:'Проверить'
  }
  function click(event){
    if(phase==='closed'||pausedAt!=null) return
    if(event.target.matches('input')){
      extended=event.target.checked
      $('#ug-sec').textContent=seconds()
      return
    }
    const button=event.target.closest('button')
    if(!button||button.disabled) return
    const {act,pick:indexStr}=button.dataset
    if(act==='exit'){cleanup();onExit();return}
    if(act==='hidepairs'&&phase==='study'){
      phase='play'
      render()
      return
    }
    if(act==='advance'&&phase==='stream'){
      if(++card===q.values.length-1) phase='play'
      render()
      return
    }
    if(act==='next'&&evaluated){
      if(++index<total) return begin()
      cleanup()
      onComplete({game,domain:meta.domain,correct,total,percent:Math.round(100*correct/total),durationMs:Math.round(duration)})
      return
    }
    if(act==='start'&&phase==='ready'){
      phase=memory?'show':'play'
      started=now()
      deadline=started+q.ms*(extended?2:1)
      render()
      tick()
    } else if(act==='check'&&(memory||sum)&&chosen.size===q.answer.length) finish()
    else if(indexStr!=null) pick(+indexStr)
  }
  function key(event){
    if(event.altKey||event.metaKey||event.ctrlKey||pausedAt!=null) return
    if(event.repeat&&['Enter',' '].includes(event.key)) event.preventDefault()
    if(phase!=='play') return
    if(inhibit){
      if(event.key===' '&&!event.repeat&&event.target!==$('[data-act=exit]')){
        event.preventDefault()
        pick(0)
      }
      return
    }
    if(!memory&&!focus){
      const i=Number(event.key)-1
      if(!event.repeat&&i>=0&&i<q.options.length){event.preventDefault();pick(i)}
      return
    }
    const cells=all('[data-pick]'), i=cells.indexOf(event.target)
    if(i<0) return
    const dir={ArrowUp:-q.size,ArrowDown:q.size,ArrowLeft:-1,ArrowRight:1}[event.key]
    if(!dir) return
    event.preventDefault()
    const next=cells[(i+dir+cells.length)%cells.length]
    event.target.tabIndex=-1
    next.tabIndex=0
    next.focus()
  }
  section.addEventListener('click',click)
  section.addEventListener('keydown',key)
  doc.addEventListener('visibilitychange',visibility)
  begin()
  return cleanup
}

