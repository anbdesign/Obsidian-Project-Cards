import { CoverImage } from './cover-image';
import { applyColor } from './folders';
import type { Project } from './model';
import { checklist, iconGlyph, isGlyph } from './symbols';

function label(el:HTMLElement, value:string) {
  if (el.textContent !== value) el.textContent = value;
}

const shortDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
export function remaining(days:number) {
  if (days===0) return 'Today';
  if (days===1) return 'Tomorrow';
  return days<0 ? -days+(days===-1?' day':' days')+' overdue' : days+' days left';
}

export class Card {
  readonly el:HTMLDivElement;
  private note:HTMLAnchorElement;
  private meta:HTMLElement;
  private todos:HTMLAnchorElement;
  private image:CoverImage;
  private title:HTMLElement;
  private priority:HTMLElement;
  private due:HTMLElement;
  private count:HTMLElement;
  private date:HTMLElement;
  private badge:HTMLElement;
  private glyph:HTMLElement;

  constructor(doc:Document) {
    this.el = doc.createElement('div');
    this.el.className = 'pc-card';
    this.note = this.el.createEl('a',{cls:'pc-note'});
    const body = this.el.createDiv('pc-body');
    this.meta = body.createDiv('pc-meta');
    this.priority = this.meta.createSpan('pc-priority');
    this.todos = this.meta.createEl('a',{cls:'pc-todos'});
    this.todos.createSpan({cls:'pc-symbol',text:checklist});
    this.todos.title = 'Open in Things';
    this.todos.target = '_blank';
    this.todos.rel = 'noopener noreferrer';
    this.title = body.createSpan('pc-title');
    this.due = body.createDiv('pc-due');
    this.count = this.due.createSpan('pc-count');
    this.date = this.due.createSpan('pc-date');
    const cover = this.el.createDiv('pc-cover');
    const image = cover.createDiv('pc-photo').createEl('img');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    this.image = new CoverImage(image,doc.defaultView!);
    this.badge = cover.createSpan('pc-badge');
    this.glyph = this.badge.createSpan('pc-symbol');
  }

  remove() {
    this.image.dispose();
    this.el.remove();
  }

  update(p:Project,icon:string,color:string) {
    this.el.dataset.path = p.path;
    this.note.setAttribute('href',p.path);
    this.el.classList.toggle('pc-blocked',p.blocked);
    this.image.update(p.image);
    applyColor(this.badge,color);
    if (this.badge.dataset.icon !== icon) {
      this.badge.dataset.icon = icon;
      this.badge.title = isGlyph(icon) ? 'Custom icon' : icon;
      this.glyph.textContent = iconGlyph(icon);
    }
    label(this.title,p.title);
    const priority = /^p?\d+$/i.test(p.priority) ? 'P'+p.priority.replace(/^p/i,'') : p.priority;
    label(this.priority,priority);
    this.priority.dataset.level = priority;
    this.meta.hidden = !priority && !p.todos;
    if (p.todos) {
      this.todos.setAttribute('href',p.todos);
      this.todos.ariaLabel = 'Open '+p.title+' in Things';
    } else {
      this.todos.removeAttribute('href');
      this.todos.removeAttribute('aria-label');
    }
    this.due.hidden = !p.due;
    const when = p.due ? remaining(p.due.days) : '';
    const date = p.due ? shortDate.format(p.due.ordinal*86400000) : '';
    label(this.count,when);
    label(this.date,date);
    this.due.dataset.tone = p.due?.tone ?? '';
    this.note.ariaLabel = [p.title,priority && 'Priority '+priority,when,date].filter(Boolean).join(', ');
  }
}
