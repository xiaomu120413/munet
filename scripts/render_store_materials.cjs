// Rebuild the store artwork from unmodified emulator captures.
// NODE_PATH must point to a directory containing playwright and sharp.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const root = path.resolve(__dirname, '../dist/store-phone');
const pages = [
  ['01-network', 'NETWORK OVERVIEW', '网络状态', '一目了然', 'IP、网关、DNS，关键信息清晰呈现。', '本机网络 · Wi-Fi 信息 · 地址复制'],
  ['02-ping', 'TCP CONNECTIVITY', '连接是否畅通', '测一下就知道', 'TCP 连通性探测，让排查更有依据。', '单次 / 持续探测 · 耗时统计'],
  ['03-ports', 'PORT SCANNER', '开放端口', '清晰掌握', '从常用预设到自定义范围，按需探测。', '端口预设 · 自定义范围 · 实时进度'],
  ['04-lan', 'LOCAL DISCOVERY', '局域网络', '有迹可循', '发现网段设备，查看地址与设备档案。', '网段探测 · 设备发现 · 设备档案'],
  ['05-history', 'SCAN HISTORY', '每次诊断', '都有记录', '本机保存，随时回看，也能再次扫描。', '分类查看 · 再次扫描 · CSV / JSON 导出']
];
function uri(file) { return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`; }
(async () => {
  const browser = await chromium.launch({headless:true,channel:'msedge'});
  const page = await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  fs.mkdirSync(path.join(root,'artwork'),{recursive:true});
  const icon = uri(path.resolve(__dirname,'../AppScope/resources/base/media/app_icon.png'));
  for (let i=0; i<pages.length; i++) {
    const [key,eyebrow,a,b,sub,foot] = pages[i];
    const capture=path.join(root,'raw',key+'.jpeg');
    if(!fs.existsSync(capture)) throw Error('Missing real capture: '+capture);
    const sourceSize=await sharp(capture).metadata();
    if(sourceSize.width!==1080 || sourceSize.height!==1920) throw Error('Expected a 1080x1920 capture: '+capture);
    const src = `data:image/jpeg;base64,${fs.readFileSync(capture).toString('base64')}`;
    const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;overflow:hidden;font-family:'Microsoft YaHei','Segoe UI',sans-serif;color:#152c4a;background:#f0f4fa}
      .canvas{position:relative;width:1080px;height:1920px;background:radial-gradient(ellipse at 92% 60%,#d3e3fb88,transparent 60%),linear-gradient(150deg,#fbfcfe,#edf3fb)}
      .brand{position:absolute;top:58px;left:72px;display:flex;align-items:center;gap:15px;font-size:28px;font-weight:600;letter-spacing:2px}.brand img{width:48px;height:48px;border-radius:12px}.brand span{font-family:'Segoe UI';font-weight:400;letter-spacing:3px;font-size:19px;color:#74849a;margin-left:5px}
      .num{position:absolute;right:72px;top:70px;font:17px 'Segoe UI';letter-spacing:4px;color:#7d8da2}
      .copy{position:absolute;top:158px;left:80px;right:50px}.eyebrow{color:#3c71c4;font:600 17px 'Segoe UI';letter-spacing:4px;margin-bottom:22px}h1{font-size:76px;line-height:1.24;font-weight:700;letter-spacing:-2px;margin:0}h1 em{font-style:normal;color:#2b65bd}p{font-size:25px;letter-spacing:.6px;line-height:1.5;margin:22px 0 0;color:#6b7b91}
      .orbit{position:absolute;left:-140px;top:680px;width:1360px;height:1360px;border-radius:50%;border:1px solid #c7d6ea66}.orbit:after{content:'';position:absolute;inset:88px;border:1px solid #c7d6ea66;border-radius:50%}
      .device{position:absolute;top:482px;left:179px;width:722px;padding:10px;background:linear-gradient(135deg,#314157,#101c2b 60%,#52647a);border-radius:45px;box-shadow:0 45px 75px #17375b24,0 9px 22px #17375b14}
      .device img{display:block;width:702px;height:1248px;object-fit:contain;background:#fff;border-radius:35px}
      .footer{position:absolute;left:80px;right:80px;bottom:73px;border-top:1px solid #cbd7e6;padding-top:25px;display:flex;justify-content:space-between;align-items:center;font-size:20px;color:#63778e}.footer b{font:14px 'Segoe UI';letter-spacing:3px;color:#8091a5}
    </style><div class="canvas"><div class="orbit"></div><div class="brand"><img src="${icon}">木络 <span>MuNet</span></div><div class="num">0${i+1} / 05</div><div class="copy"><div class="eyebrow">${eyebrow}</div><h1>${a}<br><em>${b}</em></h1><p>${sub}</p></div><div class="device"><img src="${src}"></div><div class="footer"><span>${foot}</span><b>HARMONYOS</b></div></div></html>`;
    fs.writeFileSync(path.join(root,'artwork',key+'.html'),html);
    await page.setContent(html); await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(root,'artwork',key+'.png')});
    const output=path.join(root,'artwork',key+'.png');
    const outputSize=await sharp(output).metadata();
    if(outputSize.width!==1080 || outputSize.height!==1920 || fs.statSync(output).size>=5000000) throw Error('Invalid store export: '+output);
    console.log(key+': 1080x1920, '+fs.statSync(output).size+' bytes');
  }
  await browser.close();
  const thumbs=await Promise.all(pages.map(async([key])=>({input:await sharp(path.join(root,'artwork',key+'.png')).resize(324,576).toBuffer()})));
  await sharp({create:{width:1620,height:576,channels:3,background:'#e8eef6'}}).composite(thumbs.map((s,i)=>({...s,left:i*324,top:0}))).png().toFile(path.join(root,'preview.png'));
  console.log('Rendered 5 store images and preview at '+root);
})();
