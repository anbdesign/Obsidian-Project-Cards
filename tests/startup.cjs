const assert = require('node:assert/strict');
const {test} = require('node:test');
const {buildSync} = require('esbuild');
const {runInNewContext} = require('node:vm');

const bundle = buildSync({
  entryPoints:['src/main.ts'], bundle:true, platform:'node', external:['obsidian'], write:false
}).outputFiles[0].text;
const tick = ()=>new Promise(resolve=>setImmediate(resolve));

function setup(load) {
  const notices = [], saves = [], events = {}, cleanup = [];
  const obsidian = {
    Notice:class { constructor(message) { notices.push(message); } },
    Plugin:class {}, BasesView:class {}, TFolder:class {}, Modal:class {},
    AbstractInputSuggest:class {}, PluginSettingTab:class {}
  };
  const mod = {exports:{}};
  runInNewContext(bundle,{module:mod, require:()=>obsidian, console:{error(){}}});
  const plugin = new mod.exports.default();
  const on = (event,fn)=>{ events[event]=fn; };
  Object.assign(plugin,{
    app:{workspace:{on},vault:{on}}, loadData:load, saveData:async data=>{ saves.push(data); },
    register:fn=>cleanup.push(fn), registerEvent(){}, addSettingTab(){},
    registerBasesView(type){ this.view = type; }
  });
  plugin.onload();
  return {plugin,notices,saves,unload:()=>cleanup.forEach(fn=>fn()),
    rename:(old,path)=>events.rename(Object.assign(new obsidian.TFolder(),{path}),old)};
}

test('registers before settings resolve and replays early renames in order',async ()=>{
  let resolve;
  const {plugin,rename,saves} = setup(()=>new Promise(done=>{ resolve=done; }));
  assert.equal(plugin.view,'project-cards');
  rename('Work','Tmp');
  rename('Tmp','New');
  assert.equal(await plugin.assign('Other','cube'),false);
  assert.equal(saves.length,0);
  resolve({icons:{'Work/Sub':'heart'},colors:{Work:'#123456'}});
  await tick();
  assert.equal(saves.length,1);
  assert.equal(saves[0].icons['New/Sub'],'heart');
  assert.equal(saves[0].colors.New,'#123456');
});

test('read failures allow viewing, protect data and recover on retry',async ()=>{
  const fail = async ()=>{ throw Error('offline'); };
  const {plugin,notices,saves} = setup(fail);
  await tick();
  assert.equal(plugin.view,'project-cards');
  assert.equal(notices.length,1);
  plugin.loadData = async ()=>({icons:{A:'heart'}});
  assert.equal(await plugin.assign('B','cube'),false);
  await tick();
  assert.equal(saves.length,0);
  assert.equal(plugin.icons.get('A'),'heart');
  plugin.loadData = fail;
  await plugin.onExternalSettingsChange();
  assert.equal(plugin.icons.get('A'),'heart');
});

test('stale and unloaded reads cannot replace newer settings or trigger notices',async ()=>{
  let resolve;
  const {plugin,unload,notices} = setup(()=>new Promise(done=>{ resolve=done; }));
  plugin.loadData = async ()=>({icons:{A:'cube'}});
  await plugin.onExternalSettingsChange();
  resolve({icons:{A:'heart'}});
  await tick();
  assert.equal(plugin.icons.get('A'),'cube');
  plugin.loadData = async ()=>{ throw Error('offline'); };
  const pending = plugin.onExternalSettingsChange();
  unload();
  await pending;
  assert.equal(notices.length,0);
});

test('failed save restores the previous icon and color',async ()=>{
  const {plugin,notices} = setup(async ()=>({icons:{A:'cube'},colors:{A:'#123456'}}));
  await tick();
  plugin.saveData = async ()=>{ throw Error('read only'); };
  assert.equal(await plugin.assign('A','heart'),false);
  assert.equal(plugin.icons.get('A'),'cube');
  assert.equal(plugin.colors.get('A'),'#123456');
  assert.equal(notices.length,1);
});
