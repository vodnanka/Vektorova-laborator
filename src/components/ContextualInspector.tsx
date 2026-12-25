import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Grid,
  Layers,
  LayoutTemplate,
  Magnet,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { SVG_TEMPLATES } from '../data/presets';
import { StyleConfig, SvgShape, SvgTemplate, ToolType } from '../types/svg';
import {
  getNumAttr,
  getShapeBounds,
  getShapeCzechName,
} from '../utils/svgParser';

interface ContextualInspectorProps {
  activeTool: ToolType;
  styleConfig: StyleConfig;
  onStyleChange: (patch: Partial<StyleConfig>) => void;
  shapes: SvgShape[];
  selectedShape: SvgShape | null;
  selectedIndex: number | null;
  onSelectShape: (index: number | null) => void;
  onUpdateShapeAttr: (attr: string, value: string) => void;
  onUpdatePolygonBox: (patch: { x?: number; y?: number; width?: number; height?: number }) => void;
  onUpdateSelectedText: (newText: string) => void;
  onMoveLayer: (index: number, direction: 'up' | 'down') => void;
  onDeleteShape: (index: number) => void;
  customPolyPointCount: number;
  onFinishCustomPolygon: () => void;
  onCancelCustomPolygon: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  snapToGrid: boolean;
  onToggleSnap: () => void;
  canUndo: boolean;
  onUndo: () => void;
  onApplyTemplate: (template: SvgTemplate) => void;
}

interface NumFieldProps {
  label: string;
  value: number;
  min?: number;
  onChange: (val: number) => void;
}

const NumField: React.FC<NumFieldProps> = ({ label, value, min, onChange }) => (
  <label className="inline-flex items-center gap-1 text-xs text-slate-600 shrink-0">
    <span className="font-mono font-semibold text-slate-500">{label}:</span>
    <input
      type="number"
      value={Number.isFinite(value) ? Math.round(value) : 0}
      min={min}
      step={10}
      onChange={(e) => {
        const parsed = Number(e.target.value);
        if (Number.isFinite(parsed)) {
          const clamped = min !== undefined ? Math.max(min, parsed) : parsed;
          onChange(clamped);
        }
      }}
      className="w-14 px-1.5 py-0.5 font-mono text-xs text-slate-900 tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
    />
  </label>
);

/**
 * Horní lišta parametrů nástroje a vybraného tvaru (styl Inkscape X, Y, W, H).
 */
