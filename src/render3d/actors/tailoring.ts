import * as THREE from 'three'
import { box, cylinder, mesh, sphere, torus } from './geometry'
import type { GearContext } from './gear'
import type { HumanoidIdentity } from './identity'

// Jaw width, brow angle, eye spacing, blink period, glance amplitude, resting tilt.
export const features = {
  warden: [1,.13,.057,4.6,.27,-.035],
  kael: [1.14,.24,.062,5.1,.12,.08],
  nova: [.95,0,.059,6.3,.19,0],
  lyra: [.92,-.08,.055,3.8,.34,-.11],
  jax: [1.04,.17,.061,3.2,.23,-.07],
  mira: [.98,.08,.058,4.2,.16,.03],
  tobin: [1.12,-.045,.064,5.6,.14,.12],
  ila: [.94,-.15,.056,3.6,.21,.05],
} satisfies Record<HumanoidIdentity, number[]>

// Cut an open mantle around the back with a shaped hem and woven border.
function panel(start: number, end: number, length: number, from: number, to: number) {
  const geo = new THREE.PlaneGeometry(1,1,32,6)
  const p = geo.attributes.position
  for (let i=0;i<p.count;i++) {
    const u = p.getX(i)+.5
    const v = THREE.MathUtils.lerp(from,to,.5-p.getY(i))
    const a = THREE.MathUtils.lerp(start,end,u)
    const r = .127 + .205*Math.sin(v*1.52) + .014*v*Math.cos(u*39)
    p.setXYZ(i, -Math.sin(a)*r, .586-v*(length+.043*Math.sin(5*u)), Math.cos(a)*r*.94)
  }
  geo.computeVertexNormals()
  return geo
}

export function tailor({look, mats:m, nodes:{torso,head,armL,armR}}: GearContext) {
  const id = look.id
  const badge = new THREE.Group()
  badge.name = 'signature-' + id
  torso.add(badge)
  const mantle = (a:number,b:number,length:number) => {
    badge.add(mesh(panel(a,b,length,0,.91),m.coatIdentityDark),
      mesh(panel(a,b,length,.91,1),m.accent))
  }
  const lock = (x:number,y:number,z:number,angle:number,size:number) => {
    const strand = sphere(.024,m.hair,x,y,z,9,7)
    strand.scale.set(1,size,1.35)
    strand.rotation.z = angle
    head.add(strand)
  }
  switch (id) {
    case 'warden':
      mantle(.39,4.35,.33)
      // Brass compass on the cloak clasp.
      badge.add(torus(.048,.009,m.metal,-.123,.405,.229),
        sphere(.035,m.visor,-.123,.405,.228,10,7))
      for(let i=0;i<5;i++) lock(-.09+i*.038,.211,.116,-.88,2.1+i*.19)
      break
    case 'kael':
      // Offset steel pipe wrench on a leather hip loop.
      badge.add(box(.045,.39,.042,m.leather,-.221,.015,.1),
        box(.103,.04,.055,m.metal,-.199,.186,.1),
        box(.033,.095,.055,m.metal,-.236,.217,.1),
        box(.079,.029,.055,m.metal,-.213,.26,.1),
        cylinder(.034,.034,.039,10,m.metalDeep,-.221,.131,.1))
      for(let i=-3;i<=3;i++) lock(i*.031,-.018+.004*i*i,.122-.006*i*i,i*.1,1.9)
      break
    case 'nova':
      for(const s of [-1,1]) {
        const fin = box(.035,.18,.079,m.ceramic,s*.162,.133,-.067)
        fin.rotation.x = -.35
        head.add(fin,box(.009,.087,.022,m.glow,s*.181,.144,-.07))
        const plate = sphere(.106,m.ceramic,0,.017,0,12,8)
        plate.scale.y = .79
        const arm = s<0 ? armL : armR
        arm.add(plate,cylinder(.065,.065,.023,12,m.glow,0,-.106,0))
      }
      break
    case 'lyra':
      mantle(1.7,6.05,.41)
      // Headset boom and directional pickup.
      head.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(.18,.071,.02), new THREE.Vector3(.166,.019,.119),
        new THREE.Vector3(.087,.007,.176)]),10,.006,6),m.metalDeep),
        sphere(.018,m.glow,.087,.007,.176,8,6))
      for(let i=0;i<5;i++) lock(-.133,.118-i*.037,.082,.14,1.45)
      break
    case 'jax':
      for(let i=-3;i<=3;i++) lock(i*.036,.245-i*i*.006,.029,-.46+i*.19,2.5)
      // Rescue line with a gate on the chest harness.
      for(const s of [-1,1]) {
        const hook=torus(.042,.009,m.metal,s*.118,.282,.204)
        hook.scale.y=1.6
        badge.add(hook,box(.019,.052,.019,m.accent,s*.118+.042,.282,.204))
      }
      break
    case 'mira':
      mantle(.17,5.31,.37)
      for(let i=0;i<3;i++) {
        const x=.121+i*.028
        badge.add(torus(.018,.005,m.metal,x,.148,.221,6,12),
          box(.011,.075+i*.021,.012,m.metal,x,.101-i*.01,.221),
          box(.026,.015,.014,m.metal,x+.008,.069-i*.021,.221))
      }
      head.add(torus(.036,.007,m.accent,-.165,.019,.02))
      break
    case 'tobin':
      // Wheelwright's mallet, banded at each end.
      badge.add(cylinder(.022,.022,.38,10,m.leather,.24,-.05,.112))
      for(const i of [-1,0,1]) {
        const barrel=cylinder(.057,.057,i===0?.139:.021,12,i===0?m.boots:m.metal,.24,.128,.112+i*.079)
        barrel.rotation.x=Math.PI/2
        badge.add(barrel)
      }
      for(const s of [-1,1]) lock(.039*s,.012,.144,s*.99,1.9)
      break
    case 'ila':
      mantle(.35,5.93,.45)
      for(let i=-4;i<=4;i++) {
        const x=i*.051
        badge.add(cylinder(.008,.015,.071,7,i%2?m.cream:m.accent,x,.105+.008*i,Math.sqrt(.309**2-x*x)))
      }
      for(const s of [-1,1]) for(let i=0;i<3;i++) lock(s*(.139+i*.011),.056,.065-i*.05,s*.14,3.6+i*.39)
      break
  }
}
