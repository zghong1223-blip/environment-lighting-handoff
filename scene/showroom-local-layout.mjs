// A full origin store must not prevent an editor round trip in this tab.
export function writeLocalLayout(key,layout){
 const raw=JSON.stringify(layout);
 try{localStorage.setItem(key,raw)}
 catch{sessionStorage.setItem(key,raw);return 'tab'}
 try{sessionStorage.removeItem(key)}catch{}
 return 'local';
}

export function readLocalLayout(key){
 function read(store){
  try{return JSON.parse(window[store].getItem(key))}catch{return null}
 }
 const local=read('localStorage'),tab=read('sessionStorage');
 if(!tab)return local;
 return !local||(tab.savedAt||'')>=(local.savedAt||'')?tab:local;
}
