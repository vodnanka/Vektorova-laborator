import React, { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Hexagon,
  Minus,
  MousePointer2,
  Square,
  Type,
} from 'lucide-react';
import { StyleConfig, SvgShape, ToolType } from '../types/svg';
import {
  buildRegularPolygonPoints,
  formatNum,
  getNumAttr,
  getShapeBounds,
  scalePolygonShape,
  serializePolygonPoints,
  translateShape,
} from '../utils/svgParser';

interface CanvasWorkspaceProps {
  shapes: SvgShape[];
  viewBoxWidth: number;
  viewBoxHeight: number;
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  styleConfig: StyleConfig;
  selectedIndex: number | null;
  onSelectShape: (index: number | null) => void;
  onShapesChange: (
    nextShapes: SvgShape[],
    options?: { recordHistory?: boolean; selectIndex?: number | null }
  ) => void;
  onCommitHistorySnapshot: () => void;
  zoom: number;
  showGrid: boolean;
  snapToGrid: boolean;
  cursorCoords: { x: number; y: number } | null;
  onCursorCoordsChange: (coords: { x: number; y: number } | null) => void;
  customPolyPoints: Array<{ x: number; y: number }>;
  onCustomPolyPointsChange: React.Dispatch<
    React.SetStateAction<Array<{ x: number; y: number }>>
  >;
  onFinishCustomPolygon: () => void;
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
      kind: 'resize-polygon';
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
      tool: 'rect' | 'circle' | 'line' | 'polygon';
      startX: number;
      startY: number;
      currentX: number;
      currentY: number;
    };

const LEFT_TOOLS: Array<{
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'select', label: 'Výběr a posun', shortcut: 'V', icon: MousePointer2 },
  { id: 'rect', label: 'Obdélník', shortcut: 'R', icon: Square },
  { id: 'circle', label: 'Kruh', shortcut: 'C', icon: Circle },
  { id: 'polygon', label: 'Mnohoúhelník (Polygon)', shortcut: 'P', icon: Hexagon },
  { id: 'line', label: 'Čára', shortcut: 'L', icon: Minus },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
];

const BASE_STAGE_WIDTH = 560;
const BASE_STAGE_HEIGHT = 420;
const SNAP_STEP = 10;

const getShapeAxisGuide = (
  shape: SvgShape
): { x: number; y: number; xLabel: string; yLabel: string } | null => {
  if (shape.type === 'circle' || shape.type === 'ellipse') {
    const cx = getNumAttr(shape, 'cx', 0);
    const cy = getNumAttr(shape, 'cy', 0);
    return { x: cx, y: cy, xLabel: `cx=${formatNum(cx)}`, yLabel: `cy=${formatNum(cy)}` };
  }
  if (shape.type === 'rect' || shape.type === 'text') {
    const x = getNumAttr(shape, 'x', 0);
    const y = getNumAttr(shape, 'y', 0);
    return { x, y, xLabel: `x=${formatNum(x)}`, yLabel: `y=${formatNum(y)}` };
  }
  if (shape.type === 'line') {
    const x1 = getNumAttr(shape, 'x1', 0);
    const y1 = getNumAttr(shape, 'y1', 0);
    return { x: x1, y: y1, xLabel: `x1=${formatNum(x1)}`, yLabel: `y1=${formatNum(y1)}` };
  }
  if (shape.type === 'polygon' || shape.type === 'polyline') {
    const b = getShapeBounds(shape);
    return { x: b.x, y: b.y, xLabel: `x=${formatNum(b.x)}`, yLabel: `y=${formatNum(b.y)}` };
  }
  return null;
};

/**
 * Hlavní pracovní plocha ve stylu Inkscape:
 * - levá svislá lišta nástrojů (včetně Mnohoúhelníku / Polygonu),
 * - pravítka X a Y s jemnými dílky a živým ukazatelem kurzoru,
 * - bílá kreslicí stránka se stínem, mřížkou a vodicími linkami.
 */
