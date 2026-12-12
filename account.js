import {apiTarget} from './api-target.js';
import {loadState,saveState} from './storage.js';
import {validState} from './state-validation.js';

const make=(tag,text,klass)=>{
  const el=document.createElement(tag); if(klass)el.className=klass; if(text!=null)el.textContent=text; return el;
};
const errors={account_changed:'Аккаунт изменился в другой вкладке. Закройте окно и откройте его заново.',invalid_progress:'Копия прогресса повреждена или несовместима. Она не была сохранена.',local_storage_unavailable:'Браузер не может записать данные. Локальная копия не заменена.',invalid_credentials:'Неверное имя или пароль.',username_taken:'Это имя уже занято.',invalid_input:'Проверьте имя и пароль.',unauthorized:'Сессия истекла. Войдите снова.',rate_limited:'Слишком много попыток. Попробуйте позже.',revision_conflict:'На сервере уже есть более свежая версия. Загрузите её перед отправкой.'};
export async function accountRequest(path, {method='GET',body,signal,expectedUser}={}){
  const headers={'Accept':'application/json'};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(expectedUser)headers['X-Expected-User']=expectedUser;
  const {url,credentials}=apiTarget(path);
  const res=await fetch(url,{method,signal,credentials,headers,body:body===undefined?undefined:JSON.stringify(body)});
  if(!res.headers.get('content-type')?.includes('application/json')) throw Object.assign(new Error('api_unavailable'),{status:res.status});
  const data=await res.json();
  if(!res.ok) throw Object.assign(new Error(data?.error||'request_failed'),{status:res.status});
  return data;
}
export function openAccountDialog({onRestore=()=>location.reload()}={}){
  const d=make('dialog',null,'um-account');
  if(typeof d.showModal!=='function')return;
  const h=make('h2','Аккаунт и прогресс'); h.id='um-account-title';d.setAttribute('aria-labelledby',h.id);
  const close=make('button','Закрыть','btn');close.type='button';close.onclick=()=>d.close();
  const status=make('p','Проверяем доступность аккаунта…');status.setAttribute('role','status');
  const panel=make('div'); d.append(h,status,panel,close);document.body.append(d);
  const controller=new AbortController();const opts=opts=>({...opts,signal:controller.signal});
  d.addEventListener('close',()=>{controller.abort();d.remove();},{once:true});
  d.showModal();
  const failure=e=>status.textContent=errors[e.message]||(e.status===409?errors.revision_conflict:'Действие не выполнено. Попробуйте ещё раз.');
  const setBusy=(b,value)=>{b.disabled=value;};
  function form(){
    panel.replaceChildren();
    const label=make('label','Имя (латиница, 3–32 символа)');
    const name=make('input');name.name='username';name.autocomplete='username';name.required=true;name.pattern='[A-Za-z0-9_\\-]{3,32}';label.append(name);
    const passLabel=make('label','Пароль (от 10 символов)');
    const pass=make('input');pass.type='password';pass.name='password';pass.autocomplete='current-password';pass.minLength=10;pass.maxLength=128;pass.required=true;passLabel.append(pass);
    const f=make('form'); const signIn=make('button','Войти','btn'); signIn.type='submit';signIn.value='login';
    const signUp=make('button','Создать профиль','btn');signUp.type='submit';signUp.value='register';
    f.append(label,passLabel,signIn,signUp);panel.append(f);
    f.addEventListener('submit',async e=>{e.preventDefault();const mode=e.submitter?.value==='register'?'register':'login';setBusy(signIn,true);setBusy(signUp,true);
      try{const data=await accountRequest('auth/'+mode,opts({method:'POST',body:{username:name.value,password:pass.value}}));pass.value='';await controls(data);}catch(e){if(!controller.signal.aborted)failure(e);}finally{pass.value='';setBusy(signIn,false);setBusy(signUp,false);} });
  }
  async function controls(session){
    if(!session.user){status.textContent='Гостевой прогресс хранится на этом устройстве. Войдите, чтобы сохранить копию на сервере.';form();return;}
    status.textContent='Вы вошли как '+session.user.username+'. Синхронизация по кнопке, ничего не перезаписывается автоматически.';
    panel.replaceChildren();
    const userOpts=(arg={})=>opts({...arg,expectedUser:session.user.username});
    const cloud=await accountRequest('progress',userOpts());
    let revision=cloud.revision;
    const label=make('p',cloud.state?'На сервере есть сохранённая копия.':'На сервере пока нет копии.');
    const send=make('button','Сохранить этот прогресс на сервере','btn');
    const take=make('button','Загрузить с сервера на это устройство','btn');take.disabled=!cloud.state;
    const leave=make('button','Выйти','btn');
    const manage=make('details'); manage.append(make('summary','Пароль и удаление аккаунта'));
    const note=make('p','Эти действия завершат вход на всех устройствах. Данные гостя на этом устройстве останутся, их можно отдельно очистить в настройках.');
    const makeCredentials=(deleting)=>{
      const f=make('form'); const curLabel=make('label','Текущий пароль'); const cur=make('input');
      cur.type='password';cur.autocomplete='current-password';cur.required=true;cur.maxLength=128;curLabel.append(cur);
      f.append(curLabel);
      let next=null;
      if(!deleting){const nextLabel=make('label','Новый пароль (от 10 символов)');next=make('input');next.type='password';next.autocomplete='new-password';next.required=true;next.minLength=10;next.maxLength=128;nextLabel.append(next);f.append(nextLabel);}
      const submit=make('button',deleting?'Удалить аккаунт на сервере':'Изменить пароль','btn');submit.type='submit';f.append(submit);
      f.addEventListener('submit',e=>{e.preventDefault();
        const run=async()=>{setBusy(submit,true);
          try{const body={currentPassword:cur.value};if(next)body.newPassword=next.value;
            await accountRequest('auth/'+(deleting?'delete-account':'change-password'),userOpts({method:'POST',body}));
            form();status.textContent=deleting?'Аккаунт и серверная копия удалены. Локальная копия осталась на этом устройстве.':'Пароль изменён, прежние сеансы завершены. Войдите заново.';
          }catch(e){if(!controller.signal.aborted)failure(e);}finally{cur.value='';if(next)next.value='';setBusy(submit,false);}
        };
        if(deleting)approve('Аккаунт и серверную копию нельзя будет восстановить. Удалить?',run);else run();
      });
      return f;
    };
    manage.append(note,makeCredentials(false),makeCredentials(true));
    panel.append(label,send,take,leave,manage);
    const approve=(labelText, fn)=>{
      panel.querySelector('[data-confirm]')?.remove();
      const row=make('p',labelText);const yes=make('button','Подтвердить','btn');const no=make('button','Не заменять','btn');
      row.dataset.confirm='true';row.append(yes,no);panel.append(row);yes.focus();no.onclick=()=>row.remove();yes.onclick=()=>{row.remove();fn();};
    };
    const push=async()=>{setBusy(send,true);try{const state=loadState();if(!validState(state))throw Error('invalid_progress');const next=await accountRequest('progress',userOpts({method:'PUT',body:{revision,state}}));revision=next.revision;label.textContent='Копия сохранена.';take.disabled=false;}catch(e){if(!controller.signal.aborted)failure(e);}finally{setBusy(send,false);}};
    send.onclick=()=>revision>0?approve('Это заменит копию на сервере.',push):push();
    take.onclick=()=>approve('Это заменит прогресс на этом устройстве.',async()=>{setBusy(take,true);try{const remote=await accountRequest('progress',userOpts());if(remote.state){if(!validState(remote.state))throw Error('invalid_progress');try{saveState(remote.state,{requirePersistence:true});}catch{throw Error('local_storage_unavailable');}onRestore();d.close();}}catch(e){if(!controller.signal.aborted)failure(e);}finally{setBusy(take,false);}});
    leave.onclick=async()=>{setBusy(leave,true);try{await accountRequest('auth/logout',userOpts({method:'POST',body:{}}));status.textContent='Вы вышли. Эта локальная копия прогресса осталась на устройстве.';form();}catch(e){if(!controller.signal.aborted)failure(e);}finally{setBusy(leave,false);}};
  }
  accountRequest('session',opts()).then(controls).catch(e=>{if(controller.signal.aborted)return;status.textContent=e.message==='api_unavailable'?'Это закрытый стенд. Здесь прогресс хранится только на этом устройстве. Серверный аккаунт в этой версии не подключён.':'Не удалось проверить подключение. Локальный прогресс остался на устройстве.';});
}
