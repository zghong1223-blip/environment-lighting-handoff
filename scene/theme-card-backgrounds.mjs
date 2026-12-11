import {themeBackgroundFallbacks} from './theme-background-fallbacks.mjs';

function safeUrl(value){
 if(typeof value!=='string'||!value.trim())return '';
 try{
  const url=new URL(value,'http://localhost');
  if(!['http:','https:'].includes(url.protocol))return '';
  const result=value.startsWith('/')?url.pathname+url.search:url.href;
  return result.replace(/["'()<>\s]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase());
 }catch{return ''}
}

export function themeCardStyle(theme){
 const primary=safeUrl(theme?.themeskubackground);
 if(!primary)return '';
 const fallback=themeBackgroundFallbacks[String(theme.id)];
 const urls=[primary];
 if(fallback?.url&&fallback.url!==primary)urls.push(safeUrl(fallback.url));
 return '--theme-card-background:'+urls.filter(Boolean).map(url=>'url('+JSON.stringify(url)+')').join(',')+';--theme-card-color:'+(fallback?.baseColor||'#f4f6ee')+';';
}
