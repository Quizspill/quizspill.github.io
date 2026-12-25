/* Mockup code for the enemy fleet and its shot-by-shot damage. Not loaded by the game; see README.md, section 4.
   Open fleet-demo.html (served over http from the repo root) to see it run.
   hash, cell, CELLS, mixCells, loft, box and tube are copies of the ones in games/asteroids.html: use the game's own when building.
   FLEET.scout(hits) fighter, FLEET.striker() bomber, FLEET.guard(gone) shield ship, FLEET.mother(false, hits) mothership; each returns a canvas in art pixels.
   hits is a list of [x, y, z, radius] in ship space. canvas.hit(column, depth) finds where a shot flying up that column lands: {o:[x,y,z], x, y}. */
window.FLEET=(function(){var TAU=Math.PI*2,LIGHT=[-.58,-.66,.48];
var CELLS=(function(){var a=new Float32Array(4096);for(var i=0;i<4096;i++)a[i]=hash(i&63,i>>6);return a;})();   /* a table, so painting a scene stays quick on school laptops */
function cell(x,y){return CELLS[(y&63)*64+(x&63)];}
function hash(x,y){var h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);}
function mixCells(x,y){                      /* smooth value noise, 0..1 */
  var xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi;u=u*u*(3-2*u);v=v*v*(3-2*v);
  var a=cell(xi,yi),b=cell(xi+1,yi),c=cell(xi,yi+1),d=cell(xi+1,yi+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function loft(rows){                                                  /* a skin over a row of cross-sections [z, [x,y]...] */
  var F=[],n=rows[0].length-1,mid=[0,0,0],c=0;
  rows.forEach(function(r){for(var k=1;k<=n;k++){mid[0]+=r[k][0];mid[1]+=r[k][1];mid[2]+=r[0];c++;}});
  mid=mid.map(function(v){return v/c;});
  function p(r,k){return [r[k][0],r[k][1],r[0]];}
  function add(f){
    var a=f[0],b=f[1],d=f[2],U=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],V=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],N=[U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]],l=Math.hypot(N[0],N[1],N[2]);
    if(l<1e-9)return;
    if(N[0]*(a[0]-mid[0])+N[1]*(a[1]-mid[1])+N[2]*(a[2]-mid[2])<0)l=-l;
    F.push({p:f,n:[N[0]/l,N[1]/l,N[2]/l]});
  }
  for(var j=0;j+1<rows.length;j++)for(var k=1;k<=n;k++){var m=k%n+1,A=p(rows[j],k),B=p(rows[j],m),C=p(rows[j+1],m),D=p(rows[j+1],k);add([A,B,C]);add([A,C,D]);}
  [rows[0],rows[rows.length-1]].forEach(function(r){for(var k=2;k<n;k++)add([p(r,1),p(r,k),p(r,k+1)]);});
  return F;
}
function box(z0,z1,x,w0,w1,y0,y1,s){return loft([[z0,[x-w0,y0],[x-w0*s,y1],[x+w0*s,y1],[x+w0,y0]],[z1,[x-w1,y0],[x-w1*s,y1],[x+w1*s,y1],[x+w1,y0]]]);}
function tube(x,y,rows){return loft(rows.map(function(r){var o=[r[0]];for(var k=0;k<8;k++)o.push([x+Math.cos((k+0.5)*TAU/8)*r[1]*(r[2]||1),y+Math.sin((k+0.5)*TAU/8)*r[1]]);return o;}));}

