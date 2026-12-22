/* A small parametric cabinet modeller. All dimensions below are metres.
   Local +Z points out of a cabinet, +Y points up. Runs can turn at corners. */
'use strict';
function createFurnitureView(root) {
  const T = Studio3D;
  const canvas = root.querySelector('canvas');
  const label = root.querySelector('.view-label');
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2,2,2,-2,.1,80);
  const object = new T.Group();
  scene.add(object);
  let renderer, ctx;
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if (gl) {
    renderer = new T.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
  } else {
    ctx = canvas.getContext('2d');
  }
  const lamp = new T.DirectionalLight('#fff5e8',2.45);
  lamp.position.set(-4,7,5);
  lamp.castShadow = true;
  Object.assign(lamp.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:23});
  lamp.shadow.mapSize.set(1024,1024);
  lamp.shadow.normalBias = .008;
  lamp.shadow.bias = -.00025;
  lamp.shadow.radius = 3;
  const fill = new T.DirectionalLight('#ebeefc',.85);
  fill.position.set(6,4,-3);
  scene.add(lamp,fill,new T.HemisphereLight('#fffaf3','#d6c3b0',1.72));
  const ground = new T.Mesh(new T.PlaneGeometry(38,38),new T.ShadowMaterial({opacity:.14,color:'#382412'}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.004;
  ground.receiveShadow = true;
  scene.add(ground);

  function texture(kind) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 256;
    const c = sheet.getContext('2d');
    let seed = 41;
    const rand = () => (seed = seed*16807%2147483647)/2147483647;
    c.fillStyle = '#fff';
    c.fillRect(0,0,256,256);
    if (kind==='wood') {
      for (let i=0;i<580;i++) {
        const x=rand()*256, offset=rand()*9;
        c.strokeStyle = 'rgba(80,40,11,'+rand()*.16+')';
        c.lineWidth = rand()*2;
        c.beginPath();
        for (let y=0;y<260;y+=4) c.lineTo(x+Math.sin(y*.022+offset)*1.6+Math.cos(.1*x)*Math.sin(y*.034)*3+rand()*.7,y);
        c.stroke();
      }
    } else if (kind==='stone') {
      for (let j=0;j<7;j++) {
        c.beginPath();
        c.strokeStyle = '#715a4944';
        c.lineWidth = .4+rand()*1.7;
        let y=rand()*310;
        for (let x=0;x<260;x+=3) { y+=rand()*7-5; c.lineTo(x,y); }
        c.stroke();
      }
    } else {
      const grad=c.createLinearGradient(0,10,160,230);
      ['#b4c0bf','#f1f3eb','#b6c0bf','#f5f7f6','#b0c1c6'].forEach((col,i)=>grad.addColorStop(i/4,col));
      c.fillStyle=grad; c.fillRect(0,0,256,256);
    }
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  const timber=texture('wood'), vein=texture('stone');
  const mat=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.72});
  const oak=mat('#d6ac80',timber), walnut=mat('#975f40',timber);
  const finishes=[oak,mat('#788074'),mat('#d6cabc'),walnut];
  const inner=mat('#af8967',timber), dark=mat('#322b24'), plinth=mat('#453b33');
  const steel=mat('#b8b4a9'), black=mat('#171818'), panel=mat('#51483e');
  const counter=mat('#615854'), stone=mat('#f2e7d5',vein), mirror=mat('#c3d1d2',texture('glass'));
  const led = new T.MeshBasicMaterial({color:'#fff1ad'});
  const lit = new T.MeshStandardMaterial({color:'#cc9252',map:timber,emissive:'#ff9d37',emissiveIntensity:.42});
  const litTop = new T.MeshStandardMaterial({color:'#d0ac83',map:timber,emissive:'#fcb34d',emissiveIntensity:.14});
  const cube=new T.BoxGeometry(1,1,1);
  const cylinder=new T.CylinderGeometry(.5,.5,1,24);
  const bow=new T.TorusGeometry(.065,.011,7,24,Math.PI);
  const motion=[];
  let facade, lightOn, upgrade, softClose, width, height, L, props;
  let angle = .46, tilt = .32, openness=0, open=false, raf=0;
  let origin, span;
  function group(parent,x,y,z,rotation=0) {
    const g=new T.Group();
    g.position.set(x,y,z);
    g.rotation.y=rotation;
    parent.add(g);
    return g;
  }
  function block(parent,material,x,y,z,w,h,d,geometry=cube) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow=material!==led;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function door(parent,x,y,z,w,h,color,reverse=false) {
    const sign=reverse?-1:1;
    const hinge=group(parent,x-sign*w/2,y,z);
    block(hinge,color,sign*w/2,0,0,w-.011,h-.013,.03);
    if (h>1.3) block(hinge,dark,sign*(w-.045),-.11,.024,.012,.4,.019);
    motion.push(t=>hinge.rotation.y=-sign*t*1.35);
  }
  function shell(g,x,y,w,h,d) {
    const back=lightOn?litTop:inner;
    block(g,back,x,y,.02,w,h,.036);
    for(const s of [-1,1]) {
      block(g,facade,x+s*(w/2-.012),y,d/2,.024,h,d);
      block(g,back,x,y+s*(h/2-.012),d/2,w-.044,.024,d);
    }
  }
  function drawers(g,x,w,base,height,count,depth=.575) {
    const dy = height/count;
    shell(g,x,base+height/2,w,height,depth);
    for(let i=0;i<count;i++){
      const drawer=group(g,x,base+dy*(i+.5),depth);
      block(drawer,facade,0,0,.014,w-.01,dy-.019,.031);
      block(drawer,inner,0,-dy*.33,-depth*.45,w-.06,.03,depth*.9);
      block(drawer,dark,0,dy*.5-.012,-.015,w-.03,.025,.02);
      for(const s of [-1,1]) block(drawer,inner,s*(w/2-.04),0,-depth*.45,.02,dy*.72,depth*.9);
      if (i===count-1) motion.push(t=>drawer.position.z=depth+t*.28);
    }
  }
  function cupboard(g,x,w,h=2.28,doors=true,glass=false) {
    shell(g,x,h/2+.08,w,h,.57);
    block(g,plinth,x,.04,.255,w-.015,.08,.51);
    const shelves = doors?3:5;
    for(let i=1;i<=shelves;i++){
      const y=.08+i*h/(shelves+1);
      block(g,inner,x,y,.28,w-.04,.022,.50);
      if(lightOn) block(g,led,x,y-.016,.51,w-.04,.012,.015);
    }
    if (doors) door(g,x,h/2+.08,.585,w,h,glass?mirror:facade,x>=0);
    if (lightOn) block(g,led,x,.087,.556,w-.05,.012,.015);
  }
  function tap(g,x) {
    block(g,steel,x,.922,.34,.43,.01,.32);
    block(g,dark,x,.929,.34,.39,.015,.29);
    block(g,steel,x-.065,1.055,.122,.026,.26,.026,cylinder);
    block(g,steel,x,1.18,.122,1,1,1,bow);
    block(g,steel,x+.065,1.136,.122,.022,.1,.022,cylinder);
  }
  function hob(g,x) {
    block(g,black,x,.925,.324,.5,.015,.405);
    for(const i of [-1,1]) for(const j of [-1,1]){
      const r=i===j?.15:.12;
      block(g,panel,x+i*.118,.935,.324+j*.09,r,.006,r,cylinder);
    }
  }
  function kitchenRun(g,w,main,island=false){
    const tall=main && w>=2.45 ? .59:0;
    const start=-w/2+tall, len=w-tall, mid=start+len/2;
    const depth=island?.83:.62;
    if(tall){
      const x=-w/2+.295;
      block(g,facade,x,1.22,.29,.585,2.28,.58);
      block(g,black,x,1.16,.592,.584,.59,.035);
      block(g,panel,x,1.13,.614,.48,.36,.011);
      block(g,steel,x,1.366,.64,.48,.021,.036);
      block(g,black,x,.79,.584,.58,.009,.012);
      block(g,facade,x,1.91,.59,.585,.89,.036);
    }
    block(g,plinth,0,.062,.27,w-.05,.121,.54);
    const n=Math.max(1,Math.round(len/.61));
    for(let i=0;i<n;i++) drawers(g,start+(i+.5)*len/n,len/n,.116,.738,2);
    block(g,upgrade?stone:counter,mid,.886,.308,len+.024,.06,depth+.025);
    if (island) {
      block(g,facade,mid,.47,-.035,len-.01,.81,.11);
      return;
    }
    if (!main) return;
    block(g,lightOn?litTop:inner,mid,1.21,.018,len,.60,.036);
    if(lightOn) {
      block(g,lit,mid,1.474,.04,len,.062,.016);
      block(g,led,mid,1.494,.312,len,.022,.022);
    }
    const m=Math.max(1,Math.round(len/.51));
    for(let i=0;i<m;i++) {
      const x=start+(i+.5)*len/m;
      shell(g,x,1.93,len/m,.86,.345);
      block(g,inner,x,1.928,.16,len/m-.024,.019,.27);
      door(g,x,1.93,.36,len/m,.86,facade,i%2===1);
    }
    if(len>=.84) tap(g,start+len*.33);
    if(len>=1.55) hob(g,start+len*.73);
  }
  function wardrobe(g,w,kind) {
    const n=Math.max(2,Math.round(w/.56));
    const dx=w/n;
    for(let i=0;i<n;i++) {
      const x=-w/2+(i+.5)*dx;
      const center=Math.abs(x)<=dx*.75;
      if (kind==='seat' && center) {
        drawers(g,x,dx,.05,.38,1);
        block(g,panel,x,.46,.294,dx,.07,.58);
        block(g,lightOn?litTop:inner,x,1.14,.015,dx,1.32,.03);
        block(g,facade,x,2.08,.29,dx-.01,.56,.58);
        block(g,black,x,1.59,.05,.02,.08,.06);
        if(lightOn)block(g,led,x,1.79,.32,dx,.02,.024);
      } else {
        cupboard(g,x,dx,2.28,true,upgrade&&center);
        if(kind==='built') {
          block(g,facade,x,2.52,.29,dx-.009,.31,.59);
          block(g,dark,x,2.36,.27,dx,.009,.52);
        }
      }
    }
  }
  function living(w,kind) {
    const g=object;
    const col = kind==='wall'?Math.min(w*.2,.58):0;
    const center=w-2*col;
    if(upgrade||col) block(g,lightOn?litTop:inner,0,1.18,-.04,w,2.36,.072);
    if(kind==='open'){
      const n=Math.max(2,Math.round(w/.58));
      for(let i=0;i<n;i++){
        const x=(i+.5)*w/n-w/2;
        cupboard(g,x,w/n,2.28,false);
        door(g,x,.46,.59,w/n,.76,facade,i%2===0);
      }
    } else {
      if(col) for(const side of [-1,1]) cupboard(g,(w-col)*side/2,col);
      const n=Math.max(2,Math.round(center/.73));
      const tw=Math.min(1.7,center*.8);
      for(let i=0;i<n;i++) drawers(g,(i+.5)*center/n-center/2,center/n,.15,.38,1,.45);
      block(g,black,0,1.29,.055,tw,tw*.56,.08);
      block(g,panel,0,1.29,.099,tw-.045,tw*.56-.045,.01);
      if(lightOn) block(g,led,0,.14,.4,center,.025,.025);
    }
  }
  function build(config) {
    props=config;
    L=config.length;
    facade=finishes[config.material];
    lightOn=config.options.includes(0);
    softClose=config.options.includes(1);
    upgrade=config.options.includes(2);
    object.clear();
    motion.length=0;
    const corner=config.layout==='corner', u=config.layout==='u';
    if(config.kind===0) {
      const island=config.layout==='island';
      const w=u?Math.max(1.58,L*.54):corner?Math.max(1,L*.66):island?L*.68:L;
      kitchenRun(object,w,true);
      if (island) kitchenRun(group(object,0,0,1.64),L*.32,false,true);
      if (u||corner) {
        const side=Math.max(.56,(L-w)/(u?2:1));
        for(const s of (u?[-1,1]:[-1])) {
          const g=group(object,s*w/2,0,.634+side/2,-s*Math.PI/2);
          kitchenRun(g,side,false);
        }
      }
    } else if (config.kind===2) living(L,config.layout);
    else {
      const w=corner?Math.max(.92,L*.64):L, side=Math.max(.56,L-w);
      wardrobe(object,w,config.kind===1&&config.shape===1?'built':config.layout);
      if(corner) wardrobe(group(object,-w/2,0,.63+side/2,Math.PI/2),side,'doors');
    }
    const bounds=new T.Box3().setFromObject(object);
    origin=bounds.getCenter(new T.Vector3());
    span=bounds.getSize(new T.Vector3());
    lamp.target.position.copy(origin);
    lamp.target.updateMatrixWorld();
    label.textContent='3D-эскиз · '+config.length.toFixed(1).replace('.',',')+' м';
    canvas.setAttribute('aria-label',config.caption+'. Поверните эскиз пальцем или стрелками.');
    draw(true);
  }

  // Depth buffer for browsers without WebGL 2.
  let buffer,depth;
  function drawFlat() {
    const w=canvas.width,h=canvas.height;
    if(buffer?.width!==w || buffer?.height!==h) {
      buffer=ctx.createImageData(w,h);
      depth=new Float32Array(w*h);
    }
    buffer.data.fill(0);
    depth.fill(2);
    const p=new T.Vector3(), rgb=new T.Color(), n=new T.Vector3();
    const sun=lamp.position.clone().normalize();
    function triangle(a,b,c,material) {
      const vx=b.x-a.x,vy=b.y-a.y,ux=c.x-a.x,uy=c.y-a.y;
      const area=vx*uy-vy*ux;
      if(area>=-.001)return;
      const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))), x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))), y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
      const shade=.48+.68*Math.max(0,n.dot(sun))+.22*Math.max(0,n.y);
      rgb.copy(material.color).multiplyScalar(shade);
      if(material.emissive){
        const e=material.emissive,k=material.emissiveIntensity;
        rgb.r+=e.r*k; rgb.g+=e.g*k; rgb.b+=e.b*k;
      }
      rgb.convertLinearToSRGB();
      const red=rgb.r*255,green=rgb.g*255,blue=rgb.b*255;
      const dz1=b.z-a.z,dz2=c.z-a.z;
      for(let y=y0;y<=y1;y++) {
        const row=y*w,dy=y+.5-a.y;
        for(let x=x0;x<=x1;x++){
          const dx=x+.5-a.x,u=(dx*uy-dy*ux)/area;
          if(u<0 || u>1)continue;
          const v=(dy*vx-dx*vy)/area;
          if(v<0 || u+v>1)continue;
          const z=a.z+dz1*u+dz2*v,at=row+x;
          if(z>=depth[at])continue;
          depth[at]=z;
          const offset=4*at;
          buffer.data[offset]=red;
          buffer.data[offset+1]=green;
          buffer.data[offset+2]=blue;
          buffer.data[offset+3]=255;
        }
      }
    }
    object.updateMatrixWorld();
    camera.updateMatrixWorld();
    object.traverse(m=>{
      if(!m.isMesh)return;
      const {position,normal}=m.geometry.attributes,indices=m.geometry.index.array;
      const pts=[];
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld).project(camera);
        pts.push({x:(p.x+1)*w*.5,y:(1-p.y)*h*.5,z:p.z});
      }
      for(let i=0;i<indices.length;i+=3) {
        n.fromBufferAttribute(normal,indices[i]).transformDirection(m.matrixWorld);
        triangle(pts[indices[i]],pts[indices[i+1]],pts[indices[i+2]],m.material);
      }
    });
    ctx.putImageData(buffer,0,0);
  }
  function draw(change=false) {
    if(!props || !canvas.clientWidth) return;
    if(change && renderer) renderer.shadowMap.needsUpdate=true;
    if(raf) return;
    raf=requestAnimationFrame(()=>{
      raf=0;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h) return;
      if(width!==w||height!==h){
        width=w;height=h;
        const dpr=Math.min(window.devicePixelRatio || 1,renderer?2:1.5);
        if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
        else {canvas.width=w*dpr;canvas.height=h*dpr}
      }
      for(const move of motion)move(openness);
      const c=Math.cos(angle),s=Math.sin(angle);
      const t=Math.sin(tilt),r=Math.cos(tilt);
      const extra=.32*openness;
      const sx=span.x*Math.abs(c)+(span.z+extra)*Math.abs(s);
      const projectedDepth=span.x*Math.abs(s)+(span.z+extra)*Math.abs(c);
      const sy=span.y*r+projectedDepth*t;
      const marginX=w<450?42:66, marginY=h<190?12:44;
      const unit=Math.max(sx/(w-marginX),sy/(h-marginY),2.52/(h-marginY));
      camera.left=-unit*w/2;camera.right=unit*w/2;
      camera.top=unit*(h/2-2);camera.bottom=unit*(-h/2-2);
      camera.position.set(s*r*20,t*20,c*r*20).add(origin);
      camera.lookAt(origin);
      camera.updateProjectionMatrix();
      if(renderer)renderer.render(scene,camera);else drawFlat();
    });
  }
  function move(dx,dy=0) {
    angle=Math.max(-1.28,Math.min(1.28,angle+dx));
    tilt=Math.max(.08,Math.min(.92,tilt+dy));
    draw();
  }
  let drag,anim;
  canvas.onpointerdown = e=>{
    if(!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove = e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    move((drag.x-e.clientX)*.009,(e.clientY-drag.y)*.005);
    drag={x:e.clientX,y:e.clientY};
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-.22],ArrowRight:[.22],ArrowUp:[0,.13],ArrowDown:[0,-.13]}[e.key];
    if(d){ e.preventDefault();move(...d); }
  };
  root.querySelector('#orbit-left').onclick=()=>move(-.33);
  root.querySelector('#orbit-right').onclick=()=>move(.33);
  const doorButton=root.querySelector('#open-doors');
  function openDoors(next,immediate=false) {
    open=next;
    doorButton.setAttribute('aria-pressed',open);
    doorButton.querySelector('span').textContent=open?'Закрыть':'Открыть';
    cancelAnimationFrame(anim);
    const start=performance.now(), initial=openness;
    const duration=!open&&softClose?880:490;
    function frame(now) {
      const t=immediate||matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-start)/duration));
      openness=initial+(Number(open)-initial)*(1-(1-t)**3);
      draw(true);
      if(t<1)anim=requestAnimationFrame(frame);
    }
    frame(start);
  }
  doorButton.onclick=()=>openDoors(!open);
  new ResizeObserver(()=>draw()).observe(canvas);
  return {
    render(data) {
      if(props?.kind!==data.kind || props?.shape!==data.shape) {
        openDoors(false,true);
        angle=data.layout==='corner' ? .5 : .42;
        tilt=data.layout==='u' || data.layout==='island' ? .54 : .3;
      }
      build(data);
    },
    reset() {props=null;openDoors(false,true)}
  };
}
