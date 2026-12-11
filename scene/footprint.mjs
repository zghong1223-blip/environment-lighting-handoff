// Convex footprint in the support plane, before any grid rounding.
export function convexFootprint(points){
 const sorted=points.map(p=>[p[0],p[1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const unique=sorted.filter((p,i)=>!i||Math.abs(p[0]-sorted[i-1][0])>1e-9||Math.abs(p[1]-sorted[i-1][1])>1e-9);
 if(unique.length<3)return unique;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const half=arr=>{const h=[];for(const p of arr){while(h.length>1&&cross(h[h.length-2],h[h.length-1],p)<=1e-10)h.pop();h.push(p)}return h};
 return [...half(unique).slice(0,-1),...half([...unique].reverse()).slice(0,-1)];
}

// Separating-axis test: touching an edge alone does not occupy another cell.
export function footprintIntersectsCell(polygon,u,v,step=.15){
 if(polygon.length<3)return false;
 const corners=[[u*step,v*step],[(u+1)*step,v*step],[(u+1)*step,(v+1)*step],[u*step,(v+1)*step]];
 const axes=[[1,0],[0,1]];
 polygon.forEach((p,i)=>{const q=polygon[(i+1)%polygon.length],dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);if(length>1e-10)axes.push([-dy/length,dx/length])});
 return axes.every(([x,y])=>{const a=polygon.map(p=>p[0]*x+p[1]*y),b=corners.map(p=>p[0]*x+p[1]*y);return Math.min(Math.max(...a),Math.max(...b))-Math.max(Math.min(...a),Math.min(...b))>1e-8});
}

// Clip in cell-local coordinates, then measure the actual covered area.
// Exactly half a cell (including numerical noise) belongs to neither side.
export const OCCUPANCY_COVERAGE = .5;
export function footprintCellCoverage(polygon,u,v,step=.15){
 const [su,sv]=Array.isArray(step)?step:[step,step];
 if(polygon.length<3||!(su>0&&sv>0))return 0;
 let clipped=polygon.map(([x,y])=>[x/su-u,y/sv-v]);
 for(const [axis,edge,sign] of [[0,0,1],[0,1,-1],[1,0,1],[1,1,-1]]){
  const input=clipped;clipped=[];if(!input.length)return 0;
  let a=input[input.length-1],da=sign*(a[axis]-edge);
  for(const b of input){const db=sign*(b[axis]-edge);
   if((da>=0)!==(db>=0)){const t=da/(da-db);clipped.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}
   if(db>=0)clipped.push(b);a=b;da=db;
  }
 }
 let twiceArea=0;
 for(let i=0;i<clipped.length;i++){const a=clipped[i],b=clipped[(i+1)%clipped.length];twiceArea+=a[0]*b[1]-a[1]*b[0]}
 return Math.min(1,Math.abs(twiceArea)/2);
}
export function footprintOccupiesCell(polygon,u,v,step=.15){
 return footprintCellCoverage(polygon,u,v,step)>OCCUPANCY_COVERAGE+1e-8;
}
export function footprintCells(polygon,step=.15){
 if(polygon.length<3)return [];
 const [su,sv]=Array.isArray(step)?step:[step,step],cells=[];
 const xs=polygon.map(p=>p[0]/su),ys=polygon.map(p=>p[1]/sv);
 for(let u=Math.floor(Math.min(...xs)+1e-8);u<Math.ceil(Math.max(...xs)-1e-8);u++)for(let v=Math.floor(Math.min(...ys)+1e-8);v<Math.ceil(Math.max(...ys)-1e-8);v++){
  if(footprintOccupiesCell(polygon,u,v,step))cells.push([u,v]);
 }
 return cells;
}

// Authored islands contribute only the portion of each 150 mm cell they cover.
export function occupiedCellKeys(polygons,step=.15){
 const coverage=new Map(),occupied=new Set();
 for(const polygon of polygons){
  if(polygon.length<3)continue;
  const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1]);
  for(let u=Math.floor(Math.min(...xs)/step);u<Math.ceil(Math.max(...xs)/step);u++){
   for(let v=Math.floor(Math.min(...zs)/step);v<Math.ceil(Math.max(...zs)/step);v++){
    const key=u+','+v;
    if(occupied.has(key))continue;
    const area=footprintCellCoverage(polygon,u,v,step);
    if(!area)continue;
    const total=(coverage.get(key)||0)+area;
    if(total>OCCUPANCY_COVERAGE+1e-8)occupied.add(key);
    else coverage.set(key,total);
   }
  }
 }
 return occupied;
}
