// Five deliberately different editorial compositions, grounded in real captures.
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const sharp=require('sharp');
const base=path.resolve(__dirname,'../dist/store-phone');
const out=path.resolve(__dirname,'../dist/store-phone-v3');
const keys=['01-network','02-ping','03-ports','04-lan','05-history'];
const images=Object.fromEntries(keys.map(k=>[k,'data:image/jpeg;base64,'+fs.readFileSync(path.join(base,'raw',k+'.jpeg')).toString('base64')]));
// Crops are CSS viewports into the original source. UI text and data are intact.
function crop(key,sx,sy,sw,sh,x,y,w,cls=''){
 const scale=w/sw;
 return `<div class="capture ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${sh*scale}px"><img src="${images[key]}" style="position:absolute;width:${1080*scale}px;height:${1920*scale}px;left:${-sx*scale}px;top:${-sy*scale}px"></div>`;
}
const brand=`<div class="brand">木络 <span>MuNet</span></div>`;
const shared=`
 *{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden}body{font-family:'Microsoft YaHei','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;color:#171d1a;background:#f2f2ec}
 .poster{position:relative;width:1080px;height:1920px;overflow:hidden}.ink{background:#151b18;color:#f3f3ea}.paper{background:#f2f2ec;color:#171d1a}
 .brand{position:absolute;left:72px;top:65px;font-size:24px;font-weight:500;letter-spacing:3px;z-index:8}.brand span{font:500 25px Arial;letter-spacing:-.5px;margin-left:15px}
 .kicker{position:absolute;left:72px;top:118px;font-size:15px;letter-spacing:3px;color:#848f86;z-index:5}.page-no{position:absolute;right:72px;top:72px;font:14px 'Bahnschrift';letter-spacing:3px;color:#89958b}
 .capture{position:absolute;overflow:hidden;z-index:4}.capture img{display:block;max-width:none}.round{border-radius:24px}.shadow{box-shadow:0 30px 65px #0002}
 h1,h2,p{margin:0}h1,h2{font-family:'Microsoft YaHei';font-weight:300;letter-spacing:-5px;line-height:1.14}.mono{font-family:'Bahnschrift','Consolas',monospace}.lime{color:#d0ef9b}.fine{position:absolute;font-size:19px;line-height:1.9;color:#839087;letter-spacing:1px}.rule{position:absolute;height:1px;background:currentColor;opacity:.2}
 .small-label{position:absolute;font:15px 'Bahnschrift';letter-spacing:2px;z-index:5}.dot{display:inline-block;width:9px;height:9px;background:#d0ef9b;border-radius:50%;margin-right:12px}
`;
const layouts=[
 `<main class="poster ink">${brand}<div class="page-no">NETWORK / 01</div>
   <div style="position:absolute;left:57px;top:197px;font:500 248px Arial;letter-spacing:-22px;line-height:1">MuNet</div>
   <h1 style="position:absolute;left:76px;top:530px;font-size:105px">把网络，<br>看清楚。</h1>
   <svg style="position:absolute;left:-130px;top:840px" width="1100" height="800" viewBox="0 0 1100 800" fill="none"><defs><linearGradient id="line" x1="0" y1="800" x2="900" y2="0"><stop stop-color="#d0ef9b"/><stop offset="1" stop-color="#d0ef9b" stop-opacity=".03"/></linearGradient></defs><path d="M-40 690H270C500 690 500 180 720 180H1160" stroke="url(#line)" stroke-width="3"/><path d="M-40 760H280C550 760 550 250 770 250H1160" stroke="#6e806733" stroke-width="1"/><circle cx="270" cy="690" r="14" fill="#d0ef9b"/><circle cx="270" cy="690" r="45" stroke="#d0ef9b" stroke-opacity=".2"/></svg>
   <div class="small-label lime" style="left:76px;top:912px;line-height:1.8">NETWORK<br>IN FOCUS</div>
   ${crop('01-network',40,588,1000,904,380,875,640,'round')}
   <div class="fine" style="left:76px;top:1370px;width:250px;color:#a1b297">本机网络信息<br>一处，尽览。</div>
   <div class="rule" style="left:76px;right:76px;top:1590px"></div>
   <div style="position:absolute;left:72px;top:1650px;font-size:42px;font-weight:300;letter-spacing:2px">你的网络。你的脉络。</div>
   <div class="fine" style="left:76px;top:1750px;color:#a4afa5">网络信息 / TCP Ping / 端口扫描 / 设备发现</div>
   <div class="small-label" style="left:76px;top:1850px;color:#68756c">HARMONYOS · 网络诊断工具</div>
 </main>`,
 `<main class="poster paper">${brand}<div class="page-no">TCP PING / 02</div>
   <h1 style="position:absolute;left:76px;top:215px;font-size:94px">连接状态，<br>一测便知。</h1>
   <div style="position:absolute;left:64px;top:484px;font:300 276px 'Bahnschrift';letter-spacing:-18px;line-height:1">4<span style="color:#9ba59b;font-weight:300">/</span>4</div>
   <div style="position:absolute;left:662px;top:577px;font-size:23px;line-height:1.8;border-left:1px solid #a9b5a5;padding-left:35px">本次探测<br>全部收到回应</div>
   <div class="small-label" style="left:80px;top:810px;color:#70806f">TCP / 127.0.0.1:8080 · 本地演示</div>
   <div style="position:absolute;left:0;top:902px;width:50px;height:390px;background:#c7e99a"></div>
   ${crop('02-ping',40,843,1000,750,145,902,860,'round shadow')}
   <div class="rule" style="left:76px;width:190px;top:1640px"></div>
   <h2 style="position:absolute;left:76px;top:1695px;font-size:44px;line-height:1.35;letter-spacing:0">连接状态与探测耗时，<br>清楚呈现在眼前。</h2>
   <div class="fine" style="left:76px;top:1850px;color:#7a8579">单次与持续探测 · 连接耗时 · 统计结果</div>
 </main>`,
 `<main class="poster ink">${brand}<div class="page-no">PORT SCAN / 03</div>
   <div class="small-label lime" style="left:80px;top:237px"><span class="dot"></span>OPEN PORT · 本地演示</div>
   <div style="position:absolute;left:40px;top:295px;font:300 336px 'Bahnschrift';letter-spacing:-20px;line-height:1">:8080</div>
   <div class="small-label" style="left:82px;top:713px;color:#9ea99f">真实界面 / 扫描结果</div>
   ${crop('03-ports',40,1384,1000,252,80,765,920,'round')}
   <h1 style="position:absolute;left:76px;top:1105px;font-size:102px">端口，<br><span class="lime">看得更透。</span></h1>
   <div class="fine" style="left:80px;top:1480px;color:#a5b09f;font-size:22px;line-height:2.1">常用预设<br>自定义范围<br>并发与超时设置</div>
   ${crop('03-ports',40,660,1000,570,438,1433,565,'round')}
   <div class="rule" style="left:80px;right:80px;top:1830px"></div>
   <div class="small-label" style="left:80px;top:1865px;color:#82917e">从扫描配置，到开放端口。</div>
 </main>`,
 `<main class="poster paper">${brand}<div class="page-no">DISCOVER / 04</div>
   <h1 style="position:absolute;left:76px;top:210px;font-size:104px">把设备，<br>连成脉络。</h1>
   <div class="small-label" style="left:80px;top:545px;color:#748071">网段探测示意 / 本地测试</div>
   <svg style="position:absolute;left:0;top:630px" width="1080" height="560" viewBox="0 0 1080 560" fill="none"><path d="M80 90H450V330H970M450 90H970" stroke="#89977c" stroke-width="2"/><circle cx="450" cy="90" r="13" fill="#263d28"/><circle cx="970" cy="90" r="14" fill="#8baa59"/><circle cx="970" cy="330" r="12" fill="#c1c9b7"/><circle cx="970" cy="90" r="44" stroke="#a2b783" stroke-width="1"/><path d="M80 420H970" stroke="#c0c8b6" stroke-dasharray="3 8"/></svg>
   <div class="mono" style="position:absolute;left:80px;top:649px;font-size:36px;letter-spacing:-1px">127.0.0.0/30</div>
   <div style="position:absolute;left:510px;top:762px;font-size:37px">127.0.0.1</div><div class="fine" style="left:514px;top:823px;color:#546e3e">在线 · 开放端口 8080</div>
   <div style="position:absolute;left:510px;top:1002px;font-size:37px;color:#929a8a">127.0.0.2</div><div class="fine" style="left:514px;top:1063px;color:#929a8a">未响应</div>
   <div class="small-label" style="left:80px;top:1230px;color:#748071">真实界面 / 设备发现结果</div>
   ${crop('04-lan',40,949,1000,420,80,1280,920,'round shadow')}
   <h2 style="position:absolute;left:80px;top:1750px;font-size:41px;letter-spacing:0">从一个网段，了解网络里的设备。</h2>
   <div class="fine" style="left:80px;top:1840px;color:#7b8677">网段探测 · 设备发现 · 设备档案</div>
 </main>`,
 `<main class="poster paper">${brand}<div class="page-no">HISTORY / 05</div>
   <div style="position:absolute;left:64px;top:210px;font-size:172px;letter-spacing:-12px;font-weight:300;line-height:1.1">留存。</div>
   <div style="position:absolute;left:80px;top:455px;font-size:42px;letter-spacing:1px">每一次诊断。</div>
   <div style="position:absolute;left:94px;top:655px;height:620px;width:1px;background:#aebba1"></div>
   <div class="mono" style="position:absolute;left:72px;top:640px;font-size:17px;line-height:1;background:#f2f2ec;padding:10px 0;color:#73836b">16:04</div>
   <div class="mono" style="position:absolute;left:72px;top:873px;font-size:17px;line-height:1;background:#f2f2ec;padding:10px 0;color:#73836b">16:03</div>
   <div class="mono" style="position:absolute;left:72px;top:1106px;font-size:17px;line-height:1;background:#f2f2ec;padding:10px 0;color:#73836b">16:02</div>
   ${crop('05-history',40,565,1000,940,195,585,810,'round')}
   <div style="position:absolute;left:0;top:1450px;width:1080px;height:470px;background:#151b18;color:#f2f2e9;padding:67px 77px"><h2 style="font-size:78px;line-height:1.2;letter-spacing:-3px">留下过程。<br><span style="color:#c8e8a1">下次更从容。</span></h2><div style="position:absolute;left:80px;right:80px;bottom:49px;border-top:1px solid #8a9c7e55;padding-top:25px;font-size:20px;color:#a4b29b;display:flex;justify-content:space-between"><span>本机保存</span><span>再次扫描</span><span>CSV / JSON 导出</span></div></div>
 </main>`
];
(async()=>{
 fs.mkdirSync(path.join(out,'artwork'),{recursive:true});fs.mkdirSync(path.join(out,'source'),{recursive:true});
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 const page=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
 for(let i=0;i<layouts.length;i++){
  const html=`<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>${shared}</style>${layouts[i]}</html>`;
  fs.writeFileSync(path.join(out,'source',keys[i]+'.html'),html);
  await page.setContent(html);await page.evaluate(()=>document.fonts.ready);
  const file=path.join(out,'artwork',keys[i]+'.png');await page.screenshot({path:file});
  const meta=await sharp(file).metadata();if(meta.width!==1080||meta.height!==1920||fs.statSync(file).size>5000000)throw Error('Invalid export '+file);
  console.log(keys[i]+': '+fs.statSync(file).size+' bytes');
 }
 await browser.close();
 const tiles=await Promise.all(keys.map(async(k,i)=>({input:await sharp(path.join(out,'artwork',k+'.png')).resize(324,576).toBuffer(),left:i*324,top:0})));
 await sharp({create:{width:1620,height:576,channels:3,background:'#f2f2ec'}}).composite(tiles).png().toFile(path.join(out,'preview.png'));
})();
