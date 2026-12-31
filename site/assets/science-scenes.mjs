// All coordinates are on the same 158 × 82 grid as the campus scenes.
function stars({box,disk,random},galaxy){
  for(let y=0;y<82;y++)box(0,y,158,1, ['#121e46','#192954','#213561','#30457b','#4b5990','#80659a','#c57c95','#f7aa89'][Math.min(7,Math.floor(y/8))]);
  if(galaxy){
    for(let i=0;i<1300;i++){
      const x=random(158),y=61-Math.floor(x*.48)+random(20)+random(16)-18;
      if(y<51)box(x,y,1,1,i%3?'#a3abff42':'#ffd6e763');
    }
  }
  for(let i=0;i<124;i++){
    const x=random(158),y=random(46);
    box(x,y,1,1,i%4?'#b7cdf2':'#ffeec1');
    if(i%18===0){box(x-1,y,3,1,'#fff6c8');box(x,y-1,1,3,'#fff6c8');}
  }
  disk(26,15,7,'#fff7c9');disk(29,13,6,'#1b2c56');
}

export function observatory(p){
  const {box,disk,random}=p;
  stars(p,true);
  for(let i=0;i<21;i++)disk(i*9,58+random(8),13+random(7),'#383f69');
  for(let i=0;i<100;i++)box(random(158),49+random(17),1+random(2),1,i%3?'#f1a873':'#ffdd90');
  for(let x=0;x<158;x++){
    const y=Math.round(68-18*Math.sin(x*.018));
    box(x,y,1,82-y,'#193c50');
  }
  // Observation tower, shutter and the barrel seen through its opening.
  box(63,38,41,29,'#798aaf');box(63,38,25,28,'#c3c7dc');box(63,38,6,28,'#f5dfcb');
  for(let x=66;x<103;x+=7){box(x,48,3,9,'#273657');box(x,49,2,4,'#ffc36a');}
  for(let y=0;y<=21;y++){
    const dx=Math.round(Math.sqrt(441-y*y));
    box(83-dx,38-y,dx*2+1,1,'#647aab');
    box(83-dx,38-y,Math.round(dx*1.56),1,'#b9cee7');
    box(83-dx,38-y,dx,1,'#ffefdc');
    box(83+Math.floor(dx*.33),38-y,1,1,'#788db3');
  }
  for(let i=0;i<20;i++)box(78-Math.floor(i*.56),18+i,7,1,'#203251');
  for(let i=0;i<20;i++){
    box(73-i,30-Math.floor(i*.65),5,6,'#364869');
    box(73-i,30-Math.floor(i*.65),4,2,'#e0d5bd');
  }
  disk(55,20,4,'#151f43');disk(54,19,2,'#719dd5');box(53,18,2,1,'#dbf7fe');
  box(60,38,47,4,'#374468');box(60,38,47,1,'#fff2d8');box(61,43,45,1,'#f2ceab');
  box(76,58,8,11,'#1a243d');box(77,60,5,8,'#ec9965');
  for(let i=0;i<7;i++)box(73-2*i,68+2*i,14+4*i,1,'#a9a9b5');
  for(let i=0;i<35;i++){
    const x=random(158);if(x>55&&x<105)continue;
    const y=42+random(27);
    box(x,y,2,82-y,'#122444');
    for(let j=0;j<4;j++)disk(x,y+j*6,j*2+2,j%2?'#112d42':'#164155');
  }
}

export function advancedLight({box,disk,random}){
  const bands=['#716fa0','#b27fa1','#ea9693','#ffb783','#ffcf8a'];
  bands.forEach((color,i)=>box(0,i*4,158,4,color));
  disk(117,15,6,'#fff0ae');
  for(let i=0;i<26;i++)box(random(158),random(16),3+random(18),1,i%2?'#f4b4a6':'#ffe0a9');
  box(0,20,158,62,'#234550');
  for(let x=0;x<158;x+=3){const y=15+random(6);box(x,y,3,24-y,'#53567a');box(x,y+1,1,1,'#ffc387');}
  for(let i=0;i<650;i++)box(random(158),24+random(58),1+random(4),1,i%2?'#2e5961':'#1b3848');
  function oval(y,w,h,color){
    for(let i=-h;i<=h;i++){
      const r=Math.round(w*Math.sqrt(1-(i/h)**2));
      box(79-r,y+i,2*r+1,1,color);
    }
  }
  oval(54,73,28,'#527383');oval(54,71,27,'#253949');
  for(let x=44;x<114;x+=16){
    box(x,24,13,9,'#405879');box(x,24,13,4,'#90adc0');box(x,30,12,1,'#fee29d');
  }
  for(let y=59;y<82;y++)box(70-Math.floor((y-59)/4),y,19+Math.floor((y-59)/4)*2,1,'#7895ab');
  oval(76,12,5,'#1b334c');oval(76,9,4,'#edbd78');oval(76,8,3,'#385476');
  oval(52,61,18,'#122a42');oval(50,61,18,'#e4a75a');oval(49,61,18,'#335478');
  for(let i=0;i<=100;i++){
    const angle=i*Math.PI/100;
    box(79+Math.round(60*Math.cos(angle)),50+Math.round(18*Math.sin(angle)),1,2,i%5?'#fed989':'#82add5');
  }
  oval(46,62,18,'#7394b6');oval(45,62,18,'#d8faff');oval(44,61,18,'#4d709a');
  oval(42,56,17,'#efffff');oval(41,55,17,'#759ac3');
  for(let i=0;i<96;i++){
    const angle=i*Math.PI/48;
    for(let r=34;r<55;r++)box(79+Math.round(r*Math.cos(angle)),41+Math.round(r*.30*Math.sin(angle)),1,1,i%2?'#5276a5':'#a7c6e1');
  }
  oval(41,35,11,'#edfbff');oval(41,33,10,'#385579');oval(43,29,8,'#1f354d');
  for(let i=0;i<90;i++){
    const angle=i*Math.PI/45;
    box(79+Math.round(71*Math.cos(angle)),54+Math.round(27*Math.sin(angle)),1,1,'#ffc364');
  }
  for(let x=0;x<33;x++){
    const y=58-Math.floor(x*.4);box(x,y,1,5,'#304664');box(x,y,1,2,'#96b3c8');
  }
}

