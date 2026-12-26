import type { Settings } from './options';

// Compute row bounds without measuring cards. Only materialize the viewport
// and two extra rows in each direction, even for very large query results.
export function geometry(width:number, font:number, s:Pick<Settings,'width'|'ratio'|'gap'>) {
  const gap = s.gap;
  // Allow modest shrinkage near column breakpoints.
  const columns = Math.max(1,Math.floor((width+gap)/(s.width*0.94+gap)));
  const cardWidth = Math.max(1,(width-(columns-1)*gap)/columns);
  const coverHeight = Math.round(Math.min(144,Math.min(144,cardWidth*0.33)/s.ratio));
  const height = Math.max(166,Math.ceil(font*10)+22);
  return {columns,cardWidth,coverHeight,height,pitch:height+gap};
}
export function rows(count:number,top:number,scroll:number,viewport:number,g:ReturnType<typeof geometry>) {
  const total = Math.ceil(count/g.columns);
  const first = Math.max(0,Math.floor((scroll-top)/g.pitch)-2);
  const end = Math.min(total,Math.ceil((scroll+viewport-top)/g.pitch)+2);
  return {total, start:first*g.columns, end:Math.min(count,end*g.columns)};
}
