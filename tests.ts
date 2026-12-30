import assert from 'node:assert/strict';
import { countdown, darkCountdown, luminance, ink, today, project } from './src/model';
import { geometry, rows } from './src/layout';
import { options, settings } from './src/options';

const config = (fields={})=>settings({get:k=>fields[k],getAsPropertyId:k=>fields[k]} as any);
const s=config();
assert.equal(s.useObsidianFont,false);
assert.equal(config({useObsidianFont:true}).useObsidianFont,true);
assert.equal(config({useObsidianFont:false}).useObsidianFont,false);
const layoutOptions=options({get:()=>undefined} as any).find(group=>group.displayName==='Layout');
const fontToggle=layoutOptions?.items.find(item=>item.key==='useObsidianFont');
assert.equal(fontToggle?.type,'toggle');
assert.equal(fontToggle?.default,false);
const current=today(new Date(2026,2,7,23,59));
for (const [delta,tone] of [[-2,'urgent'],[0,'urgent'],[1,'urgent'],[2,'soon'],[7,'soon'],[8,'neutral']] as const) {
  assert.deepEqual(countdown('2026-03-'+String(7+delta).padStart(2,'0'),current,s),{days:delta,tone,ordinal:current+delta});
}
for (const raw of ['','null','2026-02-29','2026-13-01','text']) assert.equal(countdown(raw,current,s),undefined);
assert.equal(countdown('2026-03-10T16:00',current,config({urgent:3}))?.tone,'urgent');
assert.equal(ink('#FFFFFF'),'#000');
assert.equal(ink('#000000'),'#fff');
assert.equal(darkCountdown(s.colors.soon),s.colors.soon);
for (const color of [...Object.values(s.colors),'#000000','#ffffff','#252527','#808080']) {
  const dark=darkCountdown(color);
  assert.match(dark,/^#[0-9a-f]{6}$/i);
  assert.ok((luminance(dark)+0.05)/(luminance('#252527')+0.05)>=3);
  for (const fill of [color,dark]) {
    const lum=luminance(fill);
    assert.ok((ink(fill)==='#fff'?1.05/(lum+0.05):(lum+0.05)/0.05)>=4.5);
  }
}
assert.equal(config({urgentColor:'bad'}).colors.urgent,s.colors.urgent);
assert.equal(config({inlineRatio:'16:9'}).ratio,16/9);
const sample = {file:{path:'A.md',basename:'A'},getValue:k=>({'note.stage':'Waiting','formula.Image':'![[Cover.png|200]]','note.priority':'2','note.deadline':'2026-03-07'})[k]};
const mock = {metadataCache:{getFileCache:()=>null,getFirstLinkpathDest:x=>x},vault:{getResourcePath:x=>x}};
const mapped = config({statusProperty:'note.stage',blockedValue:'waiting',image:'formula.Image',showPriority:false,showDeadline:false});
assert.deepEqual(project(mock,sample,mapped,current,false),{path:'A.md',title:'A',image:'Cover.png',blocked:true,priority:'',todos:'',due:undefined});
function todos(raw:string) {
  const entry = {...sample,getValue:key=>key==='note.Todos' ? raw : sample.getValue(key)};
  return project(mock,entry,mapped,current,false).todos;
}
const things = 'things:///show?id=Test123';
assert.equal(todos(' '+things+' '),things);
assert.equal(todos('[Tasks]('+things+')'),things);
assert.equal(todos('https://example.com/list'),'https://example.com/list');
for (const raw of ['','null','tasks','https://','javascript:alert(1)']) assert.equal(todos(raw),'');
const position = (line:number)=>({start:{line}});
function cardBlocked(mobile:boolean,status:string,task=' ',tag='#Mac',line=3) {
  const cache = {
    listItems:[{task,position:position(3)}],
    tags:[{tag,position:position(line)}]
  };
  const app = { ...mock,metadataCache:{...mock.metadataCache,getFileCache:()=>cache} };
  const entry = {...sample,getValue:key=>key==='note.stage'?status:sample.getValue(key)};
  return project(app,entry,mapped,current,mobile).blocked;
}
assert.equal(cardBlocked(true,'active'),true);
assert.equal(cardBlocked(false,'waiting'),false);
assert.equal(cardBlocked(true,'',' ','#mac'),true);
assert.equal(cardBlocked(true,'active','x'),false);
assert.equal(cardBlocked(false,'waiting','x'),true);
assert.equal(cardBlocked(true,'active',' ','#MacBook'),false);
assert.equal(cardBlocked(true,'active',' ','#Mac',4),false);
for(const width of [220,300,355,370,748,814,1280]) {
  const g=geometry(width,13,s);
  if(width===300) assert.equal(g.columns,1);
  assert.ok(g.columns*g.cardWidth+(g.columns-1)*s.gap<=width+0.01);
  const count=10000;
  const height=Math.ceil(count/g.columns)*g.pitch;
  for(let scroll=0;scroll<=height;scroll+=47) {
    const range=rows(count,0,scroll,800,g);
    assert.ok(range.start<=Math.floor(scroll/g.pitch)*g.columns);
    assert.ok(range.end>=Math.min(count,Math.ceil((scroll+800)/g.pitch)*g.columns));
    assert.ok(range.end-range.start<120);
  }
}
console.log('Countdown, mappings, colors and 10,000-entry viewport checks passed.');

function auto(path:string, embeds:string[], mode='projects', image='', root='') {
  const entry = {file:{path},getValue:key=>key==='note.Image'?image:null};
  const app = {
    metadataCache:{
      getFirstLinkpathDest:link=>link==='missing.jpg'?null:link,
      getFileCache:()=>({embeds:embeds.map(link=>({link}))})
    },
    vault:mock.vault
  };
  return project(app,entry,config({coverMode:mode,categoryRoot:root}),current,false).image;
}
assert.equal(auto('Projects/Sub/A.md',['Note','doc.pdf','missing.jpg','first.JPG','next.png']),'first.JPG');
assert.equal(auto('Projects/A.md',['embed.webp'],'projects','[[manual.png]]'),'manual.png');
assert.equal(auto('House/A.md',['embed.webp'],'all'),'embed.webp');
assert.equal(auto('House/A.md',['embed.webp']),'House.png');
assert.equal(auto('Demo/Projects/A.md',['embed.svg'],'projects','','Demo'),'embed.svg');
assert.equal(auto('A.md',[]),'obsidian_logo.png');
for (const [folder,name] of Object.entries({
  Projects:'Projects','Plans & Trips':'Plans','Health & Fitness':'Health',House:'House',
  Financial:'Financial',Family:'Family',Music:'Music',Calendar:'Journal'
})) assert.equal(auto(folder+'/A.md',[]),name+'.png');
console.log('Automatic covers, category fallbacks and overrides passed.');

assert.equal(config().stripeOpacity,0);
assert.equal(config({stripeOpacity:0}).stripeOpacity,0);

import { folderIcon, previewIcon, previewRoot } from './src/folders';
import { remaining } from './src/card';
import { symbols } from './src/symbols';
const icons = new Map([['Work','heart'],['Work/Alpha','airplane']]);
assert.equal(folderIcon('Work/X.md','',icons),'heart');
assert.equal(folderIcon('Work/Alpha/B/C/D.md','',icons),'airplane');
assert.equal(folderIcon('Work/Alphabet/X.md','',icons),'heart');
assert.equal(folderIcon('Working/X.md','',icons),'folder');
icons.delete('Work/Alpha');
assert.equal(folderIcon('Work/Alpha/B/C/D.md','',icons),'heart');
assert.equal(folderIcon('Demo/Projects/A/B.md','Demo',icons),'cube');
const previewPath = 'Demo/Projects/Sub';
const preview = (roots:string[])=>previewIcon(previewPath,roots,icons);
assert.equal(preview([]),'folder');
assert.equal(preview(['Demo']),'cube');
assert.equal(preview(['Demo','']),'cube');
assert.equal(previewRoot(previewPath,['Demo/Pro','Other']),'');
assert.equal(previewRoot(previewPath,['Demo/Projects','Demo']),'Demo/Projects');
assert.equal(previewRoot('Projects',['Demo','Demo']),'Demo');
assert.equal(previewIcon(previewPath,['Demo'],new Map([['Demo','heart']])),'heart');
assert.equal(folderIcon('A.md','',icons),'folder');
assert.deepEqual([-2,-1,0,1,5].map(remaining),['2 days overdue','1 day overdue','Today','Tomorrow','5 days left']);
assert.equal(geometry(436,13,s).coverHeight,130);
assert.equal(geometry(436,13,s).height,144);
assert.equal(Object.keys(symbols).length,100);
assert.equal(new Set(Object.values(symbols)).size,100);
for (const glyph of Object.values(symbols)) {
  assert.equal([...glyph].length,1);
  assert.ok(glyph.codePointAt(0)! >= 0x100000 && glyph.codePointAt(0)! <= 0x10fffd);
}
console.log(Object.keys(symbols).length+' SF Symbols, inherited icons, overrides and dates passed.');

for (const [width,columns] of [[296,1],[632,2],[628,1]] as const) {
  const target = columns===2 ? 296 : 436;
  for (const ratio of [0.4,1,4]) {
    const g=geometry(width,17,{...s,width:target,ratio,gap:24});
    assert.equal(g.columns,columns);
    assert.ok(Math.abs(g.coverWidth/g.coverHeight-ratio)<1e-9);
    assert.ok(g.coverHeight<=g.height-2*g.inset);
    assert.ok(g.coverWidth+g.left+g.gapToImage+g.inset<g.cardWidth);
    if (width===628 && ratio===1) assert.equal(g.coverWidth,130);
  }
}
const square=geometry(280,17,config({inlineRatio:'1:1',squareCover:false,textScale:130}));
assert.equal(square.coverWidth,130);
assert.equal(square.coverHeight,130);
console.log('Mobile one- and two-column cover sizing passed.');

assert.equal(s.squareCover,false);
assert.equal(s.height,144);
assert.equal(geometry(436,17,config({cardHeight:'auto'})).height,192);
assert.equal(config({textScale:100}).textScale,1);
assert.deepEqual([144,166,192,224,256].map(height=>geometry(436,17,{...s,height}).inset),[7,9,10,13,15]);
assert.equal(s.textScale,0.85);
assert.equal(config({cardHeight:'bogus'}).height,144);
assert.equal(config({textScale:200}).textScale,1.3);
for (const height of [144,166,192,224,256]) {
  for (const width of [280,320,436,630]) {
    for (const squareCover of [true,false]) {
      const prefs=config({cardHeight:String(height),squareCover,inlineRatio:'16:9',textScale:130});
      const g=geometry(width,17,prefs);
      assert.equal(g.height,height);
      assert.equal(g.pitch,height+prefs.gap);
      assert.ok(Math.abs(g.coverWidth/g.coverHeight-(squareCover ? 1 : 16/9))<1e-9);
      const smallerText=geometry(width,17,{...prefs,textScale:0.8});
      assert.equal(g.coverWidth,smallerText.coverWidth);
      assert.equal(g.coverHeight,smallerText.coverHeight);
      assert.ok(g.coverHeight<=height-2*g.inset);
      assert.ok(g.lines>=1 && g.lines<=3);
    }
  }
}
console.log('Height presets, text scale and square image settings passed.');

import { matchingFolders, readAssignments } from './src/folders';
const paths=['Archive/House','House','House/Plans','Work/Houseboat','Work/Plans'];
assert.deepEqual(matchingFolders(paths,' HOUSE '),['House','Archive/House','Work/Houseboat','House/Plans']);
assert.deepEqual(matchingFolders(paths,'/work/pl'),['Work/Plans']);
assert.deepEqual(matchingFolders(paths,'plans hou'),['House/Plans']);
assert.deepEqual(matchingFolders(paths,'no match'),[]);
assert.deepEqual(matchingFolders(paths,''),[...paths].sort((a,b)=>a.localeCompare(b)));
assert.deepEqual([...readAssignments({Home:'heart',Bad:'unknown',Other:'constructor'})],[['Home','heart']]);
assert.equal(readAssignments(null).size,0);
console.log('Folder search, ranking and synced settings validation passed.');

import { iconGlyph, isGlyph } from './src/symbols';
assert.equal(iconGlyph('dollarsign.circle'),'\u{100597}');
assert.equal(iconGlyph('dollarsign.circle.fill'),'\u{100598}');
const customIcon = '\u{1002b0}';
assert.ok(isGlyph(customIcon));
assert.equal(iconGlyph('heart'),symbols.heart);
assert.equal(iconGlyph('★'),'★');
for (const bad of ['', ' ', 'ab', 'unknown.symbol','U+1002b0',customIcon+customIcon,'\ud800','\u200d','constructor']) {
  assert.equal(iconGlyph(bad),'');
}
const custom = readAssignments(JSON.parse(JSON.stringify({Home:customIcon,'Home/Work':'cube'})));
assert.equal(iconGlyph(folderIcon('Home/A/B.md','',custom)),customIcon);
assert.equal(folderIcon('Home/Work/B.md','',custom),'cube');
custom.delete('Home/Work');
assert.equal(folderIcon('Home/Work/B.md','',custom),customIcon);
console.log('Custom character validation, storage, inheritance and reset passed.');
assert.equal(isGlyph('dollarsign.circle'),false);

import { folderColor, palette, validColor } from './src/folders';
const colors = readAssignments({Projects:'#237852','Projects/Art':palette.Pink,Invalid:'red'},validColor);
assert.equal(colors.size,2);
assert.equal(folderColor('Projects/Art/Work/X.md',colors),palette.Pink);
assert.equal(folderColor('Projects/Art/',colors,true),'#237852');
assert.equal(folderColor('Projects/Artists/X.md',colors),'#237852');
assert.equal(folderColor('Projects/Plans & Trips/X.md',colors),'#237852');
assert.equal(folderColor('Demo/Projects/X.md',colors),palette.Orange);
assert.equal(folderColor('Demo/Plans & Trips/Sub/X.md',colors),palette.Blue);
assert.equal(folderColor('My Projects/X.md',colors),palette.Gray);
assert.equal(folderColor('File.md',colors),palette.Gray);
assert.equal(folderColor('Projects/X.md',readAssignments(undefined,validColor)),palette.Orange);
assert.equal(folderIcon('Projects/X.md','',new Map([['Projects','airplane']])),'airplane');
assert.equal(folderColor('Projects/X.md',new Map()),palette.Orange);
assert.equal(folderColor('Work/X.md',new Map()),palette.Gray);
assert.equal(validColor('#12345g'),false);
console.log('Folder color inheritance, defaults, overrides and validation passed.');

import { CoverImage } from './src/cover-image';
{
  const requests:string[] = [];
  const pending = new Map<number,()=>void>();
  let id = 0;
  const win = {
    setTimeout(fn:()=>void) { pending.set(++id,fn); return id; },
    clearTimeout(key:number) { pending.delete(key); }
  };
  const img = {
    hidden:false, onerror:null as null|(()=>void), onload:null as null|(()=>void),
    set src(value:string) { requests.push(value); },
    removeAttribute(name:string) { assert.equal(name,'src'); }
  };
  const cover = new CoverImage(img as any,win as any);
  const retry = ()=>{
    assert.equal(pending.size,1);
    const [key,fn] = [...pending][0];
    pending.delete(key);
    fn();
  };
  cover.update('a.png');
  img.onerror!();
  assert.equal(img.hidden,true);
  cover.update('a.png');
  assert.equal(requests.length,1);
  retry();
  assert.equal(img.hidden,false);
  img.onerror!();
  retry();
  img.onerror!();
  assert.equal(pending.size,0);
  assert.equal(requests.length,3);
  cover.update('a.png');
  img.onload!();
  cover.update('a.png');
  assert.equal(requests.length,4);
  assert.equal(img.hidden,false);
  cover.update('b.png');
  img.onerror!();
  cover.update('c.png');
  assert.equal(pending.size,0);
  img.onerror!();
  cover.update('');
  assert.equal(img.hidden,true);
  assert.equal(pending.size,0);
  cover.update('d.png');
  img.onerror!();
  cover.dispose();
  assert.equal(pending.size,0);
  assert.equal(img.onerror,null);
}
console.log('Bounded cover retries, refresh recovery and cleanup passed.');
