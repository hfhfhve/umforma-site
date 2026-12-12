const KEY = 'umforma/state/v1';
let memory, observedRaw, stale=false;
const copy = value => structuredClone(value);
const fresh = () => ({version:1,onboarding:null,assessment:null,assessmentAttempt:null,history:[],programs:{},settings:{},content:{}});
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const readRaw = () => { try { return globalThis.localStorage ? globalThis.localStorage.getItem(KEY) : undefined; } catch { return undefined; } };
const parse = raw => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
globalThis.addEventListener?.('storage',e=>{
  if(e.key!==KEY && e.key!==null)return;
  if(observedRaw===readRaw())return;
  stale=true;
  globalThis.dispatchEvent?.(new Event('umforma-storage-change'));
});
export function loadState() {
  if(observedRaw===undefined) observedRaw=readRaw();
  const found=memory ?? parse(observedRaw);
  if (!object(found) || found.version !== 1) return fresh();
  const out={...fresh(), ...copy(found)};
  if (!Array.isArray(out.history)) out.history=[];
  for(const key of ['programs','settings','content']) if(!object(out[key])) out[key]={};
  return out;
}
export function saveState(state,{requirePersistence=false}={}) {
  if(!object(state)) throw new TypeError('Expected state object');
  const current=readRaw();
  if(observedRaw===undefined) observedRaw=current;
  if(stale||(current!==undefined&&current!==observedRaw)) throw Error('stale_local_state');
  const next=copy({...state,version:1});
  const encoded=JSON.stringify(next);
  try {
    if (!globalThis.localStorage) throw Error('local_storage_unavailable');
    globalThis.localStorage.setItem(KEY,encoded);
  } catch(e) {
    if(requirePersistence) throw e;
    memory=next;
    return false;
  }
  observedRaw=encoded;memory=next;
  return copy(next);
}
export function resetState() {
  memory=undefined;stale=false;
  try { globalThis.localStorage?.removeItem(KEY); } catch { memory=fresh(); }
  observedRaw=readRaw();
  return fresh();
}
export function localDay(date=new Date()) {
  if(typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const d=date instanceof Date ? date : new Date(date);
  if(!Number.isFinite(d.getTime())) throw new TypeError('Invalid date');
  return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
