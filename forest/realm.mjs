import * as T from './vendor/three.module.min.js';

export function mountRealm(host) {
  const canvas = host.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: new URLSearchParams(location.search).has('capture')});
  } catch {
    return { update() {} };
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xb8ddd9, .016);
  scene.add(new T.HemisphereLight(0xfff6dc, 0x365751, 2.2));
  const sun = new T.DirectionalLight(0xffe9b2, 2.6);
  sun.position.set(-9, 20, 8);
  scene.add(sun);
  const camera = new T.OrthographicCamera(-15,15,8,-8,.1,140);
  const world = new T.Group();
  scene.add(world);
  const box = new T.BoxGeometry();
  const material = new T.MeshLambertMaterial();
  const groups = new Map();
  let seed = 210;
  const random = () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
  const palette = (...colors) => colors[Math.floor(random() * colors.length)];
  function block(x,y,z,w,h,d,color,group='world') {
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({x,y,z,w,h,d,color});
  }
  function level(x,z) {
    return Math.round((1.2 + .55*Math.sin(x*.24+z*.37) + .58*Math.cos(z*.28-x*.13))*3)/3;
  }
  const river = z => 2 + Math.sin(z*.28)*1.7;
  const dirt = () => palette(0x6b563c,0x88613c,0x796046,0x9f7042);
  const grass = () => palette(0x81af4d,0x729e41,0x99b95b,0x638b42,0xa4bf59);
  for (let z=-13;z<=8;z++) {
    for(let x=-13;x<=13;x++) {
      if (x*x/202 + z*z/226 > .98 + random()*.08) continue;
      const channel = Math.abs(x-river(z)) < 1.22;
      const top = channel ? .18 : (Math.abs(x-river(z))<2.2 ? .55 : level(x,z));
      const deep = -1.6 - random()*.65;
      block(x,(deep+top)/2,z,1,top-deep,1,dirt());
      block(x,top+.06,z,1,.16,1,channel ? palette(0x36a9ad,0x42b7b9,0x58c2c4) : grass());
      if (channel && random()>.65) block(x+(random()-.5)*.4,top+.158,z,.47,.018,.065,0xa6e5dc,'water');
      const pathX = -4.4 + Math.sin(z*.3);
      if (Math.abs(x-pathX)<.75 && !channel) block(x,top+.15,z,1,.04,1,palette(0xc3ac69,0xbb9d5c,0xdbba76));
      if (!channel && random()>.87) {
        const px=x+(random()-.5)*.7,pz=z+(random()-.5)*.7;
        block(px,top+.28,pz,.08,.27,.08,0x5a852e);
        block(px,top+.44,pz,.17,.11,.17,palette(0xfabf51,0xffed96,0xef8f68,0xf8e8c4));
      }
    }
  }
  function tree(x,z,s,crown,group='world') {
    const y=level(x,z)+.14;
    block(x,y+1.1*s,z,.37*s,2.2*s,.38*s,0x63452d,group);
    block(x,y+1.75*s,z,.51*s,.37*s,.46*s,0x805638,group);
    for(const [dx,dz,dy,w] of [[0,0,2.24,1.55],[-.48,0,2.42,1.1],[.42,.37,2.46,1.1],[.19,-.42,2.65,1.03],[-.1,.07,3.05,.93]]) {
      block(x+dx*s,y+dy*s,z+dz*s,w*s,.78*s,w*s,palette(...crown),group);
    }
  }
  const green=[0x3d6b34,0x6f9439,0x8caf45,0x457c41,0xa6bc52];
  const amber=[0xb67034,0xe7a447,0xf3c262,0xd38b36,0xe9b45b];
  const pink=[0xaa5b52,0xdd8b75,0xe6a290,0xc17064,0xf4bc99];
  for (const [x,z,s,c] of [[-9,-5,1.6,green],[-10,-9,1.6,amber],[-7,-9,1.25,green],[-6,-11,1.5,pink],[-2,-9,1.6,green],[1,-12,1.5,amber],[5,-10,1.3,green],[8,-8,1.6,pink],[10,-5,1.7,green],[10,-2,1.25,green],[12,1,.9,amber],[-8,3,1.2,green],[-10,0,1.15,amber],[6,4,.95,pink],[-2,4,1.25,green],[-2,0,1.08,amber]]) tree(x,z,s,c);
  const cabinX=5.8,cabinZ=-3.8,cabinY=level(6,-4);
  block(cabinX,cabinY+.05,cabinZ,4.4,.45,3.7,0x786847);
  block(cabinX,cabinY+1.16,cabinZ,3.9,2.02,3.1,0xffdea0);
  for (const x of [cabinX-1.89,cabinX+1.89]) for (const z of [cabinZ-1.53,cabinZ+1.53]) block(x,cabinY+1.19,z,.19,2.05,.19,0x7c4f35);
  for (let i=0;i<5;i++){
    block(cabinX,cabinY+2.28+i*.32,cabinZ,4.48-i*.83,.35,3.82, i%2?0xb85838:0xcd6d41);
  }
  block(cabinX+1.13,cabinY+3.74,cabinZ-.7,.56,1.35,.61,0x8b6256);
  block(cabinX+1.13,cabinY+4.42,cabinZ-.7,.69,.16,.73,0xad7661);
  block(cabinX-.5,cabinY+.85,cabinZ+1.56,.66,1.49,.09,0x75492d);
  block(cabinX+1.01,cabinY+1.46,cabinZ+1.6,.88,.74,.12,0x795735);
  block(cabinX+1.01,cabinY+1.46,cabinZ+1.67,.68,.53,.08,0xffcb62);
  block(cabinX+1.01,cabinY+1.46,cabinZ+1.72,.065,.53,.03,0x795735);
  block(cabinX+1.97,cabinY+1.39,cabinZ-.38,.1,.74,.8,0x795735);
  block(cabinX+2.03,cabinY+1.39,cabinZ-.38,.08,.52,.6,0xffbd59);
  for(let i=0;i<13;i++) block(-.55+i*.39,.76,1.1,.36,.19,1.71,palette(0xbd8e53,0xa4733f,0xd3a263));
  for (const z of [.35,1.86]){
    for (const x of [-.6,.65,2.05,3.3,4.1]) block(x,1.1,z,.12,.88,.13,0x79532f);
    block(1.68,1.39,z,4.8,.14,.13,0x9d7244);
  }
  for (const [x,z,c,i] of [[-2,6,green,1],[.2,7,amber,2],[5.4,7,pink,3]]) tree(x,z,.75,c,'trail'+i);
  for (const [x,z] of [[-8,-24],[2,-28],[13,-24],[20,-17],[-20,-17]]) {
    for(let i=0;i<4;i++) block(x+i*.9,-1-i*.55,z-i*1.3,5-i*.6,3-i*.43,4.4-i*.5,palette(0x83b4a0,0x85b2ad,0x9bc2ab));
  }
  for(const [x,y,z,s] of [[-10,8,-14,2.3],[2,9,-21,2.8],[12,7,-13,2],[-20,8,-12,2],[18,8,-21,2.3]]) {
    block(x,y,z,2.5*s,.38*s,1.05*s,0xf6f2d8,'clouds');
    block(x-.3*s,y+.41*s,z-.2*s,1.16*s,.54*s,.85*s,0xfffceb,'clouds');
  }
  const objects = {};
  for(const [name,blocks] of groups) {
    const mesh=new T.InstancedMesh(box,material,blocks.length);
    const matrix=new T.Matrix4(), color=new T.Color();
    blocks.forEach((b,i)=>{
      matrix.makeScale(b.w,b.h,b.d).setPosition(b.x,b.y,b.z);
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.setHex(b.color));
    });
    objects[name]=mesh;
    world.add(mesh);
  }
  const beacon=new T.Mesh(new T.OctahedronGeometry(.52),new T.MeshLambertMaterial({color:0xffce62,emissive:0xff8f2c,emissiveIntensity:.35}));
  beacon.position.set(-3.9,3.28,1.5);
  world.add(beacon);
  const ring=new T.Mesh(new T.TorusGeometry(.72,.025,6,40),new T.MeshBasicMaterial({color:0xffeb96,transparent:true,opacity:.65}));
  ring.rotation.x=-Math.PI/2;
  ring.position.set(-3.9,2.02,1.5);
  world.add(ring);
  let width=0,height=0,visible=false,frame=0,done=0,tilt=0,turn=0;
  let lastPaint=0,contextLost=false;
  function draw(now=0) {
    if(!visible||document.hidden||!width||!height||contextLost)return;
    const t=reduced.matches?0:now/1000;
    tilt+=(turn-tilt)*.11;
    const mobile=width<690;
    const a=.56+tilt+Math.sin(t*.34)*.024;
    const target=new T.Vector3(mobile?0:-6.9,mobile?.4:.75,mobile?-1.8:-2.25);
    camera.position.set(target.x+Math.sin(a)*28,target.y+19,target.z+Math.cos(a)*28);
    camera.lookAt(target);
    objects.clouds.position.x=Math.sin(t*.16)*2;
    objects.water.position.z=Math.sin(t*1.3)*.11;
    beacon.position.y=3.31+Math.sin(t*2.4)*.28;
    beacon.rotation.y=t*.85;
    ring.scale.setScalar(1+Math.sin(t*2.4)*.15);
    for(let i=1;i<=3;i++) objects['trail'+i].visible=i<=done;
    renderer.render(scene,camera);
    host.classList.add('realm-ready');
  }
  function tick(now){
    frame=0;
    if(now-lastPaint>=24){draw(now);lastPaint=now;}
    schedule();
  }
  function schedule(){
    if(contextLost||!visible||document.hidden||frame)return;
    if(reduced.matches)draw();
    else frame=requestAnimationFrame(tick);
  }
  const resize = new ResizeObserver(([entry])=>{
    ({width,height}=entry.contentRect);
    if(!width||!height)return;
    renderer.setSize(width,height,false);
    const aspect=width/height, half=width<690?(width<410?12.7:11.6):11;
    camera.left=-half*aspect;
    camera.right=half*aspect;
    camera.top=half;
    camera.bottom=-half;
    camera.updateProjectionMatrix();
    schedule();
  });
  resize.observe(host);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(!visible){cancelAnimationFrame(frame);frame=0;}
    schedule();
  }).observe(host);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',()=>{
    turn=tilt=0;
    cancelAnimationFrame(frame);
    frame=0;
    schedule();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    contextLost=true;
    host.classList.remove('realm-ready');
  });
  canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;schedule();});
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{
    if(reduced.matches)return;
    drag={x:e.clientX,turn};
    canvas.setPointerCapture(e.pointerId);
    host.classList.add('realm-dragging');
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag)turn=Math.max(-.5,Math.min(.65,drag.turn+(drag.x-e.clientX)*.005));
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;host.classList.remove('realm-dragging');});
  host.querySelector('button').addEventListener('click',()=>{
    if(reduced.matches){turn=tilt=turn===0?.43:0;draw();return;}
    turn=turn>.2?0:.43;
  });
  return {update(count){done=Math.min(3,Math.max(0,count));schedule();}};
}