export const ContextualInspector: React.FC<ContextualInspectorProps> = ({
  activeTool,
  styleConfig,
  onStyleChange,
  shapes,
  selectedShape,
  selectedIndex,
  onSelectShape,
  onUpdateShapeAttr,
  onUpdatePolygonBox,
  onUpdateSelectedText,
  onMoveLayer,
  onDeleteShape,
  customPolyPointCount,
  onFinishCustomPolygon,
  onCancelCustomPolygon,
  showGrid,
  onToggleGrid,
  snapToGrid,
  onToggleSnap,
  canUndo,
  onUndo,
  onApplyTemplate,
}) => {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);

  const templatesRef = useRef<HTMLDivElement | null>(null);
  const layersRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (templatesOpen && templatesRef.current && !templatesRef.current.contains(e.target as Node)) {
        setTemplatesOpen(false);
      }
      if (layersOpen && layersRef.current && !layersRef.current.contains(e.target as Node)) {
        setLayersOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [templatesOpen, layersOpen]);

  const isTopVisual = selectedIndex !== null && selectedIndex === shapes.length - 1;
  const isBottomVisual = selectedIndex !== null && selectedIndex === 0;
  const polyBounds =
    selectedShape && (selectedShape.type === 'polygon' || selectedShape.type === 'polyline')
      ? getShapeBounds(selectedShape)
      : null;

  const layersTopToBottom = shapes
    .map((shape, originalIndex) => ({ shape, originalIndex }))
    .reverse();

  return (
    <div
      aria-label="Ovládací lišta vlastností"
      className="no-print shrink-0 bg-slate-100 border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs"
    >
      {/* Levá část: vlastnosti aktivního nástroje nebo vybraného tvaru (Inkscape X, Y, W, H) */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {/* Speciální ovládání pro nástroj Mnohoúhelník */}
        {activeTool === 'polygon' && (
          <div className="inline-flex flex-wrap items-center gap-2 pr-2 border-r border-slate-300">
            <div className="inline-flex items-center bg-slate-200/90 p-0.5 rounded">
              <button
                type="button"
                onClick={() => onStyleChange({ polygonMode: 'regular' })}
                className={`px-2 py-0.5 rounded-xs font-medium transition-colors ${
                  styleConfig.polygonMode === 'regular'
                    ? 'bg-white text-sky-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pravidelný
              </button>
              <button
                type="button"
                onClick={() => onStyleChange({ polygonMode: 'custom' })}
                className={`px-2 py-0.5 rounded-xs font-medium transition-colors ${
                  styleConfig.polygonMode === 'custom'
                    ? 'bg-white text-sky-800 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Vlastní body
              </button>
            </div>

            {styleConfig.polygonMode === 'regular' ? (
              <div className="inline-flex items-center gap-1.5">
                <span className="text-slate-600 font-medium">Vrcholy:</span>
                <div className="inline-flex items-center border border-slate-300 rounded bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      onStyleChange({
                        polygonSides: Math.max(3, styleConfig.polygonSides - 1),
                      })
                    }
                    className="px-1.5 py-0.5 hover:bg-slate-100 font-bold text-slate-700"
                    aria-label="Méně vrcholů"
                  >
                    −
                  </button>
                  <span className="px-2 py-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {styleConfig.polygonSides}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onStyleChange({
                        polygonSides: Math.min(12, styleConfig.polygonSides + 1),
                      })
                    }
                    className="px-1.5 py-0.5 hover:bg-slate-100 font-bold text-slate-700"
                    aria-label="Více vrcholů"
                  >
                    +
                  </button>
                </div>
                <div className="hidden md:inline-flex items-center gap-0.5">
                  {[3, 5, 6, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onStyleChange({ polygonSides: n })}
                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${
                        styleConfig.polygonSides === n
                          ? 'bg-sky-600 text-white'
                          : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <span className="font-mono text-slate-600 tabular-nums">
                  Body: {customPolyPointCount}
                </span>
                {customPolyPointCount >= 3 && (
                  <button
                    type="button"
                    onClick={onFinishCustomPolygon}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded"
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                    Dokončit
                  </button>
                )}
                {customPolyPointCount > 0 && (
                  <button
                    type="button"
                    onClick={onCancelCustomPolygon}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    Zrušit
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Souřadnice a rozměry vybraného prvku */}
        {selectedShape && selectedIndex !== null ? (
          <>
            <span className="font-semibold text-slate-800 whitespace-nowrap">
              {getShapeCzechName(selectedShape)}
            </span>

            {selectedShape.type === 'rect' && (
              <>
                <NumField
                  label="X"
                  value={getNumAttr(selectedShape, 'x', 0)}
                  onChange={(v) => onUpdateShapeAttr('x', String(v))}
                />
                <NumField
                  label="Y"
                  value={getNumAttr(selectedShape, 'y', 0)}
                  onChange={(v) => onUpdateShapeAttr('y', String(v))}
                />
                <NumField
                  label="W"
                  value={getNumAttr(selectedShape, 'width', 0)}
                  min={1}
                  onChange={(v) => onUpdateShapeAttr('width', String(v))}
                />
                <NumField
                  label="H"
                  value={getNumAttr(selectedShape, 'height', 0)}
                  min={1}
                  onChange={(v) => onUpdateShapeAttr('height', String(v))}
                />
              </>
            )}

            {selectedShape.type === 'circle' && (
              <>
                <NumField
                  label="CX"
                  value={getNumAttr(selectedShape, 'cx', 0)}
                  onChange={(v) => onUpdateShapeAttr('cx', String(v))}
                />
                <NumField
                  label="CY"
                  value={getNumAttr(selectedShape, 'cy', 0)}
                  onChange={(v) => onUpdateShapeAttr('cy', String(v))}
                />
                <NumField
                  label="R"
                  value={getNumAttr(selectedShape, 'r', 10)}
                  min={2}
                  onChange={(v) => onUpdateShapeAttr('r', String(v))}
                />
              </>
            )}

            {selectedShape.type === 'line' && (
              <>
                <NumField
                  label="X1"
                  value={getNumAttr(selectedShape, 'x1', 0)}
                  onChange={(v) => onUpdateShapeAttr('x1', String(v))}
                />
                <NumField
                  label="Y1"
                  value={getNumAttr(selectedShape, 'y1', 0)}
                  onChange={(v) => onUpdateShapeAttr('y1', String(v))}
                />
                <NumField
                  label="X2"
                  value={getNumAttr(selectedShape, 'x2', 0)}
                  onChange={(v) => onUpdateShapeAttr('x2', String(v))}
                />
                <NumField
                  label="Y2"
                  value={getNumAttr(selectedShape, 'y2', 0)}
                  onChange={(v) => onUpdateShapeAttr('y2', String(v))}
                />
              </>
            )}

            {polyBounds && (
              <>
                <NumField
                  label="X"
                  value={polyBounds.x}
                  onChange={(v) => onUpdatePolygonBox({ x: v })}
                />
                <NumField
                  label="Y"
                  value={polyBounds.y}
                  onChange={(v) => onUpdatePolygonBox({ y: v })}
                />
                <NumField
                  label="W"
                  value={polyBounds.width}
                  min={8}
                  onChange={(v) => onUpdatePolygonBox({ width: v })}
                />
                <NumField
                  label="H"
                  value={polyBounds.height}
                  min={8}
                  onChange={(v) => onUpdatePolygonBox({ height: v })}
                />
              </>
            )}

            {selectedShape.type === 'text' && (
              <>
                <input
                  type="text"
                  aria-label="Obsah textu"
                  value={selectedShape.textContent ?? ''}
                  onChange={(e) => onUpdateSelectedText(e.target.value)}
                  className="w-28 px-1.5 py-0.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <NumField
                  label="X"
                  value={getNumAttr(selectedShape, 'x', 0)}
                  onChange={(v) => onUpdateShapeAttr('x', String(v))}
                />
                <NumField
                  label="Y"
                  value={getNumAttr(selectedShape, 'y', 20)}
                  onChange={(v) => onUpdateShapeAttr('y', String(v))}
                />
                <NumField
                  label="Písmo"
                  value={styleConfig.fontSize}
                  min={8}
                  onChange={(v) => onStyleChange({ fontSize: v })}
                />
              </>
            )}

            {/* Tloušťka obrysu */}
            {selectedShape.type !== 'text' && (
              <label className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-300 text-slate-600">
                <span>Obrys:</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={styleConfig.strokeWidth}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                    onStyleChange({ strokeWidth: v, strokeEnabled: v > 0 });
                  }}
                  className="w-12 px-1.5 py-0.5 font-mono text-xs text-slate-900 tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <span className="font-mono text-[11px] text-slate-500">px</span>
              </label>
            )}

            {/* Pořadí vrstev a smazání */}
            <div className="inline-flex items-center gap-0.5 pl-2 border-l border-slate-300">
              <button
                type="button"
                disabled={isTopVisual}
                onClick={() => onMoveLayer(selectedIndex, 'up')}
                title="Posunout vrstvu nahoru (do popředí)"
                aria-label="Posunout vrstvu nahoru"
                className="p-1 rounded hover:bg-slate-200 text-slate-700 disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isBottomVisual}
                onClick={() => onMoveLayer(selectedIndex, 'down')}
                title="Posunout vrstvu dolů (do pozadí)"
                aria-label="Posunout vrstvu dolů"
                className="p-1 rounded hover:bg-slate-200 text-slate-700 disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteShape(selectedIndex)}
                title="Smazat vybraný prvek (Delete)"
                aria-label="Smazat vybraný prvek"
                className="p-1 rounded hover:bg-rose-100 text-slate-600 hover:text-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          activeTool !== 'polygon' && (
            <div className="inline-flex items-center gap-3 text-slate-600">
              {activeTool === 'text' ? (
                <NumField
                  label="Velikost písma"
                  value={styleConfig.fontSize}
                  min={8}
                  onChange={(v) => onStyleChange({ fontSize: v })}
                />
              ) : (
                <label className="inline-flex items-center gap-1.5">
                  <span>Tloušťka obrysu:</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={styleConfig.strokeWidth}
                    onChange={(e) => {
                      const v = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                      onStyleChange({ strokeWidth: v, strokeEnabled: v > 0 });
                    }}
                    className="w-12 px-1.5 py-0.5 font-mono text-xs text-slate-900 tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <span className="font-mono text-[11px] text-slate-500">px</span>
                </label>
              )}
              <span className="hidden xl:inline text-slate-500">
                Vyber prvek na plátně pro úpravu rozměrů X, Y, W, H
              </span>
            </div>
          )
        )}
      </div>

      {/* Pravá část: Šablony, Vrstvy, Přichytávání 10px, Mřížka, Zpět */}
      <div className="flex items-center gap-1.5">
        {/* Šablony */}
        <div ref={templatesRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setTemplatesOpen((o) => !o);
              setLayersOpen(false);
            }}
            aria-expanded={templatesOpen}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium whitespace-nowrap"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>Šablony</span>
            <ChevronDown className="w-3 h-3 text-slate-400" aria-hidden="true" />
          </button>

          <AnimatePresence>
            {templatesOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 mt-1 w-56 bg-white border border-slate-300 rounded-lg shadow-lg p-1 z-50"
              >
                {SVG_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onApplyTemplate(tpl);
                      setTemplatesOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tpl.description}
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Vrstvy */}
        <div ref={layersRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setLayersOpen((o) => !o);
              setTemplatesOpen(false);
            }}
            aria-expanded={layersOpen}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-medium whitespace-nowrap ${
              layersOpen
                ? 'bg-sky-50 text-sky-800 border-sky-300'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Vrstvy ({shapes.length})</span>
          </button>

          <AnimatePresence>
            {layersOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 mt-1 w-64 bg-white border border-slate-300 rounded-lg shadow-lg p-1.5 z-50"
              >
                <div className="px-2 pb-1 mb-1 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">Pořadí vrstev</span>
                  <span>horní navrchu</span>
                </div>

                {layersTopToBottom.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">
                    Plátno je prázdné
                  </p>
                ) : (
                  <ul className="space-y-0.5 max-h-60 overflow-y-auto">
                    {layersTopToBottom.map(({ shape, originalIndex }) => {
                      const isSelected = selectedIndex === originalIndex;
                      const top = originalIndex === shapes.length - 1;
                      const bottom = originalIndex === 0;
                      const swatch =
                        shape.type === 'line'
                          ? shape.attrs.stroke || '#0f172a'
                          : shape.attrs.fill && shape.attrs.fill !== 'none'
                          ? shape.attrs.fill
                          : shape.attrs.stroke || '#94a3b8';

                      return (
                        <li
                          key={shape.id}
                          className={`flex items-center justify-between gap-1 px-2 py-1 rounded ${
                            isSelected
                              ? 'bg-sky-50 text-sky-950'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectShape(originalIndex)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            <span
                              className="w-3 h-3 rounded-xs border border-slate-300 shrink-0"
                              style={{ backgroundColor: swatch }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-medium truncate">
                              {getShapeCzechName(shape)}
                            </span>
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={top}
                              onClick={() => onMoveLayer(originalIndex, 'up')}
                              aria-label="Posunout nahoru"
                              className="p-0.5 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-25"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={bottom}
                              onClick={() => onMoveLayer(originalIndex, 'down')}
                              aria-label="Posunout dolů"
                              className="p-0.5 rounded hover:bg-slate-200 text-slate-500 disabled:opacity-25"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteShape(originalIndex)}
                              aria-label="Smazat"
                              className="p-0.5 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Přichytávání po 10 */}
        <button
          type="button"
          onClick={onToggleSnap}
          aria-pressed={snapToGrid}
          title="Přichytávat k mřížce po 10 jednotkách (Alt pro volný pohyb)"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-medium whitespace-nowrap ${
            snapToGrid
              ? 'bg-sky-50 text-sky-800 border-sky-300'
              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">10 px</span>
        </button>

        {/* Mřížka */}
        <button
          type="button"
          onClick={onToggleGrid}
          aria-pressed={showGrid}
          title="Zobrazit/skrýt mřížku"
          aria-label="Mřížka"
          className={`p-1 rounded border ${
            showGrid
              ? 'bg-slate-800 text-white border-slate-800'
              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <Grid className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Zpět */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Zpět (Ctrl+Z)"
          aria-label="Zpět"
          className="p-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35"
        >
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