export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  shapes,
  viewBoxWidth,
  viewBoxHeight,
  activeTool,
  onSelectTool,
  styleConfig,
  selectedIndex,
  onSelectShape,
  onShapesChange,
  onCommitHistorySnapshot,
  zoom,
  showGrid,
  snapToGrid,
  cursorCoords,
  onCursorCoordsChange,
  customPolyPoints,
  onCustomPolyPointsChange,
  onFinishCustomPolygon,
}) => {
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

  // Vycentrování plátna při zvětšení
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
    const targetPxX = (focusX / viewBoxWidth) * stageW + 32;
    const targetPxY = (focusY / viewBoxHeight) * stageH + 24;

    vp.scrollLeft = Math.max(0, targetPxX - vp.clientWidth / 2);
    vp.scrollTop = Math.max(0, targetPxY - vp.clientHeight / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  const stageWidth = Math.round((BASE_STAGE_WIDTH * zoom) / 100);
  const stageHeight = Math.round((BASE_STAGE_HEIGHT * zoom) / 100);

  const maybeSnap = (val: number, altBypass = false): number => {
    if (!snapToGrid || altBypass) return Math.round(val);
    return Math.round(val / SNAP_STEP) * SNAP_STEP;
  };

  const clientToSvgPoint = (
    clientX: number,
    clientY: number,
    options?: { applySnap?: boolean; altKey?: boolean }
  ) => {
    const svgEl = svgRef.current;
    if (!svgEl) return { x: 0, y: 0 };
    const rect = svgEl.getBoundingClientRect();
    const rawX = Math.max(
      0,
      Math.min(viewBoxWidth, ((clientX - rect.left) / rect.width) * viewBoxWidth)
    );
    const rawY = Math.max(
      0,
      Math.min(viewBoxHeight, ((clientY - rect.top) / rect.height) * viewBoxHeight)
    );

    if (options?.applySnap) {
      return {
        x: Math.max(0, Math.min(viewBoxWidth, maybeSnap(rawX, options.altKey))),
        y: Math.max(0, Math.min(viewBoxHeight, maybeSnap(rawY, options.altKey))),
      };
    }
    return { x: Math.round(rawX), y: Math.round(rawY) };
  };

  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY, {
      applySnap: true,
      altKey: e.altKey,
    });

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

    // Režim vlastního mnohoúhelníku po bodech
    if (activeTool === 'polygon' && styleConfig.polygonMode === 'custom') {
      if (customPolyPoints.length >= 3) {
        const first = customPolyPoints[0];
        if (Math.hypot(pt.x - first.x, pt.y - first.y) <= 12) {
          onFinishCustomPolygon();
          return;
        }
      }
      onCustomPolyPointsChange((prev) => [...prev, pt]);
      return;
    }

    // Tažením kreslené tvary: obdélník, kruh, čára, pravidelný mnohoúhelník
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
    const pt = clientToSvgPoint(e.clientX, e.clientY, { applySnap: false });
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
    kind:
      | 'resize-rect'
      | 'resize-circle'
      | 'resize-polygon'
      | 'resize-line-1'
      | 'resize-line-2',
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
    const snappedPt = clientToSvgPoint(e.clientX, e.clientY, {
      applySnap: true,
      altKey: e.altKey,
    });
    const rawPt = clientToSvgPoint(e.clientX, e.clientY, { applySnap: false });
    onCursorCoordsChange(snapToGrid && !e.altKey ? snappedPt : rawPt);

    if (!dragState) return;

    if (dragState.kind === 'draw') {
      setDragState({
        ...dragState,
        currentX: snappedPt.x,
        currentY: snappedPt.y,
      });
      return;
    }

    if (dragState.kind === 'move') {
      const rawDx = rawPt.x - dragState.startX;
      const rawDy = rawPt.y - dragState.startY;
      const dx = maybeSnap(rawDx, e.altKey);
      const dy = maybeSnap(rawDy, e.altKey);

      if (!dragState.hasMoved && (Math.abs(rawDx) > 2 || Math.abs(rawDy) > 2)) {
        onCommitHistorySnapshot();
        setDragState({ ...dragState, hasMoved: true });
      }
      if (dx !== 0 || dy !== 0) {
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
      const newW = Math.max(snapToGrid && !e.altKey ? 10 : 6, snappedPt.x - x);
      const newH = Math.max(snapToGrid && !e.altKey ? 10 : 6, snappedPt.y - y);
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
      const dist = Math.hypot(rawPt.x - cx, rawPt.y - cy);
      const r = Math.max(snapToGrid && !e.altKey ? 10 : 4, maybeSnap(dist, e.altKey));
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

    if (dragState.kind === 'resize-polygon') {
      const b = getShapeBounds(dragState.originShape);
      const newW = Math.max(12, snappedPt.x - b.x);
      const newH = Math.max(12, snappedPt.y - b.y);
      const scaled = scalePolygonShape(dragState.originShape, newW, newH);
      onShapesChange(
        shapes.map((s, idx) => (idx === dragState.shapeIndex ? scaled : s)),
        { recordHistory: false }
      );
      return;
    }

    if (dragState.kind === 'resize-line-1' || dragState.kind === 'resize-line-2') {
      const nextAttrs = { ...dragState.originShape.attrs };
      if (dragState.kind === 'resize-line-1') {
        nextAttrs.x1 = formatNum(snappedPt.x);
        nextAttrs.y1 = formatNum(snappedPt.y);
      } else {
        nextAttrs.x2 = formatNum(snappedPt.x);
        nextAttrs.y2 = formatNum(snappedPt.y);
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
        const finalW = w < 6 && h < 6 ? 60 : Math.max(10, w);
        const finalH = w < 6 && h < 6 ? 40 : Math.max(10, h);
        const x = w < 6 && h < 6 ? startX : Math.min(startX, currentX);
        const y = w < 6 && h < 6 ? startY : Math.min(startY, currentY);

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
        const r = dist < 6 ? 30 : Math.max(10, maybeSnap(dist, e.altKey));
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
      } else if (tool === 'polygon') {
        const dist = Math.hypot(currentX - startX, currentY - startY);
        const r = dist < 6 ? 35 : Math.max(12, maybeSnap(dist, e.altKey));
        const angle =
          dist < 6 ? -Math.PI / 2 : Math.atan2(currentY - startY, currentX - startX);
        newShape = {
          id: `polygon-${Date.now()}`,
          type: 'polygon',
          attrs: {
            points: buildRegularPolygonPoints(
              startX,
              startY,
              r,
              styleConfig.polygonSides,
              angle
            ),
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
        const x2 = dist < 6 ? Math.min(viewBoxWidth - 10, startX + 80) : currentX;
        const y2 = dist < 6 ? startY : currentY;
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
        y: formatNum(Math.max(20, pendingTextPos.y)),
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
  const axisGuide = selectedShape ? getShapeAxisGuide(selectedShape) : null;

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
    <div className="no-print flex flex-1 min-w-0 min-h-0 overflow-hidden bg-slate-200/70">
      {/* Levá svislá lišta nástrojů (ikonický Inkscape sloupec) */}
      <aside
        aria-label="Nástroje kreslení"
        className="w-12 shrink-0 bg-slate-100 border-r border-slate-300 py-2 flex flex-col items-center gap-1 select-none"
      >
        {LEFT_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              aria-pressed={isActive}
              aria-label={`${tool.label} (${tool.shortcut})`}
              title={`${tool.label} (${tool.shortcut})`}
              className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isActive
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          );
        })}
      </aside>

      {/* Centrální plocha plátna + pravítka */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Inline formulář pro vložení textu */}
        {pendingTextPos && (
          <form
            onSubmit={handleConfirmPendingText}
            className="px-4 py-2 bg-sky-50 border-b border-sky-200 flex flex-wrap items-center gap-2 text-xs shrink-0"
          >
            <span className="font-medium text-slate-700">
              Text na{' '}
              <span className="font-mono">
                ({pendingTextPos.x}, {pendingTextPos.y})
              </span>
              :
            </span>
            <input
              ref={textInputRef}
              type="text"
              value={pendingTextValue}
              onChange={(e) => setPendingTextValue(e.target.value)}
              className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-sky-500 min-w-[160px]"
              placeholder="Text..."
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-sky-600 text-white font-semibold rounded hover:bg-sky-700"
            >
              Vložit
            </button>
            <button
              type="button"
              onClick={() => setPendingTextPos(null)}
              className="px-2 py-1 bg-white text-slate-600 border border-slate-300 rounded hover:bg-slate-100"
            >
              Zrušit
            </button>
          </form>
        )}

        {/* Posuvná plocha se stránkou a pravítky */}
        <div
          ref={viewportRef}
          className="relative flex-1 overflow-auto p-6 flex items-center justify-center"
          onPointerLeave={() => onCursorCoordsChange(null)}
        >
          <div className="inline-flex flex-col items-start shrink-0">
            {/* Horní pravítko X (Inkscape styl) */}
            <div className="flex items-end">
              <div className="w-7 h-5 bg-slate-100 border-t border-l border-r border-slate-300 flex items-center justify-center font-mono text-[9px] text-slate-500 select-none">
                px
              </div>
              <div
                className="relative h-5 bg-slate-100 border-t border-r border-slate-300 select-none"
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
                      <span className="font-mono text-[9px] text-slate-500 tabular-nums leading-none mb-0.5">
                        {x}
                      </span>
                      <span className="w-px h-1.5 bg-slate-400" />
                    </div>
                  );
                })}

                {/* Živá ryska kurzoru na pravítku X */}
                {cursorCoords && (
                  <span
                    className="absolute bottom-0 w-px h-full bg-sky-500/80 pointer-events-none"
                    style={{ left: `${(cursorCoords.x / viewBoxWidth) * 100}%` }}
                  />
                )}

                {/* Živý popisek X vybraného tvaru */}
                {axisGuide && axisGuide.x >= 0 && axisGuide.x <= viewBoxWidth && (
                  <div
                    className="absolute -top-0.5 z-10 pointer-events-none"
                    style={{
                      left: `${(axisGuide.x / viewBoxWidth) * 100}%`,
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <span className="px-1 py-0.5 rounded-xs bg-sky-600 text-white font-mono text-[9px] font-semibold tabular-nums leading-none whitespace-nowrap">
                      {axisGuide.xLabel}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start">
              {/* Levé pravítko Y (Inkscape styl) */}
              <div
                className="relative w-7 bg-slate-100 border-l border-b border-r border-slate-300 select-none shrink-0"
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
                      <span className="font-mono text-[9px] text-slate-500 tabular-nums leading-none">
                        {y}
                      </span>
                      <span className="h-px w-1.5 bg-slate-400" />
                    </div>
                  );
                })}

                {/* Živá ryska kurzoru na pravítku Y */}
                {cursorCoords && (
                  <span
                    className="absolute right-0 h-px w-full bg-sky-500/80 pointer-events-none"
                    style={{ top: `${(cursorCoords.y / viewBoxHeight) * 100}%` }}
                  />
                )}

                {/* Živý popisek Y vybraného tvaru */}
                {axisGuide && axisGuide.y >= 0 && axisGuide.y <= viewBoxHeight && (
                  <div
                    className="absolute right-0 z-10 pointer-events-none"
                    style={{
                      top: `${(axisGuide.y / viewBoxHeight) * 100}%`,
                      transform: 'translateY(-50%)',
                    }}
                  >
                    <span className="px-1 py-0.5 rounded-xs bg-sky-600 text-white font-mono text-[9px] font-semibold tabular-nums leading-none whitespace-nowrap">
                      {axisGuide.yLabel}
                    </span>
                  </div>
                )}
              </div>

              {/* Bílá stránka dokumentu s jemným Inkscape stínem */}
              <div
                className="relative bg-white border border-slate-400 shadow-[3px_3px_0_rgba(15,23,42,0.12)] shrink-0 overflow-hidden select-none"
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
                  onDoubleClick={() => {
                    if (
                      activeTool === 'polygon' &&
                      styleConfig.polygonMode === 'custom' &&
                      customPolyPoints.length >= 3
                    ) {
                      onFinishCustomPolygon();
                    }
                  }}
                >
                  <rect
                    x="0"
                    y="0"
                    width={viewBoxWidth}
                    height={viewBoxHeight}
                    fill="#ffffff"
                    data-canvas-bg="true"
                  />

                  {/* Souřadnicová mřížka */}
                  {showGrid && (
                    <g pointerEvents="none">
                      <defs>
                        <pattern
                          id="minor-grid"
                          width="10"
                          height="10"
                          patternUnits="userSpaceOnUse"
                        >
                          <path
                            d="M 10 0 L 0 0 0 10"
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

                  {/* Všechny SVG tvary */}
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

                  {/* Vodicí linky k osám X a Y pro vybraný tvar */}
                  {axisGuide && (
                    <g pointerEvents="none">
                      <line
                        x1={axisGuide.x}
                        y1={0}
                        x2={axisGuide.x}
                        y2={axisGuide.y}
                        stroke="#0284c7"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.7"
                        vectorEffect="non-scaling-stroke"
                      />
                      <line
                        x1={0}
                        y1={axisGuide.y}
                        x2={axisGuide.x}
                        y2={axisGuide.y}
                        stroke="#0284c7"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.7"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={axisGuide.x}
                        cy={axisGuide.y}
                        r={3 / (zoom / 100)}
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth={1.5 / (zoom / 100)}
                      />
                    </g>
                  )}

                  {/* Živý náhled vlastního mnohoúhelníku kresleného po bodech */}
                  {activeTool === 'polygon' &&
                    styleConfig.polygonMode === 'custom' &&
                    customPolyPoints.length > 0 && (
                      <g pointerEvents="none">
                        <polyline
                          points={serializePolygonPoints(
                            cursorCoords
                              ? [...customPolyPoints, cursorCoords]
                              : customPolyPoints
                          )}
                          fill={
                            customPolyPoints.length >= 2 && styleConfig.fillEnabled
                              ? styleConfig.fill
                              : 'none'
                          }
                          fillOpacity="0.25"
                          stroke={styleConfig.strokeEnabled ? styleConfig.stroke : '#0284c7'}
                          strokeWidth={Math.max(1.5, styleConfig.strokeWidth)}
                          strokeDasharray="4 3"
                        />
                        {customPolyPoints.map((pt, idx) => (
                          <circle
                            key={`cp-${idx}`}
                            cx={pt.x}
                            cy={pt.y}
                            r={(idx === 0 && customPolyPoints.length >= 3 ? 6 : 4) / (zoom / 100)}
                            fill={idx === 0 && customPolyPoints.length >= 3 ? '#16a34a' : '#ffffff'}
                            stroke={idx === 0 && customPolyPoints.length >= 3 ? '#ffffff' : '#0284c7'}
                            strokeWidth={2 / (zoom / 100)}
                          />
                        ))}
                      </g>
                    )}

                  {/* Živý náhled právě taženého tvaru (včetně pravidelného mnohoúhelníku) */}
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
                          r={Math.max(
                            4,
                            maybeSnap(
                              Math.hypot(
                                dragState.currentX - dragState.startX,
                                dragState.currentY - dragState.startY
                              )
                            )
                          )}
                          fill={styleConfig.fillEnabled ? styleConfig.fill : 'none'}
                          stroke={styleConfig.strokeEnabled ? styleConfig.stroke : '#0284c7'}
                          strokeWidth={Math.max(1, styleConfig.strokeWidth)}
                          strokeDasharray="4 3"
                        />
                      )}
                      {dragState.tool === 'polygon' && (
                        <polygon
                          points={buildRegularPolygonPoints(
                            dragState.startX,
                            dragState.startY,
                            Math.max(
                              8,
                              maybeSnap(
                                Math.hypot(
                                  dragState.currentX - dragState.startX,
                                  dragState.currentY - dragState.startY
                                )
                              )
                            ),
                            styleConfig.polygonSides,
                            Math.atan2(
                              dragState.currentY - dragState.startY,
                              dragState.currentX - dragState.startX
                            )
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
                          stroke={
                            styleConfig.strokeEnabled ? styleConfig.stroke : styleConfig.fill
                          }
                          strokeWidth={Math.max(2, styleConfig.strokeWidth)}
                          strokeDasharray="4 3"
                        />
                      )}
                    </g>
                  )}

                  {/* Inkscape výběrový rámeček a úchyty */}
                  {selectedShape && selectedBounds && selectedIndex !== null && (
                    <g>
                      <rect
                        x={selectedBounds.x - 2}
                        y={selectedBounds.y - 2}
                        width={selectedBounds.width + 4}
                        height={selectedBounds.height + 4}
                        fill="none"
                        stroke="#0f172a"
                        strokeWidth="1"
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

                      {(selectedShape.type === 'polygon' ||
                        selectedShape.type === 'polyline') && (
                        <circle
                          cx={selectedBounds.x + selectedBounds.width}
                          cy={selectedBounds.y + selectedBounds.height}
                          r={5 / (zoom / 100)}
                          fill="#ffffff"
                          stroke="#0284c7"
                          strokeWidth={2 / (zoom / 100)}
                          className="cursor-nwse-resize"
                          onPointerDown={(e) =>
                            handlePointerDownHandle(e, 'resize-polygon', selectedIndex)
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
      </div>
    </div>
  );
};
