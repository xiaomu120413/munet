// Landscape store artwork. Each device uses its own captured UI and crop map.
const fs=require('fs'),path=require('path'),sharp=require('sharp'),crypto=require('crypto');
const {chromium}=require('playwright');
const device=process.argv[2]||'tablet';
if(!['tablet','pc'].includes(device))throw Error('Expected tablet or pc');
const root=path.resolve(__dirname,'../dist/store-'+device);
const keys=['01-network','02-ping','03-ports','04-lan','05-history'];
const config=device==='tablet'?{
 width:2880,height:1920,
 hero:[0,78,2880,1772],pingConfig:[432,198,2400,337],pingTable:[432,802,2400,520],
 portConfig:[432,198,2400,574],portTable:[432,897,2400,247],
 lan:[432,198,2400,650],historyHeader:[432,80,2400,350],historyTable:[432,470,2400,490]
}:JSON.parse(fs.readFileSync(path.join(root,'capture-map.json'),'utf8'));
const images=Object.fromEntries(keys.map(k=>[k,'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'raw',k+'.jpeg')).toString('base64')]));
function shot(key,map,x,y,w,extra=''){
 const [sx,sy,sw,sh]=config[map],r=w/sw;
 return `<div class="capture ${extra}" style="left:${x}px;top:${y}px;width:${w}px;height:${sh*r}px"><img src="${images[key]}" style="width:${config.width*r}px;height:${config.height*r}px;left:${-sx*r}px;top:${-sy*r}px"></div>`;
}
const tag=device==='tablet'?'TABLET':'PC / 2-IN-1';
const brand=`<div class="brand">木络 <span>MuNet</span></div>`;
function index(n){return `<div class="index">${tag} / 0${n}</div>`;}
const css=`
 *{box-sizing:border-box}html,body{margin:0;width:1920px;height:1080px;overflow:hidden}body{font-family:'Microsoft YaHei','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;background:#f2f2ec;color:#171d1a}
 .poster{position:relative;width:1920px;height:1080px;overflow:hidden}.ink{background:#151b18;color:#f3f3ea}.paper{background:#f2f2ec;color:#171d1a}
 .brand{position:absolute;left:80px;top:58px;font-size:23px;letter-spacing:3px;z-index:8}.brand span{font:500 26px Arial;letter-spacing:-.5px;margin-left:17px}.index{position:absolute;right:80px;top:66px;font:14px 'Bahnschrift';letter-spacing:3px;color:#8d998c;z-index:9}
 .capture{position:absolute;overflow:hidden;z-index:4}.capture img{position:absolute;display:block;max-width:none}.round{border-radius:18px}.shadow{box-shadow:0 25px 60px #0002}
 h1,h2,p{margin:0}h1,h2{font-weight:300;letter-spacing:-4px;line-height:1.18}.lime{color:#d0ef9b}.mono{font-family:'Bahnschrift','Consolas',monospace}.fine{position:absolute;font-size:20px;line-height:1.9;color:#81917d;letter-spacing:.5px}.label{position:absolute;font:15px 'Bahnschrift';letter-spacing:2px;color:#87977f;z-index:5}.rule{position:absolute;height:1px;background:currentColor;opacity:.2}
`;
const tablet=[
 `<main class="poster ink">${brand}${index(1)}
  <div style="position:absolute;left:65px;top:195px;font:500 196px Arial;letter-spacing:-17px">MuNet</div>
  <h1 style="position:absolute;left:80px;top:466px;font-size:83px">把网络，<br>看得更开。</h1>
  <div class="label lime" style="left:83px;top:758px;line-height:1.8">NETWORK IN FOCUS<br>FOR TABLET</div>
  ${shot('01-network','hero',800,190,1040,'round')}
  <div class="fine" style="left:805px;top:885px;color:#9fad96">本机网络信息与网卡列表，在大屏上一并展开。</div>
  <div class="rule" style="left:80px;right:80px;top:970px"></div>
  <div class="fine" style="left:80px;top:997px;color:#a2af99">网络信息 / TCP Ping / 端口扫描 / 设备发现</div>
 </main>`,
 `<main class="poster paper">${brand}${index(2)}
  <h1 style="position:absolute;left:80px;top:210px;font-size:79px">连接状态，<br>一测便知。</h1>
  <div class="mono" style="position:absolute;left:62px;top:536px;font-size:247px;letter-spacing:-16px">4<span style="color:#a0ab98">/</span>4</div>
  <div class="fine" style="left:86px;top:837px">本次探测 · 全部收到回应</div>
  <div style="position:absolute;left:610px;top:178px;width:3px;height:590px;background:#c7e99a"></div>
  ${shot('02-ping','pingConfig',660,178,1180,'round')}
  ${shot('02-ping','pingTable',660,398,1180,'round shadow')}
  <h2 style="position:absolute;left:660px;top:740px;font-size:44px;letter-spacing:0">结果逐行展开，连接状态清楚呈现。</h2>
  <div class="fine" style="left:660px;top:828px">单次与持续探测 · 连接耗时 · 统计结果</div>
  <div class="label" style="left:660px;top:989px">TCP / 127.0.0.1:8080 · 本地演示</div>
 </main>`,
 `<main class="poster ink">${brand}${index(3)}
  <div class="label lime" style="left:82px;top:180px">OPEN PORT · 本地演示</div>
  <div class="mono" style="position:absolute;left:48px;top:196px;font-size:258px;letter-spacing:-17px">:8080</div>
  <h1 style="position:absolute;left:1170px;top:200px;font-size:77px">端口，<br><span class="lime">看得更透。</span></h1>
  ${shot('03-ports','portTable',80,535,1760,'round')}
  <div class="fine" style="left:85px;top:824px;color:#a1af97">常用预设<br>自定义范围<br>并发与超时设置</div>
  ${shot('03-ports','portConfig',870,770,970,'round')}
  <div class="label" style="left:85px;top:1014px">真实界面 / 扫描结果与扫描配置</div>
 </main>`,
 `<main class="poster paper">${brand}${index(4)}
  <h1 style="position:absolute;left:80px;top:189px;font-size:85px">把设备，<br>连成脉络。</h1>
  <div class="label" style="left:84px;top:438px">网段探测示意 / 本地测试</div>
  <svg style="position:absolute;left:860px;top:180px" width="1000" height="330" viewBox="0 0 1000 330" fill="none"><path d="M20 80H400V240H930M400 80H930" stroke="#89977c" stroke-width="2"/><circle cx="400" cy="80" r="9" fill="#263d28"/><circle cx="930" cy="80" r="12" fill="#8baa59"/><circle cx="930" cy="240" r="10" fill="#c1c9b7"/><circle cx="930" cy="80" r="33" stroke="#a2b783"/></svg>
  <div class="mono" style="position:absolute;left:884px;top:205px;font-size:28px">127.0.0.0/30</div>
  <div style="position:absolute;left:1300px;top:290px;font-size:28px">127.0.0.1 <span style="font-size:18px;color:#6a854b">在线 · 8080</span></div>
  <div style="position:absolute;left:1300px;top:450px;font-size:28px;color:#9aa38f">127.0.0.2 <span style="font-size:18px">未响应</span></div>
  ${shot('04-lan','lan',80,550,1760,'round shadow')}
 </main>`,
 `<main class="poster paper">${brand}${index(5)}
  <div style="position:absolute;left:65px;top:210px;font-size:167px;letter-spacing:-12px;font-weight:300">留存。</div>
  <div style="position:absolute;left:85px;top:470px;font-size:40px">每一次诊断。</div>
  <div style="position:absolute;left:94px;top:650px;width:1px;height:258px;background:#a6b299"></div>
  <div class="fine" style="left:126px;top:647px;line-height:3.3">发现设备<br>扫描端口<br>回看记录</div>
  ${shot('05-history','historyHeader',660,147,1180,'round')}
  ${shot('05-history','historyTable',660,365,1180,'round')}
  <div style="position:absolute;left:660px;top:707px;width:1260px;height:373px;background:#151b18;color:#f2f2e9;padding:52px 55px"><h2 style="font-size:62px;line-height:1.2">留下过程。<br><span class="lime">下次更从容。</span></h2><div style="position:absolute;bottom:43px;left:60px;font-size:21px;color:#a1af96">本机保存　 /　 再次扫描　 /　 CSV · JSON 导出</div></div>
 </main>`
];
// PC gives wide tables more room and uses denser horizontal reading paths.
const pc=[
 `<main class="poster ink">${brand}${index(1)}
  <div style="position:absolute;left:65px;top:188px;font:500 213px Arial;letter-spacing:-18px">MuNet</div>
  <h1 style="position:absolute;left:80px;top:487px;font-size:75px">你的网络，<br>尽在眼前。</h1>
  <div class="label lime" style="left:85px;top:755px">A CLEARER VIEW / DESKTOP</div>
  ${shot('01-network','hero',820,180,1020,'round')}
  <div class="fine" style="left:825px;top:940px;color:#a2af99">桌面侧栏与宽屏布局，让网络信息有序展开。</div>
  <div class="fine" style="left:85px;top:1000px;color:#a2af99">网络信息 / 连通探测 / 端口扫描 / 设备发现</div>
 </main>`,
 `<main class="poster paper">${brand}${index(2)}
  <div class="mono" style="position:absolute;left:57px;top:176px;font-size:258px;letter-spacing:-18px">4<span style="color:#a0ab98">/</span>4</div>
  <h1 style="position:absolute;left:690px;top:200px;font-size:79px">连接状态，<br>用结果说话。</h1>
  <div class="fine" style="left:85px;top:468px">本次探测 · 全部收到回应</div>
  ${shot('02-ping','pingTable',80,580,1760,'round shadow')}
  <div class="fine" style="left:85px;top:990px">每次探测的结果、耗时与时间，在宽屏表格中逐行呈现。</div>
  <div class="label" style="right:80px;top:1005px">127.0.0.1:8080 · 本地演示</div>
 </main>`,
 `<main class="poster ink">${brand}${index(3)}
  <div class="label lime" style="left:84px;top:188px">OPEN PORT · 本地演示</div>
  <div class="mono" style="position:absolute;left:47px;top:210px;font-size:274px;letter-spacing:-18px">:8080</div>
  <h1 style="position:absolute;left:1165px;top:232px;font-size:73px">端口状态，<br><span class="lime">清楚呈现。</span></h1>
  ${shot('03-ports','portTable',810,625,1030,'round')}
  <div class="mono" style="position:absolute;left:80px;top:640px;font-size:110px">36</div><div class="fine" style="left:85px;top:794px;color:#a2af99">常用预设端口</div>
  <div class="mono" style="position:absolute;left:395px;top:640px;font-size:110px">128</div><div class="fine" style="left:400px;top:794px;color:#a2af99">并发数</div>
  <div class="label" style="left:85px;top:1005px">当前演示配置 / 超时 1500 ms</div><div class="label" style="left:815px;top:1005px">扫描结果 / 端口 · 状态 · 常见服务</div>
 </main>`,
 `<main class="poster paper">${brand}${index(4)}
  <div class="label" style="left:85px;top:181px">网段探测示意 / 本地测试</div>
  <svg style="position:absolute;left:80px;top:225px" width="800" height="470" viewBox="0 0 800 470" fill="none"><path d="M20 90H290V340H740M290 90H740" stroke="#89977c" stroke-width="2"/><circle cx="290" cy="90" r="10" fill="#263d28"/><circle cx="740" cy="90" r="13" fill="#8baa59"/><circle cx="740" cy="340" r="11" fill="#c1c9b7"/><circle cx="740" cy="90" r="35" stroke="#a2b783"/></svg>
  <div class="mono" style="position:absolute;left:105px;top:250px;font-size:25px">127.0.0.0/30</div>
  <div style="position:absolute;left:405px;top:349px;font-size:28px">127.0.0.1</div><div class="fine" style="left:409px;top:400px">在线 · 开放端口 8080</div>
  <div style="position:absolute;left:405px;top:600px;font-size:28px;color:#9aa38f">127.0.0.2</div><div class="fine" style="left:409px;top:650px;color:#9aa38f">未响应</div>
  <h1 style="position:absolute;left:80px;top:800px;font-size:64px">一个网段，<br>一张清楚的设备清单。</h1>
  ${shot('04-lan','lan',960,300,880,'round shadow')}
  <div class="mono" style="position:absolute;left:948px;top:540px;font-size:190px;letter-spacing:-9px">01</div><div class="fine" style="left:1240px;top:623px;color:#6c8061;font-size:23px">台设备在线<br>本次本地演示</div>
  <div class="fine" style="left:965px;top:890px">发现设备 · 查看开放端口 · 留存设备档案</div>
 </main>`,
 `<main class="poster paper">${brand}${index(5)}
  <h1 style="position:absolute;left:80px;top:191px;font-size:88px">留下过程。<br><span style="color:#73896a">下次更从容。</span></h1>
  <div class="mono" style="position:absolute;right:85px;top:191px;font-size:69px;line-height:1.05;color:#879d76;text-align:right">CSV<br>JSON</div>
  <div class="fine" style="right:85px;top:367px">需要时，导出整理。</div>
  ${shot('05-history','historyTable',80,555,1760,'round shadow')}
  <div style="position:absolute;left:0;bottom:0;width:1920px;height:119px;background:#151b18;color:#a2af99;padding:43px 85px;font-size:23px;letter-spacing:1px">本机保存　 /　 分类查看　 /　 再次扫描　 /　 CSV · JSON 导出</div>
 </main>`
];
(async()=>{
 fs.mkdirSync(path.join(root,'artwork'),{recursive:true});fs.mkdirSync(path.join(root,'source'),{recursive:true});
 const sources=[];
 for(const key of keys){
  const file=path.join(root,'raw',key+'.jpeg'),meta=await sharp(file).metadata();
  if(meta.width!==config.width||meta.height!==config.height)throw Error('Capture dimensions differ from crop map: '+file);
  sources.push({file:'raw/'+key+'.jpeg',width:meta.width,height:meta.height,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
 }
 for(const [name,rect] of Object.entries(config).filter(([k])=>!['width','height'].includes(k))){
  if(!Array.isArray(rect)||rect.length!==4)throw Error('Invalid crop: '+name);
  const [x,y,w,h]=rect;if(x<0||y<0||w<=0||h<=0||x+w>config.width||y+h>config.height)throw Error('Crop outside capture: '+name);
 }
 fs.writeFileSync(path.join(root,'source-manifest.json'),JSON.stringify({device,output:{width:1920,height:1080},sources,crops:config},null,2));
 const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const layouts=device==='tablet'?tablet:pc;
 for(let i=0;i<keys.length;i++){
  const html=`<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><style>${css}</style>${layouts[i]}</html>`;
  fs.writeFileSync(path.join(root,'source',keys[i]+'.html'),html);await page.setContent(html);await page.evaluate(()=>document.fonts.ready);
  const file=path.join(root,'artwork',keys[i]+'.png');await page.screenshot({path:file});
  const m=await sharp(file).metadata();if(m.width!==1920||m.height!==1080||fs.statSync(file).size>5000000)throw Error('Invalid export '+file);console.log(device+'/'+keys[i]+': '+fs.statSync(file).size+' bytes');
 }
 await browser.close();
 const tiles=await Promise.all(keys.map(async(k,i)=>({input:await sharp(path.join(root,'artwork',k+'.png')).resize(576,324).toBuffer(),left:(i%3)*576,top:Math.floor(i/3)*324})));
 tiles.push({input:Buffer.from(`<svg width="576" height="324" xmlns="http://www.w3.org/2000/svg"><rect width="576" height="324" fill="#e7e9de"/><text x="50" y="132" font-family="Arial" font-size="66" fill="#18231a" letter-spacing="-5">MuNet</text><path d="M52 174H524" stroke="#bac5ae"/><text x="52" y="215" font-family="Arial" font-size="14" letter-spacing="2" fill="#73866a">${device==='tablet'?'TABLET':'DESKTOP'} EDITION</text><text x="52" y="249" font-family="Arial" font-size="14" letter-spacing="2" fill="#73866a">5 IMAGES / 1920 x 1080</text></svg>`),left:1152,top:324});
 await sharp({create:{width:1728,height:648,channels:3,background:'#e7e9de'}}).composite(tiles).png().toFile(path.join(root,'preview.png'));
})();
