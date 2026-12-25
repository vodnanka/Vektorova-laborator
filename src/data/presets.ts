import { CheatSheetItem, SvgShape, SvgTemplate } from '../types/svg';
import { serializeSvg } from '../utils/svgParser';

/**
 * 1. Šablona: Domeček se sluncem a mráčkem (kulaté souřadnice po desítkách).
 */
export const HOUSE_SHAPES: SvgShape[] = [
  {
    id: 'house-grass',
    type: 'rect',
    attrs: {
      x: '20',
      y: '230',
      width: '360',
      height: '50',
      fill: '#86efac',
      stroke: '#16a34a',
      'stroke-width': '2',
    },
    lineIndex: 1,
    endLineIndex: 1,
  },
  {
    id: 'house-wall',
    type: 'rect',
    attrs: {
      x: '110',
      y: '130',
      width: '130',
      height: '100',
      fill: '#fde68a',
      stroke: '#b45309',
      'stroke-width': '2',
    },
    lineIndex: 2,
    endLineIndex: 2,
  },
  {
    id: 'house-door',
    type: 'rect',
    attrs: {
      x: '160',
      y: '170',
      width: '40',
      height: '60',
      fill: '#92400e',
      stroke: '#451a03',
      'stroke-width': '2',
    },
    lineIndex: 3,
    endLineIndex: 3,
  },
  {
    id: 'house-roof-line',
    type: 'line',
    attrs: {
      x1: '90',
      y1: '130',
      x2: '260',
      y2: '130',
      stroke: '#dc2626',
      'stroke-width': '4',
    },
    lineIndex: 4,
    endLineIndex: 4,
  },
  {
    id: 'house-cloud',
    type: 'circle',
    attrs: {
      cx: '290',
      cy: '80',
      r: '20',
      fill: '#bae6fd',
      stroke: '#0284c7',
      'stroke-width': '2',
    },
    lineIndex: 5,
    endLineIndex: 5,
  },
  {
    id: 'house-sun',
    type: 'circle',
    attrs: {
      cx: '320',
      cy: '70',
      r: '25',
      fill: '#facc15',
      stroke: '#ca8a04',
      'stroke-width': '2',
    },
    lineIndex: 6,
    endLineIndex: 6,
  },
  {
    id: 'house-title',
    type: 'text',
    attrs: {
      x: '30',
      y: '50',
      fill: '#0f172a',
      'font-size': '22',
    },
    textContent: 'Můj vektor',
    lineIndex: 7,
    endLineIndex: 7,
  },
];

/**
 * 2. Šablona: Smajlík (ideální na pochopení kruhů, souřadnic cx/cy a poloměru r).
 */
const SMILEY_SHAPES: SvgShape[] = [
  {
    id: 'smiley-face',
    type: 'circle',
    attrs: {
      cx: '200',
      cy: '150',
      r: '90',
      fill: '#fde047',
      stroke: '#ca8a04',
      'stroke-width': '4',
    },
    lineIndex: 1,
    endLineIndex: 1,
  },
  {
    id: 'smiley-eye-left',
    type: 'circle',
    attrs: {
      cx: '170',
      cy: '120',
      r: '10',
      fill: '#0f172a',
    },
    lineIndex: 2,
    endLineIndex: 2,
  },
  {
    id: 'smiley-eye-right',
    type: 'circle',
    attrs: {
      cx: '230',
      cy: '120',
      r: '10',
      fill: '#0f172a',
    },
    lineIndex: 3,
    endLineIndex: 3,
  },
  {
    id: 'smiley-cheek-left',
    type: 'circle',
    attrs: {
      cx: '140',
      cy: '160',
      r: '12',
      fill: '#fca5a5',
    },
    lineIndex: 4,
    endLineIndex: 4,
  },
  {
    id: 'smiley-cheek-right',
    type: 'circle',
    attrs: {
      cx: '260',
      cy: '160',
      r: '12',
      fill: '#fca5a5',
    },
    lineIndex: 5,
    endLineIndex: 5,
  },
  {
    id: 'smiley-mouth',
    type: 'path',
    attrs: {
      d: 'M 160 180 Q 200 215 240 180',
      fill: 'none',
      stroke: '#0f172a',
      'stroke-width': '5',
      'stroke-linecap': 'round',
    },
    lineIndex: 6,
    endLineIndex: 6,
  },
];

/**
 * 3. Šablona: Raketa (kombinace obdélníku, mnohoúhelníku, kruhů a čar).
 */
