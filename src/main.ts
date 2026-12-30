import { BasesView, Notice, Platform, Plugin, TFolder, QueryController, type BasesEntryGroup } from 'obsidian';
import { options, settings, type Settings } from './options';
import { darkCountdown, ink, project, today } from './model';
import { geometry, rows } from './layout';
import { Card } from './card';

import { FolderSettings, IconPicker } from './picker';
import { folderColor, folderIcon, readAssignments, validColor, type Assignments } from './folders';

const type = 'project-cards';

export default class ProjectCards extends Plugin {
  icons:Assignments = new Map();
  colors:Assignments = new Map();
  private categoryRoots = new Map<Grid,string>();
  previewListeners = new Set<()=>void>();
  listeners = new Set<()=>void>();

  private state:'loading'|'ready'|'failed' = 'loading';
  private renames: Array<[string,string]> = [];

  private revision = 0;

  get openRoots() { return this.categoryRoots.values(); }

  setPreviewRoot(view:Grid, root?:string) {
    if (this.categoryRoots.get(view)===root) return;
    if (root===undefined) this.categoryRoots.delete(view);
    else this.categoryRoots.set(view,root);
    for (const refresh of this.previewListeners) refresh();
  }

  async assign(path:string, icon?:string, color?:string) {
    if (!this.canEdit()) return false;
    const previousIcon = this.icons.get(path);
    const previousColor = this.colors.get(path);
    if (icon) this.icons.set(path,icon);
    else this.icons.delete(path);
    if (color && validColor(color)) this.colors.set(path,color);
    else this.colors.delete(path);
    return this.persist(()=>{
      if (previousIcon) this.icons.set(path,previousIcon);
      else this.icons.delete(path);
      if (previousColor) this.colors.set(path,previousColor);
      else this.colors.delete(path);
    });
  }

  canEdit() {
    if (this.state==='ready') return true;
    if (this.state==='failed') void this.onExternalSettingsChange();
    new Notice('Project Cards is loading folder settings. Try again when they finish loading.');
    return false;
  }

  private async persist(rollback?:()=>void) {
    const revision = ++this.revision;
    for (const refresh of this.listeners) refresh();
    try {
      await this.saveData({icons:Object.fromEntries(this.icons), colors:Object.fromEntries(this.colors)});
      return true;
    } catch (error) {
      console.error('Project Cards could not save folder settings',error);
      if (revision===this.revision) {
        if (rollback) {
          rollback();
          for (const refresh of this.listeners) refresh();
        }
        new Notice('Project Cards could not save folder settings. Check vault storage and try again.');
      }
      return false;
    }
  }

  private renameFolder(old:string, next:string) {
    let changed = false;
    for (const map of [this.icons,this.colors]) {
      for (const [path,value] of [...map]) {
        if (path!==old && !path.startsWith(old+'/')) continue;
        map.delete(path);
        map.set(next+path.slice(old.length),value);
        changed = true;
      }
    }
    return changed;
  }

  async onExternalSettingsChange() {
    const revision = ++this.revision;
    this.state = 'loading';
    let data;
    try {
      data = await this.loadData();
    } catch (error) {
      if (revision!==this.revision) return;
      this.state = 'failed';
      console.error('Project Cards could not read folder settings',error);
      new Notice('Project Cards could not load folder settings. Open the folder icon picker to retry.');
      return;
    }
    // Ignore reads superseded by a sync notification or plugin unload.
    if (revision!==this.revision) return;
    this.icons = readAssignments(data?.icons);
    this.colors = readAssignments(data?.colors,validColor);
    this.state = 'ready';
    let changed = false;
    for (const [old,next] of this.renames) {
      if (this.renameFolder(old,next)) changed = true;
    }
    this.renames = [];
    if (changed) await this.persist();
    else for (const refresh of this.listeners) refresh();
  }

