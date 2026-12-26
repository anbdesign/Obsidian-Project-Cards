import type { Settings } from './options';

// Compute row bounds without measuring cards. Only materialize the viewport
// and two extra rows in each direction, even for very large query results.
export const inset = 11;
export function geometry(width:number, font:number, s:Pick<Settings,'width'|'ratio'|'gap'>) {
  const gap = s.gap;
  // Allow modest shrinkage near column breakpoints.
  const columns = Math.max(1,Math.floor((width+gap)/(s.width*0.94+gap)));
  const cardWidth = Math.max(1,(width-(columns-1)*gap)/columns);
  const height = Math.max(166,Math.ceil(font*10)+2*inset);
  // Stretch vertically, limiting only the width to leave room for the title and deadline.
  const coverHeight = height-2*inset;
  const coverWidth = Math.min(coverHeight*s.ratio,cardWidth*0.42,Math.max(40,cardWidth-190));
  return {columns,cardWidth,coverHeight,coverWidth,height,pitch:height+gap};
}
export function rows(count:number,top:number,scroll:number,viewport:number,g:ReturnType<typeof geometry>) {
  const total = Math.ceil(count/g.columns);
  const first = Math.max(0,Math.floor((scroll-top)/g.pitch)-2);
  const end = Math.min(total,Math.ceil((scroll+viewport-top)/g.pitch)+2);
  return {total, start:first*g.columns, end:Math.min(count,end*g.columns)};
}
