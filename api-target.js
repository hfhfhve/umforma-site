export function apiTarget(path, origin=globalThis.location?.origin){
  const route='/api/'+path;
  return origin==='https://umforma.ru'
    ? {url:'https://api.umforma.ru'+route,credentials:'include'}
    : {url:route,credentials:'same-origin'};
}
