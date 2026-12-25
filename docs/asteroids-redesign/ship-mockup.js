// throwaway mockup art: left half + centre column; the right half is mirrored and shaded darker (light from top-left)
var MC={o:"#17112b",W:"#fff6d0",w:"#ecd2a8",v:"#b48c96",V:"#74587e",R:"#ff8a6a",r:"#e0503f",q:"#a32e48",Q:"#5e2048",C:"#d4fff0",c:"#5fd0e0",k:"#2f7fa0",K:"#29406e",y:"#ffd04a",Y:"#c7782e",Z:"#8c4a54",m:"#8a84b0",M:"#544c7c",N:"#3b3360",g:"#b4f08c",G:"#4fb878",H:"#2f7a70",a:"#f3a05a",i:"#a4e4e4"};
var DK={W:"w",w:"v",v:"V",R:"r",r:"q",q:"Q",C:"c",c:"k",k:"K",y:"Y",Y:"Z",m:"M",M:"N",g:"G",G:"H",i:"c",a:"Y"};
var BASE=["...........o","..........oR","..........oR",".........oRr",".........oRr","........oRRr","........oRrr",".......oRRrr",".......oyyYY",".......oWWww","......oWWwww","......oWWokk","......oWokCc","......oWokcc","......oWokcc","......oWWokk","....ooWWWwww","...oRoWWwwww","..oRroWWwrrr",".oRrroWWwrrr","oRrrroWWwwww","oRrrqoowwwww","oRrqqo.ommmm","oRqoo..oMmmm","oqo....ooooo","oo.........."];
var PART={ // [x offset of the left copy, y, rows, mirrored?]
 guns1:[[3,10,[".o.","oyo","omo","omo","omo","omo","omo","omo","oMo","oMo","ooo"]]],
 guns2:[[0,13,[".o.","oyo","omo","omo","omo","oMo","oMo","ooo"]]],
 engine:[[1,21,["ooooo","omMMo","omMMo","oyYYo","omMMo","ooooo"]]],
 armor:[[5,9,["..oo",".oCo","oCco","oCco","oCko","oCko","oCko","oCko","oooo"]],[0,17,["...oo","..oCo",".oCco","oCcko","oCkoo","oCko.","ooo.."]]],
 missile:[[-3,17,[".oo.","oRro","oRro","oooo","oWwo","oWwo","oWwo","oyYo","oooo"]]],
 blast:[[1,10,["ooooo","oaYYo","oyaYo","oooooo".slice(0,5),"omMMo","omMMo","omMMo","oMMMo","ooooo"]]],
 bounce:[[3,10,["ooo","oCo","oco","ooo"]]],
 ice:[[3,10,["ooo","oCo","oWo","oio","ooo"]]]
};
var LASER=["....o....","...oCo...","...oCo...","..oCcCo..","..oCcco..","..oocoo..",".oMcccMo.",".oMcckMo."];
var DRONE=["...ooo...","..omMMo..",".omMMMNo.","oyoCckoyo","oYocckoYo",".omMMMNo.","..oMMNo..","...oyo..."];
function put(g,x,y,rows,dark){for(var j=0;j<rows.length;j++)for(var i=0;i<rows[j].length;i++){var c=rows[j][i];if(c===".")continue;if(dark&&DK[c])c=DK[c];g.fillStyle=MC[c];g.fillRect(x+i,y+j,1,1);}}
function rev(rows){return rows.map(function(r){return r.split("").reverse().join("");});}
function flame(g,cx,y,w,l){var cs=["#fff6d0","#ffd04a","#f3a05a","#e0644e"];for(var k=0;k<l;k++){var ww=Math.max(0,Math.round(w*(1-k/l)));g.fillStyle=cs[Math.min(3,Math.floor(k/l*4))];g.fillRect(cx-ww,y+k,ww*2+1,1);}}
// cx,cy = centre; lean -1/0/1
function rocket(g,cx,cy,p,lean){
  p=p||{};lean=lean||0;var t=document.createElement("canvas");t.width=45;t.height=50;var q=t.getContext("2d"),X=22,Y=6;
  function both(name){(PART[name]||[]).forEach(function(a){var w=a[2][0].length;put(q,X-11+a[0],Y+a[1],a[2]);put(q,X+11-a[0]-w+1,Y+a[1],rev(a[2]),true);});}
  if(p.missile)both("missile");if(p.guns>1)both("guns2");
  if(p.engine){flame(q,X-8,Y+27,1,7);flame(q,X+8,Y+27,1,7);}
  flame(q,X,Y+25,p.engine?3:2,p.engine?11:8);
  put(q,X-11,Y,BASE);put(q,X+1,Y,rev(BASE.map(function(r){return r.slice(0,11);})),true);
  if(p.engine)both("engine");if(p.armor)both("armor");
  if(p.guns)both("guns1");if(p.blast)both("blast");if(p.bounce)both("bounce");if(p.ice)both("ice");
  if(p.laser)put(q,X-4,Y-1,LASER);
  if(!lean){g.drawImage(t,cx-X,cy-Y-13);}
  else for(var x=0;x<45;x++){           // lean: the side you turn toward folds in, the other swings out and up
    var d=(x-X)*lean,nx,dy=0;           // d>0 = side being turned toward
    if(d>0){nx=X+lean*Math.round(d*0.72);dy=Math.round(d/9);}else{nx=x;dy=Math.round(d/9);}
    g.drawImage(t,x,0,1,50,cx-X+nx,cy-Y-13+dy,1,50);
  }
  if(p.drone)put(g,cx+(p.drone===1?17:p.drone),cy-6,DRONE);
}
