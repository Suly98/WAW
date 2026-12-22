{
const $=q=>document.querySelector(q),cv=$('#c'),capB=$('#cap b'),capS=$('#cap span');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
// paint, metallic amount, ground colours, ink, colour that marks a word
const PAINTS=[
 {n:'White', c:'#f4f6f7',a:'#2f69a3',b:'#0f2c4c',ink:'#ffffff',hi:'#ffd23d'},
 {n:'Red',   c:'#b3101c',a:'#e9e4dc',b:'#b9b1a5',ink:'#1c1512',hi:'#0a58ff'},
 {n:'Black', c:'#0c0d10',a:'#d9a066',b:'#9c5f2e',ink:'#1a0f06',hi:'#ffffff'},
 {n:'Silver',c:'#a9b0b6',a:'#8c1f2b',b:'#3f0a12',ink:'#ffffff',hi:'#ffd23d'},
];
const langs=new Set(WORDS.flatMap(w=>w[1])).size,spell=new Set(WORDS.map(w=>w[0].toLowerCase())).size;
const say=(b,s)=>{if(capB.textContent!==b)capB.textContent=b;capS.textContent=s};
const intro=()=>say('Sierra',`This truck is nothing but one word, in ${langs} languages. Drag to turn it, zoom in to read.`);

const VS=`#version 300 es
precision highp float;
in vec2 q;in vec3 o,r,u,n;in vec4 k;
uniform mat4 vp;uniform vec3 eye,paint,ground,hi;uniform float t,rot,mark,flake;uniform vec4 cell[${WORDS.length}];
out vec2 uv;out vec4 col;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 ax(vec3 a,float g){float c=cos(g),s=sin(g),d=1.-c;return mat3(c+a.x*a.x*d,a.y*a.x*d+a.z*s,a.z*a.x*d-a.y*s,a.x*a.y*d-a.z*s,c+a.y*a.y*d,a.z*a.y*d+a.x*s,a.x*a.z*d+a.y*s,a.y*a.z*d-a.x*s,c+a.z*a.z*d);}
float strip(float x,float c,float w,float s){return smoothstep(c-w-s,c-w,x)*(1.-smoothstep(c+w,c+w+s,x));}
// studio: big soft ceiling light, two side strips, horizon
float studio(vec3 d){
  float up=d.y;
  float v=.10+.22*smoothstep(-.25,.5,up);
  v+=1.25*smoothstep(.55,.80,up);
  v+=.95*strip(up,.30,.07,.10)*(.35+.65*smoothstep(-.4,.8,d.z));
  v+=.5*strip(up,.02,.03,.08)*smoothstep(-.2,.9,-d.x);
  return v;
}
void main(){
  int w=int(k.x+.5),m=int(k.y+.5);bool under=m>=32;if(under)m-=32;vec4 c=cell[w];
  uv=vec2(mix(c.x,c.z,q.x*.5+.5),mix(c.w,c.y,q.y*.5+.5));
  mat3 R=ry(rot);
  // loose words: each one waits somewhere on a wide shell around the truck
  float d=clamp(t*1.7-k.z*.45-(o.x+2.8)/5.6*.25,0.,1.);d=d*d*d*(d*(d*6.-15.)+10.);
  float g=6.2832*k.w,h=k.z*2.-1.;
  vec3 far=vec3(cos(g)*(2.2+2.6*k.z),.95+h*1.9,sin(g)*(2.2+2.6*fract(k.z*7.3)));
  mat3 S=ax(normalize(vec3(sin(g),.6+cos(g),h+.01)),(1.-d)*(3.+4.*k.w));
  float big=1.+(1.-d)*.5;
  vec3 C=R*mix(far,o,d),N=normalize(R*n),p=C+R*(S*(r*q.x+u*q.y))*big;
  gl_Position=vp*vec4(p,1.);
  vec3 V=normalize(eye-C),L=normalize(vec3(.35,.9,.45));
  float dif=max(dot(N,L),0.)*.56+.62*(.5+.5*N.y)+.16*max(dot(N,V),0.);
  float F=pow(1.-max(dot(N,V),0.),4.),E=studio(reflect(-V,N));
  vec3 a=vec3(.0);float sp=.1,em=0.;
  if(m==2){a=paint;sp=.10+.5*F+flake*.22;}
  else if(m==3){a=vec3(.030,.040,.055);sp=.20+.6*F;}
  else if(m==4){a=vec3(.42,.43,.45);sp=.62;}
  else if(m==5){a=vec3(.030,.031,.034);sp=.07+.2*F;}
  else if(m==6){a=vec3(.026,.026,.028);sp=.035;}
  else if(m==7){a=vec3(.50,.51,.53);sp=.42;}
  else if(m==8){a=vec3(1.);em=.95;}
  else if(m==9){a=vec3(.70,.01,.02);sp=.05;em=.28;}
  else if(m==10){a=vec3(.80,.008,.02);sp=.02;em=.45;}
  else if(m==11){a=vec3(.014,.015,.018);sp=.02;}
  else if(m==12){a=vec3(1.,.45,.05);em=.35;}
  else if(m==14){a=vec3(.16,.165,.175);sp=.22;}
  else if(m==15){bool lt=dot(paint,vec3(.33))>.2;a=lt?vec3(.012):vec3(.8);sp=.04;em=lt?0.:.3;}
  float ao=mix(m==2?.62:.42,1.,smoothstep(.35,1.05,o.y));
  vec3 x=a*(dif*ao+em)+vec3(sp*E*mix(.6,1.,ao));
  if(under)x*=m==8?.8:m==9||m==10?.95:m==2?.42:.34;
  if(m==13)x=ground*.30;
  x=x/(1.+max(0.,max(x.r,max(x.g,x.b))-.9)*.7);
  float al=1.;
  if(m==13){float e=1.-smoothstep(.35,1.,length(vec2(o.x/3.2,o.z/1.65)));al=.75*e*d;}
  else{al=mix(.85,1.,d)*mix(1.,smoothstep(-.02,.10,dot(N,V)),step(.98,d));if(under)al*=smoothstep(.6,1.,d);}
  if(mark>=0.){if(abs(mark-k.x)<.5&&m!=13&&!under)x=hi;else if(m!=13)x=mix(x,ground,.30);}
  col=vec4(x,al);
}`;
const FS=`#version 300 es
precision mediump float;in vec2 uv;in vec4 col;uniform sampler2D tex;out vec4 f;
void main(){float a=texture(tex,uv,-.6).r;a=min(1.,a*1.12)*col.a;f=vec4(pow(clamp(col.rgb,0.,1.),vec3(.4545))*a,a);}`;
const VO=`#version 300 es
in vec3 o;uniform mat4 vp;uniform float rot;void main(){float c=cos(rot),s=sin(rot);gl_Position=vp*vec4(c*o.x+s*o.z,o.y,-s*o.x+c*o.z,1.);}`;
const FO=`#version 300 es
precision lowp float;out vec4 f;void main(){f=vec4(0.);}`;

const gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});

