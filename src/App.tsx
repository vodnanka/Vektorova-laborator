import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BottomPaletteBar } from './components/BottomPaletteBar';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { ContextualInspector } from './components/ContextualInspector';
import { HeaderBar } from './components/HeaderBar';
import { PrintReport } from './components/PrintReport';
import { STARTER_SVG_CODE } from './data/presets';
import { ParseError, StyleConfig, SvgShape, SvgTemplate, ToolType } from './types/svg';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getNumAttr,
  getShapeBounds,
  parseSvgCode,
  scalePolygonShape,
  serializePolygonPoints,
  serializeSvg,
  translateShape,
} from './utils/svgParser';

const STORAGE_CODE_KEY = 'vektorova_laborator_svg_code_v1';
const ZOOM_STEPS = [100, 150, 200, 300, 400, 600, 800];

const DEFAULT_STYLE: StyleConfig = {
  fill: '#38bdf8',
  fillEnabled: true,
  stroke: '#0369a1',
  strokeEnabled: true,
  strokeWidth: 2,
  fontSize: 20,
  polygonSides: 5,
  polygonMode: 'regular',
};

const loadInitialCode = (): string => {
  try {
    const saved = localStorage.getItem(STORAGE_CODE_KEY);
    if (saved) {
      const parsed = parseSvgCode(saved);
      if (parsed.ok) return saved;
    }
  } catch {
    // Pokud localStorage není dostupné, použijeme výchozí kód
  }
  return STARTER_SVG_CODE;
};

const normalizeHexOrFallback = (value: string | undefined, fallback: string): string => {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
};

