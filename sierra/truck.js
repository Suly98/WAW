/* The truck as surfaces to write on. Metres: x forward, y up, z to the side.
   A panel is a surface P(a,b) plus a flat drawing that says which material each spot is.
   Nothing here is ever drawn: typeset() fills every painted spot with words, and only words reach the screen. */
const M={none:0,gap:1,body:2,glass:3,chrome:4,black:5,tyre:6,rim:7,lamp:8,red:9,badge:10,dark:11,amber:12,shade:13,trim:14,sign:15};
//           none gap body glass chrome black tyre rim lamp red badge dark amber shade trim : largest letter height
const MAXH=[0,0,.052,.05,.026,.034,.03,.022,.017,.02,.015,.04,.014,.075,.03,.06];
const SIZES=[.075,.052,.038,.027,.019,.0135,.0098];

const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const curve=pts=>x=>{let i=0;if(x<=pts[0][0])return pts[0][1];while(i<pts.length-2&&x>pts[i+1][0])i++;const[p,q]=[pts[i],pts[i+1]];return lerp(p[1],q[1],sst(0,1,(x-p[0])/(q[0]-p[0])))};

/* ---- body shape ---- */
const AX=1.607,AY=.405;                                   // axles: 3.21 m wheelbase
const arch=(x,y)=>{const u=Math.abs(Math.abs(x)-AX)/.5,v=Math.max(0,y-AY+.05)/.56;return Math.pow(u**3+v**3,1/3)};
const sideLow=curve([[.42,.93],[.56,.985],[.8,.99],[.98,1.012],[1.06,1.016],[1.14,.998],[1.3,.982],[1.37,.95],[1.45,.94]]);
const sideTop=curve([[1.36,.945],[1.40,.905],[1.62,.825],[1.83,.735],[1.90,.65]]);
const belt=curve([[-2.8,1.42],[-.66,1.41],[-.6,1.365],[1.1,1.355],[1.9,1.31],[2.3,1.268],[2.5,1.21]]);
function half(x,y){
  let w=y>1.36&&x>-.655&&x<1.2?sideTop(y):sideLow(y);
  if(x>1.9)w-=.085*Math.pow((x-1.9)/.56,2.4);
  if(x<-2.45)w-=.03*((-2.45-x)/.3)**2;
  return w+.028*(1-sst(1,1.28,arch(x,y)))*(y<1.2?1:0);
}
function frontX(z,y){
  const s=Math.abs(z);let x=2.545-.06*(s/.9)**2-.09*clamp((s-.78)/.19)**2;
  if(y>1)x-=.055*((y-1)/.25)**2;
  x+=.045*(1-sst(.76,.82,y));if(y<.54)x-=.09*((.54-y)/.14)**2;
  return x;
}
function rearX(z,y){return -2.745-.045*(1-sst(.74,.79,y))+.05*clamp((Math.abs(z)-.85)/.15)**2-(y>1.36?.018*sst(1.36,1.4,y):0)}

