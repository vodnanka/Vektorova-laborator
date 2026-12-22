import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { HeaderBar } from './components/HeaderBar';
import { PrintReport } from './components/PrintReport';
import { ToolsLayersPanel } from './components/ToolsLayersPanel';
import { STARTER_SVG_CODE } from './data/presets';
import { ParseError, StyleConfig, SvgShape, ToolType } from './types/svg';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  getNumAttr,
  parseSvgCode,
  serializeSvg,
} from './utils/svgParser';

const STORAGE_CODE_KEY = 'vektorova_laborator_svg_code_v1';

const DEFAULT_STYLE: StyleConfig = {
  fill: '#38bdf8',
  fillEnabled: true,
  stroke: '#0369a1',
  strokeEnabled: true,
  strokeWidth: 2,
  fontSize: 20,
};

/**
 * Načte uložený SVG kód z localStorage nebo použije výchozí startovací obrázek.
 */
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

/**
 * Převede barevnou hodnotu z SVG na platný HEX pro výběr barvy.
 */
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
      // Ignorujeme případné omezení úložiště
    }
  }, [lastValidCode]);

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

      if (selectedIndex === null || !shapes[selectedIndex]) return;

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

  const handleClearCanvas = useCallback(() => {
    applyShapesUpdate([], { recordHistory: true, selectIndex: null });
  }, [applyShapesUpdate]);

  const handleResetStarter = useCallback(() => {
    pushHistorySnapshot(lastValidCode);
    const parsed = parseSvgCode(STARTER_SVG_CODE);
    setCode(STARTER_SVG_CODE);
    setLastValidCode(STARTER_SVG_CODE);
    setShapes(parsed.shapes);
    setViewBox({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT });
    setParseError(null);
    setSelectedIndex(null);
  }, [lastValidCode, pushHistorySnapshot]);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable);

      if (isEditingText) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedIndex !== null
      ) {
        e.preventDefault();
        handleDeleteShape(selectedIndex);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteShape, handleUndo, selectedIndex]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <HeaderBar
        isCodeOpen={isCodeOpen}
        onToggleCode={() => setIsCodeOpen((open) => !open)}
        onDownloadSvg={handleDownloadSvg}
        onPrint={handlePrint}
      />

      <main className="no-print flex-1 max-w-[1520px] w-full mx-auto px-4 sm:px-6 py-5">
        <div
          className={`grid grid-cols-1 gap-4 items-stretch ${
            isCodeOpen
              ? 'lg:grid-cols-[232px_minmax(0,1.25fr)_minmax(340px,1fr)]'
              : 'lg:grid-cols-[232px_minmax(0,1fr)]'
          }`}
        >
          <ToolsLayersPanel
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            styleConfig={styleConfig}
            onStyleChange={handleStyleChange}
            shapes={shapes}
            selectedIndex={selectedIndex}
            onSelectShape={handleSelectShape}
            onMoveLayer={handleMoveLayer}
            onDeleteShape={handleDeleteShape}
            onUpdateSelectedText={handleUpdateSelectedText}
          />

          <CanvasWorkspace
            shapes={shapes}
            viewBoxWidth={viewBox.width}
            viewBoxHeight={viewBox.height}
            activeTool={activeTool}
            styleConfig={styleConfig}
            selectedIndex={selectedIndex}
            onSelectShape={handleSelectShape}
            onShapesChange={applyShapesUpdate}
            onCommitHistorySnapshot={() => pushHistorySnapshot(lastValidCode)}
            canUndo={history.length > 0}
            onUndo={handleUndo}
            onClearCanvas={handleClearCanvas}
            onResetStarter={handleResetStarter}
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
        </div>
      </main>

      <PrintReport
        shapes={shapes}
        validSvgCode={lastValidCode}
        viewBoxWidth={viewBox.width}
        viewBoxHeight={viewBox.height}
      />
    </div>
  );
}
