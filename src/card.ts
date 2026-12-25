import type { Project } from './model';

function label(el:HTMLElement, value:string) {
  if (el.textContent !== value) el.textContent = value;
}

export class Card {
  readonly el:HTMLAnchorElement;
  private image:HTMLImageElement;
  private title:HTMLElement;
  private priority:HTMLElement;
  private due:HTMLElement;

  constructor(doc:Document) {
    this.el = doc.createElement('a');
    this.el.className = 'pc-card';
    const cover = this.el.createDiv('pc-cover');
    this.image = cover.createEl('img');
    this.image.alt = '';
    this.image.loading = 'lazy';
    this.image.decoding = 'async';
    this.image.onerror = () => this.image.hidden = true;
    this.priority = cover.createSpan('pc-priority');
    this.due = cover.createSpan('pc-due');
    this.title = this.el.createSpan('pc-title');
  }

  update(p:Project) {
    this.el.dataset.path = p.path;
    this.el.setAttribute('href',p.path);
    this.el.classList.toggle('pc-blocked',p.blocked);
    if ((this.image.getAttribute('src') || '') !== p.image) {
      this.image.hidden = !p.image;
      if (p.image) this.image.src = p.image;
      else this.image.removeAttribute('src');
    }
    label(this.title,p.title);
    label(this.priority,p.priority);
    label(this.due,p.due ? p.due.days+'d' : '');
    this.due.dataset.tone = p.due?.tone ?? '';
    const days = p.due?.days;
    const when = days == null ? '' : days === 0 ? 'Due today' :
      Math.abs(days)+(Math.abs(days)===1?' day':' days')+(days<0?' overdue':' left');
    this.el.ariaLabel = [p.title,p.priority && 'Priority '+p.priority,when].filter(Boolean).join(', ');
  }
}