var STEEL=["#121620","#222b38","#384450","#56636d","#7a868b","#a6aca4"],RUST=["#17141d","#2f262d","#4c3b3a","#6e564b","#92765c","#b89c78"],RED=["#17111a","#2a151c","#431c22","#5e2828","#7c3a34","#a05a48"],IN=["#12131a","#1c1a22","#2c2228","#43302e"],EMB=["#c8743c","#e0a860"],GLOW=["#3a2029","#5c2f2c"];
function hx(x,rows,m){return of(loft(rows.map(function(r){var z=r[0],a=r[1],t=r[2],b=r[3];return[z,[x-a,0],[x-a*.42,t],[x+a*.42,t],[x+a,0],[x+a*.42,-b],[x-a*.42,-b]];})),m);}
function of(F,m){F.forEach(function(f){f.m=m||STEEL;});return F;}
function two(f){return f(-1).concat(f(1));}
function draw(F,w,h,S,cx,cy,o){o=o||{};var T=o.tilt||.72,ct=Math.cos(T),st=Math.sin(T),cy_=Math.cos(o.yaw||0),sy=Math.sin(o.yaw||0),cr=Math.cos(o.roll||0),sr=Math.sin(o.roll||0),n=w*h,zb=new Float32Array(n).fill(-1e9),lv=new Int8Array(n),col=new Array(n),ramp=new Array(n),pos=new Array(n),id=o.id||1;
  function turn(p){var x=p[0]*cr-p[1]*sr,y=p[0]*sr+p[1]*cr,z=p[2],X=x*cy_+z*sy,Z=-x*sy+z*cy_;return[X,Z*ct-y*st,y*ct+Z*st];}   // x right, y DOWN the screen, z to the viewer
  F.forEach(function(f){var N=turn(f.n),out=N[2]>0,L=N[0]*LIGHT[0]+N[1]*LIGHT[1]+N[2]*.3,red=N[1]*.9-N[2]*.2;
    var P=f.p.map(function(p){var q=turn(p);return[cx+q[0]*S,cy+q[1]*S,q[2]];}),a=P[0],b=P[1],c=P[2],det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-6)return;
    var top=Math.abs(f.n[1])>.6,side=Math.abs(f.n[0])>Math.abs(f.n[2]);
    for(var y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(h-1,Math.max(a[1],b[1],c[1]));y++)for(var x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(w-1,Math.max(a[0],b[0],c[0]));x++){
      var X=x+.5-c[0],Y=y+.5-c[1],p=((b[1]-c[1])*X+(c[0]-b[0])*Y)/det,q=((c[1]-a[1])*X+(a[0]-c[0])*Y)/det,r=1-p-q;if(p<0||q<0||r<0)continue;
      var i=y*w+x,d=p*a[2]+q*b[2]+r*c[2];if(d<=zb[i])continue;
      var O=[0,1,2].map(function(k){return p*f.p[0][k]+q*f.p[1][k]+r*f.p[2][k];}),ox=O[0],oy=O[1],oz=O[2],t=9;
      if(o.hits)for(var hq=0;hq<o.hits.length;hq++){var hk=o.hits[hq],D=Math.hypot(ox-hk[0],(oy-hk[1])*.55,oz-hk[2])-hk[3]*(.62+mixCells(ox*9+hq*3+20,oz*9+oy*5+20)*.76);if(D<t)t=D;}if(t<0)continue;
      if(o.torn){t=o.torn-(mixCells(ox*3.3+oz*1.2+id*7+30,oz*3.4+oy*2.6-ox*.8+30)*.68+mixCells(ox*8+oy*5+60,oz*8-oy*4+60)*.32);if(o.cut)t=Math.min(t,o.cut(ox,oy,oz));if(t<0)continue;}
      zb[i]=d;pos[i]=O;lv[i]=0;ramp[i]=f.m;
      if(!out){var deck=Math.floor(oy*22+40),rib=Math.floor(oz*11+40),hot=hash(deck*3+Math.floor(ox*9+30),rib+id);col[i]=t<.02?IN[3]:hot>.9?EMB[hot>.96?1:0]:IN[(deck&1)+(rib%3===0?1:0)];continue;}
      var g=top?hash(Math.floor(ox*9+50),Math.floor(oz*7+50)+id):side?hash(Math.floor(oy*16+50),Math.floor(oz*7+50)):hash(Math.floor(ox*9+50),Math.floor(oy*12+50));
      var U=(side?oy*16:ox*9)+50,V=(top||side?oz*7:oy*12)+50;g=g*.8+hash(Math.floor(U*2),Math.floor(V*2)+id)*.2;
      if(S>40&&(U-Math.floor(U)<.13||V-Math.floor(V)<.1))g-=.22;
      if(f.trench&&Math.abs(oy)<.03){col[i]=Math.abs(oy)<.014&&hash(Math.floor(oz*46+90),id)>.8?EMB[hash(Math.floor(oz*46+90),9)>.6?1:0]:STEEL[hash(Math.floor(oz*30+50),7)>.5?1:0];continue;}
      var v=.75+L*5.2+(o.small?0:g>.75?.6:g<.02?-1:g<.24?-.6:0)-(t<.05?1.5:t<.09?.7:0);
      if(v<1.2&&red>.45){col[i]=GLOW[v>.2?1:0];}else{v=v<0?0:v>5?5:v|0;lv[i]=v+1;}
    }});
  if(o.hits&&o.hits.length){var seen=new Int32Array(n),best=0,most=0,tag=0;for(var q0=0;q0<n;q0++)if(col[q0]!==undefined||lv[q0])if(!seen[q0]){var st_=[q0],cnt=0;seen[q0]=++tag;while(st_.length){var c0=st_.pop();cnt++;[c0-1,c0+1,c0-w,c0+w].forEach(function(m){if(m>=0&&m<n&&!seen[m]&&(col[m]!==undefined||lv[m])){seen[m]=tag;st_.push(m);}});}if(cnt>most){most=cnt;best=tag;}}
    for(q0=0;q0<n;q0++)if(seen[q0]&&seen[q0]!==best){col[q0]=undefined;lv[q0]=0;zb[q0]=-1e9;pos[q0]=undefined;}}
  var reach=Math.max(2,Math.round(S*.16)),gap=.09;
  for(var y=1;y<h-1;y++)for(var x=1;x<w-1;x++){var i=y*w+x,v=lv[i]-1;if(v<0)continue;var z=zb[i],dark=0;
    for(var k=1;k<=reach&&x-k>=0&&y-k>=0;k++)if(zb[i-k*w-k]-z>k*.75/S+.03){dark=k<reach*.6?2:1;break;}
    if(!dark&&(z-zb[i-w]>gap||z-zb[i-1]>gap))v++;else if(z-zb[i+w]>gap||z-zb[i+1]>gap)v--;
    v-=dark;col[i]=ramp[i][v<0?0:v>5?5:v];}
  var cv=document.createElement("canvas");cv.width=w;cv.height=h;var g=cv.getContext("2d");
  for(i=0;i<n;i++)if(col[i]){g.fillStyle=col[i];g.fillRect(i%w,i/w|0,1,1);}
    else{x=i%w;y=i/w|0;if((x&&col[i-1])||(x<w-1&&col[i+1])||(y&&col[i-w])||(y<h-1&&col[i+w])){g.fillStyle="#0c0d14";g.fillRect(x,y,1,1);}}
  cv.at=function(p){var q=turn(p);return[Math.round(cx+q[0]*S),Math.round(cy+q[1]*S)];};
  cv.dot=function(p,ww,hh,c){var q=turn(p),X=Math.round(cx+q[0]*S),Y=Math.round(cy+q[1]*S),i=Y*w+X;if((o.torn||o.hits)&&!col[i])return;g.fillStyle=c;g.fillRect(X-(ww>>1),Y-(hh>>1),ww,hh);};
  cv.hit=function(x,deep){for(var y=h-1;y>=0;y--)if(pos[y*w+x]){var Y=y;for(var k=0;k<(deep||0)&&y-k>0&&pos[(y-k)*w+x];k++)Y=y-k;var q=pos[Y*w+x];return{o:q,x:x,y:y};}return null;};
  cv.near=function(x,y){for(var a=-2;a<3;a++)for(var b=-2;b<3;b++)if(pos[(y+a)*w+x+b])return true;return false;};
  cv.lit=function(p,a,b,k){var q=cv.at(p);if(col[q[1]*w+q[0]])cv.dot(p,a,b,k);};
  return cv;}
