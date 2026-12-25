import { ParseError, ParseResult, SvgShape, SvgShapeType } from '../types/svg';

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 300;

const ALLOWED_TAGS = new Set<SvgShapeType>([
  'rect',
  'circle',
  'line',
  'text',
  'ellipse',
  'polygon',
  'polyline',
  'path',
]);

const ALLOWED_ATTRS = new Set([
  'x',
  'y',
  'width',
  'height',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'x1',
  'y1',
  'x2',
  'y2',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-dasharray',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'font-size',
  'font-weight',
  'font-family',
  'text-anchor',
  'points',
  'd',
]);

/**
 * Zaokrouhlí číslo na celé číslo nebo 1 desetinné místo pro čitelný SVG kód.
 */
export const formatNum = (val: number): string => {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

/**
 * Bezpečně načte číselnou hodnotu z atributu SVG.
 */
export const getNumAttr = (
  shape: SvgShape,
  name: string,
  fallback = 0
): number => {
  const raw = shape.attrs[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Escapuje speciální XML znaky v textu a hodnotách atributů.
 */
const escapeXml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Převede pole tvarů na přehledný, lidsky čitelný SVG kód (jeden tvar na řádek).
 */
export const serializeSvg = (
  shapes: SvgShape[],
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT
): string => {
  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
  ];

  shapes.forEach((shape) => {
    const orderedKeys = getOrderedAttrKeys(shape.type, Object.keys(shape.attrs));
    const attrString = orderedKeys
      .filter((key) => ALLOWED_ATTRS.has(key) && shape.attrs[key] !== undefined && shape.attrs[key] !== '')
      .map((key) => `${key}="${escapeXml(shape.attrs[key])}"`)
      .join(' ');

    if (shape.type === 'text') {
      const text = escapeXml(shape.textContent ?? '');
      lines.push(`  <text${attrString ? ' ' + attrString : ''}>${text}</text>`);
    } else {
      lines.push(`  <${shape.type}${attrString ? ' ' + attrString : ''} />`);
    }
  });

  lines.push('</svg>');
  return lines.join('\n');
};

/**
 * Seřadí atributy v přirozeném, výukově srozumitelném pořadí.
 */
const getOrderedAttrKeys = (type: SvgShapeType, keys: string[]): string[] => {
  const priorityByType: Record<SvgShapeType, string[]> = {
    rect: ['x', 'y', 'width', 'height', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity'],
    circle: ['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width', 'opacity'],
    ellipse: ['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width', 'opacity'],
    line: ['x1', 'y1', 'x2', 'y2', 'stroke', 'stroke-width', 'stroke-linecap', 'opacity'],
    text: ['x', 'y', 'fill', 'font-size', 'font-weight', 'text-anchor', 'stroke', 'stroke-width'],
    polygon: ['points', 'fill', 'stroke', 'stroke-width', 'opacity'],
    polyline: ['points', 'fill', 'stroke', 'stroke-width', 'opacity'],
    path: ['d', 'fill', 'stroke', 'stroke-width', 'opacity'],
  };

  const preferred = priorityByType[type] ?? [];
  const rest = keys.filter((k) => !preferred.includes(k));
  return [...preferred.filter((k) => keys.includes(k)), ...rest];
};

/**
 * Najde počáteční a koncové řádky jednotlivých SVG prvků v surovém textu kódu,
 * aby bylo možné zvýraznit řádek při výběru tvaru a naopak.
 */
const findElementLineRanges = (
  code: string
): Array<{ tag: string; startLine: number; endLine: number }> => {
  const ranges: Array<{ tag: string; startLine: number; endLine: number }> = [];
  // Odstraníme komentáře při zachování nových řádků, aby seděla čísla řádků
  const cleaned = code.replace(/<!--[\s\S]*?-->/g, (match) =>
    match.replace(/[^\n]/g, ' ')
  );

  const tagPattern =
    /<(rect|circle|line|text|ellipse|polygon|polyline|path)\b([^>]*?)(\/>|>[\s\S]*?<\/\1>|>)/gi;

  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(cleaned)) !== null) {
    const startOffset = match.index;
    const endOffset = match.index + match[0].length - 1;
    const startLine = cleaned.slice(0, startOffset).split('\n').length - 1;
    const endLine = cleaned.slice(0, endOffset).split('\n').length - 1;
    ranges.push({
      tag: match[1].toLowerCase(),
      startLine,
      endLine,
    });
  }
  return ranges;
};

/**
 * Analyzuje chybu v neplatném SVG kódu a vrací srozumitelnou českou hlášku,
 * která žákovi přesně napoví, co v zápisu chybí.
 */
const diagnoseSvgError = (code: string): ParseError => {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      message: 'Editor kódu je prázdný.',
      hint: 'Začni značkou <svg viewBox="0 0 400 300"> a na konec přidej </svg>.',
      line: 1,
    };
  }

  if (!/<svg\b/i.test(trimmed)) {
    return {
      message: 'Chybí otevírací značka <svg ...> na začátku obrázku.',
      hint: 'První řádek musí obsahovat <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">.',
      line: 1,
    };
  }

  if (!/<\/svg\s*>/i.test(trimmed)) {
    return {
      message: 'Chybí uzavírací značka </svg> na konci kódu.',
      hint: 'Přidej na poslední řádek </svg>.',
      line: code.split('\n').length,
    };
  }

  const lines = code.split('\n');

  // Kontrola neuzavřených uvozovek nebo chybějících uvozovek u atributu po řádcích
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    // Počet dvojitých uvozovek
    const doubleQuotes = (line.match(/"/g) || []).length;
    if (doubleQuotes % 2 !== 0) {
      return {
        message: `Na řádku ${lineNo} chybí uzavírací uvozovky (").`,
        hint: 'Každá hodnota atributu musí začínat i končit uvozovkami, např. fill="#38bdf8".',
        line: lineNo,
      };
    }

    // Hodnota atributu bez uvozovek, např. r=40 nebo fill=#ff0000
    const unquotedAttr = line.match(/\b([a-zA-Z-]+)\s*=\s*([^"'\s/>][^\s/>]*)/);
    if (unquotedAttr && line.includes('<')) {
      return {
        message: `Na řádku ${lineNo} chybí uvozovky u atributu ${unquotedAttr[1]}.`,
        hint: `Zapiš hodnotu do uvozovek, například ${unquotedAttr[1]}="${unquotedAttr[2]}".`,
        line: lineNo,
      };
    }

    // Otevřená značka bez uzavíracího >
    const openAngle = (line.match(/</g) || []).length;
    const closeAngle = (line.match(/>/g) || []).length;
    if (openAngle > closeAngle) {
      return {
        message: `Na řádku ${lineNo} není značka ukončena znakem > nebo />.`,
        hint: 'Značky tvarů (rect, circle, line) ukončuj pomocí />, např. <circle cx="100" cy="100" r="30" />.',
        line: lineNo,
      };
    }

    // Značka tvaru, která má > místo /> a nemá párový uzavírací tag
    const selfCloseMissing = line.match(/<(rect|circle|line|ellipse|polygon|polyline|path)\b[^>]*[^/]>/i);
    if (selfCloseMissing) {
      const tagName = selfCloseMissing[1];
      const closingTagRegex = new RegExp(`</${tagName}\\s*>`, 'i');
      if (!closingTagRegex.test(code)) {
        return {
          message: `Značka <${tagName}> na řádku ${lineNo} není správně uzavřená.`,
          hint: `Doplň lomítko před konec značky: místo > napiš />.`,
          line: lineNo,
        };
      }
    }

    // Neuzavřený <text>
    if (/<text\b/i.test(line) && !/<\/text\s*>/i.test(code)) {
      return {
        message: `Na řádku ${lineNo} chybí uzavírací značka </text>.`,
        hint: 'Textový prvek musí končit značkou </text>, např. <text x="50" y="50">Ahoj</text>.',
        line: lineNo,
      };
    }
  }

  return {
    message: 'V zápisu SVG kódu je syntaktická chyba.',
    hint: 'Zkontroluj, zda mají všechny značky správné závorky < ... />, uvozovky u atributů a uzavírací značku </svg>.',
  };
};

/**
 * Validuje číselné atributy konkrétního prvku a hlásí případnou srozumitelnou chybu.
 */
const validateShapeAttributes = (shape: SvgShape): ParseError | null => {
  const lineNo = shape.lineIndex + 1;
  const checkNum = (
    attr: string,
    label: string,
    options?: { min?: number; required?: boolean }
  ): ParseError | null => {
    const raw = shape.attrs[attr];
    if (raw === undefined || raw.trim() === '') {
      if (options?.required) {
        return {
          message: `Na řádku ${lineNo} chybí u značky <${shape.type}> povinný atribut ${attr} (${label}).`,
          hint: `Doplň atribut ${attr}, například ${attr}="40".`,
          line: lineNo,
        };
      }
      return null;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      return {
        message: `Na řádku ${lineNo} má atribut ${attr} neplatnou hodnotu „${raw}“.`,
        hint: `Atribut ${attr} (${label}) musí být číslo, např. ${attr}="50".`,
        line: lineNo,
      };
    }
    if (options?.min !== undefined && num < options.min) {
      return {
        message: `Na řádku ${lineNo} nesmí být ${label} (${attr}) záporná hodnota.`,
        hint: `Zadej číslo větší nebo rovné ${options.min}.`,
        line: lineNo,
      };
    }
    return null;
  };

  if (shape.type === 'circle') {
    return (
      checkNum('cx', 'střed X', { required: true }) ||
      checkNum('cy', 'střed Y', { required: true }) ||
      checkNum('r', 'poloměr', { min: 0.5, required: true }) ||
      checkNum('stroke-width', 'tloušťka obrysu', { min: 0 })
    );
  }

  if (shape.type === 'rect') {
    return (
      checkNum('x', 'souřadnice X') ||
      checkNum('y', 'souřadnice Y') ||
      checkNum('width', 'šířka', { min: 0, required: true }) ||
      checkNum('height', 'výška', { min: 0, required: true }) ||
      checkNum('stroke-width', 'tloušťka obrysu', { min: 0 })
    );
  }

  if (shape.type === 'line') {
    return (
      checkNum('x1', 'počáteční X', { required: true }) ||
      checkNum('y1', 'počáteční Y', { required: true }) ||
      checkNum('x2', 'koncové X', { required: true }) ||
      checkNum('y2', 'koncové Y', { required: true }) ||
      checkNum('stroke-width', 'tloušťka čáry', { min: 0 })
    );
  }

  if (shape.type === 'text') {
    return (
      checkNum('x', 'souřadnice X') ||
      checkNum('y', 'souřadnice Y') ||
      checkNum('font-size', 'velikost písma', { min: 4 }) ||
      checkNum('stroke-width', 'tloušťka obrysu', { min: 0 })
    );
  }

  if (shape.type === 'ellipse') {
    return (
      checkNum('cx', 'střed X', { required: true }) ||
      checkNum('cy', 'střed Y', { required: true }) ||
      checkNum('rx', 'vodorovný poloměr', { min: 0.5, required: true }) ||
      checkNum('ry', 'svislý poloměr', { min: 0.5, required: true }) ||
      checkNum('stroke-width', 'tloušťka obrysu', { min: 0 })
    );
  }

  return checkNum('stroke-width', 'tloušťka obrysu', { min: 0 });
};

/**
 * Bezpečně parsuje textový SVG kód na seznam tvarů.
 * Při chybě v zápisu nikdy nespadne a vrátí srozumitelnou českou diagnostiku.
 */
export const parseSvgCode = (code: string): ParseResult => {
  const defaultViewBox = { width: CANVAS_WIDTH, height: CANVAS_HEIGHT };

  if (!code || !code.trim()) {
    return {
      ok: false,
      shapes: [],
      viewBox: defaultViewBox,
      error: diagnoseSvgError(code),
    };
  }

  // Ochrana proti nepovoleným skriptovým tagům
  if (/<(script|foreignObject|iframe)\b/i.test(code)) {
    return {
      ok: false,
      shapes: [],
      viewBox: defaultViewBox,
      error: {
        message: 'Z bezpečnostních důvodů nejsou značky <script> nebo <foreignObject> povoleny.',
        hint: 'Používej pouze vektorové tvary: <rect>, <circle>, <line> nebo <text>.',
      },
    };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(code, 'image/svg+xml');
    const parserError = doc.querySelector('parsererror');

    if (parserError) {
      return {
        ok: false,
        shapes: [],
        viewBox: defaultViewBox,
        error: diagnoseSvgError(code),
      };
    }

    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg') {
      return {
        ok: false,
        shapes: [],
        viewBox: defaultViewBox,
        error: {
          message: 'Kořenovým prvkem obrázku musí být značka <svg>.',
          hint: 'Zkontroluj první řádek kódu: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">.',
          line: 1,
        },
      };
    }

    // Zjištění rozměrů z viewBox (výchozí 400 x 300)
    let width = CANVAS_WIDTH;
    let height = CANVAS_HEIGHT;
    const vb = root.getAttribute('viewBox');
    if (vb) {
      const parts = vb.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
        width = parts[2];
        height = parts[3];
      }
    }

    const lineRanges = findElementLineRanges(code);
    const shapes: SvgShape[] = [];
    let rangeCursor = 0;

    const children = Array.from(root.children);
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      const tag = el.tagName.toLowerCase() as SvgShapeType;

      if (!ALLOWED_TAGS.has(tag)) {
        return {
          ok: false,
          shapes: [],
          viewBox: { width, height },
          error: {
            message: `Neznámý nebo nepodporovaný prvek <${el.tagName}>.`,
            hint: 'Používej standardní SVG tvary: <rect>, <circle>, <line>, <text>, <ellipse>, <polygon> nebo <path>.',
          },
        };
      }

      const attrs: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        const attrName = attr.name.toLowerCase();
        if (ALLOWED_ATTRS.has(attrName)) {
          attrs[attrName] = attr.value.trim();
        }
      }

      // Přiřazení čísla řádku z původního textu
      let lineIndex = i + 1;
      let endLineIndex = i + 1;
      while (rangeCursor < lineRanges.length) {
        const candidate = lineRanges[rangeCursor];
        rangeCursor++;
        if (candidate.tag === tag) {
          lineIndex = candidate.startLine;
          endLineIndex = candidate.endLine;
          break;
        }
      }

      const shape: SvgShape = {
        id: `shape-${i}-${tag}`,
        type: tag,
        attrs,
        textContent: tag === 'text' ? el.textContent ?? '' : undefined,
        lineIndex,
        endLineIndex,
      };

      const validationErr = validateShapeAttributes(shape);
      if (validationErr) {
        return {
          ok: false,
          shapes: [],
          viewBox: { width, height },
          error: validationErr,
        };
      }

      shapes.push(shape);
    }

    return {
      ok: true,
      shapes,
      viewBox: { width, height },
      error: null,
    };
  } catch {
    return {
      ok: false,
      shapes: [],
      viewBox: defaultViewBox,
      error: diagnoseSvgError(code),
    };
  }
};