  onload() {
    this.register(()=>{ this.revision++; });
    this.addSettingTab(new FolderSettings(this.app,this));
    this.registerEvent(this.app.workspace.on('file-menu',(menu,file)=>{
      if (file instanceof TFolder && !file.isRoot()) menu.addItem(item=>item
        .setTitle('Project Cards folder icon…')
        .onClick(()=>{ if (this.canEdit()) new IconPicker(this,file.path).open(); }));
    }));
    this.registerEvent(this.app.vault.on('rename',(file,old)=>{
      if (!(file instanceof TFolder)) return;
      if (this.state!=='ready') this.renames.push([old,file.path]);
      else if (this.renameFolder(old,file.path)) void this.persist();
    }));
    this.registerBasesView(type,{
      name:'Project Cards',icon:'lucide-panels-top-left',options,
      factory:(controller,parent)=>new Grid(controller,parent,this)
    });
    // Restoring a Base must never wait on synced plugin data.
    void this.onExternalSettingsChange();
  }
}

class Grid extends BasesView {
  readonly type = type;
  private root:HTMLElement;
  private surface:HTMLElement;
  private cards = new Map<string,Card>();
  private headers = new Map<number,HTMLElement>();
  private groups:BasesEntryGroup[] = [];
  private s?:Settings;
  private current = today();
  private frame = 0;
  private midnight = 0;
  private dirty = false;
  private lastSize = '';

  constructor(controller:QueryController,parent:HTMLElement,private plugin:ProjectCards) {
    super(controller);
    const refreshIcons = ()=>this.schedule(true);
    plugin.listeners.add(refreshIcons);
    this.register(()=>plugin.listeners.delete(refreshIcons));
    // Checkbox edits can change card styling without changing any Base properties.
    this.registerEvent(this.app.metadataCache.on('changed',file=>{
      for (const card of this.cards.values()) {
        if (card.el.dataset.path===file.path) {
          this.schedule(true);
          break;
        }
      }
    }));
    this.root = parent.createDiv('pc-grid');
    this.surface = this.root.createDiv('pc-surface');
    const doc = parent.ownerDocument;
    const win = doc.defaultView!;
    const resize = new ResizeObserver(()=>this.schedule());
    resize.observe(this.root);
    this.registerDomEvent(this.root,'scroll',()=>this.schedule(),{passive:true});
    this.registerDomEvent(this.root,'click',evt=>{
      const card = (evt.target as HTMLElement).closest('.pc-note')?.parentElement;
      if (!card?.dataset.path) return;
      evt.preventDefault();
      void this.app.workspace.openLinkText(card.dataset.path,'',evt.metaKey || evt.ctrlKey);
    });
    const refresh = () => {
      win.clearTimeout(this.midnight);
      if (today()!==this.current) {
        this.current = today();
        this.schedule(true);
      }
      const next = new Date();
      next.setHours(24,0,0,50);
      this.midnight = win.setTimeout(refresh,next.getTime()-Date.now());
    };
    refresh();
    this.registerDomEvent(doc,'visibilitychange',refresh);
    this.registerDomEvent(win,'focus',refresh);
    this.register(()=>{
      plugin.setPreviewRoot(this,undefined);
      resize.disconnect();
      win.cancelAnimationFrame(this.frame);
      win.clearTimeout(this.midnight);
      this.root.remove();
      for (const card of this.cards.values()) card.remove();
      this.cards.clear();
      this.headers.clear();
    });
  }

