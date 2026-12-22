import React, { useEffect, useRef, useState } from 'react';
import {
  Grid,
  RotateCcw,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StyleConfig, SvgShape, ToolType } from '../types/svg';
import {
  formatNum,
  getNumAttr,
  getShapeBounds,
  getShapeCzechName,
  translateShape,
} from '../utils/svgParser';

interface CanvasWorkspaceProps {
  shapes: SvgShape[];
  viewBoxWidth: number;
  viewBoxHeight: number;
  activeTool: ToolType;
  styleConfig: StyleConfig;
  selectedIndex: number | null;
  onSelectShape: (index: number | null) => void;
  onShapesChange: (
    nextShapes: SvgShape[],
    options?: { recordHistory?: boolean; selectIndex?: number | null }
  ) => void;
  onCommitHistorySnapshot: () => void;
  canUndo: boolean;
  onUndo: () => void;
  onClearCanvas: () => void;
  onResetStarter: () => void;
}

type DragInteraction =
  | {
      kind: 'move';
      shapeIndex: number;
      startX: number;
      startY: number;
      originShape: SvgShape;
      hasMoved: boolean;
    }
  | {
      kind: 'resize-rect';
      shapeIndex: number;
      originShape: SvgShape;
    }
  | {
      kind: 'resize-circle';
      shapeIndex: number;
      originShape: SvgShape;
    }
  | {
      kind: 'resize-line-1' | 'resize-line-2';
      shapeIndex: number;
      originShape: SvgShape;
    }
  | {
      kind: 'draw';
      tool: 'rect' | 'circle' | 'line';
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
    };

const BASE_STAGE_WIDTH = 480;
const BASE_STAGE_HEIGHT = 360;
const ZOOM_STEPS = [100, 150, 200, 300, 400, 600, 800];

/**
 * Zjednodušený střední panel: kreslicí SVG plátno, mřížka s osami x/y a lupa 100–800 %.
 */
