import React, { useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { COLOR_SWATCHES } from '../data/presets';
import { StyleConfig, ToolType } from '../types/svg';

interface BottomPaletteBarProps {
  styleConfig: StyleConfig;
  onStyleChange: (patch: Partial<StyleConfig>) => void;
  activeTool: ToolType;
  customPolyPointCount: number;
  cursorCoords: { x: number; y: number } | null;
  zoom: number;
  onStepZoom: (dir: 'in' | 'out') => void;
  onResetZoom: () => void;
}

/**
 * Spodní paleta barev a stavový řádek inspirovaný Inkscapem:
 * kliknutí na barvu mění výplň, Shift + kliknutí (nebo přepínač) mění obrys.
 */
export const BottomPaletteBar: React.FC<BottomPaletteBarProps> = ({
  styleConfig,
  onStyleChange,
  activeTool,
  customPolyPointCount,
  cursorCoords,
  zoom,
  onStepZoom,
  onResetZoom,
}) => {
  const [paintTarget, setPaintTarget] = useState<'fill' | 'stroke'>('fill');

  const applySwatch = (hex: string | null, shiftKey: boolean) => {
    const target: 'fill' | 'stroke' = shiftKey ? 'stroke' : paintTarget;

    if (target === 'fill') {
      if (hex === null) {
        onStyleChange({ fillEnabled: false });
      } else {
        onStyleChange({ fill: hex, fillEnabled: true });
      }
    } else {
      if (hex === null) {
        onStyleChange({ strokeEnabled: false, strokeWidth: 0 });
      } else {
        onStyleChange({
          stroke: hex,
          strokeEnabled: true,
          strokeWidth: Math.max(1, styleConfig.strokeWidth),
        });
      }
    }
  };

  const getStatusHint = (): string => {
    if (activeTool === 'polygon') {
      if (styleConfig.polygonMode === 'custom') {
        return customPolyPointCount > 0
          ? `Vlastní mnohoúhelník (${customPolyPointCount} b.) · klikni na první zelený bod nebo stiskni Enter pro uzavření`
          : 'Klikej na plátno pro zadání vrcholů mnohoúhelníku';
      }
      return `Táhni myší ze středu pro vytvoření ${styleConfig.polygonSides}úhelníku · počet vrcholů změníš nahoře`;
    }
    if (activeTool === 'rect') return 'Táhni po plátně pro nakreslení obdélníku';
    if (activeTool === 'circle') return 'Táhni ze středu pro nakreslení kruhu';
    if (activeTool === 'line') return 'Táhni z počátečního do koncového bodu čáry';
    if (activeTool === 'text') return 'Klikni na plátno pro vložení textu';
    return 'Klik na barvu = výplň · Shift + klik = obrys · táhni tvar pro posun · Delete smaže prvek';
  };

  return (
    <footer className="no-print shrink-0 bg-slate-100 border-t border-slate-300 select-none">
      {/* Řádek 1: Nepřerušovaný pruh barevných vzorků (Inkscape styl) */}
      <div className="flex items-center gap-2 px-2 py-1 border-b border-slate-200 bg-slate-50 overflow-x-auto">
        <div className="inline-flex items-center bg-slate-200/80 p-0.5 rounded text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setPaintTarget('fill')}
            className={`px-2 py-0.5 rounded-xs font-medium transition-colors ${
              paintTarget === 'fill'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Výplň
          </button>
          <button
            type="button"
            onClick={() => setPaintTarget('stroke')}
            className={`px-2 py-0.5 rounded-xs font-medium transition-colors ${
              paintTarget === 'stroke'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Obrys
          </button>
        </div>

        <div className="flex items-center flex-1 min-w-max border border-slate-300 rounded-xs overflow-hidden bg-white">
          {/* Bez barvy (none) */}
          <button
            type="button"
            title="Bez barvy (none) · Shift+klik pro obrys"
            aria-label="Bez barvy"
            onClick={(e) => applySwatch(null, e.shiftKey)}
            className="relative w-6 h-5 bg-white border-r border-slate-300 hover:brightness-95 shrink-0 flex items-center justify-center"
          >
            <span className="w-5 h-0.5 bg-rose-600 -rotate-45 block" />
          </button>

          {COLOR_SWATCHES.map((sw) => (
            <button
              key={sw.hex}
              type="button"
              title={`${sw.name} (${sw.hex}) · klik = ${paintTarget === 'fill' ? 'výplň' : 'obrys'}, Shift+klik = obrys`}
              aria-label={`Barva ${sw.name}`}
              onClick={(e) => applySwatch(sw.hex, e.shiftKey)}
              className="flex-1 min-w-[22px] h-5 border-r border-black/10 last:border-r-0 hover:scale-y-125 hover:z-10 transition-transform"
              style={{ backgroundColor: sw.hex }}
            />
          ))}
        </div>
      </div>

      {/* Řádek 2: Klasický stavový řádek (Výplň / Obrys | Nápověda | X, Y a Z zoom) */}
      <div className="px-3 h-8 flex items-center justify-between gap-4 text-[11px] text-slate-700 bg-slate-100">
        {/* Vlevo: aktuální Výplň a Obrys s vlastním výběrem barvy */}
        <div className="flex items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <span className="text-slate-500">Výplň:</span>
            <span className="relative inline-flex items-center">
              <input
                type="color"
                value={styleConfig.fill}
                onChange={(e) =>
                  onStyleChange({ fill: e.target.value, fillEnabled: true })
                }
                aria-label="Vlastní barva výplně"
                className="w-5 h-4 p-0 border border-slate-300 rounded-xs cursor-pointer bg-white"
              />
            </span>
            <span className="font-mono text-slate-800 w-14 truncate">
              {styleConfig.fillEnabled ? styleConfig.fill : 'none'}
            </span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <span className="text-slate-500">Obrys:</span>
            <input
              type="color"
              value={styleConfig.stroke}
              onChange={(e) =>
                onStyleChange({
                  stroke: e.target.value,
                  strokeEnabled: true,
                  strokeWidth: Math.max(1, styleConfig.strokeWidth),
                })
              }
              aria-label="Vlastní barva obrysu"
              className="w-5 h-4 p-0 border border-slate-300 rounded-xs cursor-pointer bg-white"
            />
            <span className="font-mono text-slate-800 tabular-nums">
              {styleConfig.strokeEnabled && styleConfig.strokeWidth > 0
                ? `${styleConfig.strokeWidth}px`
                : 'none'}
            </span>
          </label>
        </div>

        {/* Uprostřed: stručný tip k aktivnímu nástroji */}
        <div className="hidden lg:block text-slate-600 truncate">
          {getStatusHint()}
        </div>

        {/* Vpravo: živé X, Y a lupa Z */}
        <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
          <span className="text-slate-700 w-28 text-right">
            {cursorCoords
              ? `X: ${cursorCoords.x}  Y: ${cursorCoords.y}`
              : 'X: —  Y: —'}
          </span>

          <div className="inline-flex items-center border border-slate-300 rounded bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => onStepZoom('out')}
              disabled={zoom <= 100}
              aria-label="Oddálit"
              className="px-1 py-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
            >
              <ZoomOut className="w-3 h-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              title="Obnovit 100 %"
              className="px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 min-w-[44px] text-center"
            >
              Z: {zoom}%
            </button>
            <button
              type="button"
              onClick={() => onStepZoom('in')}
              disabled={zoom >= 800}
              aria-label="Přiblížit"
              className="px-1 py-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
            >
              <ZoomIn className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
