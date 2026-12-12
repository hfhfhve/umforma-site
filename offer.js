import {apiTarget} from './api-target.js';
import {openAccountDialog} from './account.js';

// This module presents the local checkout simulator. A browser cache is never a
// payment authority: the backend reconstructs and releases its own order report.
const FALLBACK={mode:'disabled',amountKopecks:1900,currency:'RUB',termsVersion:null};
const opened=new Map();
const orders=new Map();
const el=(tag,text,klass)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(klass)n.className=klass;return n;};
const fingerprint=a=>JSON.stringify([a?.total,a?.correct,(a?.review??[]).map(r=>[r.id,r.selected??null])]);
function reportKey(a,id){return id?'online:'+id:fingerprint(a);}
export function readUnlockedReport(a,id){const record=opened.get(reportKey(a,id));return Number.isFinite(record?.until)&&record.until>Date.now()?record.report:null;}
export function isReportUnlocked(a,id){return !!readUnlockedReport(a,id);}
export function normalizeOffer(value){
  if(!value||value.currency!=='RUB'||!Number.isSafeInteger(value.amountKopecks)||value.amountKopecks<1||value.amountKopecks>1_000_000) return {...FALLBACK};
  const mode=value.mode==='sandbox'&&typeof value.termsVersion==='string'&&value.termsVersion.length>0?'sandbox':'disabled';
  return {mode,amountKopecks:value.amountKopecks,currency:'RUB',termsVersion:mode==='sandbox'?value.termsVersion:null,terms:typeof value.terms==='string'?value.terms:''};
}
export function offerPrice(kopecks){
  return new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:kopecks%100===0?0:2,minimumFractionDigits:kopecks%100===0?0:2}).format(kopecks/100).replace(/[\u00a0\u202f]/g,' ');
}
export function usableReceipt(receipt){
  return Number.isSafeInteger(receipt?.seed)&&receipt.seed>0&&receipt.count===30&&receipt.answers&&typeof receipt.answers==='object'&&!Array.isArray(receipt.answers)&&Object.entries(receipt.answers).length===30&&Object.entries(receipt.answers).every(([key,v])=>key.length>0&&key.length<100&&Number.isInteger(v)&&v>=0&&v<=3);
}
async function request(path,{method='GET',body,signal,expectedUser}={}){
  const headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(expectedUser)headers['X-Expected-User']=expectedUser;
  const {url,credentials}=apiTarget(path);
  const r=await fetch(url,{method,signal,headers,credentials,body:body===undefined?undefined:JSON.stringify(body)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Object.assign(Error('unavailable'),{status:r.status});
  const data=await r.json();if(!r.ok)throw Object.assign(Error(data?.error||'request_failed'),{status:r.status});return data;
}
const msg=e=>({
  account_changed:'Сессия аккаунта изменилась в другой вкладке. Откройте экран снова.',
  order_expired:'Срок заявки истёк. Создайте её заново.',
  quote_expired:'Срок заявки истёк. Создайте её заново.',
  invalid_input:'Не удалось сопоставить ответы с этим тестом. Пройдите новый тест, чтобы получить отчёт.',
  invalid_attempt:'Ответы не подходят к этой версии теста. Начните новый тест.',
  expired:'Срок заявки истёк. Создайте её заново.',
  invalid_answers:'Ответы не подходят к этой версии теста. Начните новый тест.',
  invalid_state:'Не удалось открыть этот заказ. Попробуйте создать новый.',
  rate_limited:'Слишком много попыток. Подождите и повторите.',
  disabled:'Оплата ещё не подключена. Деньги не списаны.',
  unauthorized:'Сессия завершилась. Ниже можно войти или снова открыть экран.',
  unavailable:'Сервер оплаты недоступен. Деньги не списаны.'
}[e.message]||'Действие не завершилось. Деньги не списаны. Повторите попытку.');
export function mountOffer(root,{assessment,receipt,attemptId,onUnlocked,backHref='#report',reviewHref='#review'}={}){
  const controller=new AbortController(), signal=controller.signal;
  const product=el('section',null,'narrow');
  const box=el('div',null,'panel offer-panel');
  const title=el('h1','Подробный разбор теста'); const status=el('p','Проверяем доступность оплаты…');
  status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  const info=el('p','Разовый доступ к разбору этой попытки. Без автопродления.');
  const price=el('strong',offerPrice(FALLBACK.amountKopecks));price.className='offer-price';price.hidden=true;info.hidden=true;
  const actions=el('div',null,'actions');
  const back=el('a','Вернуться к итогам','soft'); back.href=typeof backHref==='string'&&/^#report(?:\/\d+)?$/.test(backHref)?backHref:'#report';
  const list=el('ul');
  ['Разбор ответов и объяснение каждого решения','Какие задания дались легче, а где были ошибки','Что можно потренировать дальше'].forEach(s=>list.append(el('li',s)));
  box.append(title,price,info,list,status,actions,back);
  product.append(box); root.replaceChildren(product);
  const hasAttempt=typeof attemptId==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(attemptId);
  const key=reportKey(assessment,hasAttempt?attemptId:null);
  function open(report,until){
    if(signal.aborted||!report||report.total!==assessment?.total||report.correct!==assessment?.correct||(!hasAttempt&&fingerprint(report)!==key)){status.textContent='Не удалось подтвердить, что отчёт относится к этой попытке.';return;}
    if(!Number.isFinite(Date.parse(until))||Date.parse(until)<=Date.now()){status.textContent='Доступ к этой попытке истёк.';return;}
    opened.set(key,{report,until:Date.parse(until)});
    status.textContent='Тестовый доступ открыт. Реальных списаний не было.';
    actions.replaceChildren();
    const link=el('a','Открыть разбор','pill'); link.href=typeof reviewHref==='string'&&/^#review(?:\/\d+)?$/.test(reviewHref)?reviewHref:'#review'; link.onclick=e=>{if(onUnlocked){e.preventDefault();onUnlocked(report);}};actions.append(link);
  }
  async function load(){
    if(!assessment){status.textContent='Сначала пройдите тест.';back.href='#iq';back.textContent='Перейти к тесту';return;}

    let config;try{config=normalizeOffer(await request('checkout/config',{signal}));}catch{config=normalizeOffer(null);}
    if(signal.aborted||!root.contains(product))return;
    price.textContent=offerPrice(config.amountKopecks);
    if(config.mode!=='sandbox'){
      status.textContent='Оплата ещё не подключена. Деньги не списываются.';
      return;
    }
    price.hidden=false;info.hidden=false;
    status.textContent='Тестовый режим. Карту вводить не нужно, реальных списаний нет.';
    if(!hasAttempt&&!usableReceipt(receipt)){
      status.textContent='Для тестовой покупки нужен результат нового теста из 30 заданий.';return;
    }
    let expectedUser;
    try{const s=await request('session',{signal});expectedUser=s?.user?.username;}catch{}
    if(signal.aborted)return;
    const wrapped=(path,opt={})=>request(path,{...opt,signal,expectedUser});
    const shown=el('button','Оформить тестовый заказ','pill');shown.type='button';actions.append(shown);
    const enter=el('button','Войти в аккаунт','soft');enter.type='button';enter.hidden=true;enter.onclick=()=>openAccountDialog({onRestore:()=>location.reload()});actions.append(enter);
    shown.onclick=async()=>{
      shown.disabled=true;
      try{
        let order=orders.get(key);
        if(!order||order.mode!=='sandbox'||order.status==='expired'){
          order=await wrapped('checkout/orders',{method:'POST',body:hasAttempt?{attemptId}:{seed:receipt.seed,count:receipt.count,answers:receipt.answers}});
          orders.set(key,order);
        }
        if(!order||typeof order.id!=='string'||order.mode!=='sandbox'||!Number.isSafeInteger(order.amountKopecks)||order.currency!=='RUB')throw Error('invalid_state');
        const base='checkout/orders/'+encodeURIComponent(order.id);
        price.textContent=offerPrice(order.amountKopecks);
        if(order.status==='paid'){
          const {report,paidUntil,attemptId:reportedAttempt}=await wrapped(base+'/report');if(hasAttempt&&reportedAttempt!==attemptId)throw Error('invalid_state');open(report,paidUntil??order.paidUntil);return;
        }
        if(order.status!=='pending'||typeof order.termsVersion!=='string')throw Error('invalid_state');
        const accept=el('input');accept.type='checkbox';
        const label=el('label');label.append(accept,document.createTextNode(' Понимаю, что это тестовый заказ без реального списания и без автопродления.'));
        const confirm=el('button','Подтвердить тестовую оплату','pill');confirm.type='button';confirm.disabled=true;
        accept.onchange=()=>{confirm.disabled=!accept.checked;};
        const legal=el('p',typeof order.terms==='string'&&order.terms?order.terms:config.terms);
        actions.replaceChildren(legal,label,confirm);
        confirm.onclick=async()=>{
          if(!accept.checked||confirm.disabled)return;
          confirm.disabled=true;accept.disabled=true;
          try{
            const paid=await wrapped(base+'/confirm',{method:'POST',body:{accepted:true,termsVersion:order.termsVersion}});
            if(paid?.status!=='paid')throw Error('invalid_state');
            orders.set(key,paid);
            const {report,paidUntil,attemptId:reportedAttempt}=await wrapped(base+'/report');if(hasAttempt&&reportedAttempt!==attemptId)throw Error('invalid_state');open(report,paidUntil??paid.paidUntil);
          }catch(e){if(!signal.aborted){status.textContent=msg(e);accept.disabled=false;confirm.disabled=false;if(e.status===410||e.message==='order_expired'||e.message==='quote_expired'){orders.delete(key);actions.replaceChildren(shown,enter);shown.disabled=false;}}}
        };
      }catch(e){if(!signal.aborted){status.textContent=msg(e);shown.disabled=false;enter.hidden=e.status!==401;}}
    };
  }
  load();
  return ()=>controller.abort();
}
