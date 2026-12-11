import {CATEGORY_ROOTS,SET_CATEGORY_ID,migrateCatalogNavigation} from './category-schema.mjs';
import {appendMaterialSizeEditor,textureSizeLabel} from './material-size.mjs';
import {themeCardStyle} from './theme-card-backgrounds.mjs';
import {themeIconMarkup} from './theme-icon-images.mjs';
import {categoryIcon as svg} from './category-icons.mjs';
import {categoryIconMarkup,installCategoryIconFallback} from './category-icon-images.mjs';
import {buildCatalog,filterCatalog,categoryChildren,navigationCategories} from './showroom-catalog.mjs';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createCatalogUI({data,entries,initialTheme,getPending,onPlace,beforeEdit=async()=>true,openAssetEditor=url=>location.assign(url),getHouse=()=>null,showUnreviewed=()=>false,onDomainChange=()=>{},onMaterialChange=()=>{},getAppearances=()=>[],getAppearance=()=>null,onAppearance=()=>{}}){
 let catalog=buildCatalog(data,entries),selectedTheme='';const state={theme:'',domain:'scenery',category:'',sub:'',leaf:'',detail:'',query:'',pendingOnly:false,page:0,pageSize:9};
 // Per-tab memory survives the editor round trip without another showroom tab overwriting it.
 const memoryKey='senbox-catalog-navigation-v1';
 let restored=null;
 try{restored=migrateCatalogNavigation(JSON.parse(sessionStorage.getItem(memoryKey)));}catch{}
 if(restored&&['scenery','renovation','theme','modules'].includes(restored.domain)){
  state.domain=restored.domain;
  state.pendingOnly=restored.pendingOnly===true&&showUnreviewed();
  for(const field of ['category','sub','leaf','detail','query'])if(typeof restored[field]==='string')state[field]=restored[field];
  if(typeof restored.selectedTheme==='string')selectedTheme=restored.selectedTheme;
  if(Number.isSafeInteger(restored.page)&&restored.page>=0)state.page=restored.page;
  if([3,6,9,12].includes(restored.pageSize))state.pageSize=restored.pageSize;
 }
 const route=new URLSearchParams(location.search);
 if(route.get('catalog')==='modules'&&(!restored||restored.domain!=='modules'||restored.route!==location.search)){
  state.domain='modules';selectedTheme=String(initialTheme);state.query='';state.page=0;
 }
 function remember(){try{sessionStorage.setItem(memoryKey,JSON.stringify({...state,route:location.search,schemaVersion:2,selectedTheme,categoryScroll:$('#categoryTabs').scrollLeft,assetScroll:$('#assetViewport').scrollTop}));}catch{}}
 window.addEventListener('pagehide',remember);
 const secondCategories=()=>navigationCategories(catalog,state.domain);
 const paintSelected=()=>state.domain==='renovation'&&Number(state.sub)===SET_CATEGORY_ID;
 const exteriorSelected=()=>paintSelected();
 const filteredItems=()=>filterCatalog(catalog,{...state,showUnreviewed:showUnreviewed()});
 const iconRow=c=>c;
 const iconFor=(c,active)=>categoryIconMarkup(iconRow(c),active);
 installCategoryIconFallback($('#categoryTabs'));
 function categoryButton(c,field='category'){const id=c?.id||'',active=String(state[field])===String(id);return `<button class="category-tab ${active?'active':''}" data-${field}="${esc(id)}" aria-pressed="${active}" aria-label="${esc(c?.name||'全部')}分类">${iconFor(c,active)}<span>${esc(c?.name||'全部')}</span></button>`}
 function chip(c,level){const id=c?.id||'',active=String(state[level])===String(id),count=filterCatalog(catalog,{...state,showUnreviewed:showUnreviewed(),[level]:id,...(level==='leaf'?{detail:''}:level==='sub'?{leaf:'',detail:''}:{})}).length;return `<button data-${level}="${esc(id)}" class="category-chip ${active?'active':''}" aria-pressed="${active}"><span>${esc(c?.name||'所有')}</span><small>${count}</small></button>`}
 function renderFilters(){
  if(!showUnreviewed())state.pendingOnly=false;
  const scroll=$('#categoryTabs').scrollLeft;
  const byTheme=['theme','modules'].includes(state.domain);
  if(!CATEGORY_ROOTS[state.domain]&&!byTheme)state.domain='scenery';
  state.category=byTheme?'':String(CATEGORY_ROOTS[state.domain]);
  for(const button of $('#catalogDomains').querySelectorAll('[data-domain]')){const active=button.dataset.domain===state.domain;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1}
  if(selectedTheme&&!catalog.themes.some(t=>String(t.id)===selectedTheme))selectedTheme='';
  state.theme=byTheme?selectedTheme:'';
  if(byTheme){
   if(!selectedTheme)selectedTheme=String(catalog.themes.find(t=>String(t.id)===String(initialTheme))?.id??catalog.themes[0]?.id??'');
   state.theme=selectedTheme;state.sub='';state.leaf='';state.detail='';
   $('#categoryTabs').setAttribute('aria-label','主题');$('#categoryTabs').innerHTML=catalog.themes.map(t=>{const active=String(t.id)===selectedTheme;return `<button type="button" class="category-tab ${active?'active':''}" data-theme="${esc(t.id)}" aria-pressed="${active}">${themeIconMarkup(t,active)}<span>${esc(t.name)}</span></button>`}).join('');$('#categoryTabs').scrollLeft=scroll;
   $('#subcategoryTabs').hidden=true;$('#subcategoryTabs').innerHTML='';$('#leafTabs').hidden=true;$('#leafTabs').innerHTML='';return;
  }
  const second=secondCategories();
  if(!second.some(c=>String(c.id)===state.sub)){state.sub=String(second[0]?.id||'');state.leaf='';state.detail=''}
  $('#categoryTabs').setAttribute('aria-label','二级分类');$('#categoryTabs').innerHTML=second.map(c=>categoryButton(c,'sub')).join('');$('#categoryTabs').scrollLeft=scroll;
  const third=paintSelected()?[]:categoryChildren(catalog,state.sub);
  if(!third.some(c=>String(c.id)===state.leaf)){state.leaf='';state.detail=''}
  const fourth=state.leaf?categoryChildren(catalog,state.leaf):[];
  if(!fourth.some(c=>String(c.id)===state.detail))state.detail='';
  $('#subcategoryTabs').setAttribute('aria-label','三级分类');$('#subcategoryTabs').hidden=!third.length;$('#subcategoryTabs').innerHTML=third.length?chip(null,'leaf')+third.map(c=>chip(c,'leaf')).join(''):'';
  $('#leafTabs').setAttribute('aria-label','四级分类');$('#leafTabs').hidden=!fourth.length;$('#leafTabs').innerHTML=fourth.length?chip(null,'detail')+fourth.map(c=>chip(c,'detail')).join(''):'';
 }
 function groupCards(items){
  const cards=[],groups=new Map();
  for(const item of items){
   if(!item.module){cards.push(item);continue}
   let card=groups.get(item.module.id);
   if(!card){card={...item,styles:[]};groups.set(item.module.id,card);cards.push(card)}
   card.styles.push(item);
   if(item.module.layoutId===item.module.defaultLayout)Object.assign(card,item);
  }
  return cards;
 }
 function moduleCard(item){
  const name=esc(item.module.name),image=item.icon||data.models[String(item.root)]?.thumbnail;
  return `<article class="catalog-card theme-sku-background" style="${esc(themeCardStyle(item.theme))}"><button type="button" class="asset" data-module-info="${item.id}" aria-label="查看${name}的样式"><span class="theme-card-art"><img src="${esc(image)}" alt="" loading="lazy"></span>${item.unreviewed?'<span class="review-mark">待审核</span>':''}<span class="grid-mark">${item.styles.length} 种样式</span><span class="group-mark">模块</span><strong>${name}</strong></button></article>`;
 }
 function openModule(item){
  const variants=catalog.items.filter(i=>i.module?.id===item.module.id&&i.sku.themeid===item.sku.themeid&&i.available&&(state.pendingOnly?i.unreviewed:(!i.unreviewed||showUnreviewed())));
  const body=$('#itemDetailBody'),dialog=$('#itemDetail');
  function draw(style){
   const mod=style.module,members=new Map();
   for(const m of mod.members){const name=m.name||('SKU '+m.skuId);members.set(name,(members.get(name)||0)+1)}
   const params=new URLSearchParams({module:mod.id,layout:mod.layoutId,back:location.pathname+location.search});
   body.innerHTML=`<div class="theme-sku-background" style="${esc(themeCardStyle(style.theme))}"><img class="detail-icon" src="${esc(style.icon||data.models[String(style.root)]?.thumbnail)}" alt="${esc(mod.layoutName)}"></div>
    <h2>${esc(mod.name)}</h2><label class="module-style">布局样式 <select id="moduleLayoutChoice">${variants.map(v=>`<option value="${v.id}" ${v.id===style.id?'selected':''}>${esc(v.module.layoutName||v.name)}${v.unreviewed?'（待审核）':''}</option>`).join('')}</select></label>
    <dl><dt>占格</dt><dd>${esc(style.grid)} 小格 · ${style.placement==='wall'?'墙面':'地面'}</dd><dt>包含 ${mod.members.length} 件</dt><dd>${[...members].map(([name,n])=>esc(name)+(n>1?' × '+n:'')).join('、')}</dd></dl>
    <div class="module-actions"><a href="./module-editor.html?${esc(params)}" target="_blank" rel="noopener">编辑当前样式 ↗</a><button type="button" data-place-module>整组摆放</button></div>`;
   $('#moduleLayoutChoice').onchange=e=>{draw(variants.find(v=>String(v.id)===e.target.value));$('#moduleLayoutChoice').focus()};
   body.querySelector('[data-place-module]').onclick=()=>{dialog.close();onPlace(style.id)};
  }
  draw(item);dialog.showModal();
 }
 function render(){renderItems();remember()}
 function renderItems(){
  $('#pendingOnly').hidden=exteriorSelected();
  $('#pendingOnly').setAttribute('aria-pressed',String(state.pendingOnly));
  $('#catalogHint').textContent=state.domain==='modules'?'选择模块样式后，整组摆放':exteriorSelected()?'切换布置、光环境、外景与音乐':'选取小物，点击场景摆放';
  if(exteriorSelected()){
   const terms=state.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean),items=getAppearances().filter(p=>terms.every(t=>(p.name+' '+(p.description||'')).toLocaleLowerCase().includes(t))),pages=Math.max(1,Math.ceil(items.length/state.pageSize));state.page=Math.min(state.page,pages-1);
   $('#assets').innerHTML=`<article class="catalog-card"><button class="asset ${!getAppearance()?'pending':''}" data-appearance="" aria-label="不使用套装"><div class="appearance-placeholder">不使用</div><strong>不使用套装</strong></button></article>`+items.slice(state.page*state.pageSize,(state.page+1)*state.pageSize).map(p=>`<article class="catalog-card"><button class="asset ${getAppearance()===p.id?'pending':''}" data-appearance="${esc(p.id)}" aria-label="应用套装：${esc(p.name)}" title="切换布置、光环境、外景与音乐">${p.icon?`<img src="${esc(p.icon)}" alt="">`:`<div class="appearance-placeholder">${svg(703)}</div>`}<span class="grid-mark">套装体验</span><strong>${esc(p.name)}</strong></button></article>`).join('');
   $('#catalogEmpty').hidden=!!items.length;$('#catalogEmpty').textContent=state.query?'没有匹配的套装。':'当前户型暂无套装配置。套装切换布置、光环境、外景与音乐。';$('#catalogCount').textContent='可选套装 '+items.length+' 套';$('#pageNumber').textContent=items.length?`${state.page+1} / ${pages}`:'0 / 0';$('#pagePrev').disabled=state.page===0;$('#pageNext').disabled=state.page>=pages-1;$('#clearSearch').hidden=!state.query;return;
  }
  const items=groupCards(filteredItems()),pages=Math.max(1,Math.ceil(items.length/state.pageSize));state.page=Math.min(state.page,pages-1);
  $('#assets').innerHTML=items.slice(state.page*state.pageSize,(state.page+1)*state.pageSize).map(i=>i.styles?moduleCard(i):i.action?`<article class="catalog-card"><button class="asset" data-sku="${i.id}" aria-label="无包边，清除当前整栋包边"><div class="appearance-placeholder">无包边</div><span class="grid-mark">清除包边</span><strong>${esc(i.name)}</strong></button><button class="item-info" data-info="${i.id}" aria-label="查看无包边说明">i</button></article>`:`<article class="catalog-card quality-${esc(i.quality)} theme-sku-background" data-theme-id="${esc(i.sku?.themeid)}" style="${esc(themeCardStyle(i.theme))}"><button class="asset ${getPending()===i.id?'pending':''}" data-sku="${i.id}" aria-label="${esc(i.name)}，${esc(i.quality)}级，${esc(i.grid)}${i.material?'':'小格'}${i.unreviewed?'，待审核':''}" title="${esc(i.chain.map(c=>c.name).join(' / '))}"><span class="quality-mark">${esc(i.quality)}</span>${i.unreviewed?'<span class="review-mark">待审核</span>':''}<span class="theme-card-art"><img src="${esc(i.icon||data.models[String(i.root)]?.thumbnail)}" alt="" loading="lazy"></span><span class="grid-mark">${esc(i.grid)}</span>${i.group?'<span class="group-mark">组合</span>':''}<strong>${esc(i.name)}</strong></button><button class="item-info" data-info="${i.id}" aria-label="查看${esc(i.name)}详情">i</button></article>`).join('');
  const hiddenDrafts=!showUnreviewed()?filterCatalog(catalog,{...state,showUnreviewed:true}).filter(i=>i.unreviewed).length:0;
  $('#catalogEmpty').hidden=!!items.length;
  if(!items.length&&hiddenDrafts){
   $('#catalogEmpty').textContent=`有 ${hiddenDrafts} 件待审核小物被隐藏。`;
   const reveal=document.createElement('button');reveal.type='button';reveal.textContent='显示未审核模型';
   reveal.onclick=()=>{const toggle=$('#showUnreviewed');toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}))};
   $('#catalogEmpty').append(document.createElement('br'),reveal);
  }else if(state.pendingOnly)$('#catalogEmpty').textContent='当前筛选条件下没有待审核物品。';
  else $('#catalogEmpty').textContent=state.domain==='modules'?(state.query?'没有匹配的模块或样式。':'这个主题暂无模块，可切换上方主题。'):state.query?'没有匹配的小物，试试其他名称、标签或分类。':'这个分类下暂无小物。';
  $('#catalogCount').textContent=items.length+(state.domain==='modules'?' 个模块':items.some(i=>i.module)?' 项':' 件小物')+(showUnreviewed()?' · 待审核 '+items.filter(i=>i.unreviewed).length+' 件':'');$('#pageNumber').textContent=items.length?`${state.page+1} / ${pages}`:'0 / 0';$('#pagePrev').disabled=state.page===0||!items.length;$('#pageNext').disabled=state.page>=pages-1||!items.length;$('#clearSearch').hidden=!state.query;
 }
 function update(){state.page=0;renderFilters();render();$('#assetViewport').scrollTop=0}
 $('#catalogDomains').onclick=e=>{const b=e.target.closest('[data-domain]');if(!b||b.dataset.domain===state.domain)return;state.domain=b.dataset.domain;state.category=String(CATEGORY_ROOTS[state.domain]);state.sub='';state.leaf='';state.detail='';state.query='';$('#search').value='';onDomainChange();update();$('#categoryTabs').scrollLeft=0};
 $('#catalogDomains').onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const buttons=[...$('#catalogDomains').querySelectorAll('[data-domain]')],index=buttons.findIndex(b=>b.dataset.domain===state.domain),next=buttons[(index+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length];next.click();next.focus()};
 $('#categoryTabs').onclick=e=>{const theme=e.target.closest('[data-theme]');if(theme){selectedTheme=theme.dataset.theme;state.query='';$('#search').value='';update();return}const b=e.target.closest('[data-sub]');if(!b)return;state.sub=b.dataset.sub;state.leaf='';state.detail='';if(paintSelected())onDomainChange();update()};
 for(const selector of ['#subcategoryTabs','#leafTabs'])$(selector).onclick=e=>{const b=e.target.closest('[data-leaf],[data-detail]');if(!b)return;const field=b.dataset.detail!==undefined?'detail':'leaf';state[field]=b.dataset[field];if(field==='leaf')state.detail='';update()};
 $('#categoryPrev').onclick=()=>$('#categoryTabs').scrollBy({left:-210,behavior:'smooth'});$('#categoryNext').onclick=()=>$('#categoryTabs').scrollBy({left:210,behavior:'smooth'});
 $('#pendingOnly').onclick=()=>{
  const next=!state.pendingOnly;
  if(next&&!showUnreviewed()){
   const toggle=$('#showUnreviewed');toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
  }
  state.pendingOnly=next;update();
 };
 $('#search').oninput=e=>{state.query=e.target.value;update()};$('#clearSearch').onclick=()=>{$('#search').value='';state.query='';update();$('#search').focus()};
 $('#search').onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();$('#clearSearch').click()}};
 for(const [id,delta]of [['#pagePrev',-1],['#pageNext',1]])$(id).onclick=()=>{state.page+=delta;render();$('#assetViewport').scrollTop=0};
 $('#refreshCatalog').onclick=()=>location.reload();
 $('#assets').addEventListener('click',e=>{const b=e.target.closest('[data-appearance]');if(b)onAppearance(b.dataset.appearance)});
 $('#assets').addEventListener('click',e=>{const button=e.target.closest('[data-info]');if(!button)return;const i=catalog.items.find(i=>String(i.id)===button.dataset.info);if(!i)return;if(i.action){$('#itemDetailBody').innerHTML=`<h2>${esc(i.name)}</h2><p>${esc(i.sku.text)}</p><dl><dt>SKU</dt><dd>${i.id}</dd><dt>分类</dt><dd>装修 / 墙体 / 包边 / 无包边</dd><dt>类型</dt><dd>特殊操作 · 无模型资源</dd></dl>`;$('#itemDetail').showModal();return}$('#itemDetailBody').innerHTML=`<div class="theme-sku-background" data-theme-id="${esc(i.sku?.themeid)}" style="${esc(themeCardStyle(i.theme))}"><img class="detail-icon" src="${esc(i.icon||data.models[String(i.root)]?.thumbnail)}" alt=""></div><h2>${esc(i.name)}</h2><p>${esc(i.sku.text||'')}</p><dl><dt>分类</dt><dd>${esc(i.chain.map(c=>c.name).join(' / ')||'未分类')}</dd><dt>主题</dt><dd>${esc(i.theme?.name||'')}</dd><dt>审核</dt><dd>${i.unreviewed?'待审核':'已审核'}</dd><dt>品质 / 占格</dt><dd>${esc(i.quality)} / ${esc(i.grid)}${i.material||Number(i.art.buildid)===20?'':' 小格'}</dd><dt>摆放</dt><dd>${i.material?esc(i.grid):Number(i.art.buildid)===3?'地毯 · 地面、家具承载面或墙面':Number(i.art.buildid)===20?'画类 · 竖挂、平放、斜靠':Number(i.art.buildid)===21?'天花 · 大屋顶或楼板底面':[5,7].includes(Number(i.art.buildid))?'大屋顶或楼板底面':Number(i.art.buildid)===10?'嵌墙、地面或家具承载面':i.placement==='wall'?'墙面':'地面或家具承载面'}${i.group?' · 组合小物':''}</dd></dl>`;if(i.material)appendMaterialSizeEditor($('#itemDetailBody'),{data,artIds:[i.root,...(i.parts||[]).map(p=>p.artid)],onChange:onMaterialChange});const link=document.createElement('a');link.textContent=i.material?'查看材质资源':'编辑模型';const fromScene=new URLSearchParams(location.search),editorParams=new URLSearchParams({art:String(i.root),sku:String(i.id),theme:String(initialTheme)});for(const field of ['house','sample','npcHome','set','mode'])if(fromScene.has(field))editorParams.set(field,fromScene.get(field));if(getHouse())editorParams.set('house',getHouse());if(fromScene.has('sample')||fromScene.has('set'))editorParams.set('resume','1');link.href='./asset-editor.html?'+editorParams;link.addEventListener('click',async event=>{event.preventDefault();if(await beforeEdit())openAssetEditor(link.href)});if(!i.material)$('#itemDetailBody').append(link);$('#itemDetail').showModal()});
 $('#assets').addEventListener('click',e=>{
  const button=e.target.closest('[data-module-info]');
  if(button){const item=catalog.items.find(i=>String(i.id)===button.dataset.moduleInfo);if(item)openModule(item)}
 });
 $('#closeItemDetail').onclick=()=>$('#itemDetail').close();
 let resizeQueued=false;
 new ResizeObserver(()=>{if(resizeQueued)return;resizeQueued=true;requestAnimationFrame(()=>{resizeQueued=false;const cols=3,rows=Math.max(1,Math.min(4,Math.floor($('#assetViewport').clientHeight/127))),size=cols*rows;if(size!==state.pageSize){const first=state.page*state.pageSize;state.pageSize=size;state.page=Math.floor(first/size);render()}})}).observe($('#assetViewport'));
 $('#search').value=state.query;
 renderFilters();render();
 $('#categoryTabs').scrollLeft=Math.max(0,Number(restored?.categoryScroll)||0);
 $('#assetViewport').scrollTop=Math.max(0,Number(restored?.assetScroll)||0);
 remember();
 return {render(){renderFilters();render()},setData(nextData,nextEntries){data=nextData;entries=nextEntries;catalog=buildCatalog(data,entries);renderFilters();render()}};
}
