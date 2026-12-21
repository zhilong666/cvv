import * as T from 'three'

const rad = Math.PI / 180
const V = (x,y,z)=>new T.Vector3(x,y,z)
const quaternion = (yaw,pitch,roll)=>new T.Quaternion().setFromEuler(new T.Euler(pitch*rad,yaw*rad,roll*rad,'YXZ'))

// Local rotations are always evaluated from the GLB bind pose so seeking and
// replaying cannot accumulate drift. +X is Milky's left in the front view.
export function createLandingRig(skin) {
  const bones = skin.skeleton.bones
  const bind = bones.map(b => b.quaternion.clone())
  const origin = bones.map(b=>b.position.clone())
  const base = {}, dir = {}, joint = {}
  for (const b of bones) {
    joint[b.name] = b
    base[b.name] = b.getWorldQuaternion(new T.Quaternion())
    dir[b.name] = V(0,1,0).applyQuaternion(base[b.name])
  }
  function reset() {
    bones.forEach((b,i)=>{ b.quaternion.copy(bind[i]); b.position.copy(origin[i]) })
  }
  function move(name,parent,delta) {
    joint[name].position.add(delta.applyQuaternion(parent.clone().invert()))
  }
  function set(name,delta,parent) {
    const b=joint[name]
    const world = delta.clone().multiply(base[name])
    b.quaternion.copy(parent).invert().multiply(world)
    return world
  }
  function point(name, aim, parent, yaw, release=0) {
    const q = new T.Quaternion().setFromUnitVectors(dir[name],aim.normalize())
    q.slerp(new T.Quaternion(),release).premultiply(yaw)
    const world=set(name,q,parent)
    return [q,world]
  }
  function pose(row) {
    const [frame,heading,bend,bank,look,nod,tip,scale,spread,elbow,swing,offset,release,upL,heelL,upR,heelR,footL,footR] = row
    reset()
    const facing=quaternion(heading,0,0)
    const [lift,reach,foreArc,drag,compress,trail]=row.slice(21)
    // Keep the pelvis below the belly while the upper spine rolls over it.
    const hips=set('Hips',quaternion(heading,bend*.225,bank*.3),base.Root)
    const spine=set('Spine',quaternion(heading,bend,bank),hips)
    set('Head',quaternion(look,nod,tip),spine)
    const load = Math.max(0,Math.min(1,(bend-29)/22))
    move('Spine',hips,V(0,.245*load*load,0))
    move('Head',spine,V(0,-compress,0))
    for (const side of ['L','R']) {
      const d=side==='L'?1:-1
      const upper = (spread+d*offset)*rad
      const lower = (elbow+d*offset)*rad
      // Swing the two arms on separate arcs, with a delayed wrist.
      const pitch = (swing+d*drag)*rad
      const follow = (foreArc+d*trail)*rad
      const armDir = (angle,arc)=>V(d*Math.sin(angle),-Math.cos(angle)*Math.cos(arc),Math.cos(angle)*Math.sin(arc))
      const [,arm]=point('UpperArm'+side,armDir(upper,pitch),spine,facing,release)
      const close=Math.min(1,reach/.1)
      const swingIn=load*(side==='L'?1:.65)
      const width=reach+.145*close+.068*load+.045*swingIn+(d>0?.093:0)*load
      move('UpperArm'+side,spine,V(d*width,lift,.045*close+.10*swingIn).applyQuaternion(facing))
      const [fore,forearm]=point('Forearm'+side,armDir(lower,follow),arm,facing,release)
      const apex = Math.max(0, Math.min(1,(frame-15)/4,(24-frame)/3))
      const cast=Math.min(1,Math.max(0,(frame-13)/5),Math.max(0,(29-frame)/5))
      move('Forearm'+side,arm,V(-d*cast*(d>0?.067:.023),.018*apex,0).applyQuaternion(facing))
      const flex=Math.max(0,1-Math.abs(frame-21)/3)
      move('Hand'+side,forearm,V(d*.029*flex,.018*flex,0))
      // The elbows lead the hands back in. Distribute the measured residual
      // over both bones, with less wrist travel once the fingers leave frame.
      const dx=row[d>0?29:27]/scale
      const dy=-row[d>0?30:28]/scale
      const soften=Math.min(1,Math.max(0,(frame-24)/5))
      const sweep=V(dx,dy,0)
      move('Forearm'+side,arm,sweep.clone().multiplyScalar(.42+.2*soften))
      move('Hand'+side,forearm,sweep.clone().multiplyScalar(.58-.2*soften))
      const handAim=armDir(lower-.12-cast*(d>0?.41:.29),follow+.16)
      const direction=dir['Hand'+side].clone().applyQuaternion(fore)
      const wrist=new T.Quaternion().setFromUnitVectors(direction,handAim.normalize().applyQuaternion(facing))
      wrist.slerp(new T.Quaternion(),.13+release*.87).multiply(fore)
      set('Hand'+side,wrist,forearm)

      const up=side==='L'?upL:upR, heel=side==='L'?heelL:heelR
      const legTime= Math.min(1,Math.max(0,(frame-8)/5),Math.max(0,(24-frame)/4))
      const extend=side==='R'?legTime:0
      const u=Math.min(1,up/75)
      const peak=Math.max(0,Math.min(1,(up-45)/55))
      const tuck=side==='L'?Math.max(0,1-Math.abs(frame-20)/6):0
      const thigh=set('Thigh'+side,quaternion(0,-up*.55,0).premultiply(facing),hips)
      move('Thigh'+side,hips,V(d*(.04*u+.10*peak),-.10*u+.025*peak-.088*extend+.014*tuck,.06*u+.09*peak+.09*extend).applyQuaternion(facing))
      const shin=set('Shin'+side,quaternion(0,heel*.79+peak*10+9*tuck,0).premultiply(facing),thigh)
      move('Shin'+side,thigh,V(0,-.05*u-.178*extend+.102*tuck,.05*u+.06*peak+.16*extend+.066*tuck).applyQuaternion(facing))
      set('Foot'+side,quaternion(0,side==='L'?footL:footR,0).premultiply(facing),shin)

    }
  }
  return {pose,reset}
}