var HOT=["#74191f","#b92a26","#ea5038","#ff9c78","#fff0e2"];
function gem(c,p,r){c.dot(p,r+2,r,HOT[1]);c.dot(p,r,r+2,HOT[1]);c.dot(p,r,r,HOT[2]);if(r>2)c.dot(p,r-2,r-2,HOT[4]);}
var PAN=["#1b2331","#212b3a","#2a3646","#364353","#44525f","#56636d"],RIM=["#4a5762","#56636d","#6a767e","#7a868b","#929b98","#a6aca4"];
function ball(x,y,z,r,m){var R=[];for(var k=0;k<=6;k++){var a=-Math.PI/2+k/6*Math.PI;R.push([z+Math.sin(a)*r,Math.max(.02,Math.cos(a)*r)]);}return of(tube(x,y,R),m);}
function side(F){F.forEach(function(f){f.p=f.p.map(function(p){return[p[2],p[1],p[0]];});f.n=[f.n[2],f.n[1],f.n[0]];});return F;}   // a shape lofted along x instead of z
function toe(F,s,x,a,lean){var c=Math.cos(a*s),n=Math.sin(a*s);function t(p,o){var X=p[0]-(o?x*s:0)+(o?p[1]*lean*s:0);return[X*c+p[2]*n+(o?x*s:0),p[1],-X*n+p[2]*c];}F.forEach(function(f){f.p=f.p.map(function(p){return t(p,1);});f.n=t(f.n,0);});return F;}
function panel(s,x,h,d,cut){                                       // a six-sided wing panel: steel rim, dark cells, ribs
  function hex(k){return[[0,h*k],[d*k,h*.5*k],[d*k,-h*.5*k],[0,-h*k],[-d*k,-h*.5*k],[-d*k,h*.5*k]];}
  var rim=of(side(loft([[s*x-.035].concat(hex(1)),[s*x+.035].concat(hex(1))])),RIM),cell=of(side(loft([[s*x-.055].concat(hex(.84)),[s*x+.055].concat(hex(.84))])),PAN),
    rib=of(side(loft([[s*x-.075,[-d*.84,-.05],[-d*.84,.05],[d*.84,.05],[d*.84,-.05]],[s*x+.075,[-d*.84,-.05],[-d*.84,.05],[d*.84,.05],[d*.84,-.05]]])),RIM),
    rib2=of(side(loft([[s*x-.07,[-.04,-h*.84],[-.04,h*.84],[.04,h*.84],[.04,-h*.84]],[s*x+.07,[-.04,-h*.84],[-.04,h*.84],[.04,h*.84],[.04,-h*.84]]])),RIM);
  return rim.concat(cell,rib,rib2);}