async function fonts(){
  await Promise.all(FONTS.map(async(f,i)=>{if(!f)return;try{const b=Uint8Array.from(atob(f[1]),c=>c.charCodeAt(0));const F=new FontFace('S'+i,b,{weight:String(f[0])});await F.load();document.fonts.add(F)}catch(e){}}));
}
// one texture holding each spelling once, cropped to its ink
function atlas(){
  const W=4096,H=2048,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle=g.strokeStyle='#fff';g.lineJoin='round';
  let x=8,y=8;const RH=118,cells=[],asp=[];
  for(const[w,,f]of WORDS){
    const wt=FONTS[f]?.[0]||900;g.font=`${wt} 100px S${f},sans-serif`;let m=g.measureText(w);
    const ih=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,s=RH/ih,px=100*s;
    g.font=`${wt} ${px}px S${f},sans-serif`;m=g.measureText(w);
    const l=m.actualBoundingBoxLeft,ww=l+m.actualBoundingBoxRight,fat=wt<700?px*.045:0;
    if(x+ww+24>W){x=8;y+=RH+32}
    g.fillText(w,x+l,y+m.actualBoundingBoxAscent);if(fat){g.lineWidth=fat;g.strokeText(w,x+l,y+m.actualBoundingBoxAscent)}
    cells.push(x/W,y/H,(x+ww)/W,(y+RH)/H);asp.push(ww/RH);x+=ww+24;
  }
  const d=g.getImageData(0,0,W,H).data,o=new Uint8Array(W*H);for(let i=0;i<o.length;i++)o[i]=d[i*4+3];
  return{W,H,o,cells,asp};
}
const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};return{p,u:n=>u[n]??=gl.getUniformLocation(p,n)}};

