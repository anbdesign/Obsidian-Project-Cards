import { applyColor } from './folders';
import type { Project } from './model';
import { iconGlyph, isGlyph } from './symbols';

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
  readonly el:HTMLAnchorElement;
  private image:HTMLImageElement;
  private title:HTMLElement;
  private priority:HTMLElement;
  private due:HTMLElement;
  private count:HTMLElement;
  private date:HTMLElement;
  private badge:HTMLElement;
  private glyph:HTMLElement;

  constructor(doc:Document) {
    this.el = doc.createElement('a');
    this.el.className = 'pc-card';
    const body = this.el.createDiv('pc-body');
    this.priority = body.createSpan('pc-priority');
    this.title = body.createSpan('pc-title');
    this.due = body.createDiv('pc-due');
    this.count = this.due.createSpan('pc-count');
    this.date = this.due.createSpan('pc-date');
    const cover = this.el.createDiv('pc-cover');
    this.image = cover.createDiv('pc-photo').createEl('img');
    this.image.alt = '';
    this.image.hidden = true;
    this.image.loading = 'lazy';
    this.image.decoding = 'async';
    this.image.onerror = () => this.image.hidden = true;
    this.badge = cover.createSpan('pc-badge');
    this.glyph = this.badge.createSpan('pc-symbol');
  }

  update(p:Project,icon:string,color:string) {
    this.el.dataset.path = p.path;
    this.el.setAttribute('href',p.path);
    this.el.classList.toggle('pc-blocked',p.blocked);
    if ((this.image.getAttribute('src') || '') !== p.image) {
      this.image.hidden = !p.image;
      if (p.image) this.image.src = p.image;
      else this.image.removeAttribute('src');
    }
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
    this.due.hidden = !p.due;
    const when = p.due ? remaining(p.due.days) : '';
    const date = p.due ? shortDate.format(p.due.ordinal*86400000) : '';
    label(this.count,when);
    label(this.date,date);
    this.due.dataset.tone = p.due?.tone ?? '';
    this.el.ariaLabel = [p.title,priority && 'Priority '+priority,when,date].filter(Boolean).join(', ');
  }
}