  onDataUpdated() {
    this.groups = this.data.groupedData;
    const s = this.s = settings(this.config);
    this.plugin.setPreviewRoot(this,s.categoryRoot);
    const style = this.root.style;
    this.root.classList.toggle('pc-obsidian-font',s.useObsidianFont);
    style.setProperty('--pc-scale',String(s.textScale));
    style.setProperty('--pc-radius',s.radius+'px');
    style.setProperty('--pc-stripes',String(s.stripeOpacity));
    style.setProperty('--pc-opacity',String(s.opacity));
    style.setProperty('--pc-saturation',String(s.saturation));
    for (const [tone,color] of Object.entries(s.colors)) {
      style.setProperty('--pc-'+tone,color);
      style.setProperty('--pc-'+tone+'-ink',ink(color));
      const dark = darkCountdown(color);
      style.setProperty('--pc-'+tone+'-dark',dark);
      style.setProperty('--pc-'+tone+'-dark-ink',ink(dark));
    }
    this.schedule(true);
  }

  private schedule(dirty=false) {
    this.dirty ||= dirty;
    if (this.frame) return;
    this.frame = this.root.ownerDocument.defaultView!.requestAnimationFrame(()=>{
      this.frame = 0;
      this.draw();
    });
  }

  private draw() {
    const s = this.s;
    if (!s || !this.surface.clientWidth) return;
    const doc = this.root.ownerDocument;
    const font = parseFloat(doc.defaultView!.getComputedStyle(this.surface).fontSize);
    const g = geometry(this.surface.clientWidth,font,s);
    const style = this.surface.style;
    style.setProperty('--pc-inset',g.inset+'px');
    style.setProperty('--pc-left',g.left+'px');
    style.setProperty('--pc-gap-to-image',g.gapToImage+'px');
    style.setProperty('--pc-lines',String(g.lines));
    style.setProperty('--pc-no-priority',String(g.withoutPriority));
    style.setProperty('--pc-no-deadline',String(g.withoutDeadline));
    style.setProperty('--pc-photo-height',g.coverHeight+'px');
    const scroll = this.root.scrollTop, viewport = this.root.clientHeight;
    const size = [g.columns,g.cardWidth,g.height,s.gap].join('/');
    const resized = this.lastSize !== size;
    this.lastSize = size;
    const cards = new Map<string,Card>();
    const headers = new Map<number,HTMLElement>();
    let top = 0;
    this.groups.forEach((group,index)=>{
      if (!group.entries.length) return;
      if (group.hasKey() || this.groups.length>1) {
        const name = group.key?.toString() || 'Unassigned';
        const isStatus = [s.active,s.blocked].includes(name.trim().toLowerCase());
        if (!isStatus && top+36>=scroll && top<=scroll+viewport) {
          const header = this.headers.get(index) ?? this.surface.createDiv('pc-heading');
          header.style.top = top+'px';
          if (header.textContent!==name) header.textContent = name;
          headers.set(index,header);
        }
        if (!isStatus) top+=36;
      }
      const {start,end,total} = rows(group.entries.length,top,scroll,viewport,g);
      for (let i=start;i<end;i++) {
        const entry = group.entries[i];
        const key = index+'|'+entry.file.path;
        const old = this.cards.get(key);
        const card = old ?? new Card(doc);
        if (!old || this.dirty) card.update(project(this.app,entry,s,this.current,Platform.isMobile),
          folderIcon(entry.file.path,s.categoryRoot,this.plugin.icons),
          folderColor(entry.file.path,this.plugin.colors));
        cards.set(key,card);
        if (old && !this.dirty && !resized) continue;
        const el = card.el;
        el.style.top = top+Math.floor(i/g.columns)*g.pitch+'px';
        el.style.left = (i%g.columns)*(g.cardWidth+s.gap)+'px';
        el.style.width = g.cardWidth+'px';
        el.style.height = g.height+'px';
        el.style.setProperty('--pc-photo-width',g.coverWidth+'px');
        if (!old) this.surface.append(el);
      }
      top+=total*g.pitch;
    });
    for (const [key,card] of this.cards) if (!cards.has(key)) card.remove();
    for (const [index,header] of this.headers) if (!headers.has(index)) header.remove();
    this.surface.style.height = top+'px';
    this.cards = cards;
    this.headers = headers;
    this.dirty = false;
  }
}