function face(c,p,big){                                             // the round window, spokes and all
  var g=c.getContext("2d"),q=c.at(p),r=big?["..kkk..",".ksksk.","kssosks","kkoOokk","kssosks",".ksksk.","..kkk.."]:[".kkk.","kskSk","kkOkk","kSksk",".kkk."],C={k:"#0c0d14",s:"#2a3543",S:"#3d4a58",o:"#b92a26",O:"#ff9c78"};
  r.forEach(function(l,y){for(var x=0;x<l.length;x++)if(C[l[x]]){g.fillStyle=C[l[x]];g.fillRect(q[0]+x-(l.length>>1),q[1]+y-(r.length>>1),1,1);}});}
function burn(c,hits,big){var g=c.getContext("2d");hits.forEach(function(q,n){if(n%4!==3&&q[3]<big)return;if(n<hits.length-24)return;var p=c.at(q),s=q[3]>=big?4:3;if(!c.near(p[0],p[1]))return;for(var y=0;y<s*2.4;y++)for(var x=-s;x<=s;x++){var k=1-y/(s*2.4),d=Math.abs(x+Math.sin(y*.8+p[0]+n+(c.tick||0))*1)/(s*.55*Math.sqrt(k)+.3);if(d<1&&hash(x+p[0],y+p[1])>.15){var t=d*.7+1-k;g.fillStyle=t<.4?"#fff4cf":t<.7?"#ffc861":t<1.05?"#ee8a32":"#6b2418";g.fillRect(p[0]+x,p[1]-y,1,1);}}});}
function scout(hits){var F=[].concat(ball(0,0,0,.46),of(tube(0,.46,[[-.2,.1],[.1,.09]]),RED),two(function(s){return[].concat(of(side(tube(0,0,[[s*.25,.15],[s*.95,.09]]))),toe(panel(s,1,.94,.64),s,1,.72,-.12),of(tube(s*.15,-.24,[[.1,.05],[.48,.04]])));}));
  var c=draw(F,44,40,16,22,20,{small:1,hits:hits,tilt:1.22});if(!hits||c.near.apply(c,c.at([0,0,0])))face(c,[0,0,0],1);c.dot([-.2,-.36,.44],1,2,HOT[3]);c.dot([.2,-.36,.44],1,2,HOT[3]);return c;}
