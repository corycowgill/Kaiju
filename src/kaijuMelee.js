import * as THREE from 'three';

// Contact markers measured from the bundled foot/hand animation tracks.
// The long dragon/mech stomp clips contain extra gestures after the first landing.
const CONTACTS={
  godzilla:{stomp:[.78,1.8333334],punch:[1.15,2.5]},
  ghidorah:{stomp:[1.08,1.6],punch:[1.0,2.5]},
  mecha:{stomp:[.67,1.47],punch:[1.15,2.35]},
  cindervault:{stomp:[.67,1.47],punch:[1.6,2.8]},       // double-fist hammer: the 2nd, full-reach strike
  brineveil:{stomp:[.68,1.48],punch:[.63,1.83]},
  rimehorn:{stomp:[.63,1.43],punch:[1.87,3.07]},        // Punch_Combo_2 (5.0 s): the first full-reach hook
  vesperax:{stomp:[1.17,2.0],punch:[.63,1.83]},         // stomp = the Roundhouse_Kick apex
  ferrumaw:{stomp:[.67,1.47],punch:[1.03,2.23]},
  thornwake:{stomp:[.63,1.43],punch:[1.38,1.83]},       // hq mesh, Heavy_Hammer_Swing (1.83 s clip)
  santa:{stomp:[.63,1.43],punch:[1.1,2.3]},
};
const TRELLIS_CONTACTS = { stomp: [.78, 1.5], punch: [1.15, 2.3] };

export function prepareMeleeAnimations(animations,key) {
  const profile=CONTACTS[key]||TRELLIS_CONTACTS,result={};
  for(const kind of ['stomp','punch']) {
    const original=animations[kind];if(!original)continue;
    const [contact,end]=profile[kind],name=kind==='stomp'?'meleeStomp':'meleePunch';
    const clip=THREE.AnimationUtils.subclip(original,name,0,Math.round(Math.min(end,original.duration)*60),60);
    result[kind]={name,clip,contact:Math.min(contact,clip.duration),duration:clip.duration};
  }
  return result;
}
