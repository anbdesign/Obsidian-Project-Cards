import type { App, BasesEntry, BasesPropertyId, CachedMetadata } from 'obsidian';
import type { Settings } from './options';

// Compare local calendar dates as UTC ordinals so DST days still count as one.
const day = (y:number,m:number,d:number) => Date.UTC(y,m,d)/86400000;
export function today(now=new Date()) {
  return day(now.getFullYear(),now.getMonth(),now.getDate());
}
export function countdown(raw:string, current:number, {urgent,soon}:Pick<Settings,'urgent'|'soon'>) {
  const match = /^(\d{4})-(\d\d)-(\d\d)(?:[T ]|$)/.exec(raw);
  if (!match) return;
  const [y,m,d] = match.slice(1).map(Number);
  const date = day(y,m-1,d);
  if (new Date(date*86400000).toISOString().slice(0,10)!==raw.slice(0,10)) return;
  const days = date-current;
  return { days, ordinal:date, tone:days<=urgent?'urgent':days<=soon?'soon':'neutral' };
}
export function luminance(hex:string) {
  const [r,g,b] = hex.slice(1).match(/../g)!.map(pair=>{
    const s = parseInt(pair,16)/255;
    return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;
  });
  return r*0.2126+g*0.7152+b*0.0722;
}
export function ink(hex:string) {
  return luminance(hex)>0.179?'#000':'#fff';
}

// Adapt dark countdown fills once per settings update. Keep brighter colors intact.
export function darkCountdown(hex:string) {
  if (luminance(hex)>=0.16) return hex;
  return '#'+hex.slice(1).match(/../g)!.map(pair=>
    Math.round(parseInt(pair,16)*0.42+255*0.58).toString(16)
  ).join('');
}

export function cover(app:App,raw:string,path:string) {
  const link = raw.replace(/^!?\[\[/,'').replace(/\]\]$/,'').split('|')[0].split('#')[0].trim();
  if (!/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(link)) return '';
  const file = app.metadataCache.getFirstLinkpathDest(link,path);
  return file ? app.vault.getResourcePath(file) : '';
}

// Most categories use <folder>.png. Only aliases need special handling.
const aliases = new Map([
  ['Plans & Trips', 'Plans.png'],
  ['Health & Fitness', 'Health.png'],
  ['Calendar', 'Journal.png']
]);

function autoCover(app: App, entry: BasesEntry, s: Settings) {
  const {file} = entry;
  const prefix = s.categoryRoot ? s.categoryRoot + '/' : '';
  const relative = file.path.startsWith(prefix) ? file.path.slice(prefix.length) : '';
  const category = relative.includes('/') ? relative.split('/')[0] : '';

  if (s.coverMode === 'all' || category === 'Projects') {
    const embeds = app.metadataCache.getFileCache(file)?.embeds;
    if (embeds) {
      for (const embed of embeds) {
        const image = cover(app, embed.link, file.path);
        if (image) return image;
      }
    }
  }

  const fallback = category && cover(app, aliases.get(category) ?? category + '.png', file.path);
  return fallback || cover(app, 'obsidian_logo.png', file.path);
}

function todoLink(raw:string) {
  const href = raw.match(/^\[[^\]]*\]\((.+)\)$/)?.[1] ?? raw;
  if (!/^(?:things|https?):\/\/[^\s<>]+$/i.test(href)) return '';
  try {
    const url = new URL(href);
    // Things uses a hostless URL with the command in the path.
    if (url.protocol==='things:') return url.hostname || url.pathname==='/show' ? href : '';
    return url.hostname ? href : '';
  } catch {
    return '';
  }
}

function hasMacTodo(cache:CachedMetadata|null) {
  if (!cache?.tags || !cache.listItems) return false;
  const lines = new Set<number>();
  for (const {tag,position} of cache.tags) {
    if (tag.toLowerCase()==='#mac') lines.add(position.start.line);
  }
  return lines.size>0 && cache.listItems.some(item=>
    item.task===' ' && lines.has(item.position.start.line));
}

export function project(app:App,entry:BasesEntry,s:Settings,current:number,isMobile:boolean) {
  const read = (key:BasesPropertyId) => {
    const value = entry.getValue(key)?.toString().trim();
    return value && value !== 'null' ? value : '';
  };
  const status = read(s.status).toLowerCase().split(/,\s*/);
  return {
    path:entry.file.path, title:entry.file.basename,
    image: s.coverMode === 'property'
      ? cover(app, read(s.image), entry.file.path)
      : cover(app, read('note.Image'), entry.file.path) || autoCover(app, entry, s),
    blocked:hasMacTodo(app.metadataCache.getFileCache(entry.file))
      ? isMobile : status.includes(s.blocked) && !status.includes(s.active),
    todos:todoLink(read('note.Todos')),
    priority:s.showPriority ? read(s.priority) : '',
    due:s.showDeadline ? countdown(read(s.deadline),current,s) : undefined
  };
}
export type Project = ReturnType<typeof project>;
