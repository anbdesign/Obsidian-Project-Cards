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
