import {fenceEndpoints} from './showroom-fence.mjs';

// Intersect the centreline with the union of the platform cells. Stop at the
// first gap, even when another island of the same floor lies farther along.
export function floorRun(anchor,direction,cells,step=.3){
 const intervals=[];
 for(const [u,v] of cells){
  let lo=0,hi=Infinity;
  for(const [p,d,k] of [[anchor.x,direction.x,u],[anchor.z,direction.z,v]]){
   const a=k*step,b=a+step;
   if(Math.abs(d)<1e-10){if(p<a-1e-8||p>b+1e-8)hi=-1;continue}
   const t=(a-p)/d,s=(b-p)/d;
   lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s));
  }
  if(hi>=lo)intervals.push([lo,hi]);
 }
 intervals.sort((a,b)=>a[0]-b[0]);let end=0;
 for(const [lo,hi] of intervals){if(lo>end+1e-7)break;end=Math.max(end,hi)}
 return end;
}

export function fitFenceExtension(extension,sign,cells,configFor,neighbors=[]){
 const {record,anchor,direction}=extension;
 const sourceConfig=configFor(record);
 if(!sourceConfig.canFitEnd||!cells)return;
 // A short terminal section must not become the template for the next run.
 delete record.fenceSpanM;
 const config=configFor(record),scale=record.scale||1;
 const half=config.postBaseWidthM*scale/2;
 // Stop the *outside* of the terminal post at the edge. On a diagonal,
 // both forward corners of the square post must fit on the floor.
 const front=anchor.clone().addScaledVector(direction,half);
 const side=direction.clone().set(-direction.z,0,direction.x);
 const centerRun=floorRun(front,direction,cells);
 const cornerRuns=[-1,1].map(s=>floorRun(front.clone().addScaledVector(side,s*half),direction,cells));
 const boundary=Math.min(centerRun,...cornerRuns.filter(d=>d>1e-8));
 let joinDistance=Infinity;
 // A slightly overhanging pre-existing edge run can still join another post.
 for(const other of neighbors){
  if(other.support.layerId!==record.support.layerId||other.support.kind!==record.support.kind||Math.abs(other.scale-scale)>1e-6)continue;
  const target=configFor(other);if(!target||target.postArtId!==config.postArtId)continue;
  for(const point of fenceEndpoints(other,target)){
   const delta=point.sub(anchor),along=delta.dot(direction);
   if(along>config.mergeTolerance&&delta.addScaledVector(direction,-along).length()<config.mergeTolerance&&along<=boundary+half+1e-7)
    joinDistance=Math.min(joinDistance,along);
  }
 }
 const span=Math.min(config.standardSpan,(Number.isFinite(joinDistance)?joinDistance:boundary)/scale);
 if(span<=config.postBaseWidthM+1e-6)throw Error('端柱已到边缘，可用距离不足以再接一段');
 if(span<config.standardSpan-1e-6)record.fenceSpanM=Number(span.toFixed(7));
 record.position=[0,0,0];
 const start=fenceEndpoints(record,configFor(record))[sign<0?1:0];
 record.position=anchor.clone().sub(start).toArray();
}

// Resize the rail between the post shafts; keep individual balusters full
// thickness and distribute only as many as fit at the authored spacing.
export function fitFencePanel(source,ratio,axis){
 if(!(ratio>0&&ratio<1))return source;
 source.scale[axis]*=ratio;
 const bars=[];
 source.traverse(n=>{if(/^Baluster[._]?\d+$/i.test(n.name))bars.push(n)});
 if(bars.length<2)return source;
 bars.sort((a,b)=>a.position[axis]-b.position[axis]);
 const pitch=(bars.at(-1).position[axis]-bars[0].position[axis])/(bars.length-1);
 const start=bars[0].position[axis]-pitch,span=pitch*(bars.length+1);
 const keep=Math.max(0,Math.min(bars.length,Math.round((bars.length+1)*ratio)-1));
 bars.forEach((bar,i)=>{
  if(i>=keep){bar.removeFromParent();return}
  bar.scale[axis]/=ratio;bar.position[axis]=start+(i+1)*span/(keep+1);
 });
 return source;
}