/**
 * Vrátí český název typu tvaru pro seznam vrstev.
 */
export const getShapeCzechName = (shape: SvgShape): string => {
  switch (shape.type) {
    case 'rect':
      return 'Obdélník';
    case 'circle':
      return 'Kruh';
    case 'line':
      return 'Čára';
    case 'text':
      return shape.textContent
        ? `Text „${shape.textContent.slice(0, 14)}${shape.textContent.length > 14 ? '…' : ''}“`
        : 'Text';
    case 'ellipse':
      return 'Elipsa';
    case 'polygon':
      return 'Mnohoúhelník';
    case 'polyline':
      return 'Lomená čára';
    case 'path':
      return 'Cesta (path)';
    default:
      return 'Tvar';
  }
};

/**
 * Rozparsuje atribut points (např. "170,100 200,45 230,100") na pole bodů { x, y }.
 */
export const parsePolygonPoints = (raw: string | undefined): Array<{ x: number; y: number }> => {
  if (!raw) return [];
  const nums = raw
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter(Number.isFinite);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < nums.length - 1; i += 2) {
    pts.push({ x: nums[i], y: nums[i + 1] });
  }
  return pts;
};

/**
 * Převede pole bodů na čistý SVG atribut points.
 */
export const serializePolygonPoints = (
  points: Array<{ x: number; y: number }>
): string => points.map((p) => `${formatNum(p.x)},${formatNum(p.y)}`).join(' ');

