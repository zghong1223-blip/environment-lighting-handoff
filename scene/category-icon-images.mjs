import {categoryIcon} from './category-icons.mjs';
import {categoryIconFallbacks} from './category-icon-fallbacks.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=v=>typeof v==='string'&&/^(https?:\/\/|\/|\.\/)/.test(v)?v:'';
export function categoryIconMarkup(category,active=false){
 const field=active?'liticon':'icon',local=categoryIconFallbacks[String(category?.id)]?.[field]||'',src=valid(category?.[field])||local;
 if(!src)return categoryIcon(category?.id,active?"lit":"normal");
 return `<span class="category-state-icon" aria-hidden="true"><img src="${esc(src)}" data-category-fallback="${esc(local)}" data-icon-state="${active?'lit':'normal'}" alt="" width="80" height="80" decoding="async"><span class="category-icon-fallback" hidden>${categoryIcon(category?.id,active?"lit":"normal")}</span></span>`;
}
export function installCategoryIconFallback(container){
 const onError=e=>{const img=e.target;if(!img?.matches?.('img[data-category-fallback]'))return;const local=img.dataset.categoryFallback;if(local&&!img.dataset.categoryRetried&&img.getAttribute('src')!==local){img.dataset.categoryRetried='1';img.src=local;return}img.hidden=true;const fallback=img.nextElementSibling;if(fallback)fallback.hidden=false;};
 container.addEventListener('error',onError,true);return ()=>container.removeEventListener('error',onError,true);
}