var BOMB=["..kk.kk..","..kSkSk..","...kSk...","..kkSkk..",".kwsssdk.","kwwsssddk","krRrrrrrk","kRrrrrrrk","kwssssddk",".kwsssdk.","..kssdk..","...kOk...","....k...."],BC={k:"#0c0d14",S:"#7a868b",s:"#56636d",w:"#a6aca4",d:"#384450",r:"#d8402c",R:"#ff8a5c",O:"#ffd98a"};
function bomb(g,x,y){BOMB.forEach(function(l,j){for(var i=0;i<9;i++)if(BC[l[i]]){g.fillStyle=BC[l[i]];g.fillRect(x-4+i,y+j,1,1);}});}
function striker(){var F=[].concat(ball(0,.12,.1,.46),of(tube(0,.12,[[-.8,.2],[-.6,.36],[0,.4]])),of(box(-.5,-.1,0,.1,.08,.5,.68,.8),RED),
    two(function(s){return[].concat(of(side(tube(.02,0,[[s*.25,.15],[s*1.45,.1]]))),of(tube(s*.8,.24,[[-.5,.16],[-.4,.25],[.3,.25],[.42,.16]]),RUST),toe(panel(s,1.5,.94,.64),s,1.5,.62,.3));}));
  var c=draw(F,66,46,16,33,20,{small:1,tilt:1.22}),g=c.getContext("2d");face(c,[0,.12,.1],1);
  [-1,1].forEach(function(s){var q=c.at([s*.8,.12,.3]);bomb(g,q[0],q[1]);});return c;}
function guard(gone){var F=[].concat(hx(0,[[-.7,.4,.2,.16],[-.2,.62,.28,.22],[.35,.5,.24,.2],[.6,.26,.14,.12]]),of(box(-.45,.1,0,.26,.22,.24,.44,.86)),ball(0,.6,-.15,.22,RUST),
    two(function(s){return[].concat(of(side(loft([[s*.5,[-.4,-.06],[-.4,.1],[.2,.1],[.2,-.06]],[s*1.05,[-.1,-.04],[-.1,.06],[.3,.06],[.3,-.04]]]))),of(tube(s*1.08,.01,[[-.3,.09],[.3,.13],[.62,.08]])),of(box(-.3,.05,s*.72,.05,.05,.08,.2,.8),RED));}));
  var c=draw(F,72,58,19,36,23,{small:1,tilt:.92,id:5}),g=c.getContext("2d");
  c.dot([0,.62,.06],3,3,"#50b4f0");c.dot([0,.62,.06],1,1,"#e6fbff");[-1,1].forEach(function(s){c.dot([s*1.08,.01,.64],3,2,"#50b4f0");c.dot([s*1.08,.01,.64],1,2,"#e6fbff");});
  var R=33;for(var y=0;y<58;y++)for(var x=0;x<72;x++){                // a slice of the planet's own force field: six-sided cells bent round a dome
    var X=(x+.5-36)/R,Y=(y+.5-22)/R,d=X*X+Y*Y;if(d>=1||Y<.12+.3*X*X)continue;var z=Math.sqrt(1-d),a=Math.atan2(X,z+.25)*4.6,b=Math.atan2(Y,z+.25)*5.3,r=Math.round(b),t=a-(r&1)*.5,k=t-Math.round(t),e=Math.abs(b-r),cx_=Math.round(t)*9+r,line=Math.max(Math.abs(k),Math.abs(k)*.5+e*.8)>.42,edge=d>.9;
    if(gone&&gone.indexOf(cx_)>=0)continue;
    g.globalAlpha=edge?.95:(line?.75:.2)*(.35+.65*Math.min(1,d*1.1));g.fillStyle=edge&&d>.95?"#a8e4ff":"#50b4f0";g.fillRect(x,y,1,1);}
  g.globalAlpha=1;return c;}