/**
 * Vygeneruje body pravidelného mnohoúhelníku se zadaným středem, poloměrem a počtem vrcholů.
 */
export const buildRegularPolygonPoints = (
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  startAngleRad = -Math.PI / 2
): string => {
  const safeSides = Math.max(3, Math.min(12, Math.round(sides)));
  const safeRadius = Math.max(4, radius);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < safeSides; i++) {
    const angle = startAngleRad + (i * 2 * Math.PI) / safeSides;
    pts.push({
      x: Math.round(cx + safeRadius * Math.cos(angle)),
      y: Math.round(cy + safeRadius * Math.sin(angle)),
    });
  }
  return serializePolygonPoints(pts);
};

/**
 * Spočítá ohraničující obdélník (bounding box) tvaru pro zobrazení výběrového rámečku.
 */
export const getShapeBounds = (
  shape: SvgShape
): { x: number; y: number; width: number; height: number } => {
  if (shape.type === 'rect') {
    return {
      x: getNumAttr(shape, 'x', 0),
      y: getNumAttr(shape, 'y', 0),
      width: Math.max(getNumAttr(shape, 'width', 0), 2),
      height: Math.max(getNumAttr(shape, 'height', 0), 2),
    };
  }
  if (shape.type === 'circle') {
    const cx = getNumAttr(shape, 'cx', 0);
    const cy = getNumAttr(shape, 'cy', 0);
    const r = getNumAttr(shape, 'r', 10);
    return { x: cx - r, y: cy - r, width: r * 2, height: r * 2 };
  }
  if (shape.type === 'ellipse') {
    const cx = getNumAttr(shape, 'cx', 0);
    const cy = getNumAttr(shape, 'cy', 0);
    const rx = getNumAttr(shape, 'rx', 20);
    const ry = getNumAttr(shape, 'ry', 12);
    return { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 };
  }
  if (shape.type === 'line') {
    const x1 = getNumAttr(shape, 'x1', 0);
    const y1 = getNumAttr(shape, 'y1', 0);
    const x2 = getNumAttr(shape, 'x2', 0);
    const y2 = getNumAttr(shape, 'y2', 0);
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.max(Math.abs(x2 - x1), 4),
      height: Math.max(Math.abs(y2 - y1), 4),
    };
  }
  if (shape.type === 'polygon' || shape.type === 'polyline') {
    const pts = parsePolygonPoints(shape.attrs.points);
    if (pts.length === 0) return { x: 0, y: 0, width: 40, height: 40 };
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return {
      x: minX,
      y: minY,
      width: Math.max(maxX - minX, 4),
      height: Math.max(maxY - minY, 4),
    };
  }
  if (shape.type === 'text') {
    const x = getNumAttr(shape, 'x', 0);
    const y = getNumAttr(shape, 'y', 20);
    const fontSize = getNumAttr(shape, 'font-size', 18);
    const content = shape.textContent || 'Text';
    const approxWidth = Math.max(content.length * fontSize * 0.58, 28);
    return {
      x,
      y: y - fontSize * 0.85,
      width: approxWidth,
      height: fontSize * 1.15,
    };
  }
  return { x: 0, y: 0, width: 40, height: 40 };
};

