/** Analytic camera sweep against the same solid cylinders that stop the player.
 * Unlike spaced point tests, a thin trunk cannot fall between two camera samples.
 */
import type { Vec3 } from './followCamera';
export interface CameraCylinder { x: number; y: number; z: number; radius: number; height: number }
export function cylinderBoomLimit(anchor: Vec3, direction: Vec3, wanted: number, cylinders: readonly CameraCylinder[], clearance = .18): number {
  let limit = wanted;
  for (const c of cylinders) {
    const x = anchor[0]-c.x, z=anchor[2]-c.z;
    const radius=c.radius+clearance;
    const a=direction[0]**2+direction[2]**2;
    const b=2*(x*direction[0]+z*direction[2]);
    const offset=x*x+z*z-radius*radius;
    let enter=0, leave=wanted;
    if(a<1e-10) { if(offset>0) continue; }
    else {
      const discriminant=b*b-4*a*offset;
      if(discriminant<0) continue;
      const root=Math.sqrt(discriminant);
      enter=Math.max(enter,(-b-root)/(2*a)); leave=Math.min(leave,(-b+root)/(2*a));
    }
    const bottom=c.y-clearance, top=c.y+c.height+clearance;
    if(Math.abs(direction[1])<1e-10) { if(anchor[1]<bottom || anchor[1]>top) continue; }
    else {
      const t0=(bottom-anchor[1])/direction[1],t1=(top-anchor[1])/direction[1];
      enter=Math.max(enter,Math.min(t0,t1)); leave=Math.min(leave,Math.max(t0,t1));
    }
    if(enter<=leave && leave>=0 && enter<=limit) limit=Math.max(0,enter-.015);
  }
  return limit;
}

type Footprint = {x:number;y:number;heading:number;halfAlong:number;halfAcross:number;house?:{state:string;floor:number}};

/** Horizontal slab intersections in the plot's frame. Interior cutaways
 * must keep their full camera range when the anchor is inside a house. */
export function wallBoomLimit(anchor:Vec3,direction:Vec3,wanted:number,boxes:readonly Footprint[]){
  let limit=wanted;
  for(const box of boxes){
    const dx=anchor[0]-box.x,dy=-anchor[2]-box.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>wanted+box.halfAlong+box.halfAcross+.2)continue;
    const c=Math.cos(box.heading),s=Math.sin(box.heading);
    const u=c*dx+s*dy,v=-s*dx+c*dy;
    const a=box.halfAlong+.17,b=box.halfAcross+.17;
    if(Math.abs(u)<box.halfAlong&&Math.abs(v)<box.halfAcross)continue;
    const du=c*direction[0]-s*direction[2],dv=-s*direction[0]-c*direction[2];
    if(Math.abs(du)<1e-9&&Math.abs(u)>a||Math.abs(dv)<1e-9&&Math.abs(v)>b)continue;
    const x1=Math.abs(du)<1e-9?-Infinity:(-a-u)/du,x2=Math.abs(du)<1e-9?Infinity:(a-u)/du;
    const y1=Math.abs(dv)<1e-9?-Infinity:(-b-v)/dv,y2=Math.abs(dv)<1e-9?Infinity:(b-v)/dv;
    const enter=Math.max(0,Math.min(x1,x2),Math.min(y1,y2));
    if(enter>Math.min(limit,Math.max(x1,x2),Math.max(y1,y2)))continue;
    if(box.house&&anchor[1]+direction[1]*enter>box.house.floor+(box.house.state==="ruin"?1.27:4.6))continue;
    limit=enter;
  }
  return limit;
}
