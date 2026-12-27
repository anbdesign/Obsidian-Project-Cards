import type { Settings } from './options';

// Compute row bounds without measuring cards. Only materialize the viewport
// and two extra rows in each direction, even for very large query results.
export function geometry(width:number, font:number, s:Pick<Settings,'width'|'ratio'|'gap'|'height'|'squareCover'|'textScale'>) {
  const gap = s.gap;
  // Allow modest shrinkage near column breakpoints.
  const columns = Math.max(1,Math.floor((width+gap)/(s.width*0.94+gap)));
  const cardWidth = Math.max(1,(width-(columns-1)*gap)/columns);
  const height = s.height || Math.max(166,Math.ceil(font*10)+22);
  const inset = Math.max(7,Math.min(15,7+Math.round((height-144)/14)));
  const left = inset+10;
  const gapToImage = inset+5;
  // Fit the whole cover frame before laying out text. Scale both dimensions
  // together on narrow cards, independent of font size or metadata.
  const available = height-2*inset;
  const content = cardWidth-left-inset;
  const ratio = s.squareCover ? 1 : s.ratio;
  const coverWidth = Math.min(available*ratio,Math.max(0,content-gapToImage)*0.6);
  const coverHeight = coverWidth/ratio;
  // Reserve space for metadata before clamping the title. Match the CSS container breakpoints.
  const narrow = content<=330;
  const line = (content<=235 ? 19 : narrow ? 21 : 25)*s.textScale;
  const textWidth = content-coverWidth-gapToImage;
  const wraps = textWidth < (narrow ? 185 : 220)*s.textScale;
  const deadline = (wraps ? 40 : 20)*s.textScale + (narrow ? 6 : 9);
  const priority = 17*s.textScale+4;
  const lines = (reserved:number)=>Math.max(1,Math.min(3,Math.floor((available-reserved-4)/line)));
  return {columns,cardWidth,inset,left,gapToImage,coverHeight,coverWidth,height,pitch:height+gap,
    lines:lines(priority+deadline), withoutPriority:lines(deadline), withoutDeadline:lines(priority)};
}
export function rows(count:number,top:number,scroll:number,viewport:number,g:ReturnType<typeof geometry>) {
  const total = Math.ceil(count/g.columns);
  const first = Math.max(0,Math.floor((scroll-top)/g.pitch)-2);
  const end = Math.min(total,Math.ceil((scroll+viewport-top)/g.pitch)+2);
  return {total, start:first*g.columns, end:Math.min(count,end*g.columns)};
}