export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  shapes,
  viewBoxWidth,
  viewBoxHeight,
  activeTool,
  styleConfig,
  selectedIndex,
  onSelectShape,
  onShapesChange,
  onCommitHistorySnapshot,
  canUndo,
  onUndo,
  onClearCanvas,
  onResetStarter,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(
    null
  );
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [pendingTextPos, setPendingTextPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [pendingTextValue, setPendingTextValue] = useState<string>('Vektor');
  const [dragState, setDragState] = useState<DragInteraction | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (pendingTextPos && textInputRef.current) {
      textInputRef.current.focus();
      textInputRef.current.select();
    }
  }, [pendingTextPos]);

  // Vycentrování plátna při zvětšení lupou
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    if (zoom <= 100) {
      vp.scrollLeft = 0;
      vp.scrollTop = 0;
      return;
    }

    let focusX = viewBoxWidth / 2;
    let focusY = viewBoxHeight / 2;
    if (selectedIndex !== null && shapes[selectedIndex]) {
      const b = getShapeBounds(shapes[selectedIndex]);
      focusX = b.x + b.width / 2;
      focusY = b.y + b.height / 2;
    }

    const stageW = (BASE_STAGE_WIDTH * zoom) / 100;
    const stageH = (BASE_STAGE_HEIGHT * zoom) / 100;
    const targetPxX = (focusX / viewBoxWidth) * stageW + (showGrid ? 32 : 0);
    const targetPxY = (focusY / viewBoxHeight) * stageH + (showGrid ? 24 : 0);

    vp.scrollLeft = Math.max(0, targetPxX - vp.clientWidth / 2);
    vp.scrollTop = Math.max(0, targetPxY - vp.clientHeight / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  const stageWidth = Math.round((BASE_STAGE_WIDTH * zoom) / 100);
  const stageHeight = Math.round((BASE_STAGE_HEIGHT * zoom) / 100);

  const stepZoom = (dir: 'in' | 'out') => {
    const currentIdx = ZOOM_STEPS.findIndex((z) => z >= zoom);
    if (dir === 'in') {
      const nextIdx = Math.min(ZOOM_STEPS.length - 1, (currentIdx === -1 ? 0 : currentIdx) + 1);
      setZoom(ZOOM_STEPS[nextIdx]);
    } else {
      const prevIdx = Math.max(0, (currentIdx === -1 ? ZOOM_STEPS.length - 1 : currentIdx) - 1);
      setZoom(ZOOM_STEPS[prevIdx]);
    }
  };

  /**
   * Přepočítá souřadnice ukazatele z obrazovky na souřadnice SVG viewBoxu.
   */
  const clientToSvgPoint = (clientX: number, clientY: number) => {
    const svgEl = svgRef.current;
    if (!svgEl) return { x: 0, y: 0 };
    const rect = svgEl.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * viewBoxWidth;
    const rawY = ((clientY - rect.top) / rect.height) * viewBoxHeight;
    return {
      x: Math.round(Math.max(0, Math.min(viewBoxWidth, rawX))),
      y: Math.round(Math.max(0, Math.min(viewBoxHeight, rawY))),
    };
  };

  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);

    if (activeTool === 'select') {
      if (
        e.target === svgRef.current ||
        (e.target as Element).getAttribute('data-canvas-bg') === 'true'
      ) {
        onSelectShape(null);
      }
      return;
    }

    if (activeTool === 'text') {
      setPendingTextPos(pt);
      setPendingTextValue('Vektor');
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      kind: 'draw',
      tool: activeTool,
      startX: pt.x,
      startY: pt.y,
      currentX: pt.x,
      currentY: pt.y,
    });
  };

  const handlePointerDownShape = (
    e: React.PointerEvent<SVGElement>,
    index: number
  ) => {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    onSelectShape(index);

    svgRef.current?.setPointerCapture(e.pointerId);
    setDragState({
      kind: 'move',
      shapeIndex: index,
      startX: pt.x,
      startY: pt.y,
      originShape: shapes[index],
      hasMoved: false,
    });
  };

  const handlePointerDownHandle = (
    e: React.PointerEvent<SVGCircleElement>,
    kind: 'resize-rect' | 'resize-circle' | 'resize-line-1' | 'resize-line-2',
    index: number
  ) => {
    e.stopPropagation();
    onCommitHistorySnapshot();
    svgRef.current?.setPointerCapture(e.pointerId);
    setDragState({
      kind,
      shapeIndex: index,
      originShape: shapes[index],
    });
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    setCursorCoords(pt);

    if (!dragState) return;

    if (dragState.kind === 'draw') {
      setDragState({
        ...dragState,
        currentX: pt.x,
        currentY: pt.y,
      });
      return;
    }

    if (dragState.kind === 'move') {
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      if (!dragState.hasMoved && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        onCommitHistorySnapshot();
        setDragState({ ...dragState, hasMoved: true });
      }
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        const moved = translateShape(dragState.originShape, dx, dy);
        onShapesChange(
          shapes.map((s, idx) => (idx === dragState.shapeIndex ? moved : s)),
          { recordHistory: false }
        );
      }
      return;
    }

    if (dragState.kind === 'resize-rect') {
      const x = getNumAttr(dragState.originShape, 'x', 0);
      const y = getNumAttr(dragState.originShape, 'y', 0);
      const newW = Math.max(6, pt.x - x);
      const newH = Math.max(6, pt.y - y);
      const resized: SvgShape = {
        ...dragState.originShape,
        attrs: {
          ...dragState.originShape.attrs,
          width: formatNum(newW),
          height: formatNum(newH),
        },
      };
      onShapesChange(
        shapes.map((s, idx) => (idx === dragState.shapeIndex ? resized : s)),
        { recordHistory: false }
      );
      return;
    }

    if (dragState.kind === 'resize-circle') {
      const cx = getNumAttr(dragState.originShape, 'cx', 0);
      const cy = getNumAttr(dragState.originShape, 'cy', 0);
      const r = Math.max(4, Math.hypot(pt.x - cx, pt.y - cy));
      const resized: SvgShape = {
        ...dragState.originShape,
        attrs: {
          ...dragState.originShape.attrs,
          r: formatNum(r),
        },
      };
      onShapesChange(
        shapes.map((s, idx) => (idx === dragState.shapeIndex ? resized : s)),
        { recordHistory: false }
      );
      return;
    }

    if (dragState.kind === 'resize-line-1' || dragState.kind === 'resize-line-2') {
      const nextAttrs = { ...dragState.originShape.attrs };
      if (dragState.kind === 'resize-line-1') {
        nextAttrs.x1 = formatNum(pt.x);
        nextAttrs.y1 = formatNum(pt.y);
      } else {
        nextAttrs.x2 = formatNum(pt.x);
        nextAttrs.y2 = formatNum(pt.y);
      }
      const resized: SvgShape = {
        ...dragState.originShape,
        attrs: nextAttrs,
      };
      onShapesChange(
        shapes.map((s, idx) => (idx === dragState.shapeIndex ? resized : s)),
        { recordHistory: false }
      );
    }
  };

  const handlePointerUpCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (dragState.kind === 'draw') {
      const { tool, startX, startY, currentX, currentY } = dragState;
      const strokeAttr = styleConfig.strokeEnabled ? styleConfig.stroke : 'none';
      const strokeW = styleConfig.strokeEnabled
        ? String(Math.max(1, styleConfig.strokeWidth))
        : '0';
      const fillAttr = styleConfig.fillEnabled ? styleConfig.fill : 'none';

      let newShape: SvgShape | null = null;

      if (tool === 'rect') {
        const w = Math.abs(currentX - startX);
        const h = Math.abs(currentY - startY);
        const finalW = w < 4 && h < 4 ? 60 : Math.max(8, w);
        const finalH = w < 4 && h < 4 ? 40 : Math.max(8, h);
        const x = w < 4 && h < 4 ? startX : Math.min(startX, currentX);
        const y = w < 4 && h < 4 ? startY : Math.min(startY, currentY);

        newShape = {
          id: `rect-${Date.now()}`,
          type: 'rect',
          attrs: {
            x: formatNum(x),
            y: formatNum(y),
            width: formatNum(finalW),
            height: formatNum(finalH),
            fill: fillAttr,
            ...(styleConfig.strokeEnabled
              ? { stroke: strokeAttr, 'stroke-width': strokeW }
              : {}),
          },
          lineIndex: shapes.length + 1,
          endLineIndex: shapes.length + 1,
        };
      } else if (tool === 'circle') {
        const dist = Math.hypot(currentX - startX, currentY - startY);
        const r = dist < 4 ? 28 : Math.max(6, Math.round(dist));
        newShape = {
          id: `circle-${Date.now()}`,
          type: 'circle',
          attrs: {
            cx: formatNum(startX),
            cy: formatNum(startY),
            r: formatNum(r),
            fill: fillAttr,
            ...(styleConfig.strokeEnabled
              ? { stroke: strokeAttr, 'stroke-width': strokeW }
              : {}),
          },
          lineIndex: shapes.length + 1,
          endLineIndex: shapes.length + 1,
        };
      } else if (tool === 'line') {
        const dist = Math.hypot(currentX - startX, currentY - startY);
        const x2 = dist < 4 ? Math.min(viewBoxWidth - 10, startX + 80) : currentX;
        const y2 = dist < 4 ? startY : currentY;
        newShape = {
          id: `line-${Date.now()}`,
          type: 'line',
          attrs: {
            x1: formatNum(startX),
            y1: formatNum(startY),
            x2: formatNum(x2),
            y2: formatNum(y2),
            stroke: styleConfig.strokeEnabled ? styleConfig.stroke : styleConfig.fill,
            'stroke-width': String(Math.max(2, styleConfig.strokeWidth)),
          },
          lineIndex: shapes.length + 1,
          endLineIndex: shapes.length + 1,
        };
      }

      if (newShape) {
        const nextShapes = [...shapes, newShape];
        onShapesChange(nextShapes, {
          recordHistory: true,
          selectIndex: nextShapes.length - 1,
        });
      }
    }

    setDragState(null);
  };

  const handleConfirmPendingText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTextPos) return;
    const text = pendingTextValue.trim() || 'Text';
    const newShape: SvgShape = {
      id: `text-${Date.now()}`,
      type: 'text',
      attrs: {
        x: formatNum(pendingTextPos.x),
        y: formatNum(Math.max(16, pendingTextPos.y)),
        fill: styleConfig.fillEnabled ? styleConfig.fill : '#0f172a',
        'font-size': String(styleConfig.fontSize),
      },
      textContent: text,
      lineIndex: shapes.length + 1,
      endLineIndex: shapes.length + 1,
    };
    const nextShapes = [...shapes, newShape];
    onShapesChange(nextShapes, {
      recordHistory: true,
      selectIndex: nextShapes.length - 1,
    });
    setPendingTextPos(null);
  };

  const selectedShape =
    selectedIndex !== null && shapes[selectedIndex] ? shapes[selectedIndex] : null;
  const selectedBounds = selectedShape ? getShapeBounds(selectedShape) : null;

  const xTicks: number[] = [];
  for (let x = 0; x <= viewBoxWidth; x += 50) xTicks.push(x);
  const yTicks: number[] = [];
  for (let y = 0; y <= viewBoxHeight; y += 50) yTicks.push(y);

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  return (
    <section
      aria-label="Kreslicí plátno"
      className="no-print bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col overflow-hidden"
    >
      {/* Jediná přehledná lišta nad plátnem */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {/* Lupa + Mřížka */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
            <button
              type="button"
              onClick={() => stepZoom('out')}
              disabled={zoom <= 100}
              aria-label="Oddálit"
              className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              title="Obnovit 100 %"
              className="px-2 py-1 text-xs font-mono font-semibold text-slate-800 tabular-nums hover:bg-slate-100 min-w-[54px] text-center"
            >
              {zoom} %
            </button>
            <button
              type="button"
              onClick={() => stepZoom('in')}
              disabled={zoom >= 800}
              aria-label="Přiblížit"
              className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            aria-pressed={showGrid}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              showGrid
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Grid className="w-3.5 h-3.5" aria-hidden="true" />
            Mřížka
          </button>
        </div>

        {/* Akce: Zpět, Vymazat, Výchozí */}
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 font-medium transition-colors whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            Zpět
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={shapes.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-35 font-medium transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Vymazat
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
              <span className="text-rose-800 font-medium">Smazat vše?</span>
              <button
                type="button"
                onClick={() => {
                  onClearCanvas();
                  setConfirmClear(false);
                }}
                className="px-2 py-0.5 bg-rose-600 text-white rounded font-semibold hover:bg-rose-700"
              >
                Ano
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-0.5 bg-white text-slate-700 border border-slate-200 rounded hover:bg-slate-50"
              >
                Ne
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onResetStarter}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Výchozí
          </button>
        </div>
      </div>

      {/* Inline formulář pro vložení textu */}
      {pendingTextPos && (
        <form
          onSubmit={handleConfirmPendingText}
          className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="font-medium text-slate-700">
            Text na <span className="font-mono">({pendingTextPos.x}, {pendingTextPos.y})</span>:
          </span>
          <input
            ref={textInputRef}
            type="text"
            value={pendingTextValue}
            onChange={(e) => setPendingTextValue(e.target.value)}
            className="px-2.5 py-1 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 min-w-[160px]"
            placeholder="Text..."
          />
          <button
            type="submit"
            className="px-3 py-1 bg-sky-600 text-white font-semibold rounded-md hover:bg-sky-700"
          >
            Vložit
          </button>
          <button
            type="button"
            onClick={() => setPendingTextPos(null)}
            className="px-2.5 py-1 bg-white text-slate-600 border border-slate-200 rounded-md hover:bg-slate-100"
          >
            Zrušit
          </button>
        </form>
      )}

      {/* Hlavní plocha plátna */}
      <div
        ref={viewportRef}
        className="relative flex-1 bg-slate-100/80 overflow-auto p-5 flex items-center justify-center min-h-[430px] max-h-[640px]"
        onPointerLeave={() => setCursorCoords(null)}
      >
        <div className="inline-flex flex-col items-start shrink-0">
          {/* Osa X */}
          {showGrid && (
            <div className="flex items-end">
              <div className="w-8 h-5 flex items-center justify-center font-mono text-[10px] text-slate-400 select-none">
                0
              </div>
              <div
                className="relative h-5 select-none"
                style={{ width: `${stageWidth}px` }}
              >
                {xTicks.map((x) => {
                  const leftPct = (x / viewBoxWidth) * 100;
                  return (
                    <div
                      key={`xt-${x}`}
                      className="absolute bottom-0 flex flex-col items-center"
                      style={{
                        left: `${leftPct}%`,
                        transform:
                          x === 0
                            ? 'translateX(0)'
                            : x === viewBoxWidth
                            ? 'translateX(-100%)'
                            : 'translateX(-50%)',
                      }}
                    >
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums leading-none mb-0.5">
                        {x}
                      </span>
                      <span className="w-px h-1 bg-slate-300" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-start">
            {/* Osa Y */}
            {showGrid && (
              <div
                className="relative w-8 select-none shrink-0"
                style={{ height: `${stageHeight}px` }}
              >
                {yTicks.map((y) => {
                  const topPct = (y / viewBoxHeight) * 100;
                  return (
                    <div
                      key={`yt-${y}`}
                      className="absolute right-0 flex items-center gap-0.5"
                      style={{
                        top: `${topPct}%`,
                        transform:
                          y === 0
                            ? 'translateY(0)'
                            : y === viewBoxHeight
                            ? 'translateY(-100%)'
                            : 'translateY(-50%)',
                      }}
                    >
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums leading-none">
                        {y}
                      </span>
                      <span className="h-px w-1 bg-slate-300" />
                    </div>
                  );
                })}
              </div>
            )}

            {/* SVG plátno */}
            <div
              className="relative bg-white border border-slate-300 shadow-xs shrink-0 overflow-hidden select-none rounded-xs"
              style={{ width: `${stageWidth}px`, height: `${stageHeight}px` }}
            >
              <svg
                ref={svgRef}
                width={stageWidth}
                height={stageHeight}
                viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
                className={`block ${cursorClass}`}
                onPointerDown={handlePointerDownCanvas}
                onPointerMove={handlePointerMoveCanvas}
                onPointerUp={handlePointerUpCanvas}
              >
                <rect
                  x="0"
                  y="0"
                  width={viewBoxWidth}
                  height={viewBoxHeight}
                  fill="#ffffff"
                  data-canvas-bg="true"
                />

                {showGrid && (
                  <g pointerEvents="none">
                    <defs>
                      <pattern
                        id="minor-grid"
                        width="20"
                        height="20"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 20 0 L 0 0 0 20"
                          fill="none"
                          stroke="#f1f5f9"
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                        />
                      </pattern>
                      <pattern
                        id="major-grid"
                        width="50"
                        height="50"
                        patternUnits="userSpaceOnUse"
                      >
                        <rect width="50" height="50" fill="url(#minor-grid)" />
                        <path
                          d="M 50 0 L 0 0 0 50"
                          fill="none"
                          stroke="#e2e8f0"
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                        />
                      </pattern>
                    </defs>
                    <rect
                      x="0"
                      y="0"
                      width={viewBoxWidth}
                      height={viewBoxHeight}
                      fill="url(#major-grid)"
                    />
                  </g>
                )}

                {shapes.map((shape, index) => {
                  const isInteractive = activeTool === 'select';
                  const commonHandlers = {
                    onPointerDown: (e: React.PointerEvent<SVGElement>) =>
                      handlePointerDownShape(e, index),
                    style: {
                      cursor: isInteractive ? 'move' : undefined,
                    },
                  };

                  const commonAttrs = {
                    fill: shape.attrs.fill,
                    stroke: shape.attrs.stroke,
                    strokeWidth: shape.attrs['stroke-width'],
                    strokeLinecap: shape.attrs['stroke-linecap'] as
                      | 'butt'
                      | 'round'
                      | 'square'
                      | undefined,
                    strokeDasharray: shape.attrs['stroke-dasharray'],
                    opacity: shape.attrs.opacity,
                  };

                  if (shape.type === 'rect') {
                    return (
                      <rect
                        key={shape.id}
                        x={shape.attrs.x || '0'}
                        y={shape.attrs.y || '0'}
                        width={shape.attrs.width || '0'}
                        height={shape.attrs.height || '0'}
                        rx={shape.attrs.rx}
                        ry={shape.attrs.ry}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  if (shape.type === 'circle') {
                    return (
                      <circle
                        key={shape.id}
                        cx={shape.attrs.cx || '0'}
                        cy={shape.attrs.cy || '0'}
                        r={shape.attrs.r || '0'}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  if (shape.type === 'ellipse') {
                    return (
                      <ellipse
                        key={shape.id}
                        cx={shape.attrs.cx || '0'}
                        cy={shape.attrs.cy || '0'}
                        rx={shape.attrs.rx || '0'}
                        ry={shape.attrs.ry || '0'}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  if (shape.type === 'line') {
                    return (
                      <g key={shape.id}>
                        <line
                          x1={shape.attrs.x1 || '0'}
                          y1={shape.attrs.y1 || '0'}
                          x2={shape.attrs.x2 || '0'}
                          y2={shape.attrs.y2 || '0'}
                          stroke="transparent"
                          strokeWidth="12"
                          {...commonHandlers}
                        />
                        <line
                          x1={shape.attrs.x1 || '0'}
                          y1={shape.attrs.y1 || '0'}
                          x2={shape.attrs.x2 || '0'}
                          y2={shape.attrs.y2 || '0'}
                          pointerEvents="none"
                          {...commonAttrs}
                        />
                      </g>
                    );
                  }
                  if (shape.type === 'text') {
                    return (
                      <text
                        key={shape.id}
                        x={shape.attrs.x || '0'}
                        y={shape.attrs.y || '20'}
                        fontSize={shape.attrs['font-size'] || '18'}
                        fontWeight={shape.attrs['font-weight'] || '600'}
                        textAnchor={
                          shape.attrs['text-anchor'] as
                            | 'start'
                            | 'middle'
                            | 'end'
                            | undefined
                        }
                        {...commonAttrs}
                        {...commonHandlers}
                      >
                        {shape.textContent}
                      </text>
                    );
                  }
                  if (shape.type === 'polygon') {
                    return (
                      <polygon
                        key={shape.id}
                        points={shape.attrs.points || ''}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  if (shape.type === 'polyline') {
                    return (
                      <polyline
                        key={shape.id}
                        points={shape.attrs.points || ''}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  if (shape.type === 'path') {
                    return (
                      <path
                        key={shape.id}
                        d={shape.attrs.d || ''}
                        {...commonAttrs}
                        {...commonHandlers}
                      />
                    );
                  }
                  return null;
                })}

                {/* Živý náhled kresleného tvaru */}
                {dragState?.kind === 'draw' && (
                  <g pointerEvents="none" opacity={0.75}>
                    {dragState.tool === 'rect' && (
                      <rect
                        x={Math.min(dragState.startX, dragState.currentX)}
                        y={Math.min(dragState.startY, dragState.currentY)}
                        width={Math.abs(dragState.currentX - dragState.startX)}
                        height={Math.abs(dragState.currentY - dragState.startY)}
                        fill={styleConfig.fillEnabled ? styleConfig.fill : 'none'}
                        stroke={styleConfig.strokeEnabled ? styleConfig.stroke : '#0284c7'}
                        strokeWidth={Math.max(1, styleConfig.strokeWidth)}
                        strokeDasharray="4 3"
                      />
                    )}
                    {dragState.tool === 'circle' && (
                      <circle
                        cx={dragState.startX}
                        cy={dragState.startY}
                        r={Math.hypot(
                          dragState.currentX - dragState.startX,
                          dragState.currentY - dragState.startY
                        )}
                        fill={styleConfig.fillEnabled ? styleConfig.fill : 'none'}
                        stroke={styleConfig.strokeEnabled ? styleConfig.stroke : '#0284c7'}
                        strokeWidth={Math.max(1, styleConfig.strokeWidth)}
                        strokeDasharray="4 3"
                      />
                    )}
                    {dragState.tool === 'line' && (
                      <line
                        x1={dragState.startX}
                        y1={dragState.startY}
                        x2={dragState.currentX}
                        y2={dragState.currentY}
                        stroke={styleConfig.strokeEnabled ? styleConfig.stroke : styleConfig.fill}
                        strokeWidth={Math.max(2, styleConfig.strokeWidth)}
                        strokeDasharray="4 3"
                      />
                    )}
                  </g>
                )}

                {/* Výběrový rámeček a úchyty */}
                {selectedShape && selectedBounds && selectedIndex !== null && (
                  <g>
                    <rect
                      x={selectedBounds.x - 3}
                      y={selectedBounds.y - 3}
                      width={selectedBounds.width + 6}
                      height={selectedBounds.height + 6}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />

                    {selectedShape.type === 'rect' && (
                      <circle
                        cx={selectedBounds.x + selectedBounds.width}
                        cy={selectedBounds.y + selectedBounds.height}
                        r={5 / (zoom / 100)}
                        fill="#ffffff"
                        stroke="#0284c7"
                        strokeWidth={2 / (zoom / 100)}
                        className="cursor-nwse-resize"
                        onPointerDown={(e) =>
                          handlePointerDownHandle(e, 'resize-rect', selectedIndex)
                        }
                      />
                    )}

                    {selectedShape.type === 'circle' && (
                      <circle
                        cx={
                          getNumAttr(selectedShape, 'cx', 0) +
                          getNumAttr(selectedShape, 'r', 10)
                        }
                        cy={getNumAttr(selectedShape, 'cy', 0)}
                        r={5 / (zoom / 100)}
                        fill="#ffffff"
                        stroke="#0284c7"
                        strokeWidth={2 / (zoom / 100)}
                        className="cursor-ew-resize"
                        onPointerDown={(e) =>
                          handlePointerDownHandle(e, 'resize-circle', selectedIndex)
                        }
                      />
                    )}

                    {selectedShape.type === 'line' && (
                      <>
                        <circle
                          cx={getNumAttr(selectedShape, 'x1', 0)}
                          cy={getNumAttr(selectedShape, 'y1', 0)}
                          r={5 / (zoom / 100)}
                          fill="#ffffff"
                          stroke="#0284c7"
                          strokeWidth={2 / (zoom / 100)}
                          className="cursor-grab"
                          onPointerDown={(e) =>
                            handlePointerDownHandle(e, 'resize-line-1', selectedIndex)
                          }
                        />
                        <circle
                          cx={getNumAttr(selectedShape, 'x2', 0)}
                          cy={getNumAttr(selectedShape, 'y2', 0)}
                          r={5 / (zoom / 100)}
                          fill="#ffffff"
                          stroke="#0284c7"
                          strokeWidth={2 / (zoom / 100)}
                          className="cursor-grab"
                          onPointerDown={(e) =>
                            handlePointerDownHandle(e, 'resize-line-2', selectedIndex)
                          }
                        />
                      </>
                    )}
                  </g>
                )}
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Čistý spodní řádek se souřadnicemi */}
      <div className="px-4 py-2 border-t border-slate-100 bg-white flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono tabular-nums">
          {cursorCoords ? `x: ${cursorCoords.x}  y: ${cursorCoords.y}` : `Plátno ${viewBoxWidth} × ${viewBoxHeight}`}
        </span>
        <span className="truncate">
          {selectedShape
            ? `${getShapeCzechName(selectedShape)} · řádek ${selectedShape.lineIndex + 1}`
            : activeTool === 'select'
            ? 'Kliknutím vyber a posuň tvar'
            : activeTool === 'text'
            ? 'Klikni na plátno pro text'
            : 'Táhni po plátně pro nakreslení'}
        </span>
      </div>
    </section>
  );
};
