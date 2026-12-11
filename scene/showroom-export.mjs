import {layoutForExport} from './appearance-layout.mjs';
export async function downloadUELayout({layout, data, name}) {
 
 const response = await fetch('/api/showroom-export', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({layout:layoutForExport(layout,data)})
 });
 if (!response.ok) {
  const result = await response.json();
  throw Error(result.error || '导出失败');
 }
 downloadBlob(await response.blob(), name+'-布局.zip');
}

export function downloadBlob(blob, filename) {
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a');
 link.href = url;
 link.download = filename.replace(/[<>:"/\\|?*]/g, '-');
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(() => URL.revokeObjectURL(url), 60000);
}