/* ---- tiny drawing kit ---- */
function sheet(a0,a1,b0,b1,res,draw){
  const W=Math.ceil((a1-a0)*res),H=Math.ceil((b1-b0)*res),map=new Uint8Array(W*H);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext('2d',{willReadFrequently:true});g.lineJoin='round';g.lineCap='round';
  const put=(m,fn)=>{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.setTransform(res,0,0,-res,-a0*res,b1*res);g.beginPath();fn(g);
    const d=g.getImageData(0,0,W,H).data;for(let i=0;i<map.length;i++)if(d[i*4+3]>127)map[i]=m};
  const trace=p=>{p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q))};
  // polygon with rounded corners
  const soft=(p,r)=>{const n=p.length,mid=[(p[n-1][0]+p[0][0])/2,(p[n-1][1]+p[0][1])/2];g.moveTo(...mid);p.forEach((q,i)=>g.arcTo(...q,...((k=>[(q[0]+k[0])/2,(q[1]+k[1])/2])(p[(i+1)%n])),r));g.closePath()};
  draw({
    poly:(m,p,r=0)=>put(m,()=>{r?soft(p,r):trace(p);g.fill()}),
    line:(m,p,w=.012,r=.05)=>put(m,()=>{g.lineWidth=w;g.moveTo(...p[0]);for(let i=1;i<p.length-1;i++)g.arcTo(...p[i],...p[i+1],r);g.lineTo(...p.at(-1));g.stroke()}),
    ring:(m,p,w=.012,r=.05)=>put(m,()=>{g.lineWidth=w;soft(p,r);g.stroke()}),
    rect:(m,x,y,w,h,r=0)=>put(m,()=>{g.roundRect(x,y,w,h,r);g.fill()}),
    box:(m,x,y,w,h,r=0,t=.012)=>put(m,()=>{g.lineWidth=t;g.roundRect(x,y,w,h,r);g.stroke()}),
    disc:(m,x,y,r)=>put(m,()=>{g.arc(x,y,r,0,7);g.fill()}),
    hoop:(m,x,y,r,t)=>put(m,()=>{g.lineWidth=t;g.arc(x,y,r,0,7);g.stroke()}),
    where:(m,f,only)=>{for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i;if((only===undefined||map[k]===only)&&f(a0+(i+.5)/res,b1-(j+.5)/res))map[k]=m}},
    halo:(s,x,y,h,w)=>letters(M.gap,s,x,y,h,w,.018),
    text:(m,s,x,y,h,w)=>letters(m,s,x,y,h,w),
  });
  function letters(m,s,x,y,h,w,edge){put(m,()=>{g.save();g.translate(x,y);g.scale(1,-1);g.font='900 1px "S31",Arial Black,sans-serif';g.textBaseline='alphabetic';const t=g.measureText(s),k=t.actualBoundingBoxAscent;g.scale(w/t.width,h/k);g.fillText(s,-t.width/2,k/2);if(edge){g.lineWidth=edge/(h/k);g.strokeText(s,-t.width/2,k/2)}g.restore()})}
  return{a0,b1,W,H,res,map};
}

