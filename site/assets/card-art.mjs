import {tierOf} from './attribute-scale.mjs';

const labelInks = {S: '#896000', A: '#495f78', B: '#984728'};
const tiers = {
  N: ['#426451','#b5c5ad'],
  R: ['#566b85','#98b8d5','#f5fbff','#7798af'],
  SR: ['#574295','#ae8dde','#e9e1ff','#79bdf3'],
  SSR: ['#874019','#ebad3c','#fff8bc','#bd6e23'],
  UR: ['#603392','#ee99c8','#ffe584','#63e4d9','#739efa','#d994fc'],
  EX: ['#693716','#ffcc54','#fffce5','#e8873e','#fee68b','#85e5cf','#bfa2fa','#ffedac'],
};
const colors=['#dfa02a','#ef7255','#4c9fe1','#a27bda','#30ae8a','#e17eaa'];
const dark=['#975609','#ab4029','#236998','#7750a6','#13765b','#a44473'];

const stock={
  N:['#f6efd9','#fffdf5','#eee7d2'],
  R:['#bdd7e8','#fbfdff','#c5d3e5'],
  SR:['#bba9fa','#fbf6ff','#cdd7ff'],
  SSR:['#f1bc59','#fff8dc','#ffda82'],
  UR:['#84ded6','#fff6ff','#e7aeec'],
  EX:['#ffcb6b','#fff9e7','#94e5da','#e8b5f6','#ffe083'],
};

function shine(ctx,x,y,r,color){
  ctx.save();
  ctx.translate(x,y);
  const halo=ctx.createRadialGradient(0,0,0,0,0,r*1.9);
  halo.addColorStop(0,'#ffffffeb');halo.addColorStop(.36,color+'80');halo.addColorStop(1,color+'00');
  ctx.fillStyle=halo;ctx.fillRect(-2*r,-2*r,4*r,4*r);
  ctx.beginPath();ctx.moveTo(0,-r);
  for(let i=0;i<4;i++){
    ctx.quadraticCurveTo(r*.08,-r*.08,r,0);ctx.rotate(Math.PI/2);
  }
  ctx.fillStyle='#ffffff';ctx.fill();ctx.restore();
}

export function foil(ctx,width,height,serial,grade){
  const palette=tiers[grade];
  if(!palette)return;
  const rank=Object.keys(tiers).indexOf(grade);
  let seed=parseInt(serial,16);
  const rand=n=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  };
  ctx.save();
  const paper=ctx.createLinearGradient(0,0,width,height*.42);
  const shades=stock[grade];
  shades.forEach((s,i)=>paper.addColorStop(i/(shades.length-1),s));
  ctx.fillStyle=paper;ctx.fillRect(0,0,width,height);
  const metal=ctx.createLinearGradient(0,0,width,height*.45);
  for(let i=0;i<=18;i++)metal.addColorStop(i/18,palette[i%palette.length]);
  if(rank){
    ctx.save();ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
    ctx.transform(1,0,-.44,1,0,0);
    for(let i=0;i<10;i++){
      const x=i*150-70+rand(48);
      const flash=ctx.createLinearGradient(x,0,x+125,0);
      flash.addColorStop(0,'#ffffff00');flash.addColorStop(.48,'#ffffffa8');
      flash.addColorStop(.52,'#ffffff42');flash.addColorStop(1,'#ffffff00');
      ctx.fillStyle=flash;ctx.fillRect(x,0,125,height);
      ctx.fillStyle='#ffffff6b';ctx.fillRect(x+71,0,3,height);
    }
    ctx.restore();
    const veil=ctx.createLinearGradient(0,0,width,0);
    veil.addColorStop(0,'#ffffff00');veil.addColorStop(.14,'#ffffff90');
    veil.addColorStop(.84,'#ffffff98');veil.addColorStop(1,'#ffffff00');
    ctx.fillStyle=veil;ctx.fillRect(0,0,width,height);
    for(let i=0;i<rank*36;i++){
      const x=rand(width),y=rand(height),r=2+rand(7);
      ctx.fillStyle=i%3?'#ffffff8c':palette[1]+'48';
      ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.65,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.65,y);ctx.fill();
    }
  }
  ctx.strokeStyle=palette[0];ctx.lineWidth=2;
  ctx.strokeRect(7,7,width-14,height-14);
  ctx.strokeStyle=rank?metal:palette[0];ctx.lineWidth=rank?9:2;
  ctx.strokeRect(15,15,width-30,height-30);
  ctx.lineWidth=2;ctx.strokeStyle=palette[0];ctx.strokeRect(23,23,width-46,height-46);
  if(rank){
    for(const x of [23,width-23])for(const y of [23,height-23])shine(ctx,x,y,15+rank,palette[1]);
    for(let i=0;i<rank*4;i++)shine(ctx,i%2?width-20:20,50+rand(height-100),6+rand(15),palette[1]);
    for(let i=0;i<rank+1;i++)shine(ctx,460+rand(187),444+rand(44),8+rand(15),palette[1]);
  }
  ctx.font='italic 900 45px Arial, sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle=palette[0];
  ctx.strokeText(grade,width-47,57);
  const letters=ctx.createLinearGradient(0,35,0,75);
  [palette[1],'#ffffff',palette[1],palette[0],palette[1]].forEach((c,i)=>letters.addColorStop(i/4,c));
  ctx.fillStyle=letters;ctx.fillText(grade,width-47,55);
  const edge=width-62-ctx.measureText(grade).width;
  for(let i=0;i<rank;i++){
    const x=edge-i*18;
    ctx.fillStyle=palette[0];ctx.beginPath();ctx.moveTo(x,46);ctx.lineTo(x+6,55);ctx.lineTo(x,64);ctx.lineTo(x-6,55);ctx.fill();
    shine(ctx,x,55,6,palette[1]);
  }
  ctx.restore();
}

