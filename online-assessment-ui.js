import {apiTarget} from './api-target.js';
const SKILLS={logic:'Логика',memory:'Память',attention:'Внимание',speed:'Скорость',arithmetic:'Счёт'};
function el(tag,text,klass){const a=document.createElement(tag);if(text!=null)a.textContent=text;if(klass)a.className=klass;return a;}
function action(text,fn,c='pill'){const a=el('button',text,c);a.type='button';a.onclick=fn;return a;}
async function call(path,{body,username,signal}={}){
 const headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(username)headers['X-Expected-User']=username;
 const {url,credentials}=apiTarget(path);
 const response=await fetch(url,{method:body===undefined?'GET':'POST',credentials,signal,headers,body:body===undefined?undefined:JSON.stringify(body)});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Object.assign(Error('no_api'),{status:response.status});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data?.error||'unavailable'),{status:response.status});return data;
}
export async function assessmentMode(){
 try{
  const c=await call('assessment/config');
  return c?.mode==='server' && c?.count===30 ? 'server' : 'unavailable';
 }catch{return 'unavailable';}
}
const message=e=>({account_changed:'Аккаунт изменился в другой вкладке. Откройте тест заново.',expired:'Эта попытка истекла.',missing:'Попытку не удалось найти. Возможно, она относится к другому браузеру.',attempt_expired:'Эта попытка истекла.',rate_limited:'Слишком много действий подряд. Подождите минуту и попробуйте снова.'}[e?.message]||'Связь с сервером прервалась. Можно повторить запрос.');
export function mountOnlineAssessment(root,{attemptId,onAttempt=()=>{},onComplete=()=>{}}={}){
 const controller=new AbortController(), signal=controller.signal;
 const view=el('section',null,'narrow');
 root.replaceChildren(view);
 let timer=null,learner=null,formPath=null,current=null,tracked=null,pending=false;
 function cleanup(){controller.abort();clearTimeout(timer);timer=null;}
 const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(id);
 function error(e,fn){
   if(signal.aborted)return;
   const h=el('h1','Тест остановлен'),p=el('p',message(e));
   p.setAttribute('role','status');
   view.replaceChildren(h,p,action('Попробовать снова',fn));
   if(e?.status===404||e?.status===410||e?.message==='expired'){
     view.append(action('Начать новую попытку',()=>start(null),'soft'));
   }
 }
 function render(answer,passed){
   if(signal.aborted)return;
   clearTimeout(timer);
   if(!answer||!valid(answer.id)||!Number.isInteger(answer.index)||answer.count!==30){error(Error('unavailable'),()=>start(tracked));return;}
   tracked=answer.id;
   if(answer.status==='complete'){
     const a=answer.summary;
     if(!a||![a.total,a.correct,a.percent].every(Number.isFinite)){error(Error('unavailable'),()=>start(tracked));return;}
     onComplete({summary:{total:a.total,correct:a.correct,percent:a.percent},attemptId:answer.id});
     return;
   }
   if(answer.status!=='active'||!answer.item||!Array.isArray(answer.item.options)||answer.item.options.length!==4){error(Error(answer.status||'unavailable'),()=>start(tracked));return;}
   current=answer;
   const q=answer.item;
   const top=el('p',(SKILLS[q.domain]??'Тест')+' · '+(answer.index+1)+' / 30','eyebrow');
   const h=el('h1',q.prompt);
   const p=el('progress');p.max=30;p.value=answer.index;p.setAttribute('aria-label','Пройдено заданий');
   const leave=el('a','Закончить позже','textlink');leave.href='#iq';
   const buttons=el('div',null,'quiz-answers');
   const options=()=>{
     buttons.replaceChildren(...q.options.map((choice,i)=>action((i+1)+'. '+choice,()=>submit(answer.index,i),'answer')));
     buttons.querySelector('button')?.focus({preventScroll:true});
   };
   view.replaceChildren(top,p,leave,h,buttons);
   if(q.stimulus&&!passed){
     const ms=Math.min(15000,Math.max(1000,q.stimulusMs||6000));
     buttons.append(action('Показать на '+Math.ceil(ms/1000)+' с',()=>{
       const peek=el('p',q.stimulus,'panel quiz-stimulus');peek.setAttribute('role','status');buttons.replaceChildren(peek);
       timer=setTimeout(()=>{if(!signal.aborted)options();},ms);
     }));
   }else options();
 }
 async function start(id){
   if(signal.aborted||pending)return;
   pending=true;
   view.replaceChildren(el('h1','Загружаем задание…'));
   try{
     if(learner===null){const x=await call('session',{signal});learner=x?.user?.username??false;}
     const a=valid(id)?await call('assessment/attempts/'+encodeURIComponent(id),{signal,username:learner}):await call('assessment/attempts',{body:{},signal,username:learner});
     if(signal.aborted)return;
     formPath='assessment/attempts/'+encodeURIComponent(a.id);
     onAttempt(a.id);render(a,false);
   }catch(e){if(!signal.aborted)error(e,()=>start(id));}
   finally{pending=false;}
 }
 async function submit(index,answer){
   if(pending||signal.aborted)return;
   pending=true;
   view.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{const next=await call(formPath+'/answer',{body:{index,answer},signal,username:learner});render(next,false);}
   catch(e){if(!signal.aborted)error(e,()=>start(tracked));}
   finally{pending=false;}
 }
 start(attemptId);
 return cleanup;
}
