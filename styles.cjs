const fs = require('node:fs');
let css = fs.readFileSync('src/cards.css','utf8');
for (const [font,name] of [['nunito','PCNunito'],['dm-sans','PCDM']]) {
  const dir = 'node_modules/@fontsource-variable/'+font;
  const data = fs.readFileSync(dir+'/files/'+font+'-latin-wght-normal.woff2','base64');
  css += '\n/* '+fs.readFileSync(dir+'/LICENSE','utf8').replace(/[ \t]+$/gm,'')+' */\n';
  css += '@font-face{font-family:'+name+';font-weight:200 900;src:url(data:font/woff2;base64,'+data+') format("woff2")}\n';
}
fs.writeFileSync('styles.css',css);
