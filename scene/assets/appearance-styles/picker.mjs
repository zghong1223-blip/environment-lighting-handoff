export function createAppearancePicker({selection, change, disabled, report}) {
  const dock = document.createElement('details');
  dock.id = 'appearanceStylePicker';
  dock.hidden = true;
  dock.innerHTML = '<summary>颜色样式</summary><div role="group" aria-label="选择颜色样式"></div>';
  const options = dock.lastElementChild;
  const css = document.createElement('style');
  css.textContent = `
    #appearanceStylePicker {position:fixed;left:50%;bottom:max(80px,12vh);transform:translateX(-50%);z-index:85;padding:7px 10px;background:#fffaf1;color:#423c32;border:1px solid #c5b399;border-radius:13px;max-width:92vw;box-shadow:0 3px 16px #48372325}
    #appearanceStylePicker[hidden]{display:none}
    #appearanceStylePicker summary{cursor:pointer;font-weight:600;text-align:center}
    #appearanceStylePicker div{display:flex;gap:4px;overflow-x:auto}
    #appearanceStylePicker button{display:grid;place-items:center;gap:2px;min-width:51px;padding:4px;background:#fff;border:2px solid transparent;border-radius:7px;color:inherit;font-size:12px}
    #appearanceStylePicker button[aria-pressed=true]{border-color:#668341}
    #appearanceStylePicker img{width:43px;height:43px;object-fit:contain}
  `;
  document.head.append(css);
  document.body.append(dock);
  let lastRecord;
  let lastGroup;
  const styleGroup=entry=>entry?.appearanceStyles || (entry?.stairStyles?.variants?.some(v=>v.widthMm)?entry.stairStyles:null);
  function refresh() {
    const subject = selection();
    const group = styleGroup(subject?.entry);
    const rootOnly=group?.replaceRootOnly;
    const partId=subject?.record.partArtId;
    const hiddenRoot=rootOnly&&(partId!=null?!group.variants.some(v=>v.artId===partId):subject.record.excludedParts?.includes(subject.entry.parts.findIndex(p=>p.artid===subject.entry.root)));
    dock.hidden = !group?.variants?.length || Boolean(hiddenRoot);
    if (subject?.record.id !== lastRecord || dock.hidden) dock.open = false;
    lastRecord = subject?.record.id;
    if (dock.hidden) return;
    if (group !== lastGroup) {
      const label=group.kind==='segment'?'分段款式':group.kind==='size'?'尺寸样式':group===subject.entry.stairStyles?'楼梯样式':'颜色样式';
      const maxHeight=group.kind==='size'?Math.max(...group.variants.map(v=>v.heightMm)):0;
      dock.firstElementChild.textContent=label;options.setAttribute('aria-label','选择'+label);
      options.replaceChildren(...group.variants.map(variant => {
        const button = document.createElement('button');
        const img = new Image();
        img.src = variant.icon || subject.models[variant.artId]?.thumbnail;
        img.alt = '';
        if(maxHeight>0){
          img.style.transform='scale('+variant.heightMm/maxHeight+')';
          img.style.transformOrigin='bottom center';
        }
        button.type = 'button';
        button.value = String(variant.artId);
        button.append(img, document.createTextNode(variant.name));
        return button;
      }));
      lastGroup = group;
    }
    const selectedArt = subject.record.partArtId ?? subject.record.appearanceArtId ?? group.defaultArtId ?? subject.entry.root;
    for (const button of options.children) {
      button.setAttribute('aria-pressed', String(Number(button.value) === selectedArt));
      button.disabled = disabled();
    }
  }
  options.onclick = async event => {
    const button = event.target.closest('button');
    const subject = selection();
    if (!button || !subject || disabled() || button.getAttribute('aria-pressed') === 'true') return;
    const variant = styleGroup(subject.entry)?.variants.find(v => v.artId === Number(button.value));
    if (!variant) return;
    try { await change(subject.record, variant); }
    catch (error) { report(error.message, true); }
    finally { refresh(); }
  };
  return {refresh};
}
