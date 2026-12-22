import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Minus,
  MousePointer2,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import { COLOR_SWATCHES } from '../data/presets';
import { StyleConfig, SvgShape, ToolType } from '../types/svg';
import { getShapeCzechName } from '../utils/svgParser';

interface ToolsLayersPanelProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  styleConfig: StyleConfig;
  onStyleChange: (patch: Partial<StyleConfig>) => void;
  shapes: SvgShape[];
  selectedIndex: number | null;
  onSelectShape: (index: number | null) => void;
  onMoveLayer: (index: number, direction: 'up' | 'down') => void;
  onDeleteShape: (index: number) => void;
  onUpdateSelectedText: (newText: string) => void;
}

const TOOLS: Array<{
  id: ToolType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'select', label: 'Výběr', icon: MousePointer2 },
  { id: 'line', label: 'Čára', icon: Minus },
  { id: 'rect', label: 'Obdélník', icon: Square },
  { id: 'circle', label: 'Kruh', icon: Circle },
  { id: 'text', label: 'Text', icon: Type },
];

/**
 * Zjednodušený levý panel: nástroje kreslení, základní barvy/obrys a přehledné vrstvy.
 */
export const ToolsLayersPanel: React.FC<ToolsLayersPanelProps> = ({
  activeTool,
  onSelectTool,
  styleConfig,
  onStyleChange,
  shapes,
  selectedIndex,
  onSelectShape,
  onMoveLayer,
  onDeleteShape,
  onUpdateSelectedText,
}) => {
  const selectedShape =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < shapes.length
      ? shapes[selectedIndex]
      : null;

  const layersTopToBottom = shapes
    .map((shape, originalIndex) => ({ shape, originalIndex }))
    .reverse();

  return (
    <aside
      aria-label="Nástroje a vrstvy"
      className="no-print bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col overflow-hidden"
    >
      {/* Nástroje */}
      <div className="p-4 border-b border-slate-100">
        <h2 className="font-display text-xs font-bold text-slate-500 mb-2.5">
          Nástroje
        </h2>
        <div className="grid grid-cols-5 lg:grid-cols-1 gap-1">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                aria-pressed={isActive}
                className={`flex items-center justify-center lg:justify-start gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Barvy a tloušťka */}
      <div className="p-4 border-b border-slate-100 space-y-3.5">
        <h2 className="font-display text-xs font-bold text-slate-500">
          Vzhled
        </h2>

        {/* Výplň a obrys na kompaktních řádcích */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="fill-color-input" className="text-xs font-medium text-slate-700">
                Výplň
              </label>
              <button
                type="button"
                onClick={() => onStyleChange({ fillEnabled: !styleConfig.fillEnabled })}
                className="text-[11px] text-slate-500 hover:text-slate-800"
              >
                {styleConfig.fillEnabled ? 'Vypnout' : 'Zapnout'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="fill-color-input"
                type="color"
                value={styleConfig.fill}
                disabled={!styleConfig.fillEnabled}
                onChange={(e) =>
                  onStyleChange({ fill: e.target.value, fillEnabled: true })
                }
                className="w-8 h-8 rounded-md border border-slate-300 cursor-pointer p-0.5 bg-white disabled:opacity-35"
                aria-label="Barva výplně"
              />
              <span className="font-mono text-[11px] text-slate-500 truncate">
                {styleConfig.fillEnabled ? styleConfig.fill : 'none'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="stroke-color-input" className="text-xs font-medium text-slate-700">
                Obrys
              </label>
              <button
                type="button"
                onClick={() => onStyleChange({ strokeEnabled: !styleConfig.strokeEnabled })}
                className="text-[11px] text-slate-500 hover:text-slate-800"
              >
                {styleConfig.strokeEnabled ? 'Vypnout' : 'Zapnout'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="stroke-color-input"
                type="color"
                value={styleConfig.stroke}
                disabled={!styleConfig.strokeEnabled}
                onChange={(e) =>
                  onStyleChange({ stroke: e.target.value, strokeEnabled: true })
                }
                className="w-8 h-8 rounded-md border border-slate-300 cursor-pointer p-0.5 bg-white disabled:opacity-35"
                aria-label="Barva obrysu"
              />
              <span className="font-mono text-[11px] text-slate-500 truncate">
                {styleConfig.strokeEnabled ? styleConfig.stroke : 'none'}
              </span>
            </div>
          </div>
        </div>

        {/* Rychlé vzorky výplně */}
        <div className="flex items-center gap-1.5">
          {COLOR_SWATCHES.slice(0, 6).map((swatch) => (
            <button
              key={`fill-${swatch.hex}`}
              type="button"
              title={swatch.name}
              aria-label={`Výplň ${swatch.name}`}
              onClick={() =>
                onStyleChange({ fill: swatch.hex, fillEnabled: true })
              }
              className={`flex-1 h-5 rounded border transition-transform hover:scale-105 ${
                styleConfig.fillEnabled &&
                styleConfig.fill.toLowerCase() === swatch.hex.toLowerCase()
                  ? 'border-slate-900 ring-1 ring-sky-500'
                  : 'border-slate-300'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          ))}
        </div>

        {/* Tloušťka obrysu */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="stroke-width-slider" className="text-slate-600">
              Tloušťka čáry
            </label>
            <span className="font-mono text-slate-800 tabular-nums">
              {styleConfig.strokeWidth} px
            </span>
          </div>
          <input
            id="stroke-width-slider"
            type="range"
            min={0}
            max={14}
            step={1}
            value={styleConfig.strokeWidth}
            onChange={(e) =>
              onStyleChange({
                strokeWidth: Number(e.target.value),
                strokeEnabled: Number(e.target.value) > 0,
              })
            }
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        {/* Kontextová úprava textu */}
        {(activeTool === 'text' || selectedShape?.type === 'text') && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            {selectedShape?.type === 'text' && (
              <input
                type="text"
                aria-label="Obsah vybraného textu"
                value={selectedShape.textContent ?? ''}
                onChange={(e) => onUpdateSelectedText(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Text..."
              />
            )}
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="font-size-slider" className="text-slate-600">
                Velikost písma
              </label>
              <span className="font-mono text-slate-800 tabular-nums">
                {styleConfig.fontSize} px
              </span>
            </div>
            <input
              id="font-size-slider"
              type="range"
              min={10}
              max={48}
              step={2}
              value={styleConfig.fontSize}
              onChange={(e) =>
                onStyleChange({ fontSize: Number(e.target.value) })
              }
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Vrstvy */}
      <div className="p-4 flex-1 flex flex-col min-h-[180px]">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-xs font-bold text-slate-500">
            Vrstvy ({shapes.length})
          </h2>
          {selectedIndex !== null && (
            <button
              type="button"
              onClick={() => onDeleteShape(selectedIndex)}
              className="text-xs font-medium text-rose-600 hover:text-rose-800 transition-colors"
            >
              Smazat vybraný
            </button>
          )}
        </div>

        {layersTopToBottom.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Plátno je prázdné
          </p>
        ) : (
          <ul className="space-y-1 overflow-y-auto max-h-[260px] pr-0.5">
            {layersTopToBottom.map(({ shape, originalIndex }) => {
              const isSelected = selectedIndex === originalIndex;
              const isTopVisual = originalIndex === shapes.length - 1;
              const isBottomVisual = originalIndex === 0;
              const previewColor =
                shape.type === 'line'
                  ? shape.attrs.stroke || '#0f172a'
                  : shape.attrs.fill && shape.attrs.fill !== 'none'
                  ? shape.attrs.fill
                  : shape.attrs.stroke || '#94a3b8';

              return (
                <li
                  key={shape.id}
                  className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-sky-50 text-sky-950'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectShape(originalIndex)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left focus-visible:outline-none"
                  >
                    <span
                      className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                      style={{ backgroundColor: previewColor }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium truncate">
                      {getShapeCzechName(shape)}
                    </span>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={isTopVisual}
                      onClick={() => onMoveLayer(originalIndex, 'up')}
                      title="Posunout nahoru"
                      aria-label="Posunout vrstvu nahoru"
                      className="p-1 rounded hover:bg-slate-200/70 text-slate-500 disabled:opacity-25 disabled:pointer-events-none"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isBottomVisual}
                      onClick={() => onMoveLayer(originalIndex, 'down')}
                      title="Posunout dolů"
                      aria-label="Posunout vrstvu dolů"
                      className="p-1 rounded hover:bg-slate-200/70 text-slate-500 disabled:opacity-25 disabled:pointer-events-none"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteShape(originalIndex)}
                      title="Smazat"
                      aria-label="Smazat prvek"
                      className="p-1 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
};