/**
 * Posune zadaný tvar o vektor (dx, dy) a vrátí jeho aktualizovanou kopii.
 */
export const translateShape = (
  shape: SvgShape,
  dx: number,
  dy: number
): SvgShape => {
  const nextAttrs = { ...shape.attrs };

  if (shape.type === 'rect' || shape.type === 'text') {
    nextAttrs.x = formatNum(getNumAttr(shape, 'x', 0) + dx);
    nextAttrs.y = formatNum(getNumAttr(shape, 'y', 0) + dy);
  } else if (shape.type === 'circle' || shape.type === 'ellipse') {
    nextAttrs.cx = formatNum(getNumAttr(shape, 'cx', 0) + dx);
    nextAttrs.cy = formatNum(getNumAttr(shape, 'cy', 0) + dy);
  } else if (shape.type === 'line') {
    nextAttrs.x1 = formatNum(getNumAttr(shape, 'x1', 0) + dx);
    nextAttrs.y1 = formatNum(getNumAttr(shape, 'y1', 0) + dy);
    nextAttrs.x2 = formatNum(getNumAttr(shape, 'x2', 0) + dx);
    nextAttrs.y2 = formatNum(getNumAttr(shape, 'y2', 0) + dy);
  } else if (shape.type === 'polygon' || shape.type === 'polyline') {
    const pts = parsePolygonPoints(shape.attrs.points);
    if (pts.length > 0) {
      nextAttrs.points = serializePolygonPoints(
        pts.map((p) => ({ x: p.x + dx, y: p.y + dy }))
      );
    }
  }

  return { ...shape, attrs: nextAttrs };
};

/**
 * Změní rozměr mnohoúhelníku škálováním z levého horního rohu jeho ohraničujícího rámečku.
 */
export const scalePolygonShape = (
  originShape: SvgShape,
  targetWidth: number,
  targetHeight: number
): SvgShape => {
  const pts = parsePolygonPoints(originShape.attrs.points);
  if (pts.length === 0) return originShape;
  const bounds = getShapeBounds(originShape);
  const scaleX = Math.max(8, targetWidth) / Math.max(bounds.width, 1);
  const scaleY = Math.max(8, targetHeight) / Math.max(bounds.height, 1);
  const scaled = pts.map((p) => ({
    x: Math.round(bounds.x + (p.x - bounds.x) * scaleX),
    y: Math.round(bounds.y + (p.y - bounds.y) * scaleY),
  }));
  return {
    ...originShape,
    attrs: {
      ...originShape.attrs,
      points: serializePolygonPoints(scaled),
    },
  };
};
