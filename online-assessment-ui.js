import {apiTarget} from './api-target.js';
const SKILLS={logic:'Логика',memory:'Память',attention:'Внимание',speed:'Скорость',arithmetic:'Счёт'};
function el(tag,text,klass){const a=document.createElement(tag);if(text!=null)a.textContent=text;if(klass)a.className=klass;return a;}
function action(text,fn,c='pill'){const a=el('button',text,c);a.type='button';a.onclick=fn;return a;}
async function call(path,{body,username,signal}={}){
 const headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(username)headers['X-Expected-User']=username;
 const {url,credentials}=apiTarget(path);
 if(AbortSignal.timeout&&AbortSignal.any){
   const timeout=AbortSignal.timeout(20000);
   signal=signal?AbortSignal.any([signal,timeout]):timeout;
 }
 const response=await fetch(url,{method:body===undefined?'GET':'POST',credentials,signal,headers,body:body===undefined?undefined:JSON.stringify(body)});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Object.assign(Error('no_api'),{status:response.status});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data?.error||'unavailable'),{status:response.status});return data;
}
let checking;
export function assessmentMode(){
 // Share concurrent checks, never cache a failed response or stale mode.
 return checking??=call('assessment/config')
   .then(c=>c?.mode==='server'&&c?.count===30?'server':'unavailable',()=>'unavailable')
   .finally(()=>{checking=null;});
}
function summaryOf(a){
 if(a?.total!==30||!Number.isInteger(a.correct)||a.correct<0||a.correct>a.total||
   !Number.isFinite(a.percent)||a.percent<0||a.percent>100)return null;
 const summary={total:a.total,correct:a.correct,percent:a.percent};
 const domains={};
 let total=0,correct=0;
 for(const name of Object.keys(SKILLS)){
   const d=a.domains?.[name];
   if(!Number.isInteger(d?.total)||d.total<1||d.total>a.total||
     !Number.isInteger(d.correct)||d.correct<0||d.correct>d.total)return summary;
   domains[name]={correct:d.correct,total:d.total};
   total+=d.total;correct+=d.correct;
 }
 if(total===a.total&&correct===a.correct)summary.domains=domains;
 return summary;
}
// A UI guard against replay on retry, navigation and refresh. Never persist
// an item, its options or its stimulus. The server alone controls scoring.
const seenKey='umforma/seen-memory/v1';
const seen=new Map();
function readSeen(){
 try{
   const records=JSON.parse(localStorage.getItem(seenKey)||'[]');
   if(Array.isArray(records))for(const r of records){
     if(typeof r?.id==='string'&&Number.isInteger(r.index)&&r.until>Date.now()&&
         (seen.get(r.id)?.index??-1)<r.index)seen.set(r.id,r);
   }
 }catch{/* In-memory fallback when the browser blocks storage. */}
 for(const [id,r] of seen)if(r.until<=Date.now())seen.delete(id);
}
function shown({id,index}){
 readSeen();
 return (seen.get(id)?.index??-1)>=index;
}
function remember({id,index}){
 seen.set(id,{id,index,until:Date.now()+86400000});
 try{localStorage.setItem(seenKey,JSON.stringify([...seen.values()]));}catch{}
}
const message=e=>({account_changed:'Аккаунт изменился в другой вкладке. Откройте тест заново.',expired:'Эта попытка истекла.',missing:'Попытку не удалось найти. Возможно, она относится к другому браузеру.',attempt_expired:'Эта попытка истекла.',rate_limited:'Слишком много действий подряд. Подождите минуту и попробуйте снова.'}[e?.message]||'Связь с сервером прервалась. Можно повторить запрос.');
export function mountOnlineAssessment(root,{attemptId,onAttempt=()=>{},onComplete=()=>{}}={}){
 const controller=new AbortController(), signal=controller.signal;
 const view=el('section',null,'narrow');
 root.replaceChildren(view);
 let timer=null,learner=null,formPath=null,tracked=null,pending=false,hide=null,sync=null;
 function clearPeek(){
   clearTimeout(timer);
   timer=hide=sync=null;
 }
 function cleanup(){controller.abort();clearPeek();}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide?.();else sync?.();},{signal});
 window.addEventListener('pagehide',()=>hide?.(),{signal});
 window.addEventListener('storage',e=>{if(e.key===seenKey)sync?.();},{signal});
 const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(id);
 function pause(){
   const link=el('a','Продолжить позже','textlink');link.href='#iq';return link;
 }
 function error(e,fn){
   if(signal.aborted)return;
   clearPeek();
   const h=el('h1','Тест остановлен'),p=el('p',message(e));
   p.setAttribute('role','alert');
   const retry=action('Попробовать снова',fn);
   const actions=el('div',null,'actions');actions.append(retry);
   if(e?.status===404||e?.status===410||['expired','attempt_expired','missing'].includes(e?.message)){
     actions.append(action('Начать новую попытку',()=>start(null),'soft'));
   }
   actions.append(pause());
   view.replaceChildren(h,p,actions);
   retry.focus();
 }
 function render(answer){
   if(signal.aborted)return;
   clearPeek();
   const invalid=()=>error(Error('unavailable'),()=>start(tracked));
   if(!valid(answer?.id)||!Number.isInteger(answer.index)||answer.count!==30)return invalid();
   tracked=answer.id;
   if(answer.status==='complete'){
     const summary=summaryOf(answer.summary);
     if(!summary)return invalid();
     onComplete({summary,attemptId:answer.id});
     return;
   }
   if(answer.status!=='active')return error(Error(answer.status||'unavailable'),()=>start(tracked));
   const q=answer.item;
   if(answer.index<0||answer.index>=30||!Array.isArray(q?.options)||q.options.length!==4)return invalid();
   const top=el('p',(SKILLS[q.domain]??'Тест')+' · '+(answer.index+1)+' / 30','eyebrow');
   top.id='quiz-step';
   const h=el('h1',q.prompt);h.tabIndex=-1;h.id='quiz-question';
   h.setAttribute('aria-describedby',top.id);
   const p=el('progress');p.max=30;p.value=answer.index;p.setAttribute('aria-label','Пройдено заданий');
   const buttons=el('div',null,'quiz-answers');
   buttons.setAttribute('role','group');buttons.setAttribute('aria-labelledby',h.id);
   const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
   const hint=el('p','Нажмите на вариант или клавишу 1–4. Изменить ответ нельзя.');
   const foot=el('div',null,'actions');
   const expires=new Date(answer.expiresAt);
   const deadline=Number.isFinite(expires.getTime())?' До '+expires.toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+'.':'';
   foot.append(pause(),el('small','На попытку есть 24 часа с момента старта.'+deadline+' Продолжайте в этом браузере.'));
   view.replaceChildren(top,p,h,hint,buttons,status,foot);
   function options(note=''){
     clearPeek();
     const choices=q.options.map((choice,i)=>{
       const button=action((i+1)+'. '+choice,()=>submit(answer.index,i,status),'answer');
       button.setAttribute('aria-keyshortcuts',String(i+1));
       button.onkeydown=e=>{
         const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
         if(!step||e.altKey||e.ctrlKey||e.metaKey)return;
         e.preventDefault();choices[(i+step+4)%4].focus();
       };
       return button;
     });
     buttons.replaceChildren(...choices);
     status.textContent=note;
   }
   if(!q.stimulus)options();
   else if(shown(answer))options('Образец уже показывался. Выберите ответ по памяти.');
   else{
     const ms=Math.min(15000,Math.max(1000,q.stimulusMs||6000));
     status.textContent='Образец появится один раз. Если сменить вкладку, он исчезнет.';
     sync=()=>{if(shown(answer))options('Образец уже показывался. Выберите ответ по памяти.');};
     buttons.append(action('Показать на '+Math.ceil(ms/1000)+' с',()=>{
       if(document.hidden||signal.aborted||hide)return;
       if(shown(answer))return sync?.();
       remember(answer);
       sync=null;
       status.textContent='';
       const peek=el('p',q.stimulus,'panel quiz-stimulus');peek.tabIndex=-1;
       buttons.replaceChildren(peek);
       hide=()=>{
         const hadFocus=document.activeElement===peek;
         options('Показ завершён. Выберите ответ по памяти.');
         if(hadFocus&&!document.hidden)h.focus();
       };
       timer=setTimeout(hide,ms);
       peek.focus();
     }));
   }
   h.focus();
 }
 async function start(id){
   if(signal.aborted||pending)return;
   pending=true;
   const loading=el('p','Загружаем задание…');loading.setAttribute('role','status');
   view.replaceChildren(loading);
   try{
     if(learner===null){const x=await call('session',{signal});learner=x?.user?.username??false;}
     const a=valid(id)?await call('assessment/attempts/'+encodeURIComponent(id),{signal,username:learner}):await call('assessment/attempts',{body:{},signal,username:learner});
     if(signal.aborted)return;
     if(!valid(a?.id)||valid(id)&&id!==a.id)throw Error('unavailable');
     formPath='assessment/attempts/'+encodeURIComponent(a.id);
     onAttempt(a.id);render(a);
   }catch(e){if(!signal.aborted)error(e,()=>start(id));}
   finally{pending=false;}
 }
 async function submit(index,answer,status){
   if(pending||signal.aborted)return;
   pending=true;
   view.querySelectorAll('button').forEach(b=>b.disabled=true);
   status.textContent='Сохраняем ответ…';
   try{
     const next=await call(formPath+'/answer',{body:{index,answer},signal,username:learner});
     if(next?.id!==tracked)throw Error('unavailable');
     render(next);
   }catch(e){
     // The POST may have succeeded. Resume from server state, never re-post.
     if(!signal.aborted)error(e,()=>start(tracked));
   }finally{pending=false;}
 }
 start(attemptId);
 return cleanup;
}

