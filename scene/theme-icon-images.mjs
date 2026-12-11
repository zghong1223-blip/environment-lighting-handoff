import {themeIconFallbacks} from './theme-icon-fallbacks.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=v=>typeof v==='string'&&/^(https?:\/\/|\/|\.\/)/.test(v)?v:'';
export function themeIconMarkup(theme,active=false){
 const field=active?'liticon':'icon',fallback=themeIconFallbacks[String(theme?.id)]?.[field],src=valid(theme?.[field])||fallback?.local;
 if(!src)return '<span class="category-state-icon" aria-hidden="true">◇</span>';
 const embedded=fallback?.embedded?`<img src="${fallback.embedded}" width="80" height="80" alt="">`:'◇';
 return `<span class="category-state-icon" aria-hidden="true"><img src="${esc(src)}" data-category-fallback="${esc(fallback?.local||'')}" data-icon-state="${active?'lit':'normal'}" alt="" width="80" height="80" decoding="async"><span class="category-icon-fallback" hidden>${embedded}</span></span>`;
}
