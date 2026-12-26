import { symbols } from './symbols';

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
    if (name && Object.hasOwnProperty.call(symbols,name)) return name;
  }
  const prefix = root ? root+'/' : '';
  const relative = path.startsWith(prefix) ? path.slice(prefix.length) : '';
  return relative.includes('/') ? defaults.get(relative.split('/')[0]) ?? 'folder' : 'folder';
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

export function readAssignments(icons:unknown):Assignments {
  const result:Assignments = new Map();
  if (!icons || typeof icons!=='object' || Array.isArray(icons)) return result;
  for (const [path,name] of Object.entries(icons)) {
    if (path && typeof name==='string' && Object.hasOwnProperty.call(symbols,name)) result.set(path,name);
  }
  return result;
}