async function main(){
  intro();
  if(!gl){say('Sierra','This browser has 3D graphics (WebGL 2) turned off. Turn it on, or open the page in another browser.');return}
  await fonts();
  const T=atlas(),upper=WORDS.findIndex(w=>w[0]==='SIERRA');
  // plain "Sierra" comes up more often because most languages spell it that way
  const pool=[];WORDS.forEach((w,i)=>{if(i!==upper)for(let k=0;k<(w[0]==='Sierra'?6:1);k++)pool.push(i)});
  const G=typeset(buildPanels(),T.asp,pool,upper),D=G.words,STR=16,N=D.length/STR;

  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,T.W,T.H,0,gl.RED,gl.UNSIGNED_BYTE,T.o);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);

  const A=prog(VS,FS),B=prog(VO,FO),va=gl.createVertexArray(),vb=gl.createVertexArray();
  const buf=(d)=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW)};
  const attr=(p,n,s,st,of,dv)=>{const l=gl.getAttribLocation(p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,st,of);gl.vertexAttribDivisor(l,dv)};
  gl.bindVertexArray(va);buf(new Float32Array([-1,-1,1,-1,-1,1,1,1]));attr(A.p,'q',2,0,0,0);
  buf(D);attr(A.p,'o',3,64,0,1);attr(A.p,'r',3,64,12,1);attr(A.p,'u',3,64,24,1);attr(A.p,'n',3,64,36,1);attr(A.p,'k',4,64,48,1);
  gl.bindVertexArray(vb);buf(G.solid);attr(B.p,'o',3,0,0,0);
  gl.useProgram(A.p);gl.uniform4fv(A.u('cell'),new Float32Array(T.cells));

  let yaw=-.62,pitch=.13,zoom=1,vy=0,idle=0,t=calm?1:0,goal=1,mark=-1,paint=PAINTS[0],drag=null,cur=null,last=0;
  const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),lin=h=>rgb(h).map(v=>v**2.2);
  let P={c:lin(paint.c),g:lin(paint.a),h:lin(paint.hi)};
  let vp=new Float32Array(16),eye=[0,0,0];

  function camera(){
    const w=cv.clientWidth,h=cv.clientHeight,as=w/h,f=1/Math.tan(.24),wide=as<.9?5.5:6.3;
    const dist=Math.max(2.8*f/2*1.12,wide/2*f/as)/zoom+1;
    const ty=lerp(as<.9?.72:.72,.95,clamp((zoom-1)/2)),cp=Math.cos(pitch),sp=Math.sin(pitch);
    eye=[0,ty+dist*sp,dist*cp];
    const n=.1,F=60,a=(F+n)/(n-F),b=2*F*n/(n-F);
    // view: camera on +z looking at (0,ty,0), pitched
    const v=[1,0,0,0, 0,cp,sp,0, 0,-sp,cp,0, 0,-(cp*eye[1]-sp*eye[2]),-(sp*eye[1]+cp*eye[2]),1];
    const p=[f/as,0,0,0, 0,f,0,0, 0,0,a,-1, 0,0,b,0];
    for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=p[k*4+r]*v[c*4+k];vp[c*4+r]=s}
  }
  function pick(mx,my){                                    // nearest word facing us under the pointer
    const w=cv.clientWidth,h=cv.clientHeight,c=Math.cos(yaw),s=Math.sin(yaw);let best=-1,bd=1e9;
    for(let i=0;i<N;i++){const j=i*STR;if(D[j+13]===13||D[j+13]>31)continue;
      const x=c*D[j]+s*D[j+2],y=D[j+1],z=-s*D[j]+c*D[j+2],W=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
      const nx=c*D[j+9]+s*D[j+11],ny=D[j+10],nz=-s*D[j+9]+c*D[j+11];if(nx*(eye[0]-x)+ny*(eye[1]-y)+nz*(eye[2]-z)<=0)continue;
      const px=((vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/W*.5+.5)*w-mx,py=(.5-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/W*.5)*h-my;
      const e=Math.hypot(px,py*2);if(e<34&&e+W*14<bd){bd=e+W*14;best=D[j+12]}}
    return best;
  }
  const show=i=>{if(i===mark)return;mark=i;if(i<0)return intro();const L=WORDS[i][1];say(WORDS[i][0],L.slice(0,9).join(', ')+(L.length>9?` and ${L.length-9} more`:''))};

  const pts=new Map();let pinch=0;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);drag={m:0};vy=0};
  cv.onpointermove=e=>{
    const o=pts.get(e.pointerId);
    if(!o){if(e.pointerType==='mouse')cur=[e.clientX,e.clientY];return}
    const dx=e.clientX-o[0],dy=e.clientY-o[1];pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom=clamp(zoom*d/pinch,.8,7);pinch=d;drag.m=99;return}
    drag.m+=Math.abs(dx)+Math.abs(dy);const k=.0075/Math.max(1,zoom*.7);yaw+=dx*k;vy=dx*k*60;pitch=clamp(pitch+dy*k*.7,-.02,1.1);
    if(drag.m>6){cur=null;show(-1)}
  };
  cv.onpointerup=cv.onpointercancel=e=>{pts.delete(e.pointerId);pinch=0;if(drag&&drag.m<=6&&e.type==='pointerup'){cur=null;show(pick(e.clientX,e.clientY));idle=-6}else idle=-1.5;if(!pts.size)drag=null};
  cv.onpointerleave=()=>{if(cur){cur=null;show(-1)}};
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.8,7);idle=-3},{passive:false});
  cv.onkeydown=e=>{const k=e.key;if(k==='ArrowLeft')yaw-=.12;else if(k==='ArrowRight')yaw+=.12;else if(k==='ArrowUp')pitch=clamp(pitch+.06,-.02,1.1);else if(k==='ArrowDown')pitch=clamp(pitch-.06,-.02,1.1);else if(k==='+'||k==='=')zoom=clamp(zoom*1.15,.8,7);else if(k==='-')zoom=clamp(zoom/1.15,.8,7);else return;e.preventDefault();idle=-3};

  const nav=$('nav'),setPaint=p=>{paint=p;const s=document.documentElement.style;s.setProperty('--a',p.a);s.setProperty('--b',p.b);s.setProperty('--ink',p.ink);[...nav.querySelectorAll('[data-p]')].forEach(b=>b.setAttribute('aria-pressed',PAINTS[b.dataset.p]===p))};
  nav.innerHTML=PAINTS.map((p,i)=>`<button data-p="${i}" aria-pressed="${!i}">${p.n}</button>`).join('')+'<button id="go">Scatter</button>';
  nav.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.p)setPaint(PAINTS[b.dataset.p]);else{goal=goal?0:1;b.textContent=goal?'Scatter':'Rebuild';if(calm)t=goal}};

  let q=+new URLSearchParams(location.search).get('yaw');const still=location.search.includes('yaw');
  if(still){const s=new URLSearchParams(location.search);yaw=q;pitch=+(s.get('pitch')||.13);zoom=+(s.get('zoom')||1);t=+(s.get('t')||1);goal=t;setPaint(PAINTS[+(s.get('p')||0)]);P={c:lin(paint.c),g:lin(paint.a),h:lin(paint.hi)}}

  function frame(now){
    const dt=Math.min(.05,(now-last)/1000||0);last=now;
    const dpr=Math.min(devicePixelRatio||1,2),w=Math.round(cv.clientWidth*dpr),h=Math.round(cv.clientHeight*dpr);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    if(!still){
      idle+=dt;t=clamp(t+(goal?dt/2.6:-dt/2));
      if(!drag){yaw+=vy*dt;vy*=Math.exp(-dt*3);const hold=cur&&mark>=0;if(!calm&&!hold)yaw+=.30*dt*clamp(idle)}
    }
    camera();if(cur&&t===1&&!drag)show(pick(...cur));
    const k=1-Math.exp(-dt*7);P={c:mix(P.c,lin(paint.c),k),g:mix(P.g,lin(paint.a),k),h:lin(paint.hi)};
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
    if(t>.93){gl.colorMask(false,false,false,false);gl.disable(gl.BLEND);gl.useProgram(B.p);gl.uniformMatrix4fv(B.u('vp'),false,vp);gl.uniform1f(B.u('rot'),yaw);gl.bindVertexArray(vb);gl.drawArrays(gl.TRIANGLES,0,G.solid.length/3);gl.colorMask(true,true,true,true)}
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(A.p);gl.uniformMatrix4fv(A.u('vp'),false,vp);gl.uniform3fv(A.u('eye'),eye);gl.uniform3fv(A.u('paint'),P.c);gl.uniform3fv(A.u('ground'),P.g);gl.uniform3fv(A.u('hi'),P.h);
    gl.uniform1f(A.u('t'),t);gl.uniform1f(A.u('rot'),yaw);gl.uniform1f(A.u('mark'),mark);gl.uniform1f(A.u('flake'),paint.n==='Silver'?1:.4);
    gl.bindVertexArray(va);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,N);
    window.TRUCK={words:N,t};
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
main();
}
