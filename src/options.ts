import type { BasesAllOptions, BasesOptions, BasesViewConfig } from 'obsidian';

const labels = {
  coverMode: 'Cover source', categoryRoot: 'Category parent folder',
  image: 'Image', statusProperty: 'Status', priorityProperty: 'Priority', deadlineProperty: 'Deadline',
  activeValue: 'Active value', blockedValue: 'Blocked value', inlineWidth: 'Target width (px)',
  useObsidianFont:'Use Obsidian text font',
  cardHeight:'Card height', textScale:'Text size (%)', squareCover:'Force square image',
  inlineRatio: 'Cover ratio (width:height)', radius: 'Corner radius', gap: 'Spacing',
  stripeOpacity: 'Blocked stripe opacity (%)',
  opacity: 'Blocked opacity (%)', saturation: 'Blocked saturation (%)',
  showPriority: 'Show priority', showDeadline: 'Show deadline',
  urgent: 'Urgent through day', soon: 'Soon through day',
  urgentColor: 'Urgent (#RRGGBB)', soonColor: 'Soon (#RRGGBB)', neutralColor: 'Later (#RRGGBB)'
};
type Key = keyof typeof labels;
const property = (key: Key, value: string): BasesOptions =>
  ({ type:'property', key, displayName: labels[key], default:value });
const text = (key: Key, value: string): BasesOptions =>
  ({ type:'text', key, displayName: labels[key], default:value });
const slider = (key: Key, value: number, min:number, max:number, step=1): BasesOptions =>
  ({ type:'slider', key, displayName: labels[key], default:value, min, max, step });
const toggle = (key: Key, enabled=true): BasesOptions =>
  ({ type:'toggle', key, displayName: labels[key], default:enabled });

const source: BasesOptions = {
  type: 'dropdown', key: 'coverMode', displayName: labels.coverMode, default: 'property',
  options: {
    property: 'Image property or formula',
    projects: 'Auto · embeds in Projects',
    all: 'Auto · embeds in all folders'
  }
};
const root: BasesOptions = {
  type: 'folder', key: 'categoryRoot', displayName: labels.categoryRoot,
  placeholder: 'Vault root'
};
const fields = [
  source, root,
  property('image','note.Image'), property('statusProperty','note.status'),
  property('deadlineProperty','note.deadline'), property('priorityProperty','note.priority')
];
const defaultHeight = 144;
const heights = [144,166,192,224,256];
const heightOption:BasesOptions = {
  type:'dropdown', key:'cardHeight', displayName:labels.cardHeight, default:String(defaultHeight),
  options:{auto:'Automatic', ...Object.fromEntries(heights.map(px=>[String(px),px+' px']))}
};
const layout = [
  slider('inlineWidth',436,280,640,5), heightOption,
  toggle('useObsidianFont',false), slider('textScale',85,80,130,5),
  toggle('squareCover',false), text('inlineRatio','1:1'), slider('radius',46,0,64),
  slider('gap',24,0,48), toggle('showPriority'), toggle('showDeadline')
];
const status = [
  text('activeValue','active'), text('blockedValue','blocked'),
  slider('opacity',50,0,100), slider('saturation',30,0,100),
  slider('stripeOpacity',0,0,100)
];
const deadlines = [
  slider('urgent',1,0,30), slider('soon',7,1,90),
  text('urgentColor','#BE293D'), text('soonColor','#FFCA62'), text('neutralColor','#303643')
];
export function options(config: BasesViewConfig): BasesAllOptions[] {
  const automatic = () => ['projects','all'].includes(String(config.get('coverMode')));
  const properties = fields.map(option => {
    if (option.key === 'image') return {...option, shouldHide: automatic};
    if (option.key === 'categoryRoot') return {...option, shouldHide: () => !automatic()};
    return option;
  });
  return [
    {type:'group',displayName:'Properties',items:properties},
    {type:'group',displayName:'Layout',items:layout.map(item=>item.key==='inlineRatio'
      ? {...item, shouldHide:()=>config.get('squareCover')===true} : item)},
    {type:'group',displayName:'Status',items:status},
    {type:'group',displayName:'Countdown',items:deadlines}
  ];
}

const definitions = new Map([...fields,...layout,...status,...deadlines].map(o=>[o.key,o]));
export function settings(config: BasesViewConfig) {
  function str(k:Key) {
    const v = config.get(k);
    return typeof v === 'string' && v.trim() ? v.trim() : String(definitions.get(k)!.default);
  }
  function number(k:Key) {
    const o = definitions.get(k)!;
    if (o.type !== 'slider') throw Error(k);
    const v = config.get(k);
    return typeof v === 'number' && Number.isFinite(v)
      ? Math.max(o.min!,Math.min(o.max!,Math.round(v))) : o.default!;
  }
  function color(k:Key) {
    return /^#[0-9a-f]{6}$/i.test(str(k)) ? str(k) : String(definitions.get(k)!.default);
  }
  const [w,h=1] = str('inlineRatio').split(/[:/]/).map(Number);
  const selectedHeight = config.get('cardHeight');
  const height = Number(selectedHeight);
  const urgent = number('urgent');
  const mode = config.get('coverMode');
  const rootPath = config.get('categoryRoot');
  return {
    coverMode: mode === 'projects' || mode === 'all' ? mode : 'property',
    categoryRoot: typeof rootPath === 'string' ? rootPath.replace(/^\/+|\/+$/g,'') : '',
    image: config.getAsPropertyId('image') ?? 'note.Image' as const,
    status: config.getAsPropertyId('statusProperty') ?? 'note.status' as const,
    priority: config.getAsPropertyId('priorityProperty') ?? 'note.priority' as const,
    deadline: config.getAsPropertyId('deadlineProperty') ?? 'note.deadline' as const,
    active: str('activeValue').toLowerCase(), blocked: str('blockedValue').toLowerCase(),
    height:selectedHeight==='auto' ? 0 : heights.includes(height) ? height : defaultHeight,
    useObsidianFont:config.get('useObsidianFont')===true,
    textScale:number('textScale')/100, squareCover:config.get('squareCover')===true,
    width:number('inlineWidth'), gap:number('gap'), radius:number('radius'),
    ratio:w/h >= 0.4 && w/h <= 4 ? w/h : 1,
    stripeOpacity:number('stripeOpacity')/100,
    opacity:number('opacity')/100, saturation:number('saturation')/100,
    showPriority:config.get('showPriority') !== false, showDeadline:config.get('showDeadline') !== false,
    urgent, soon:Math.max(urgent,number('soon')),
    colors:{urgent:color('urgentColor'),soon:color('soonColor'),neutral:color('neutralColor')}
  };
}
export type Settings = ReturnType<typeof settings>;
