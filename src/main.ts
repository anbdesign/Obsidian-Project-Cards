import { BasesView, Plugin, QueryController, type BasesEntryGroup } from 'obsidian';
import { options, settings, type Settings } from './options';
import { ink, project, today } from './model';
import { geometry, rows } from './layout';
import { Card } from './card';

const type = 'project-cards';

export default class ProjectCards extends Plugin {
  onload() {
    this.registerBasesView(type,{
      name:'Project Cards',icon:'lucide-panels-top-left',options,
      factory:(controller,parent)=>new Grid(controller,parent)
    });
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

  constructor(controller:QueryController,parent:HTMLElement) {
    super(controller);
    this.root = parent.createDiv('pc-grid');
    this.surface = this.root.createDiv('pc-surface');
    const doc = parent.ownerDocument;
    const win = doc.defaultView!;
    const resize = new ResizeObserver(()=>this.schedule());
    resize.observe(this.root);
    this.registerDomEvent(this.root,'scroll',()=>this.schedule(),{passive:true});
    this.registerDomEvent(this.root,'click',evt=>{
      const card = (evt.target as HTMLElement).closest<HTMLElement>('.pc-card');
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
      resize.disconnect();
      win.cancelAnimationFrame(this.frame);
      win.clearTimeout(this.midnight);
      this.root.remove();
      this.cards.clear();
      this.headers.clear();
    });
  }

  onDataUpdated() {
    this.groups = this.data.groupedData;
    const s = this.s = settings(this.config);
    const style = this.root.style;
    style.setProperty('--pc-radius',s.radius+'px');
    style.setProperty('--pc-stripes',String(s.stripeOpacity));
    style.setProperty('--pc-opacity',String(s.opacity));
    style.setProperty('--pc-saturation',String(s.saturation));
    for (const [tone,color] of Object.entries(s.colors)) {
      style.setProperty('--pc-'+tone,color);
      style.setProperty('--pc-'+tone+'-ink',ink(color));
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
        if (!old || this.dirty) card.update(project(this.app,entry,s,this.current));
        cards.set(key,card);
        if (old && !this.dirty && !resized) continue;
        const el = card.el;
        el.style.top = top+Math.floor(i/g.columns)*g.pitch+'px';
        el.style.left = (i%g.columns)*(g.cardWidth+s.gap)+'px';
        el.style.width = g.cardWidth+'px';
        el.style.height = g.height+'px';
        el.style.setProperty('--pc-cover',g.coverHeight+'px');
        if (!old) this.surface.append(el);
      }
      top+=total*g.pitch;
    });
    for (const [key,card] of this.cards) if (!cards.has(key)) card.el.remove();
    for (const [index,header] of this.headers) if (!headers.has(index)) header.remove();
    this.surface.style.height = top+'px';
    this.cards = cards;
    this.headers = headers;
    this.dirty = false;
  }
}