function buildPanels(){
const P=[];
const add=(o)=>P.push(o);
const both=f=>{f(1);f(-1)};

/* ---- sides ---- */
both(s=>{
  const sh=sheet(-2.72,2.47,.40,1.94,220,d=>{
    d.poly(M.body,[[2.47,.50],[2.47,1.215],[2.3,1.266],[1.9,1.31],[1.5,1.335],[1.12,1.355],[.44,1.80],[.30,1.862],[.1,1.885],[-.36,1.88],[-.50,1.862],[-.565,1.80],[-.64,1.37],[-.645,.47]]);
    d.poly(M.body,[[-.668,.47],[-.668,1.405],[-2.72,1.42],[-2.72,.52]]);
    d.poly(M.black,[[1.1,.44],[1.1,.505],[-1.1,.505],[-1.1,.44]]);
    // glasshouse
    d.poly(M.black,[[1.06,1.362],[.40,1.80],[.22,1.832],[-.21,1.83],[-.245,1.362]],.05);
    d.poly(M.glass,[[.80,1.392],[.80,1.505],[.385,1.772],[.22,1.80],[-.165,1.80],[-.195,1.392]],.045);
    d.poly(M.black,[[.80,1.385],[.98,1.385],[.80,1.505]]);
    d.line(M.chrome,[[1.04,1.366],[-.24,1.366]],.018);
    // door cut, fender and bonnet cuts
    d.line(M.gap,[[1.075,1.36],[1.03,1.2],[1.03,.72],[.93,.515]],.016);
    d.line(M.gap,[[-.235,1.83],[-.265,1.36],[-.275,.6],[-.31,.515]],.016,.1);
    d.line(M.gap,[[1.03,.545],[-.31,.545]],.012);
    d.line(M.gap,[[2.44,1.165],[2.1,1.23],[1.6,1.275],[1.09,1.30]],.012,.6);
    // crease lines read as thin breaks in the text
    d.line(M.gap,[[.98,1.105],[-.24,1.105]],.007);d.line(M.gap,[[-.70,1.11],[-2.44,1.11]],.007);
    d.line(M.gap,[[1.0,.665],[-.27,.665]],.007);d.line(M.gap,[[-.70,.665],[-1.08,.665]],.007);
    // handle
    d.rect(M.gap,-.225,1.155,.25,.078,.03);d.rect(M.chrome,-.21,1.170,.22,.046,.018);
    if(s>0)0;else{d.box(M.gap,-1.02,1.14,.19,.19,.03,.013)}
    // lamps wrapping round the corners
    d.poly(M.dark,[[2.47,1.20],[2.30,1.20],[2.33,.86],[2.47,.84]],.02);
    d.line(M.lamp,[[2.47,1.18],[2.335,1.175],[2.36,.875],[2.47,.86]],.034,.03);
    d.rect(M.amber,2.41,.94,.06,.12,.01);
    d.line(M.gap,[[2.47,.80],[2.12,.78]],.012);
    d.poly(M.red,[[-2.72,1.375],[-2.60,1.375],[-2.575,1.34],[-2.60,.95],[-2.72,.93]],.02);
    d.line(M.gap,[[-2.72,1.25],[-2.61,1.25]],.01);d.line(M.gap,[[-2.72,1.09],[-2.60,1.09]],.01);
    d.line(M.gap,[[-2.72,.80],[-2.40,.77],[-2.2,.77]],.012);
    d.poly(M.chrome,[[-2.72,.785],[-2.46,.76],[-2.50,.53],[-2.72,.53]],.02);
    // wheel openings
    d.where(M.gap,(x,y)=>arch(x,y)<1.085&&y>.47,M.body);
    d.where(M.body,(x,y)=>{const a=arch(x,y);return a<1.07&&a>1&&y>.47});
    d.where(M.none,(x,y)=>arch(x,y)<1);
  });
  add({sh,P:(x,y)=>[x,y,s*half(x,y)],n:[0,0,s],up:[0,1,0],
    signs:[{t:'SIERRA',a:.52,b:.60,w:.40,h:.06,m:M.sign}]});
});

/* ---- wheel wells ---- */
both(s=>both(e=>add({sh:sheet(e*AX-.52,e*AX+.52,.42,1,150,d=>d.where(M.dark,(x,y)=>arch(x,y)<1.05&&Math.hypot(x-e*AX,y-AY)>.418)),P:(x,y)=>[x,y,s*.87],n:[0,0,s],up:[0,1,0]})));

/* ---- nose ---- */
add({sh:sheet(-.97,.97,.40,1.262,320,d=>{
  const m=(f)=>{f(1);f(-1)};
  d.poly(M.body,[[-.965,.50],[-.965,1.17],[-.6,1.215],[-.3,1.25],[.3,1.25],[.6,1.215],[.965,1.17],[.965,.50],[.8,.43],[-.8,.43]]);
  // grille: bright frame, dark core, bars
  d.poly(M.chrome,[[-.665,1.185],[.665,1.185],[.655,.80],[.55,.665],[-.55,.665],[-.655,.80]],.05);
  d.poly(M.dark,[[-.61,1.145],[.61,1.145],[.60,.82],[.52,.71],[-.52,.71],[-.60,.82]],.035);
  for(const y of[1.085,1.0,.915,.83,.76])d.poly(M.trim,[[-.585,y+.013],[.585,y+.013],[.575,y-.013],[-.575,y-.013]]);
  d.rect(M.dark,-.315,.875,.63,.175,.02);d.halo('GMC',0,.962,.128,.55);
  d.text(M.badge,'GMC',0,.962,.128,.55);
  d.line(M.gap,[[-.965,1.185],[-.6,1.205],[.6,1.205],[.965,1.185]],.011,.3);
  m(s=>{
    d.poly(M.gap,[[s*.672,1.19],[s*.99,1.18],[s*.99,.80],[s*.70,.79]],.02);
    d.poly(M.dark,[[s*.69,1.175],[s*.99,1.168],[s*.99,.83],[s*.71,.82]],.02);
    d.line(M.lamp,[[s*.71,1.150],[s*.945,1.145],[s*.945,.855],[s*.735,.85]],.036,.03);
    d.rect(M.chrome,s*.80-.095,1.045,.19,.062,.012);d.rect(M.lamp,s*.80-.083,1.053,.07,.046,.01);d.rect(M.lamp,s*.80+.013,1.053,.07,.046,.01);
    d.rect(M.trim,s*.80-.095,.925,.19,.06,.01);
    d.poly(M.black,[[s*.64,.735],[s*.93,.735],[s*.93,.60],[s*.70,.565]],.03);
    d.rect(M.lamp,s*.80-.055,.635,.11,.05,.015);
  });
  d.line(M.gap,[[-.97,.775],[-.66,.77],[-.55,.645],[.55,.645],[.66,.77],[.97,.775]],.012,.05);
  d.poly(M.dark,[[-.55,.60],[.55,.60],[.60,.50],[-.60,.50]],.02);
  for(const y of[.572,.535])d.line(M.trim,[[-.53,y],[.53,y]],.012);
  d.poly(M.trim,[[-.72,.49],[.72,.49],[.62,.42],[-.62,.42]],.02);
 }),P:(a,y)=>[frontX(a,y),y+.035*sst(.8,1.15,y),-a],n:[1,0,0],up:[0,1,0],dip:{[M.dark]:.035,[M.trim]:.018,[M.lamp]:.012}});

/* ---- bonnet: a across, b from windscreen to nose ---- */
const HL=1.42;
add({sh:sheet(-.95,.95,0,HL,200,d=>{
  d.poly(M.body,[[-.94,.02],[.94,.02],[.90,HL],[-.90,HL]]);
  d.poly(M.black,[[-.88,0],[.88,0],[.86,.075],[-.86,.075]]);
  for(const s of[1,-1]){d.line(M.gap,[[s*.875,.08],[s*.855,.8],[s*.80,HL]],.013,.5);d.line(M.gap,[[s*.52,.1],[s*.50,.8],[s*.44,HL-.05]],.008,.5)}
 }),P:(z,b)=>{const s=Math.abs(z)/.94,t=b/HL,x=lerp(1.13+.13*(1-s*s),frontX(z,1.2)-.012,t),e=belt(Math.max(1.0,x));
   return[x,e+.045*(1-s**3)+.024*(1-sst(.46,.56,Math.abs(z)))*sst(0,.2,t)-.045*sst(.9,1,t)**2,z]},n:[0,1,0],up:[-1,0,0]});

/* ---- windscreen ---- */
const WL=.90;
add({sh:sheet(-.92,.92,0,WL,200,d=>{
  d.poly(M.black,[[-.91,0],[.91,0],[.80,WL],[-.80,WL]]);
  d.poly(M.glass,[[-.85,.055],[.85,.055],[.745,WL-.05],[-.745,WL-.05]],.05);
  d.rect(M.black,-.10,WL-.17,.20,.14,.02);
  d.line(M.black,[[.1,.05],[.62,.13]],.02);d.line(M.black,[[-.55,.05],[0,.12]],.02);
 }),P:(a,b)=>{const t=b/WL,h=lerp(.915,.80,t),s=clamp(a/h,-1,1),w=lerp(.915,.72,t);
   return[lerp(1.12,.40,t)+.13*(1-s*s)*lerp(1,.6,t),lerp(1.35,1.845,t)+.045*(1-s*s)*t+.03*Math.sin(t*3.14),s*w]},n:[1,1,0],up:[0,1,0]});

/* ---- roof ---- */
add({sh:sheet(-.74,.74,-.56,.50,200,d=>{d.rect(M.body,-.725,-.54,1.45,1.02,.08);for(const s of[1,-1])d.line(M.gap,[[s*.60,-.5],[s*.60,.40]],.012);d.rect(M.black,-.035,-.42,.07,.13,.03)}),
 P:(z,x)=>{const s=z/.725;return[x,1.868+.052*(1-s*s)-.05*sst(.2,.5,x)-.03*sst(-.40,-.56,x)*0-.035*(1-sst(-.56,-.38,x)),z]},n:[0,1,0],up:[-1,0,0]});

/* ---- back of the cab ---- */
add({sh:sheet(-.96,.96,.95,1.86,200,d=>{
  d.where(M.body,(z,y)=>Math.abs(z)<half(-.6,y)-.012);
  d.poly(M.black,[[-.71,1.40],[.71,1.40],[.62,1.765],[-.62,1.765]],.06);d.poly(M.glass,[[-.67,1.43],[.67,1.43],[.59,1.74],[-.59,1.74]],.05);
  for(const s of[.24,-.24])d.line(M.black,[[s,1.42],[s,1.75]],.025);
  d.rect(M.gap,-.22,1.785,.44,.05,.015);d.rect(M.red,-.11,1.793,.22,.034,.01);d.rect(M.lamp,-.21,1.793,.085,.034,.01);d.rect(M.lamp,.125,1.793,.085,.034,.01);
 }),P:(z,y)=>[-.65+Math.max(0,y-1.36)*.17-.02*(1-(z/.95)**2),y,z],n:[-1,0,0],up:[0,1,0]});

/* ---- bed ---- */
const plain=(m,...r)=>sheet(...r,140,d=>d.where(m,()=>true));
add({sh:sheet(-.80,.80,-2.69,-.69,160,d=>{d.where(M.black,()=>true);for(let z=-.7;z<.75;z+=.14)d.line(M.gap,[[z,-2.69],[z,-.69]],.012);for(const s of[1,-1])for(const e of[0])d.rect(M.trim,s*.68-.12,-1.95,.24,.70,.05)}),
  P:(z,x)=>[x,.93+(Math.abs(z)>.56&&x>-1.95&&x<-1.25?.17:0),z],n:[0,1,0],up:[1,0,0]});
both(s=>add({sh:plain(M.black,-2.69,-.69,.93,1.405),P:(x,y)=>[x,y,s*.82],n:[0,0,-s],up:[0,1,0]}));
add({sh:plain(M.black,-.82,.82,.93,1.405),P:(z,y)=>[-.70,y,z],n:[-1,0,0],up:[0,1,0]});
add({sh:plain(M.black,-.82,.82,.93,1.40),P:(z,y)=>[-2.685,y,z],n:[1,0,0],up:[0,1,0]});
both(s=>add({sh:plain(M.black,-2.72,-.67,.82,.945),P:(x,z)=>[x,1.418,s*z],n:[0,1,0],up:[0,0,-s]}));
add({sh:plain(M.body,-.82,.82,-2.755,-2.685),P:(z,x)=>[x,1.415,z],n:[0,1,0],up:[1,0,0]});

/* ---- tail ---- */
add({sh:sheet(-1,1,.44,1.42,320,d=>{
  d.poly(M.body,[[-.97,.80],[-.945,1.415],[.945,1.415],[.97,.80]]);
  d.poly(M.gap,[[-.815,1.42],[.815,1.42],[.815,.795],[-.815,.795]]);
  d.poly(M.body,[[-.80,1.412],[.80,1.412],[.80,.81],[-.80,.81]],.02);
  d.line(M.gap,[[-.80,1.345],[.80,1.345]],.009);d.box(M.gap,-.74,.90,1.48,.40,.05,.009);
  d.halo('GMC',0,1.165,.135,.60);d.text(M.badge,'GMC',0,1.165,.135,.60);
  d.rect(M.gap,-.14,1.262,.28,.066,.02);d.rect(M.black,-.128,1.273,.256,.044,.014);
  for(const s of[1,-1]){
    d.poly(M.gap,[[s*.815,1.395],[s*1,1.395],[s*1,.905],[s*.815,.905]],.02);
    d.poly(M.red,[[s*.832,1.38],[s*1,1.38],[s*1,.92],[s*.832,.92]],.02);
    d.rect(M.gap,s*.905-.055,1.045,.11,.20,.02);d.rect(M.lamp,s*.905-.043,1.057,.086,.176,.015);
  }
  d.poly(M.chrome,[[-.985,.785],[.985,.785],[.985,.56],[.9,.52],[-.9,.52],[-.985,.56]],.03);
  d.rect(M.dark,-.21,.60,.42,.155,.02);d.rect(M.lamp,-.15,.62,.30,.10,.008);
  for(const s of[1,-1]){d.rect(M.black,s*.86-.10,.535,.20,.11,.03);d.rect(M.red,s*.62-.05,.55,.10,.03,.008)}
  d.rect(M.black,-.75,.765,1.5,.022,.008);d.rect(M.black,-.6,.45,1.2,.06,.02);
 }),P:(z,y)=>[rearX(z,y),y,z],n:[-1,0,0],up:[0,1,0],signs:[{t:'SIERRA',a:.50,b:.955,w:.36,h:.05,m:M.sign}]});
add({sh:plain(M.chrome,-.97,.97,-2.80,-2.74),P:(z,x)=>[x,.788,z],n:[0,1,0],up:[1,0,0]});

/* ---- mirrors ---- */
both(s=>{
  const cx=.86,cy=1.475,cz=1.10,R=.40;
  add({sh:sheet(-R,R,-.13,.13,300,d=>{d.where(M.black,()=>true);d.rect(M.body,-R,-.02,2*R,.15,.0);d.where(M.gap,(a,b)=>Math.abs(b+.02)<.006);
      d.rect(M.gap,-.105,-.125,.21,.25,.03);d.rect(M.glass,-.09,-.112,.18,.224,.025)}),
    P:(a,b)=>{const t=a/R*Math.PI,q=v=>Math.sign(v)*Math.abs(v)**.8,k=1-.18*(b/.13)**4;return[cx-.075*q(Math.cos(t))*k,cy+b,cz*s+.125*q(Math.sin(t))*k]},n:0,c:[cx,cy,cz*s],up:[0,1,0]});
  add({sh:plain(M.body,-.12,.12,-.07,.07),P:(z,x)=>[cx+x,cy+.128,cz*s+z],n:[0,1,0],up:[-1,0,0]});
  add({sh:plain(M.black,.88,1.02,-.035,.035),P:(z,y)=>[cx-.03,cy-.085+y,s*z],n:[1,0,0],up:[0,1,0]});
  add({sh:plain(M.black,.88,1.02,-.035,.035),P:(z,y)=>[cx-.05,cy-.085+y,s*z],n:[-1,0,0],up:[0,1,0]});
});

/* ---- wheels ---- */
both(s=>both(e=>{
  const X=e*AX,F=.985,R=.262;
  add({wheel:1,sh:sheet(-.27,.27,-.27,.27,420,d=>{
    d.disc(M.dark,0,0,.258);d.hoop(M.rim,0,0,.246,.022);
    for(let i=0;i<6;i++){const t=i*Math.PI/3+.52,c=Math.cos(t),n=Math.sin(t),at=(r,o)=>[c*r-n*o,n*r+c*o];
      d.poly(M.rim,[at(.03,-.036),at(.245,-.060),at(.245,.060),at(.03,.036)]);
      d.poly(M.dark,[at(.115,-.004),at(.225,-.020),at(.225,.020),at(.115,.004)]);
      d.disc(M.dark,...((q=>[Math.cos(q)*.066,Math.sin(q)*.066])(t+.52)),.009)}
    d.disc(M.gap,0,0,.047);d.disc(M.chrome,0,0,.040);
   }),P:(a,b)=>{const r=Math.hypot(a,b);return[X+a,AY+b,s*(F-.012-.05*(1-sst(.05,.24,r)))]},n:[0,0,s],up:[0,1,0],dip:{[M.dark]:.05}});
  const C=Math.PI*.335;
  add({sh:sheet(-C,C,.264,.400,260,d=>{d.where(M.tyre,()=>true);d.line(M.gap,[[-C,.30],[C,.30]],.006);d.line(M.gap,[[-C,.375],[C,.375]],.006)}),
    P:(a,r)=>{const t=a/.335;return[X+Math.sin(t)*r,AY+Math.cos(t)*r,s*(F-.055*((r-.325)/.075)**2)]},n:[0,0,s],radial:1});
  const T=Math.PI*.402;
  add({sh:sheet(-T,T,.72,.95,160,d=>{d.where(M.tyre,()=>true);for(const z of[.775,.835,.895])d.line(M.gap,[[-T,z],[T,z]],.010)}),
    P:(a,z)=>{const t=a/.402;return[X+Math.sin(t)*.403,AY+Math.cos(t)*.403,s*z]},n:0,c:[X,AY,s*.83],axis:1,radial:1});
}));

/* ---- shadow, also words ---- */
add({floor:1,sh:sheet(-3.3,3.3,-1.75,1.75,60,d=>d.where(M.shade,(x,z)=>(Math.abs(x)/3.2)**3.2+(Math.abs(z)/1.6)**3.2<1)),P:(x,z)=>[x,.0,z],n:[0,1,0],up:[0,0,-1]});
return P;
}

