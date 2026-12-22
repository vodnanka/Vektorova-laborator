import { CheatSheetItem, SvgShape } from '../types/svg';
import { serializeSvg } from '../utils/svgParser';

/**
 * Startovací vektorový obrázek – jednoduchý domeček se sluncem a mráčkem.
 */
export const STARTER_SHAPES: SvgShape[] = [
  {
    id: 'starter-grass',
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
    id: 'starter-wall',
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
    id: 'starter-door',
    type: 'rect',
    attrs: {
      x: '155',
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
    id: 'starter-roof-line',
    type: 'line',
    attrs: {
      x1: '95',
      y1: '130',
      x2: '255',
      y2: '130',
      stroke: '#dc2626',
      'stroke-width': '4',
    },
    lineIndex: 4,
    endLineIndex: 4,
  },
  {
    id: 'starter-cloud',
    type: 'circle',
    attrs: {
      cx: '286',
      cy: '84',
      r: '22',
      fill: '#bae6fd',
      stroke: '#0284c7',
      'stroke-width': '2',
    },
    lineIndex: 5,
    endLineIndex: 5,
  },
  {
    id: 'starter-sun',
    type: 'circle',
    attrs: {
      cx: '315',
      cy: '68',
      r: '25',
      fill: '#facc15',
      stroke: '#ca8a04',
      'stroke-width': '2',
    },
    lineIndex: 6,
    endLineIndex: 6,
  },
  {
    id: 'starter-title',
    type: 'text',
    attrs: {
      x: '35',
      y: '50',
      fill: '#0f172a',
      'font-size': '22',
    },
    textContent: 'Můj vektor',
    lineIndex: 7,
    endLineIndex: 7,
  },
];

export const STARTER_SVG_CODE = serializeSvg(STARTER_SHAPES);

/**
 * Kurátorovaná paleta základních barev.
 */
export const COLOR_SWATCHES = [
  { name: 'Azurová', hex: '#0284c7' },
  { name: 'Smaragdová', hex: '#16a34a' },
  { name: 'Sluneční', hex: '#facc15' },
  { name: 'Korálová', hex: '#dc2626' },
  { name: 'Břidlicová', hex: '#0f172a' },
  { name: 'Bílá', hex: '#ffffff' },
];

/**
 * Kompaktní český tahák nejdůležitějších SVG atributů.
 */
export const SVG_CHEAT_SHEET: CheatSheetItem[] = [
  {
    attr: 'cx, cy',
    usedIn: '<circle>',
    description: 'Souřadnice středu kruhu',
    example: 'cx="315" cy="68"',
  },
  {
    attr: 'r',
    usedIn: '<circle>',
    description: 'Poloměr kruhu',
    example: 'r="45"',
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
    attr: 'x1, y1, x2, y2',
    usedIn: '<line>',
    description: 'Počáteční a koncový bod čáry',
    example: 'x1="95" y1="130" x2="255" y2="130"',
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