function mother(hurt,hits){var W=100,H=68,S=35;
  function wing(s,rows,m){return of(side(loft(rows.map(function(r){return[s*r[0],[r[1],r[4]||0],[r[1]+.1,(r[4]||0)+r[3]],[r[2]-.14,(r[4]||0)+r[3]],[r[2],r[4]||0],[(r[1]+r[2])/2,(r[4]||0)-r[3]*.7]];}))),m);}
  var F=[].concat(hx(0,[[-.72,.34,.2,.16],[-.2,.44,.26,.2],[.5,.32,.18,.16],[1,.14,.08,.08]]),
    of(box(-.66,.3,0,.3,.2,.2,.38,.92)),of(box(-.62,-.05,0,.22,.16,.37,.52,.92)),of(box(-.5,-.3,0,.1,.09,.5,.78,.85)),of(box(-.56,-.24,0,.38,.3,.76,.92,.84)),of(box(-.45,-.35,0,.04,.04,.92,1.05,.8)),of(box(.38,.72,0,.1,.06,.13,.22,.8),RED),
    two(function(s){return[].concat(wing(s,[[.25,-.62,.42,.17],[.75,-.5,.2,.13],[1.2,-.22,.3,.09]]),of(box(-.42,-.02,s*.56,.12,.1,.12,.24,.9)),of(box(-.3,.0,s*.95,.09,.07,.1,.17,.9),RED),
      hx(s*1.24,[[-.42,.1,.12,.1],[-.1,.16,.17,.14],[.35,.13,.13,.11],[.82,.03,.03,.03]]),
      of(box(.02,.18,s*.52,.09,.08,.13,.28,.75)),of(tube(s*.52-.045,.23,[[.12,.035],[.55,.03]])),of(tube(s*.52+.045,.23,[[.12,.035],[.55,.03]])),
      of(box(-.02,.12,s*.88,.07,.06,.09,.22,.75)),of(tube(s*.88-.04,.17,[[.08,.03],[.42,.025]])),of(tube(s*.88+.04,.17,[[.08,.03],[.42,.025]])),
      of(tube(s*.2,.02,[[-.9,.13],[-.68,.12]])),of(tube(s*.55,.02,[[-.72,.1],[-.5,.09]])));}));
  var c=draw(F,W,H,S,50,37,{tilt:.85,id:3,hits:hits,torn:hurt?.68:0,cut:hurt?function(x,y,z){return x<-.6?(x+1.08+(mixCells(z*6+20,y*8+20)-.5)*.5)*.7:9;}:0}),k;
  for(k=-3;k<=3;k++)c.dot([k*.09,.83,-.23],1,1,k%2?"#e0a860":"#fff4cf");
  [-1,1].forEach(function(s){for(k=0;k<7;k++)if(hash(k,s+4)>.3)c.lit([s*(.4+k*.11),.03,.34-k*.04],1,1,k%2?"#e0a860":"#c8743c");
    if(!hurt||s>0){c.dot([s*.52,.23,.57],3,1,HOT[2]);c.dot([s*.88,.17,.44],3,1,HOT[2]);}});
  gem(c,[0,.05,1.0],4);
  if(hits)burn(c,hits,.255);
  if(hurt){var g=c.getContext("2d");[[18,39,5],[37,28,3],[66,35,4],[25,43,3]].forEach(function(f){for(var y=0;y<f[2]*2.6;y++)for(var x=-f[2];x<=f[2];x++){var k=1-y/(f[2]*2.6),d=Math.abs(x+Math.sin(y*.8+f[0]))/(f[2]*.6*Math.sqrt(k)+.3);if(d<1&&hash(x+f[0],y+f[1])>.15){var t=d*.7+1-k;g.fillStyle=t<.4?"#fff4cf":t<.7?"#ffc861":t<1.05?"#ee8a32":"#6b2418";g.fillRect(f[0]+x,f[1]-y,1,1);}}});}
  return c;}
return{mother:mother,scout:scout,striker:striker,guard:guard,bomb:bomb};})();