export function illustrationGlints(ctx,serial,grade){
  const rank=Object.keys(tiers).indexOf(grade);
  if(rank<1)return;
  const seed=parseInt(serial,16);
  ctx.save();ctx.beginPath();ctx.rect(44,90,632,328);ctx.clip();
  const glint=ctx.createLinearGradient(44,90,676,418);
  for(const [i,c] of ['#ffffff00','#ffffff00','#ffffff66','#ffffff00','#ffffff00','#ffffff45','#ffffff00','#ffffff00'].entries())glint.addColorStop(i/7,c);
  ctx.fillStyle=glint;ctx.fillRect(44,90,632,328);
  for(let i=1;i<=rank*3;i++){
    const x=58+((seed+i*157)%600),y=104+((seed+i*i*43)%300);
    if(y<194||y>267)shine(ctx,x,y,5+(seed+i*7)%13,tiers[grade][1]);
  }
  ctx.restore();
}

export function attributes(ctx,axes,top,font,mono){
  ctx.save();ctx.translate(44,top);
  const cx=132,cy=140;
  const bound=value=>Math.max(0,Math.min(100,Number.isFinite(value)?value:0));
  const point=(i,r)=>[cx+Math.sin(i*Math.PI/3)*r,cy-Math.cos(i*Math.PI/3)*r];
  const polygon=points=>{
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  };
  ctx.lineJoin='round';
  const ink='#18685f';
  for(const r of [102,68,34]){
    polygon(axes.map((_,i)=>point(i,r)));
    if(r===102){ctx.fillStyle='#ffffff55';ctx.fill()}
    ctx.strokeStyle=r===102?'#28695d54':'#28695d19';ctx.lineWidth=r===102?1.6:1;ctx.stroke();
  }
  const points=axes.map((a,i)=>point(i,1.02*bound(a.value)));
  ctx.strokeStyle='#28695d1c';
  for(let i=0;i<6;i++){
    ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(...point(i,102));ctx.stroke();
  }
  polygon(points);
  const tint=ctx.createLinearGradient(0,cy-102,0,cy+102);
  tint.addColorStop(0,'#129180ab');tint.addColorStop(1,'#52d3b957');
  ctx.fillStyle=tint;ctx.fill();
  ctx.lineWidth=3;
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    const missing=axes[i].value===null||axes[j].value===null;
    ctx.setLineDash(missing?[5,4]:[]);
    ctx.strokeStyle=missing?'#18685f95':ink;
    ctx.beginPath();ctx.moveTo(...points[i]);ctx.lineTo(...points[j]);ctx.stroke();
  }
  ctx.setLineDash([]);
  axes.forEach(({label,value},i)=>{
    if(value!==null){
      const [x,y]=points[i];polygon([[x,y-7],[x+7,y],[x,y+7],[x-7,y]]);
      ctx.fillStyle='#effff6';ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.stroke();
    }
    const tier=tierOf[label],labelInk=labelInks[tier]??'#596365';
    ctx.textAlign='center';ctx.fillStyle=labelInk;ctx.font=`${tier==='S'?800:700} 18px ${font}`;
    const [tx,ty]=point(i,127);
    ctx.fillText(label==='学术服务'?'服务':label.slice(0,2),tx,ty);
    const y=25+i*46;
    ctx.textAlign='left';ctx.fillStyle=labelInk;ctx.font=`${tier==='S'?800:700} 20px ${font}`;
    ctx.fillText(label,284,y);
    const x=380,w=198;
    ctx.fillStyle='#e6e2d2';ctx.fillRect(x,y-9,w,18);
    if(value!==null){
      const fill=Math.round(w*bound(value)/100);
      ctx.fillStyle=dark[i];ctx.fillRect(x,y-9,fill,18);
      ctx.fillStyle=colors[i];ctx.fillRect(x,y-9,fill,15);
      ctx.fillStyle='#ffffff60';ctx.fillRect(x,y-7,fill,3);
    }
    ctx.fillStyle='#fffaf0';
    for(let k=1;k<10;k++)ctx.fillRect(x+Math.round(k*w/10)-1,y-9,2,18);
    ctx.textAlign='right';ctx.font=`800 25px ${mono}`;ctx.fillStyle=dark[i];ctx.fillText(String(value??'?'),632,y);
  });
  ctx.restore();
}
