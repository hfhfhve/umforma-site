import {apiTarget} from './api-target.js';
import {loadState,saveState} from './storage.js';
import {validState} from './state-validation.js';

const make=(tag,text,klass)=>{
  const el=document.createElement(tag); if(klass)el.className=klass; if(text!=null)el.textContent=text; return el;
};
const errors={stale_local_state:'Данные изменились в другой вкладке. Обновите страницу перед переносом.',account_changed:'Аккаунт изменился в другой вкладке. Закройте окно и откройте его заново.',invalid_progress:'Копия прогресса повреждена или несовместима. Она не была сохранена.',local_storage_unavailable:'Браузер не может записать данные. Локальная копия не заменена.',invalid_credentials:'Неверное имя или пароль.',username_taken:'Это имя уже занято.',invalid_input:'Проверьте имя и пароль.',unauthorized:'Сессия истекла. Войдите снова.',rate_limited:'Слишком много попыток. Попробуйте позже.',revision_conflict:'Серверная копия изменилась. Проверьте обе версии перед заменой.'};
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
  const h=make('h2','Аккаунт и прогресс');
  h.id='um-account-title';d.setAttribute('aria-labelledby',h.id);
  const button=(label,klass='btn')=>{
    const b=make('button',label,klass);b.type='button';return b;
  };
  const close=button('Закрыть');close.onclick=()=>d.close();
  const status=make('p','Проверяем вход…');
  status.setAttribute('role','status');status.tabIndex=-1;
  const panel=make('div');
  const privacy=make('details');
  privacy.append(make('summary','Где хранятся мои данные?'),
    make('p','План и история игр хранятся в этом браузере. Онлайн-тест отправляет ответы на сервер для подсчёта результата.'),
    make('p','Сохранение в аккаунт создаёт копию прогресса на сервере. Новые игры автоматически в неё не попадают. На другом устройстве войдите и загрузите копию вручную.'),
    make('p','Выход и удаление аккаунта не стирают данные браузера. На общем устройстве после выхода удалите местные данные в настройках сайта.'));
  d.append(h,status,panel,privacy,close);document.body.append(d);
  const controller=new AbortController();
  const opts=arg=>({...arg,signal:controller.signal});
  d.addEventListener('close',()=>{controller.abort();d.remove();},{once:true});
  d.showModal();
  function message(value){
    status.textContent=value;
    status.focus({preventScroll:true});d.scrollTop=0;
  }
  let busy=false;
  async function run(task){
    if(busy||controller.signal.aborted)return;
    busy=true;panel.inert=true;panel.setAttribute('aria-busy','true');
    try{await task();}
    catch(e){
      if(controller.signal.aborted)return;
      const reason=Object.hasOwn(errors,e.message)?errors[e.message]:'Не удалось выполнить действие. Проверьте подключение и повторите попытку.';
      message(reason);
      if(['account_changed','unauthorized','revision_conflict'].includes(e.message)||e.status===409){
        panel.replaceChildren(retry());
      }
    }finally{
      busy=false;panel.inert=false;panel.removeAttribute('aria-busy');
    }
  }
  function retry(){
    const b=button('Проверить заново','soft');
    b.onclick=()=>run(start);return b;
  }
  function form(register=false,username=''){
    h.textContent=register?'Новый аккаунт':'Вход в аккаунт';
    const f=make('form');f.method='post';
    const label=make('label','Логин');
    const name=make('input');name.name='username';name.autocomplete='username';name.required=true;
    name.autocapitalize='none';name.spellcheck=false;name.maxLength=32;
    name.pattern='[A-Za-z0-9_\\-]{3,32}';name.value=username;
    const hint=make('p','От 3 до 32 символов: латинские буквы, цифры, дефис или подчёркивание.');
    hint.id='um-login-hint';name.setAttribute('aria-describedby',hint.id);label.append(name);
    const passLabel=make('label',register?'Придумайте пароль':'Пароль');
    const pass=make('input');pass.type='password';pass.name='password';
    pass.autocomplete=register?'new-password':'current-password';pass.minLength=10;pass.maxLength=128;pass.required=true;
    passLabel.append(pass);
    const passHint=make('p',register?'От 10 до 128 символов. Сохраните логин и пароль: сбросить забытый пароль здесь нельзя.':'');
    if(register){passHint.id='um-pass-hint';pass.setAttribute('aria-describedby',passHint.id);}
    const show=button('Показать пароль');
    show.onclick=()=>{
      const visible=pass.type==='text';
      pass.type=visible?'password':'text';show.textContent=visible?'Показать пароль':'Скрыть пароль';
    };
    const submit=button(register?'Создать аккаунт':'Войти','soft');submit.type='submit';
    const switchMode=button(register?'Уже есть аккаунт':'Создать аккаунт');
    switchMode.onclick=()=>{
      status.textContent=register?'Войдите, чтобы перенести прогресс.':'Для регистрации не нужна почта.';
      form(!register,name.value);panel.querySelector('input').focus();d.scrollTop=0;
    };
    f.append(label,hint,passLabel);if(register)f.append(passHint);
    f.append(show);
    const row=make('div');row.append(submit,switchMode);f.append(row);
    panel.replaceChildren(f);
    f.addEventListener('submit',e=>{
      e.preventDefault();
      run(async()=>{
        status.textContent=register?'Создаём аккаунт…':'Входим…';
        try{
          const data=await accountRequest(register?'auth/register':'auth/login',opts({method:'POST',body:{username:name.value,password:pass.value}}));
          if(!controller.signal.aborted)await controls(data);
        }finally{pass.value='';}
      });
    });
  }
  async function controls(session){
    if(!session.user){form();status.textContent='Можно заниматься без аккаунта. Вход нужен для переноса прогресса между устройствами.';return;}
    const username=session.user.username;
    h.textContent='Прогресс · '+username;
    const userOpts=(arg={})=>opts({...arg,expectedUser:username});
    const leave=button('Выйти');
    leave.onclick=()=>run(async()=>{
      await accountRequest('auth/logout',userOpts({method:'POST',body:{}}));
      form();message('Вы вышли. Данные в этом браузере остались.');
    });
    panel.replaceChildren(leave);message('Проверяем серверную копию…');
    let cloud;
    try{cloud=await accountRequest('progress',userOpts());}
    catch(e){
      if(controller.signal.aborted)return;
      if(['account_changed','unauthorized'].includes(e.message))throw e;
      panel.prepend(retry());message('Вы вошли. Не удалось проверить копию. Данные в браузере не изменились.');return;
    }
    if(controller.signal.aborted)return;
    let revision=cloud.revision;
    const summary=state=>'Игр в истории: '+(state.history?.length??0)+(state.onboarding?' · план настроен':'');
    const local=make('p','В браузере. '+summary(loadState()));
    const label=make('p',cloud.state?'На сервере. '+summary(cloud.state):'На сервере пока нет копии.');
    const send=button('Сохранить на сервере','soft');
    const take=button('Загрузить в браузер');take.disabled=!cloud.state;
    const manage=make('details');manage.append(make('summary','Пароль и удаление аккаунта'));
    const note=make('p','Смена пароля и удаление аккаунта завершают сеансы на всех устройствах. Данные в этом браузере останутся.');
    message('Перенос вручную. Копии не объединяются.');
    function approve(text,action,fn){
      const confirm=make('div'), prompt=make('p',text);
      const yes=button(action,'danger'),no=button('Отмена','soft');
      const prev=document.activeElement;
      confirm.setAttribute('role','group');prompt.id='um-confirm-label';
      confirm.setAttribute('aria-labelledby',prompt.id);confirm.append(prompt,no,yes);
      panel.hidden=true;panel.after(confirm);no.focus();
      const dismiss=()=>{confirm.remove();panel.hidden=false;};
      no.onclick=()=>{dismiss();prev?.focus();};
      yes.onclick=()=>{dismiss();run(fn);};
    }
    const makeCredentials=(deleting)=>{
      const f=make('form');f.method='post';
      const identity=make('input');identity.type='hidden';identity.name='username';identity.autocomplete='username';identity.value=username;identity.hidden=true;f.append(identity); const curLabel=make('label','Текущий пароль'); const cur=make('input');
      cur.name='currentPassword';cur.type='password';cur.autocomplete='current-password';cur.required=true;cur.maxLength=128;curLabel.append(cur);
      f.append(curLabel);
      let next=null;
      if(!deleting){const nextLabel=make('label','Новый пароль (от 10 символов)');next=make('input');next.name='newPassword';next.type='password';next.autocomplete='new-password';next.required=true;next.minLength=10;next.maxLength=128;nextLabel.append(next);f.append(nextLabel);}
      const submit=button(deleting?'Удалить аккаунт на сервере':'Изменить пароль',deleting?'danger':'btn');submit.type='submit';f.append(submit);
      f.addEventListener('submit',e=>{e.preventDefault();
        const change=async()=>{
          try{const body={currentPassword:cur.value};if(next)body.newPassword=next.value;
            await accountRequest('auth/'+(deleting?'delete-account':'change-password'),userOpts({method:'POST',body}));
            form();message(deleting?'Аккаунт и серверная копия удалены. Локальная копия осталась на этом устройстве.':'Пароль изменён, прежние сеансы завершены. Войдите заново.');
          }finally{cur.value='';if(next)next.value='';}
        };
        if(deleting)approve('Аккаунт и серверную копию нельзя будет восстановить. Удалить?', 'Удалить аккаунт',change);else run(change);
      });
      return f;
    };
    manage.append(note,makeCredentials(false),makeCredentials(true));
    panel.replaceChildren(local,label,send,take,leave,manage);
    async function push(){
      const state=loadState();
      if(!validState(state))throw Error('invalid_progress');
      status.textContent='Сохраняем копию…';
      const next=await accountRequest('progress',userOpts({method:'PUT',body:{revision,state}}));
      revision=next.revision;label.textContent='На сервере. '+summary(state);take.disabled=false;
      message('Копия сохранена. На другом устройстве войдите в этот аккаунт и нажмите «Загрузить в браузер».');
    }
    send.onclick=()=>revision>0?approve('Текущий прогресс из браузера заменит копию на сервере. Отменить замену нельзя.','Заменить на сервере',push):run(push);
    take.onclick=()=>approve('Прогресс в этом браузере будет заменён серверной копией. Несохранённые игры будут потеряны.','Заменить в браузере',async()=>{
      status.textContent='Загружаем копию…';
      const remote=await accountRequest('progress',userOpts());
      if(controller.signal.aborted)return;
      if(remote.revision!==revision)throw Error('revision_conflict');
      if(!remote.state||!validState(remote.state))throw Error('invalid_progress');
      try{saveState(remote.state,{requirePersistence:true});}
      catch(e){if(e.message==='stale_local_state')throw e;throw Error('local_storage_unavailable');}
      d.close();onRestore();
    });
  }
  async function start(){
    status.textContent='Проверяем вход…';
    panel.replaceChildren();
    try{
      const data=await accountRequest('session',opts());
      if(!controller.signal.aborted)await controls(data);
    }catch(e){
      if(controller.signal.aborted)return;
      panel.replaceChildren(retry());
      message('Не удалось проверить вход. Прогресс в браузере не изменился.');
    }
  }
  run(start);
}