const ROCKET_SHAPES: SvgShape[] = [
  {
    id: 'rocket-sky',
    type: 'rect',
    attrs: {
      x: '0',
      y: '0',
      width: '400',
      height: '300',
      fill: '#0f172a',
    },
    lineIndex: 1,
    endLineIndex: 1,
  },
  {
    id: 'rocket-star-1',
    type: 'circle',
    attrs: {
      cx: '70',
      cy: '60',
      r: '4',
      fill: '#fef08a',
    },
    lineIndex: 2,
    endLineIndex: 2,
  },
  {
    id: 'rocket-star-2',
    type: 'circle',
    attrs: {
      cx: '330',
      cy: '90',
      r: '5',
      fill: '#fef08a',
    },
    lineIndex: 3,
    endLineIndex: 3,
  },
  {
    id: 'rocket-star-3',
    type: 'circle',
    attrs: {
      cx: '300',
      cy: '220',
      r: '3',
      fill: '#bae6fd',
    },
    lineIndex: 4,
    endLineIndex: 4,
  },
  {
    id: 'rocket-flame',
    type: 'polygon',
    attrs: {
      points: '180,220 200,270 220,220',
      fill: '#f97316',
      stroke: '#facc15',
      'stroke-width': '2',
    },
    lineIndex: 5,
    endLineIndex: 5,
  },
  {
    id: 'rocket-fin-left',
    type: 'polygon',
    attrs: {
      points: '170,170 140,220 170,220',
      fill: '#dc2626',
    },
    lineIndex: 6,
    endLineIndex: 6,
  },
  {
    id: 'rocket-fin-right',
    type: 'polygon',
    attrs: {
      points: '230,170 260,220 230,220',
      fill: '#dc2626',
    },
    lineIndex: 7,
    endLineIndex: 7,
  },
  {
    id: 'rocket-body',
    type: 'rect',
    attrs: {
      x: '170',
      y: '100',
      width: '60',
      height: '120',
      rx: '8',
      fill: '#f8fafc',
      stroke: '#94a3b8',
      'stroke-width': '2',
    },
    lineIndex: 8,
    endLineIndex: 8,
  },
  {
    id: 'rocket-nose',
    type: 'polygon',
    attrs: {
      points: '170,100 200,45 230,100',
      fill: '#dc2626',
    },
    lineIndex: 9,
    endLineIndex: 9,
  },
  {
    id: 'rocket-window',
    type: 'circle',
    attrs: {
      cx: '200',
      cy: '140',
      r: '16',
      fill: '#38bdf8',
      stroke: '#0284c7',
      'stroke-width': '3',
    },
    lineIndex: 10,
    endLineIndex: 10,
  },
];

export const STARTER_SVG_CODE = serializeSvg(HOUSE_SHAPES);

/**
 * Galerie 4 připravených šablon pro snadné experimentování v hodině.
 */
export const SVG_TEMPLATES: SvgTemplate[] = [
  {
    id: 'house',
    name: 'Domeček',
    description: 'Obdélníky, kruhy, čára a text',
    code: serializeSvg(HOUSE_SHAPES),
  },
  {
    id: 'smiley',
    name: 'Smajlík',
    description: 'Kruhy (cx, cy, r) a oblouk',
    code: serializeSvg(SMILEY_SHAPES),
  },
  {
    id: 'rocket',
    name: 'Raketa',
    description: 'Vesmírná scéna z tvarů a trojúhelníků',
    code: serializeSvg(ROCKET_SHAPES),
  },
  {
    id: 'blank',
    name: 'Prázdné plátno',
    description: 'Začni kreslit úplně od nuly',
    code: serializeSvg([]),
  },
];

/**
 * Plná spodní paleta barev inspirovaná Inkscapem (klik = výplň, Shift+klik = obrys).
 */
export const COLOR_SWATCHES = [
  { name: 'Černá', hex: '#000000' },
  { name: 'Tmavě šedá', hex: '#334155' },
  { name: 'Šedá', hex: '#64748b' },
  { name: 'Světle šedá', hex: '#cbd5e1' },
  { name: 'Bílá', hex: '#ffffff' },
  { name: 'Tmavě červená', hex: '#991b1b' },
  { name: 'Červená', hex: '#dc2626' },
  { name: 'Světle červená', hex: '#f87171' },
  { name: 'Oranžová', hex: '#ea580c' },
  { name: 'Meruňková', hex: '#fb923c' },
  { name: 'Jantarová', hex: '#d97706' },
  { name: 'Žlutá', hex: '#facc15' },
  { name: 'Písková', hex: '#fde68a' },
  { name: 'Limetková', hex: '#84cc16' },
  { name: 'Zelená', hex: '#16a34a' },
  { name: 'Světle zelená', hex: '#86efac' },
  { name: 'Smaragdová', hex: '#059669' },
  { name: 'Tyrkysová', hex: '#06b6d4' },
  { name: 'Světle modrá', hex: '#bae6fd' },
  { name: 'Nebeská', hex: '#38bdf8' },
  { name: 'Azurová', hex: '#0284c7' },
  { name: 'Královská modrá', hex: '#1d4ed8' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Fialová', hex: '#7c3aed' },
  { name: 'Růžová', hex: '#ec4899' },
  { name: 'Hnědá', hex: '#92400e' },
  { name: 'Tmavě hnědá', hex: '#451a03' },
];

/**
 * Kompaktní český tahák nejdůležitějších SVG atributů.
 */
export const SVG_CHEAT_SHEET: CheatSheetItem[] = [
  {
    attr: 'cx, cy',
    usedIn: '<circle>',
    description: 'Souřadnice středu kruhu',
    example: 'cx="320" cy="70"',
  },
  {
    attr: 'r',
    usedIn: '<circle>',
    description: 'Poloměr kruhu',
    example: 'r="25"',
  },
  {
    attr: 'x, y',
    usedIn: '<rect>, <text>',
    description: 'Poloha levého horního rohu',
    example: 'x="110" y="130"',
  },
  {
    attr: 'width, height',
    usedIn: '<rect>',
    description: 'Šířka a výška obdélníku',
    example: 'width="130" height="100"',
  },
  {
    attr: 'points',
    usedIn: '<polygon>',
    description: 'Seznam vrcholů x,y mnohoúhelníku',
    example: 'points="170,100 200,45 230,100"',
  },
  {
    attr: 'x1, y1, x2, y2',
    usedIn: '<line>',
    description: 'Počáteční a koncový bod čáry',
    example: 'x1="90" y1="130" x2="260" y2="130"',
  },
  {
    attr: 'fill',
    usedIn: 'tvary a text',
    description: 'Barva výplně (nebo "none")',
    example: 'fill="#38bdf8"',
  },
  {
    attr: 'stroke',
    usedIn: 'všechny tvary',
    description: 'Barva obrysu',
    example: 'stroke="#0f172a"',
  },
  {
    attr: 'stroke-width',
    usedIn: 'všechny tvary',
    description: 'Tloušťka obrysu nebo čáry',
    example: 'stroke-width="4"',
  },
];
