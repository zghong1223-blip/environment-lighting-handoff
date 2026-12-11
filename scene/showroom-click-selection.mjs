// A drag, including one returning to its start, must never turn into a click.
export function createClickSelection(threshold=5){
 let gesture=null;
 return {
  begin(event){gesture={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false}},
  move(event){if(gesture?.id===event.pointerId&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>=threshold)gesture.moved=true},
  finish(event){
   if(!gesture||gesture.id!==event.pointerId)return false;
   const click=!gesture.moved&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<threshold;
   gesture=null;return click;
  },
  cancel(){gesture=null}
 };
}
