/**
 * Datové typy pro Vektorovou laboratoř (SVG).
 */

export type SvgShapeType =
  | 'rect'
  | 'circle'
  | 'line'
  | 'text'
  | 'ellipse'
  | 'polygon'
  | 'polyline'
  | 'path';

export interface SvgShape {
  id: string;
  type: SvgShapeType;
  attrs: Record<string, string>;
  textContent?: string;
  /** 0-based číslo řádku v editoru kódu, kde prvek začíná */
  lineIndex: number;
  /** 0-based číslo řádku v editoru kódu, kde prvek končí */
  endLineIndex: number;
}

export type ToolType = 'select' | 'rect' | 'circle' | 'polygon' | 'line' | 'text';

export type PolygonMode = 'regular' | 'custom';

export interface StyleConfig {
  fill: string;
  fillEnabled: boolean;
  stroke: string;
  strokeEnabled: boolean;
  strokeWidth: number;
  fontSize: number;
  polygonSides: number;
  polygonMode: PolygonMode;
}

export interface ParseError {
  message: string;
  hint?: string;
  line?: number;
}

export interface ParseResult {
  ok: boolean;
  shapes: SvgShape[];
  viewBox: {
    width: number;
    height: number;
  };
  error: ParseError | null;
}

export interface CheatSheetItem {
  attr: string;
  usedIn: string;
  description: string;
  example: string;
}

export interface SvgTemplate {
  id: string;
  name: string;
  description: string;
  code: string;
}
