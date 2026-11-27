// Editorial store artwork, using the original emulator pixels as HTML assets.
const fs = require('fs');
const path = require('path');
const {chromium} = require('playwright');
const sharp = require('sharp');
const root=path.resolve(__dirname,'../dist/store-phone');
const out=path.join(root,'artwork-v2');
const specs=[
 {key:'01-network',en:'NETWORK, IN FOCUS.',a:'看清网络。',b:'从容连接。',sub:'IP、网关、DNS，让网络信息井然有序。',tag:'本机网络',features:['网络信息','地址复制'],dark:true,angle:-4,x:235,y:614,w:650},
 {key:'02-ping',en:'A CONNECTION. A CLEAR ANSWER.',a:'连接状态，',b:'心中有数。',sub:'TCP 连通探测，每一次连接都有迹可循。',tag:'TCP Ping',features:['持续探测','耗时统计'],dark:false,angle:4,x:188,y:620,w:650},
 {key:'03-ports',en:'LESS GUESSWORK. MORE CLARITY.',a:'开放端口，',b:'清楚呈现。',sub:'从常用预设到自定义范围，按需探测。',tag:'端口扫描',features:['自定义范围','实时进度'],dark:true,angle:-3,x:235,y:620,w:650},
 {key:'04-lan',en:'DISCOVER THE CONNECTIONS.',a:'设备之间，',b:'脉络清晰。',sub:'发现网段设备，了解身边的网络连接。',tag:'局域网发现',features:['网段探测','设备档案'],dark:false,angle:3,x:188,y:620,w:650},
 {key:'05-history',en:'EVERY SCAN HAS A STORY.',a:'诊断有据，',b:'回看有序。',sub:'记录留在本机，查阅、重扫、导出随心。',tag:'扫描记录',features:['再次扫描','CSV / JSON'],dark:true,angle:-4,x:235,y:620,w:650}
];
function topology(i){
 const r=400+i*25;
 return `<svg class="network-art" width="1080" height="1920" viewBox="0 0 1080 1920" fill="none"><g stroke="currentColor" stroke-width="1"><circle cx="530" cy="1190" r="${r}"/><circle cx="530" cy="1190" r="${r+160}"/><path d="M-100 1600L1100 700M-100 780L1150 1680"/><path d="M70 1190H1010M530 530V1830" stroke-dasharray="2 10"/></g><g fill="currentColor"><circle cx="70" cy="1190" r="5"/><circle cx="530" cy="590" r="5"/><circle cx="1010" cy="1190" r="5"/></g></svg>`;
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
 for(let i=0;i<specs.length;i++){
  const s=specs[i],source=path.join(root,'raw',s.key+'.jpeg');
  const src='data:image/jpeg;base64,'+fs.readFileSync(source).toString('base64');
  const h=s.w*1920/1080;
  const html=`<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>
   *{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
   body{--bg:#101a18;--fg:#f3f4ec;--muted:#9aa8a0;--accent:#b9dfb0;--rule:#f3f4ec25;--geometry:#b9dfb019;background:var(--bg);color:var(--fg);font-family:'Microsoft YaHei','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
   body.light{--bg:#eeeee6;--fg:#16342a;--muted:#6c7d72;--accent:#376b4e;--rule:#173b2a25;--geometry:#376b4e19}
   .page{position:relative;width:1080px;height:1920px;overflow:hidden;background:radial-gradient(ellipse at 80% 65%,${s.dark?'#31524366':'#c3d6bf66'},transparent 55%)}
   .header{position:absolute;top:65px;left:74px;right:74px;display:flex;align-items:center;justify-content:space-between;height:70px;border-bottom:1px solid var(--rule);padding-bottom:28px}
   .brand{display:flex;align-items:center;gap:17px;font:500 33px 'Segoe UI',sans-serif;letter-spacing:-1px}.brand svg{width:34px;height:34px}.brand span{font-family:'Microsoft YaHei';font-size:21px;letter-spacing:4px;margin-left:5px;font-weight:400}
   .platform{font:11px 'Segoe UI';letter-spacing:3px;color:var(--muted)}
   .intro{position:absolute;top:207px;left:76px;right:40px;z-index:3}
   .eyebrow{display:flex;align-items:center;gap:12px;margin-bottom:32px;font:500 14px 'Segoe UI';letter-spacing:3.1px;color:var(--muted)}.eyebrow i{width:6px;height:6px;border-radius:50%;background:var(--accent)}
   h1{font-size:105px;line-height:1.22;letter-spacing:-4px;font-weight:500;margin:0}h1 span{color:var(--accent)}
   .sub{margin:27px 0 0;font-size:24px;line-height:1.5;letter-spacing:1px;color:var(--muted)}
   .network-art{position:absolute;inset:0;color:var(--geometry)}
   .ghost{position:absolute;top:1120px;left:-25px;font:200 530px 'Segoe UI';letter-spacing:-30px;color:transparent;-webkit-text-stroke:1px var(--rule);line-height:1;transform:rotate(-90deg);transform-origin:45% 45%}
   .side{position:absolute;top:760px;${s.dark?'left:73px':'right:73px'};writing-mode:vertical-rl;display:flex;align-items:center;gap:30px;color:var(--muted);font:12px 'Segoe UI';letter-spacing:4px}.side:after{content:'';height:145px;width:1px;background:var(--rule);display:block}
   .phone{position:absolute;z-index:2;left:${s.x}px;top:${s.y}px;width:${s.w+16}px;padding:8px;transform:rotate(${s.angle}deg);border-radius:39px;background:linear-gradient(125deg,#9daca4 0%,#36453e 10%,#131c18 38%,#59675e 83%,#b4bfb7);box-shadow:0 50px 80px ${s.dark?'#0008':'#13271d30'},0 4px 8px #0003}
   .phone:before{content:'';position:absolute;inset:1px;border:1px solid #d7e4da44;border-radius:38px;pointer-events:none}
   .phone img{display:block;width:${s.w}px;height:${h}px;border-radius:31px;object-fit:contain;background:#fff}
   .feature{position:absolute;z-index:4;top:1730px;${s.dark?'left:76px':'right:76px'};padding:21px 25px;background:var(--bg);border:1px solid var(--rule);font-size:17px;color:var(--fg);letter-spacing:1px;box-shadow:0 10px 40px #0001;display:flex;gap:24px;align-items:center}.feature .dot{height:4px;width:4px;border-radius:50%;background:var(--accent)}
   .footer{position:absolute;z-index:5;left:76px;right:76px;bottom:49px;padding-top:24px;border-top:1px solid var(--rule);display:flex;align-items:flex-end;justify-content:space-between}
   .footer label{font-size:19px;letter-spacing:2px}.footer small{font:11px 'Segoe UI';letter-spacing:3px;color:var(--muted);margin-left:20px}.counter{font:300 36px 'Segoe UI';letter-spacing:-1px}.counter span{font-size:13px;color:var(--muted);letter-spacing:2px;margin-left:9px}
  </style><body class="${s.dark?'dark':'light'}"><main class="page">${topology(i)}<div class="ghost">0${i+1}</div><header class="header"><div class="brand">MuNet<span>木络</span></div><div class="platform">DESIGNED FOR HARMONYOS</div></header><div class="intro"><div class="eyebrow"><i></i>${s.en}</div><h1>${s.a}<br><span>${s.b}</span></h1><p class="sub">${s.sub}</p></div><div class="side">MUNET / NETWORK UTILITIES</div><div class="phone"><img src="${src}"></div><div class="feature">${s.features[0]}<span class="dot"></span>${s.features[1]}</div><footer class="footer"><div><label>${s.tag}</label><small>FOCUS ON THE ESSENTIALS</small></div><div class="counter">0${i+1}<span>/ 05</span></div></footer></main></body></html>`;
  fs.writeFileSync(path.join(out,s.key+'.html'),html);
  await page.setContent(html);await page.evaluate(()=>document.fonts.ready);
  const file=path.join(out,s.key+'.png');await page.screenshot({path:file});
  const meta=await sharp(file).metadata();if(meta.width!==1080||meta.height!==1920||fs.statSync(file).size>5000000)throw Error('Invalid output '+file);
  console.log(s.key+': '+fs.statSync(file).size+' bytes');
 }
 await browser.close();
 const tiles=await Promise.all(specs.map(async(s,i)=>({input:await sharp(path.join(out,s.key+'.png')).resize(324,576).toBuffer(),left:i*324,top:0})));
 await sharp({create:{width:1620,height:576,channels:3,background:'#101a18'}}).composite(tiles).png().toFile(path.join(root,'preview-v2.png'));
})();