/* ---- typesetting: every row is justified inside its shape, biggest letters first, then smaller ones in what is left ---- */
function typeset(panels,aspect,pool,upper,seed=7){
  let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const low=[],out=[],tris=[];                        // out: pos3 right3 up3 normal3 word mat rnd rnd
  const V=(a,b,k)=>a.map((v,i)=>v+b[i]*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),unit=a=>{const l=len(a)||1;return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // two layers: small tight words underneath give the colour its body, larger ones on top carry the reading
  for(const p of panels){
    const{a0,b1,W,H,res,map}=p.sh,e=.006,aEnd=a0+W/res,b0=b1-H/res;
    const frame=(a,b)=>{
      const a1=clamp(a-e,a0,aEnd),a2=clamp(a+e,a0,aEnd),y1=clamp(b-e,b0,b1),y2=clamp(b+e,b0,b1);
      const o=p.P(a,b),A=V(p.P(a2,b),p.P(a1,b),-1).map(v=>v/(a2-a1)),B=V(p.P(a,y2),p.P(a,y1),-1).map(v=>v/(y2-y1));
      let n=unit(cross(A,B)),ref=p.n||V(o,p.axis?[p.c[0],p.c[1],o[2]]:p.c,-1);if(dot(n,ref)<0)n=n.map(v=>-v);
      return{o,A,B,n};
    };
    const place=(a,b,w,h,word,m,under=0)=>{
      const f=frame(a,b),want=p.radial?f.B:p.up;let u=unit(f.B);
      if(p.axis)u=[0,0,1];else if(dot(u,want)<0)u=u.map(v=>-v);
      const r=unit(cross(u,f.n)),hw=w/2*clamp(len(f.A),.3,2.2),hh=h/2*clamp(len(f.B),.3,2.2),o=V(f.o,f.n,-(p.dip?.[m]||0)-under*.005+.002);
      u=cross(f.n,r);
      (under?low:out).push(...o,...r.map(v=>v*hw),...u.map(v=>v*hh),...f.n,word,m+32*under,rnd(),rnd());
    };
    for(const deep of p.floor?[0]:[1,0]){
    const free=map.slice();
    if(!deep)for(const g of p.signs||[]){
      const x0=Math.round((g.a-g.w/2-.02-a0)*res),x1=Math.round((g.a+g.w/2+.02-a0)*res),y0=Math.round((b1-g.b-g.h/2-.015)*res),y1=Math.round((b1-g.b+g.h/2+.015)*res);
      for(let y=y0;y<y1;y++)free.fill(M.gap,y*W+x0,y*W+x1);
      place(g.a,g.b,g.w,g.h,upper,g.m);
    }
    for(const S of deep?SIZES.slice(4):SIZES){
      const h=Math.max(2,Math.round(S*res)),pad=Math.max(1,Math.round(h*.10)),row=h+pad;
      if(h<3&&S<.03)continue;
      const off=Math.floor(((H%row)/2));
      for(let y=off;y+h<=H;y+=S>.03?row:Math.max(1,Math.round(row/4))){
        let x=0;
        while(x<W){
          const m=free[y*W+x];
          if(m<2||MAXH[m]<S-1e-6){x++;continue}
          const ok=q=>{for(let j=0;j<h;j++)if(free[(y+j)*W+q]!==m)return false;return true};
          let q=x;while(q<W&&ok(q))q++;
          const run=q-x;if(run<h*1.15){x=Math.max(q,x+1);continue}
          // choose words for this run, then stretch them slightly so both edges land exactly
          const line=[];let tot=0;
          for(let g=0;g<400;g++){let w=pool[Math.floor(rnd()*pool.length)];const need=aspect[w]*h+(line.length?pad*1.6:0);
            if(tot+need>run*1.12){let best=-1;for(let k=0;k<12;k++){const c=pool[Math.floor(rnd()*pool.length)],n2=aspect[c]*h+(line.length?pad*1.6:0);if(tot+n2<=run*1.12&&(best<0||n2>aspect[best]*h))best=c}
              if(best<0)break;w=best}
            line.push(w);tot+=aspect[w]*h+(line.length>1?pad*1.6:0);if(tot>run*.93)break}
          if(!line.length||tot<run*.6&&line.length<2&&run<h*2){x=q;continue}
          const k=clamp(run/tot,.75,1.3);let cx=x+(run-tot*k)/2;
          for(const w of line){const ww=aspect[w]*h*k;place(a0+(cx+ww/2)/res,b1-(y+h/2)/res,ww/res,h/res,w,m,deep);cx+=ww+pad*1.6*k}
          for(let j=0;j<Math.min(H-y,h+(S>.03?0:pad));j++)for(let i=x;i<q;i++)if(free[(y+j)*W+i]===m)free[(y+j)*W+i]=M.gap;
          x=q;
        }
      }
    }
    }
    // unseen solid that hides the words on the far side
    if(p.floor)continue;
    const st=Math.max(2,Math.round(.03*res)),I=W/res,J=H/res,nx=Math.ceil(W/st),ny=Math.ceil(H/st),pt=(i,j)=>{const a=clamp(a0+i/nx*I,a0,aEnd),b=clamp(b1-j/ny*J,b0,b1),f=frame(a,b);return V(f.o,f.n,-(p.dip?.055:.014))};
    const at=(i,j)=>map[Math.min(H-1,Math.floor(j/ny*H))*W+Math.min(W-1,Math.floor(i/nx*W))];
    const g=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)g.push(pt(i,j));
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!at(i+.5,j+.5))continue;const q=[g[j*(nx+1)+i],g[j*(nx+1)+i+1],g[(j+1)*(nx+1)+i],g[(j+1)*(nx+1)+i+1]];tris.push(...q[0],...q[1],...q[2],...q[1],...q[3],...q[2])}
  }
  return{words:new Float32Array(low.concat(out)),solid:new Float32Array(tris)};
}