export default function App() {
  const initialCode = useMemo(() => loadInitialCode(), []);
  const initialParsed = useMemo(() => parseSvgCode(initialCode), [initialCode]);

  const [isCodeOpen, setIsCodeOpen] = useState<boolean>(true);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [styleConfig, setStyleConfig] = useState<StyleConfig>(DEFAULT_STYLE);

  const [zoom, setZoom] = useState<number>(100);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(
    null
  );
  const [customPolyPoints, setCustomPolyPoints] = useState<
    Array<{ x: number; y: number }>
  >([]);

  const [code, setCode] = useState<string>(initialCode);
  const [lastValidCode, setLastValidCode] = useState<string>(initialCode);
  const [shapes, setShapes] = useState<SvgShape[]>(initialParsed.shapes);
  const [viewBox, setViewBox] = useState(initialParsed.viewBox);
  const [parseError, setParseError] = useState<ParseError | null>(null);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CODE_KEY, lastValidCode);
    } catch {
      // Ignorujeme omezení úložiště
    }
  }, [lastValidCode]);

  const handleSelectTool = useCallback((tool: ToolType) => {
    setActiveTool(tool);
    if (tool !== 'polygon') {
      setCustomPolyPoints([]);
    }
  }, []);

  const stepZoom = useCallback((dir: 'in' | 'out') => {
    setZoom((prev) => {
      const idx = ZOOM_STEPS.findIndex((z) => z >= prev);
      if (dir === 'in') {
        const nextIdx = Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? 0 : idx) + 1);
        return ZOOM_STEPS[nextIdx];
      }
      const prevIdx = Math.max(0, (idx === -1 ? ZOOM_STEPS.length - 1 : idx) - 1);
      return ZOOM_STEPS[prevIdx];
    });
  }, []);

  const pushHistorySnapshot = useCallback((snapshotCode: string) => {
    setHistory((prev) => {
      if (prev[prev.length - 1] === snapshotCode) return prev;
      const trimmed = prev.length >= 40 ? prev.slice(prev.length - 39) : prev;
      return [...trimmed, snapshotCode];
    });
  }, []);

  const applyShapesUpdate = useCallback(
    (
      nextShapes: SvgShape[],
      options?: { recordHistory?: boolean; selectIndex?: number | null }
    ) => {
      if (options?.recordHistory !== false) {
        pushHistorySnapshot(lastValidCode);
      }
      const nextCode = serializeSvg(nextShapes, viewBox.width, viewBox.height);
      const reparsed = parseSvgCode(nextCode);

      setCode(nextCode);
      setLastValidCode(nextCode);
      setParseError(null);
      setShapes(reparsed.ok ? reparsed.shapes : nextShapes);

      if (options && 'selectIndex' in options) {
        setSelectedIndex(options.selectIndex ?? null);
      }
    },
    [lastValidCode, pushHistorySnapshot, viewBox.height, viewBox.width]
  );

  /**
   * Uzavře rozkreslený vlastní mnohoúhelník a vloží ho jako prvek <polygon points="..." />.
   */
  const handleFinishCustomPolygon = useCallback(() => {
    if (customPolyPoints.length < 3) return;
    const strokeAttr = styleConfig.strokeEnabled ? styleConfig.stroke : 'none';
    const strokeW = styleConfig.strokeEnabled
      ? String(Math.max(1, styleConfig.strokeWidth))
      : '0';
    const fillAttr = styleConfig.fillEnabled ? styleConfig.fill : 'none';

    const newPoly: SvgShape = {
      id: `polygon-${Date.now()}`,
      type: 'polygon',
      attrs: {
        points: serializePolygonPoints(customPolyPoints),
        fill: fillAttr,
        ...(styleConfig.strokeEnabled
          ? { stroke: strokeAttr, 'stroke-width': strokeW }
          : {}),
      },
      lineIndex: shapes.length + 1,
      endLineIndex: shapes.length + 1,
    };

    const nextShapes = [...shapes, newPoly];
    applyShapesUpdate(nextShapes, {
      recordHistory: true,
      selectIndex: nextShapes.length - 1,
    });
    setCustomPolyPoints([]);
  }, [applyShapesUpdate, customPolyPoints, shapes, styleConfig]);

  const handleCodeChange = useCallback(
    (newCode: string) => {
      setCode(newCode);
      const parsed = parseSvgCode(newCode);

      if (parsed.ok) {
        if (newCode !== lastValidCode) {
          pushHistorySnapshot(lastValidCode);
        }
        setShapes(parsed.shapes);
        setViewBox(parsed.viewBox);
        setLastValidCode(newCode);
        setParseError(null);
        setSelectedIndex((prev) =>
          prev !== null && prev < parsed.shapes.length ? prev : null
        );
      } else {
        setParseError(parsed.error);
      }
    },
    [lastValidCode, pushHistorySnapshot]
  );

  const handleSelectShape = useCallback(
    (index: number | null) => {
      setSelectedIndex(index);
      if (index !== null && shapes[index]) {
        const s = shapes[index];
        const hasFill = s.attrs.fill !== undefined && s.attrs.fill !== 'none';
        const hasStroke = s.attrs.stroke !== undefined && s.attrs.stroke !== 'none';
        setStyleConfig((prev) => ({
          ...prev,
          fill: normalizeHexOrFallback(s.attrs.fill, prev.fill),
          fillEnabled: s.type === 'line' ? prev.fillEnabled : hasFill,
          stroke: normalizeHexOrFallback(s.attrs.stroke, prev.stroke),
          strokeEnabled: hasStroke,
          strokeWidth: hasStroke ? getNumAttr(s, 'stroke-width', 2) : 0,
          fontSize: s.type === 'text' ? getNumAttr(s, 'font-size', prev.fontSize) : prev.fontSize,
        }));
      }
    },
    [shapes]
  );

  const handleStyleChange = useCallback(
    (patch: Partial<StyleConfig>) => {
      const nextStyle = { ...styleConfig, ...patch };
      setStyleConfig(nextStyle);

      if ('polygonMode' in patch && patch.polygonMode === 'regular') {
        setCustomPolyPoints([]);
      }

      if (selectedIndex === null || !shapes[selectedIndex]) return;

      const touchesVisual =
        'fill' in patch ||
        'fillEnabled' in patch ||
        'stroke' in patch ||
        'strokeEnabled' in patch ||
        'strokeWidth' in patch ||
        'fontSize' in patch;

      if (!touchesVisual) return;

      const updatedShapes = shapes.map((shape, idx) => {
        if (idx !== selectedIndex) return shape;
        const attrs = { ...shape.attrs };

        if ('fill' in patch || 'fillEnabled' in patch) {
          if (shape.type !== 'line') {
            attrs.fill = nextStyle.fillEnabled ? nextStyle.fill : 'none';
          }
        }
        if ('stroke' in patch || 'strokeEnabled' in patch || 'strokeWidth' in patch) {
          if (nextStyle.strokeEnabled && nextStyle.strokeWidth > 0) {
            attrs.stroke = nextStyle.stroke;
            attrs['stroke-width'] = String(nextStyle.strokeWidth);
          } else if (shape.type !== 'line') {
            attrs.stroke = 'none';
            delete attrs['stroke-width'];
          } else {
            attrs.stroke = nextStyle.stroke;
            attrs['stroke-width'] = String(Math.max(1, nextStyle.strokeWidth));
          }
        }
        if ('fontSize' in patch && shape.type === 'text') {
          attrs['font-size'] = String(nextStyle.fontSize);
        }

        return { ...shape, attrs };
      });

      applyShapesUpdate(updatedShapes, { recordHistory: true });
    },
    [applyShapesUpdate, selectedIndex, shapes, styleConfig]
  );

  const handleUpdateShapeAttr = useCallback(
    (attr: string, value: string) => {
      if (selectedIndex === null || !shapes[selectedIndex]) return;
      const updatedShapes = shapes.map((shape, idx) =>
        idx === selectedIndex
          ? { ...shape, attrs: { ...shape.attrs, [attr]: value } }
          : shape
      );
      applyShapesUpdate(updatedShapes, { recordHistory: true });
    },
    [applyShapesUpdate, selectedIndex, shapes]
  );

  const handleUpdatePolygonBox = useCallback(
    (patch: { x?: number; y?: number; width?: number; height?: number }) => {
      if (selectedIndex === null || !shapes[selectedIndex]) return;
      const target = shapes[selectedIndex];
      if (target.type !== 'polygon' && target.type !== 'polyline') return;

      const b = getShapeBounds(target);
      let updated = target;
      if (patch.x !== undefined || patch.y !== undefined) {
        const dx = (patch.x ?? b.x) - b.x;
        const dy = (patch.y ?? b.y) - b.y;
        updated = translateShape(target, dx, dy);
      } else if (patch.width !== undefined || patch.height !== undefined) {
        updated = scalePolygonShape(
          target,
          patch.width ?? b.width,
          patch.height ?? b.height
        );
      }

      applyShapesUpdate(
        shapes.map((s, idx) => (idx === selectedIndex ? updated : s)),
        { recordHistory: true }
      );
    },
    [applyShapesUpdate, selectedIndex, shapes]
  );

  const handleUpdateSelectedText = useCallback(
    (newText: string) => {
      if (selectedIndex === null || !shapes[selectedIndex]) return;
      if (shapes[selectedIndex].type !== 'text') return;

      const updatedShapes = shapes.map((s, idx) =>
        idx === selectedIndex ? { ...s, textContent: newText } : s
      );
      applyShapesUpdate(updatedShapes, { recordHistory: false });
    },
    [applyShapesUpdate, selectedIndex, shapes]
  );

  const handleMoveLayer = useCallback(
    (index: number, direction: 'up' | 'down') => {
      const targetIndex = direction === 'up' ? index + 1 : index - 1;
      if (targetIndex < 0 || targetIndex >= shapes.length) return;

      const next = [...shapes];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);

      applyShapesUpdate(next, {
        recordHistory: true,
        selectIndex: targetIndex,
      });
    },
    [applyShapesUpdate, shapes]
  );

  const handleDeleteShape = useCallback(
    (index: number) => {
      if (index < 0 || index >= shapes.length) return;
      const next = shapes.filter((_, idx) => idx !== index);
      applyShapesUpdate(next, {
        recordHistory: true,
        selectIndex: null,
      });
    },
    [applyShapesUpdate, shapes]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previousCode = prev[prev.length - 1];
      const parsed = parseSvgCode(previousCode);
      if (parsed.ok) {
        setCode(previousCode);
        setLastValidCode(previousCode);
        setShapes(parsed.shapes);
        setViewBox(parsed.viewBox);
        setParseError(null);
        setSelectedIndex(null);
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleApplyTemplate = useCallback(
    (template: SvgTemplate) => {
      pushHistorySnapshot(lastValidCode);
      const parsed = parseSvgCode(template.code);
      setCode(template.code);
      setLastValidCode(template.code);
      setShapes(parsed.shapes);
      setViewBox({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
      setParseError(null);
      setSelectedIndex(null);
      setCustomPolyPoints([]);
    },
    [lastValidCode, pushHistorySnapshot]
  );

  const handleRevertToLastValid = useCallback(() => {
    setCode(lastValidCode);
    setParseError(null);
  }, [lastValidCode]);

  const handleDownloadSvg = useCallback(() => {
    const blob = new Blob([lastValidCode], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vektorova-laborator.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [lastValidCode]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  // Klávesové zkratky nástrojů (V, R, C, P, L, T), Enter pro dokončení polygonu, Escape, Delete, Ctrl+Z
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable);

      if (isEditingText) return;

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Enter' && customPolyPoints.length >= 3) {
        e.preventDefault();
        handleFinishCustomPolygon();
      } else if (e.key === 'Escape') {
        if (customPolyPoints.length > 0) {
          setCustomPolyPoints([]);
        } else {
          setSelectedIndex(null);
          handleSelectTool('select');
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIndex !== null) {
        e.preventDefault();
        handleDeleteShape(selectedIndex);
      } else if (key === 'v') {
        handleSelectTool('select');
      } else if (key === 'r') {
        handleSelectTool('rect');
      } else if (key === 'c') {
        handleSelectTool('circle');
      } else if (key === 'p') {
        handleSelectTool('polygon');
      } else if (key === 'l') {
        handleSelectTool('line');
      } else if (key === 't') {
        handleSelectTool('text');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    customPolyPoints.length,
    handleDeleteShape,
    handleFinishCustomPolygon,
    handleSelectTool,
    handleUndo,
    selectedIndex,
  ]);

  const selectedShape =
    selectedIndex !== null && shapes[selectedIndex] ? shapes[selectedIndex] : null;

  return (
    <div className="h-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* 1. Horní lišta */}
      <HeaderBar
        isCodeOpen={isCodeOpen}
        onToggleCode={() => setIsCodeOpen((open) => !open)}
        onDownloadSvg={handleDownloadSvg}
        onPrint={handlePrint}
      />

      {/* 2. Inkscape lišta parametrů nástroje a vybraného tvaru (X, Y, W, H, Polygon, Šablony, Vrstvy) */}
      <ContextualInspector
        activeTool={activeTool}
        styleConfig={styleConfig}
        onStyleChange={handleStyleChange}
        shapes={shapes}
        selectedShape={selectedShape}
        selectedIndex={selectedIndex}
        onSelectShape={handleSelectShape}
        onUpdateShapeAttr={handleUpdateShapeAttr}
        onUpdatePolygonBox={handleUpdatePolygonBox}
        onUpdateSelectedText={handleUpdateSelectedText}
        onMoveLayer={handleMoveLayer}
        onDeleteShape={handleDeleteShape}
        customPolyPointCount={customPolyPoints.length}
        onFinishCustomPolygon={handleFinishCustomPolygon}
        onCancelCustomPolygon={() => setCustomPolyPoints([])}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((g) => !g)}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((s) => !s)}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onApplyTemplate={handleApplyTemplate}
      />

      {/* 3. Hlavní plocha: Levá lišta nástrojů + Plátno s pravítky + Zavíratelný pravý SVG panel */}
      <main className="no-print flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <CanvasWorkspace
          shapes={shapes}
          viewBoxWidth={viewBox.width}
          viewBoxHeight={viewBox.height}
          activeTool={activeTool}
          onSelectTool={handleSelectTool}
          styleConfig={styleConfig}
          selectedIndex={selectedIndex}
          onSelectShape={handleSelectShape}
          onShapesChange={applyShapesUpdate}
          onCommitHistorySnapshot={() => pushHistorySnapshot(lastValidCode)}
          zoom={zoom}
          showGrid={showGrid}
          snapToGrid={snapToGrid}
          cursorCoords={cursorCoords}
          onCursorCoordsChange={setCursorCoords}
          customPolyPoints={customPolyPoints}
          onCustomPolyPointsChange={setCustomPolyPoints}
          onFinishCustomPolygon={handleFinishCustomPolygon}
        />

        <AnimatePresence initial={false}>
          {isCodeOpen && (
            <CodeEditorPanel
              code={code}
              onCodeChange={handleCodeChange}
              shapes={shapes}
              selectedIndex={selectedIndex}
              onSelectShape={handleSelectShape}
              parseError={parseError}
              onRevertToLastValid={handleRevertToLastValid}
              onClose={() => setIsCodeOpen(false)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* 4. Spodní Inkscape paleta barev + stavový řádek (Výplň/Obrys | Tip | X, Y, Z) */}
      <BottomPaletteBar
        styleConfig={styleConfig}
        onStyleChange={handleStyleChange}
        activeTool={activeTool}
        customPolyPointCount={customPolyPoints.length}
        cursorCoords={cursorCoords}
        zoom={zoom}
        onStepZoom={stepZoom}
        onResetZoom={() => setZoom(100)}
      />

      {/* Tisková sestava */}
      <PrintReport
        shapes={shapes}
        validSvgCode={lastValidCode}
        viewBoxWidth={viewBox.width}
        viewBoxHeight={viewBox.height}
      />
    </div>
  );
}
