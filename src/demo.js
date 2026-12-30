// Local postcards. Design coordinates are 600 x 400, centered for portrait crops.
window.makeDemo = async function () {
  const c = document.createElement('canvas'), g = c.getContext('2d'), parts = [];
  let seed = 937;
  const rand = n => ((seed = seed * 16807 % 2147483647) / 2147483647) * n;
  const rect = (a,x,y,w,h) => {g.fillStyle=a; g.fillRect(x,y,w,h)};
  const disk = (a,x,y,r) => {g.fillStyle=a; g.beginPath();g.arc(x,y,r,0,7);g.fill()};
  const path = (a,d) => {g.fillStyle=a;g.fill(new Path2D(d))};
  function at(x,y,s,f) {g.save();g.translate(x,y);g.scale(s,s);f();g.restore()}
  function wash(y,...colors) {
    const grad = g.createLinearGradient(0,y,0,400);
    colors.forEach((a,i)=>grad.addColorStop(i/(colors.length-1),a));
    rect(grad,0,y,600,400-y);
  }
  const cream='#fff5c3', dark='#182951', white='#fffef1';
  function cloud(x,y,s,a='#ffffffdd') {
    at(x,y,s,()=>path(a,'M-80 0q6-13 28-13 8-21 31-15 24-52 67 2 22-1 25 14 26-1 30 12'));
  }
  function birds(x,y,s) {
    for(let i=0;i<3;i++) at(x+i*28*s,y+(i===1?12:-i*6)*s,s*(1-.17*i),
      ()=>path(dark,'M-14-4Q-7-6 0-1Q7-7 14-6Q4-2 0 4Q-6-2-14-4'));
  }
  function pine(x,y,h,a) {
    at(x,y,h/100,()=>path(a,'M-3 0V-12H-26L-11-42H-20L-9-64H-14L0-100 14-64H9L20-42H11L26-12H3V0'));
  }
  function forest(y,h,a) {
    for(let x=0;x<610;x+=5+rand(10)) pine(x,y,h*(.33+rand(.7)),a);
  }
  function sea(y,top,base,x,shine=cream) {
    wash(y,top,base);
    for(let i=0;i<80;i++) rect('#fff9ed50',rand(600),y+rand(400-y),4+rand(39),.7+rand(1.4));
    for(let i=0;i<14;i++) {
      const w=(1-i/16)*(24+rand(65));
      rect(shine,x-w/2+rand(16)-8,y+4+i*7,w,1+rand(3));
    }
  }
  function sail(x,y,s) {
    at(x,y,s,()=>{
      path('#00234742','M-35 5L49 8 1 13 -22 11');
      path(dark,'M-36-6H40L28 5H-28M3-7V-90H5V-7');
      path(white,'M0-87V-12H-34Q-28-39 0-87');
      path('#ff6849','M9-68L35-12H9M3-90V-78L-18-85');
    });
  }
  function shore() {
    wash(0,'#a878cc','#fb8184','#ffd480','#ffb460');
    disk('#ffdb8660',391,190,107);disk(cream,391,190,73);
    cloud(120,89,.8,'#ffb49a');cloud(533,166,.96,'#ffaf8b');
    path('#c96989','M0 172Q96 154 226 230L320 244H0M600 204Q520 207 465 244H600');
    sea(235,'#ff9549','#d94876',390,'#ffe995');
    path('#873776','M0 249Q64 217 219 341L432 400H0M600 298L518 357 464 372 418 400H600');
    const ink='#3d2359';
    function palm(x,y,s) {
      at(x,y,s,()=>{
        path(ink,'M-62 300Q10 127-4 0H2Q16 166-37 305');
        for(const r of [-1.23,-.66,-.08,.52,1.2,1.91,2.57,3.25]) {
          g.save();g.rotate(r);
          path(ink,'M-2 2Q49-35 96 25Q72 11 63 15L54 3 57 14 40 11 32 0 34 10Q22 7-2 2');
          g.restore();
        }
      });
    }
    palm(148,107,1.04);palm(44,171,.76);
    path(ink,'M0 296Q94 294 182 366L279 400H0M600 343L508 400H600');
    birds(272,99,1.1);
  }
  function alpine() {
    wash(0,'#3ea5ec','#9cf0ff','#e3ffcf');
    disk('#ffea7d',457,79,42);cloud(95,82,1.28);cloud(352,135,.67);cloud(596,89,.88);
    path('#617ad6','M0 216L74 124 149 188 244 64 326 176 387 119 479 210 545 134 600 193V281H0');
    path('#3951a7','M244 64L210 158 232 149 180 248 340 195M387 119L350 228 463 215');
    path('#f3faff','M244 64L178 150 210 137 223 153 244 121 262 136 280 129 304 146M387 119L346 158 370 151 380 164 398 152 428 166M74 124L39 168 67 158 82 173 98 145');
    path('#268a91','M0 179Q123 166 267 245Q489 188 600 168V282H0');
    path('#84d66c','M0 240Q120 184 272 241Q442 250 600 194V280H0');
    sea(252,'#6aeeea','#088abc',423,'#a3ffff');
    sail(338,318,.72);
    path('#116284','M0 317Q205 340 286 400H0M600 336L448 400H600');
    for(const [x,y,h] of [[43,353,189],[101,368,141],[156,380,90],[553,388,121],[590,364,201]])
      pine(x,y,h,'#153e66');
  }
  function balloons() {
    wash(0,'#559ad2','#ffdcab','#f79561');
    cloud(186,99,.65);cloud(428,170,.5);disk(cream,229,202,36);
    path('#ba737f','M0 278L202 205 333 257 437 211 600 294V400H0');
    path('#ffb55d','M0 273Q354 223 600 332V400H0');
    path('#eb8051','M0 370Q363 232 600 290V400H0');
    path('#963e60','M0 300Q287 290 550 400H0');
    path('#582f54','M600 302Q285 348 241 400H600');
    function lift(x,y,s,a) {
      at(x,y,s,()=>{
        path('#694150','M-12 94L-8 110H8L12 94M-17 75L-9 98H-7L-14 75M17 75L9 98H7L14 75');
        path(a,'M-16 81C-47 46-66 23-66-6A66 64 0 0 1 66-6Q66 26 16 81');
        path(cream,'M-11 80C-49 12-47-67 0-70C48-64 48 15 11 80');
        path(a,'M-4 80Q-24-33 0-70Q23-36 4 80');
        path('#71344538','M-59 24Q-19 48 47 1L54-43Q92-1 16 81H-16');
        rect('#963e46',-17,77,34,7);
      });
    }
    lift(227,173,.36,'#117b96');lift(350,112,.89,'#f54c44');lift(412,230,.16,'#5c4785');
  }
  function cabin() {
    wash(0,'#4ca3a7','#fff3ae','#83c882');
    disk(cream,351,100,47);
    path('#68b49a','M0 61L134 106 296 191 415 132 600 68V236H0');
    forest(239,90,'#489489');forest(276,93,'#237d74');
    path('#ffd66e','M0 230Q143 302 303 264Q430 216 600 249V400H0');
    path('#88b24b','M0 261Q216 244 512 400H0');
    path('#ffe198','M318 269Q199 296 300 331Q349 349 201 400H324Q387 345 307 321Q236 299 318 269');
    rect('#973d31',250,218,104,54);
    path('#5a3341','M250 272V219L291 178 330 219V272');
    rect('#732e28',344,179,11,37);
    path('#fa6341','M230 229L291 166H339L380 229H318L291 187 242 229');
    rect('#482438',283,239,17,33);rect('#ffdc76',326,237,15,15);rect('#ffdc76',266,237,10,12);
    for(let i=0;i<4;i++) disk('#fffeda99',349+5*i,165-14*i,6+i*2);
    for(const [x,y,h] of [[167,290,234],[404,302,136],[224,287,104],[443,310,274]]) pine(x,y,h,'#125549');
    path('#0a4244','M0 233Q162 278 286 402H0M600 224Q446 257 356 401H600');
    for(let i=0;i<68;i++) disk('#fff09d',rand(300)+150,306+rand(93),rand(1.8));
  }
  function stars() {
    wash(0,'#0f1447','#433798','#9767ce','#ff99aa');
    for(let i=0;i<140;i++) disk(white,rand(600),rand(226),rand(1.25));
    for(let i=0;i<14;i++) at(rand(600),rand(185),rand(.66)+.25,
      ()=>path(cream,'M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10'));
    path(cream,'M199 62A51 51 0 1 0 266 113A56 56 0 0 1 199 62');
    path(white,'M379 133L505 46 382 136M340 72L394 34 341 74');
    path('#534194','M0 197L98 145 205 241 305 201 353 224 481 128 600 190V300H0');
    path('#362b7a','M0 178L168 229 245 260 422 227 485 209 600 179V294H0');
    sea(260,'#a86cd4','#231b66',216,'#ffbdc8');
    path('#191845','M0 216L185 302H0M600 232L375 302H600M600 294Q413 316 281 400H600');
    pine(548,381,246,'#191845');pine(493,361,167,'#191845');
    path('#ff8856','M342 362L393 293 441 352Z');
    path('#ffdd76','M393 293L443 352 418 354Z');
    path('#562858','M395 320L412 355 385 357Z');
  }
  function beacon() {
    wash(0,'#53accb','#fed49a','#fa9873');
    cloud(200,115,.46);cloud(408,78,.68);birds(193,73,.78);
    disk('#fff2b3',397,196,40);
    sea(222,'#35a7af','#065483',397);
    sail(393,286,.55);
    rect(dark,257,108,34,38);rect(cream,262,110,24,23);
    rect(dark,246,135,56,9);rect(dark,272,74,4,18);
    path('#dc423e','M247 107L274 84 301 107');
    path(white,'M257 144H291L313 285H235');
    path('#ef4e40','M252 175H296L301 207H247M242 239H306L312 275H236');
    path('#1c39602d','M279 144H291L313 285H276');
    for(let i=0;i<3;i++) rect(dark,270,151+i*32,8,15);
    path('#29517a','M0 260L157 234 315 267 337 312 372 333 318 340 215 324 184 353 0 371');
    path('#44aa86','M0 238Q110 211 237 252L295 254 320 279 232 283 133 262');
    path('#123561','M0 300L226 343 278 400H0');
  }
  function desert() {
    wash(0,'#ef8565','#ffd88c','#ffde90');
    disk('#fff3b0',299,143,74);birds(275,140,1);
    path('#f38d55','M0 123H152L190 246 300 269 390 242 415 175H498L512 107H600V400H0');
    path('#c55442','M0 83L96 90 107 226 190 274 307 285 431 251 460 214 539 208 556 149H600V400H0');
    path('#ffd572','M350 263Q147 292 286 323Q342 341 195 400H414Q479 344 303 313Q178 292 350 263');
    const a='#622944';
    path(a,'M0 233L149 288 185 356 295 400H0M600 237L446 324 380 400H600');
    for(const [x,y,s] of [[102,355,1.2],[159,357,.53],[518,354,.81]]) at(x,y,s,()=>{
      path(a,'M-10 0V-50Q-43-50-43-82V-101A8 8 0 0 1-27-101V-82Q-27-66-10-66V-144A10 10 0 0 1 10-144V-93Q30-93 30-115V-122A8 8 0 0 1 46-122V-115Q46-77 10-77V0');
    });
  }
  function port() {
    wash(0,'#429dd4','#b8e7de','#ffedce');
    cloud(126,81,1.3);cloud(482,110,1);birds(346,63,.85);
    path('#538eb7','M0 138L232 239 341 199 370 215 489 151 600 140V280H0');
    path('#117e83','M0 209Q248 209 395 102L600 226V280H0');
    const colors=['#ffa531',white,'#ff7463','#ffd676','#ffaea1'];
    for(let i=0;i<3;i++) for(let j=0;j<11;j++) {
      const x=36+j*49-i*18, y=143+Math.abs(x-380)*.27+i*39;
      at(x,y,.93,()=>{
        rect(colors[(j+i*3)%5],-25,0,51,69);
        path('#933952','M-30 0L0-22 30 0');
        for(let k=0;k<3;k++) rect('#29577e',k*14-19,9,9,15);
      });
    }
    sea(266,'#5ce0d9','#0980b8',342,'#aefff3');
    sail(170,347,1.52);sail(425,318,.76);
  }
  for(const [i,draw] of [shore,alpine,balloons,cabin,stars,beacon,desert,port].entries()) {
    const portrait=[2,3,5].includes(i);
    c.width=portrait?900:1440;c.height=portrait?1200:960;
    g.translate(c.width/2,0);g.scale(c.height/400,c.height/400);g.translate(-300,0);
    draw();
    const image=await new Promise(resolve=>c.toBlob(resolve,i%3===1?'image/png':'image/jpeg',.94));
    if (!image) throw Error('Canvas export failed');
    parts.push(new Uint8Array(47+i*13),image);
  }
  parts.push(new Uint8Array(53),parts[1],new Uint8Array(78));
  return new File(parts,'PicSalvage-demo.0',{type:'application/octet-stream'});
};
