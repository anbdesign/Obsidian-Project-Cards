import { iconGlyph } from './symbols';

export type Assignments = Map<string,string>;
const defaults = new Map(Object.entries({
  Projects:'cube', 'Plans & Trips':'airplane', 'Health & Fitness':'heart',
  House:'house', Financial:'banknote', Family:'person',
  Music:'music.note', Calendar:'calendar'
}));

export function folderIcon(path:string, root:string, assignments:Assignments) {
  // Walk complete parent paths so House never matches Houseboat.
  let folder = path;
  while (folder.includes('/')) {
    folder = folder.slice(0,folder.lastIndexOf('/'));
    const name = assignments.get(folder);
    if (name && iconGlyph(name)) return name;
  }
  const prefix = root ? root+'/' : '';
  const relative = path.startsWith(prefix) ? path.slice(prefix.length) : '';
  return relative.includes('/') ? defaults.get(relative.split('/')[0]) ?? 'folder' : 'folder';
}

// Settings and the file menu are shared across views. Prefer the deepest
// matching parent, and use the vault root when no view provides context.
export function previewRoot(folder:string, roots:Iterable<string>) {
  const parents = new Set(roots);
  if (parents.size===1) return [...parents][0];
  let best = '';
  for (const root of parents) {
    if (root.length>best.length && (folder===root || folder.startsWith(root+'/'))) best = root;
  }
  return best;
}

export function previewIcon(folder:string, roots:Iterable<string>, assignments:Assignments) {
  return folderIcon(folder+'/',previewRoot(folder,roots),assignments);
}

export function matchingFolders(paths:string[], query:string) {
  const needle = query.trim().toLowerCase().replace(/^\/+/, '');
  const words = needle.split(/\s+/);
  const matches = [];
  for (const path of paths) {
    const full = path.toLowerCase();
    if (!words.every(word=>full.includes(word))) continue;
    const name = full.slice(full.lastIndexOf('/')+1);
    const rank = !needle || full===needle ? 0 : name===needle ? 1 :
      name.startsWith(needle) ? 2 : full.startsWith(needle) ? 3 : 4;
    matches.push({path,rank});
  }
  return matches.sort((a,b)=>a.rank-b.rank || a.path.localeCompare(b.path)).map(m=>m.path);
}

export function readAssignments(icons:unknown, valid:(value:string)=>unknown=iconGlyph):Assignments {
  const result:Assignments = new Map();
  if (!icons || typeof icons!=='object' || Array.isArray(icons)) return result;
  for (const [path,name] of Object.entries(icons)) {
    if (path && typeof name==='string' && valid(name)) result.set(path,name);
  }
  return result;
}

export const palette = {
  Gray:'#808080', Red:'#dc4545', Orange:'#e48732', Yellow:'#d8aa16',
  Green:'#259955', Teal:'#159e9e', Blue:'#3286da', Purple:'#9057dd', Pink:'#d84b95'
};

export function validColor(color:string) {
  return /^#[0-9a-f]{6}$/i.test(color);
}

// An explicit ancestor choice beats any built-in category default.
export function folderColor(path:string, colors:Assignments, skipSelf=false) {
  let fallback = '';
  let folder = path;
  while (folder.includes('/')) {
    folder = folder.slice(0,folder.lastIndexOf('/'));
    const color = colors.get(folder);
    if (!skipSelf && color) return color;
    skipSelf = false;
    const name = folder.slice(folder.lastIndexOf('/')+1);
    if (!fallback && name==='Projects') fallback = palette.Orange;
    if (!fallback && name==='Plans & Trips') fallback = palette.Blue;
  }
  return fallback || palette.Gray;
}

export function applyColor(el:HTMLElement, color:string) {
  if (el.dataset.color===color) return;
  el.dataset.color = color;
  el.style.setProperty('--pc-accent',color);
}
