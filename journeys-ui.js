import {GAME_META,mountGame} from './games.js';
import {QUESTS,GUIDED_PRACTICES,planQuestDay,speakCue,stopCue} from './journeys.js';
import {localDay} from './storage.js';
const node=(tag,text,klass)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(klass)a.className=klass;return a;};
const link=(text,href,klass='pill')=>{const a=node('a',text,klass);a.href=href;return a;};
const button=(text,action,klass='pill')=>{const a=node('button',text,klass);a.type='button';a.onclick=action;return a;};
const qp=(id,i,x)=>'quest-'+id+'-'+i+'-'+x;
export function mountJourneys(root,{segments=[],state,onSave=()=>{},clock=Date.now}={}){
 let cleanup=()=>{}, alive=true;
 const main=node('section',null,'narrow');
 root.replaceChildren(main);
 function intro(title,summary){
   main.replaceChildren(link('← Все программы','#journeys','textlink'),node('h1',title));
   if(summary)main.append(node('p',summary));
 }
 function catalogue(){
   main.replaceChildren(node('h1','Программы тренировок'),node('p','Выберите маршрут с постепенным усложнением или короткую практику для паузы.'));
   const cards=node('div',null,'journey-cards');
   for(const q of QUESTS){
     const c=node('article',null,'panel');let done=0;
     for(let i=0;i<q.days.length;i++) if(planQuestDay(q.id,i)?.exercises.every((_,j)=>state.history.some(x=>x.id===qp(q.id,i,j))))done++;
     c.append(node('small',done+' из '+q.days.length+' этапов'),node('h2',q.title),node('p',q.description),link(done===q.days.length?'Посмотреть этапы':'Открыть программу','#journeys/quest/'+q.id));
     cards.append(c);
   }
   main.append(cards,node('h2','Практики для паузы'));
   for(const p of GUIDED_PRACTICES){
     const c=node('article',null,'panel');c.append(node('h3',p.title),node('p',p.description),link('Открыть · '+Math.ceil(p.seconds/60)+' мин','#journeys/practice/'+p.id));main.append(c);
   }
 }
 function overview(q){
   intro(q.title,q.description);
   let foundIncomplete=false;
   for(let i=0;i<q.days.length;i++){
     const d=planQuestDay(q.id,i);if(!d)continue;
     const done=d.exercises.every((_,j)=>state.history.some(x=>x.id===qp(q.id,i,j)));
     const available=!foundIncomplete;
     if(!done)foundIncomplete=true;
     const c=node('article',null,'panel');c.append(node('small','Этап '+(i+1)+(done?' · выполнен':'')),node('h3',d.title),node('p',d.objective));
     c.append(available?link(done?'Повторить':'Начать этап','#journeys/quest/'+q.id+'/'+i):node('p','Откроется после предыдущего этапа.'));
     main.append(c);
   }
 }
 function day(q,i){
   const d=planQuestDay(q.id,i);
   if(!d||Array.from({length:i},(_,p)=>planQuestDay(q.id,p)).some((it,p)=>!it?.exercises.every((_,j)=>state.history.some(x=>x.id===qp(q.id,p,j))))){overview(q);return;}
   intro(d.title,d.objective);
   main.append(link('← К этапам','#journeys/quest/'+q.id,'textlink'));
   for(let j=0;j<d.exercises.length;j++){
     const ex=d.exercises[j], meta=GAME_META[ex.game]; if(!meta)continue;
     const id=qp(q.id,i,j), done=state.history.some(row=>row.id===id);
     const c=node('article',null,'panel');c.append(node('h2',meta.title),node('p','Уровень '+ex.difficulty+' · '+ex.rounds+' раундов'));
     c.append(button(done?'Повторить без зачёта':'Начать',()=>{
       const area=node('div');
       main.replaceChildren(area);
       cleanup=mountGame(area,{...ex,onExit:()=>{cleanup();day(q,i);},onComplete(result){
         if(!alive)return;
         if(!state.history.some(row=>row.id===id)){
           const t=clock();
           state.history.push({...result,id,game:ex.game,domain:meta.domain,difficulty:ex.difficulty,date:localDay(new Date(t)),completedAt:t,task:null});
           onSave();
         }
         cleanup();day(q,i);
       }});
     }));
     main.append(c);
   }
 }
 function practice(p){
   intro(p.title,p.description);
   const block=node('div',null,'panel'), step=node('p','Можно читать подсказки или выбрать озвучку на устройстве.');
   step.setAttribute('role','status');
   const counter=node('p'), operations=node('div',null,'actions');
   const voice=node('input');voice.type='checkbox';const label=node('label','Озвучивать подсказки ');label.append(voice);
   const manual=node('ol');for(const s of p.steps)manual.append(node('li',s.text));
   const words=node('details');words.append(node('summary','Все подсказки текстом'),manual);
   block.append(step,counter,label,operations,words);main.append(block);
   let current=0,timer=null,remaining=0,playing=false,deadline=0;
   function cancel(){clearInterval(timer);timer=null;stopCue();}
   cleanup=cancel;
   function show(){
     operations.replaceChildren();
     if(current>=p.steps.length){step.textContent='Готово. Возвращайтесь к делам в своём темпе.';counter.textContent='';operations.append(link('К программам','#journeys'));return;}
     if(remaining<=0)remaining=p.steps[current].seconds;
     step.textContent=p.steps[current].text;
     const refresh=()=>{counter.textContent='Шаг '+(current+1)+' из '+p.steps.length+' · '+remaining+' с';};
     refresh();
     const toggle=button(playing?'Пауза':timer?'Пауза':'Начать / продолжить',()=>{
       if(playing){
         remaining=Math.max(1,Math.ceil((deadline-clock())/1000));playing=false;cancel();show();return;
       }
       if(voice.checked&&!speakCue(p.steps[current].text))voice.checked=false;
       playing=true;toggle.textContent='Пауза';deadline=clock()+remaining*1000;
       timer=setInterval(()=>{
         remaining=Math.max(0,Math.ceil((deadline-clock())/1000));refresh();
         if(remaining===0){playing=false;cancel();current++;show();}
       },250);
     });
     const next=button('Следующая подсказка',()=>{playing=false;cancel();remaining=0;current++;show();},'soft');
     operations.append(toggle,next);
   }
   show();
 }
 if(segments[0]==='quest'){
   const q=QUESTS.find(a=>a.id===segments[1]);
   if(q&&/^(0|[1-9]\d*)$/.test(segments[2]??''))day(q,+segments[2]);
   else if(q)overview(q);
   else catalogue();
 } else if(segments[0]==='practice'){
   const p=GUIDED_PRACTICES.find(a=>a.id===segments[1]);
   if(p)practice(p);else catalogue();
 } else catalogue();
 return ()=>{alive=false;cleanup();};
}