// 第一教学楼 at night: the 1958 Soviet-style block is symmetric about its axis,
// with the middle slightly higher and cornice / wall / plinth in three bands;
// the entrance hall sits under a flat canopy carried by four stone columns.
export function nightWalk(p){
  const {box,disk,random}=p;
  stars(p,false);
  const WALL='#8c4a46',SHADE='#733a3a',STONE='#c9c2b6',STONE_HI='#e6dfd1',STONE_LO='#8f887e',PLINTH='#77727a';
  // Tree belt behind the building closes the horizon.
  box(0,48,158,16,'#1b3840');
  for(let x=0;x<158;x+=7)disk(x,49,5+random(3),'#1b3840');
  // Plane trees standing in front of both ends of the facade.
  for(const side of [-1,1]){
    const tx=79+side*75;
    box(tx-1,44,3,20,'#16262f');
    disk(tx,35,13,'#153440');disk(tx-side*4,30,9,'#1c424b');disk(tx+side*5,40,8,'#1c424b');disk(tx-side,26,5,'#275359');
    for(let i=0;i<6;i++)box(tx-8+random(16),24+random(20),1,1,'#3f6f66');
  }
  // Wings and central block: cornice, wall, plinth.
  box(16,34,126,30,WALL);
  box(15,32,128,2,STONE);box(15,32,128,1,STONE_HI);
  box(66,30,26,34,'#96504a');
  box(65,28,28,2,STONE);box(65,28,28,1,STONE_HI);
  box(73,26,12,2,STONE);box(76,25,6,1,STONE_HI);
  for(const x of [16,141])box(x,34,1,30,SHADE);
  for(const x of [26,36,46,56,101,111,121,131])box(x,34,1,28,SHADE);
  for(const x of [66,74,82,91])box(x,31,1,31,SHADE);
  box(16,62,126,2,PLINTH);
  // Two-pane windows in a regular grid, most of them lit.
  for(const y of [35,42,49,56])for(const x of [18,28,38,48,58,68,76,84,94,104,114,124,134]){
    if(y===56&&x>60&&x<98)continue;
    const lit=random(3)>0;
    box(x,y,6,5,lit?'#ffc978':'#27375c');
    if(lit)box(x,y,6,1,'#ffe0a0');
    box(x+2,y,1,5,SHADE);
  }
  // Entrance hall: recessed doors, canopy and four columns.
  box(61,57,36,7,'#5b3b3a');
  box(73,58,12,6,'#ffcf7a');box(73,58,12,1,'#ffe6ae');
  for(const x of [76,81])box(x,58,1,6,'#7a4a3a');
  for(const cx of [62,70,85,93]){box(cx,57,3,7,STONE);box(cx,57,1,7,STONE_HI);box(cx+2,57,1,7,STONE_LO);}
  box(60,54,38,3,STONE);box(60,54,38,1,STONE_HI);box(61,56,36,1,STONE_LO);
  // Forecourt with the light spilling out of the doors.
  box(0,64,158,18,'#223a42');
  for(let y=64;y<82;y++){const half=26+Math.floor((y-64)*2.2);box(79-half,y,half*2,1,y%4?'#2b434b':'#345058');}
  box(60,63,38,1,'#b9b1a4');
  for(let y=64;y<75;y++){const half=13+Math.floor((y-64)*1.5);box(79-half,y,half*2,1,'#ffb85e28');}
  // Lamps on both sides of the forecourt.
  for(const side of [-1,1]){
    const x=79+side*36,y=72,top=y-13;
    box(x,top,1,y-top,'#122536');
    disk(x,top,5,'#ffce6c38');disk(x,top,3,'#fbb96a');disk(x,top,1,'#fff6b5');
    box(x-2,top-2,5,1,'#2a2a42');
    box(x-6,y,13,1,'#e8aa6e80');
  }
}
