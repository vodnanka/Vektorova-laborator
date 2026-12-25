import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PanelRightClose,
  RotateCcw,
} from 'lucide-react';
import { SVG_CHEAT_SHEET } from '../data/presets';
import { ParseError, SvgShape } from '../types/svg';

interface CodeEditorPanelProps {
  code: string;
  onCodeChange: (newCode: string) => void;
  shapes: SvgShape[];
  selectedIndex: number | null;
  onSelectShape: (index: number | null) => void;
  parseError: ParseError | null;
  onRevertToLastValid: () => void;
  onClose: () => void;
}

/**
 * Zvýrazní syntaxi jednoho řádku SVG kódu bez použití raw HTML injekce.
 */
const renderHighlightedLine = (line: string): React.ReactNode => {
  if (!line) return '\u00A0';

  const tokenRegex =
    /(<\/?[a-zA-Z][\w:-]*|\/>|>|[a-zA-Z][\w:-]*(?=\s*=)|"[^"]*"|'[^']*'|<!--[\s\S]*?-->)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <span key={`t-${keyIdx++}`} className="text-slate-800">
          {line.slice(lastIndex, match.index)}
        </span>
      );
    }

    const token = match[0];
    if (token.startsWith('<!--')) {
      nodes.push(
        <span key={`c-${keyIdx++}`} className="text-slate-400 italic">
          {token}
        </span>
      );
    } else if (token.startsWith('<')) {
      const prefix = token.startsWith('</') ? '</' : '<';
      const tagName = token.slice(prefix.length);
      nodes.push(
        <span key={`b-${keyIdx++}`} className="text-slate-500">
          {prefix}
        </span>
      );
      nodes.push(
        <span key={`tag-${keyIdx++}`} className="text-sky-700 font-semibold">
          {tagName}
        </span>
      );
    } else if (token === '/>' || token === '>') {
      nodes.push(
        <span key={`end-${keyIdx++}`} className="text-slate-500">
          {token}
        </span>
      );
    } else if (token.startsWith('"') || token.startsWith("'")) {
      nodes.push(
        <span key={`val-${keyIdx++}`} className="text-emerald-700">
          {token}
        </span>
      );
    } else {
      nodes.push(
        <span key={`attr-${keyIdx++}`} className="text-violet-700">
          {token}
        </span>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(
      <span key={`rest-${keyIdx++}`} className="text-slate-800">
        {line.slice(lastIndex)}
      </span>
    );
  }

  return nodes;
};

/**
 * Zavíratelný pravý dokovaný panel s živým obousměrným SVG kódem a tahákem.
 */
export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  code,
  onCodeChange,
  shapes,
  selectedIndex,
  onSelectShape,
  parseError,
  onRevertToLastValid,
  onClose,
}) => {
  const [cheatSheetOpen, setCheatSheetOpen] = useState<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lines = code.split('\n');
  const selectedShape =
    selectedIndex !== null && shapes[selectedIndex] ? shapes[selectedIndex] : null;

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (backdropRef.current) {
      backdropRef.current.scrollTop = ta.scrollTop;
      backdropRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleCursorLineSelect = (target: HTMLTextAreaElement) => {
    const pos = target.selectionStart ?? 0;
    const currentLine = target.value.slice(0, pos).split('\n').length - 1;
    const matchedIdx = shapes.findIndex(
      (s) => currentLine >= s.lineIndex && currentLine <= s.endLineIndex
    );
    if (matchedIdx !== -1) {
      onSelectShape(matchedIdx);
    }
  };

  const handleGutterLineClick = (lineIdx: number) => {
    const matchedIdx = shapes.findIndex(
      (s) => lineIdx >= s.lineIndex && lineIdx <= s.endLineIndex
    );
    if (matchedIdx !== -1) {
      onSelectShape(matchedIdx);
    }
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.16 }}
      aria-label="Živý SVG kód"
      className="no-print w-full lg:w-[400px] xl:w-[440px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-300 flex flex-col overflow-hidden"
    >
      {/* Záhlaví panelu */}
      <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-xs font-bold text-slate-900 whitespace-nowrap">
            Živý SVG kód
          </h2>

          {parseError ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 whitespace-nowrap">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              Chyba
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              Platný
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Zavřít panel s SVG kódem"
          aria-label="Zavřít panel s SVG kódem"
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors whitespace-nowrap"
        >
          <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Zavřít</span>
        </button>
      </div>

      {/* Editor kódu */}
      <div className="relative flex flex-1 min-h-[260px] bg-white overflow-hidden">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-9 shrink-0 bg-slate-100/80 border-r border-slate-200 py-2.5 overflow-hidden select-none text-right"
        >
          {lines.map((_, idx) => {
            const isSelectedLine =
              selectedShape !== null &&
              idx >= selectedShape.lineIndex &&
              idx <= selectedShape.endLineIndex;
            const isErrorLine = parseError?.line === idx + 1;

            return (
              <button
                key={`ln-${idx}`}
                type="button"
                tabIndex={-1}
                onClick={() => handleGutterLineClick(idx)}
                className={`block w-full pr-2 font-mono text-[12px] leading-6 tabular-nums transition-colors ${
                  isErrorLine
                    ? 'bg-rose-100 text-rose-700 font-bold'
                    : isSelectedLine
                    ? 'bg-sky-100 text-sky-800 font-bold'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 overflow-hidden">
          <div
            ref={backdropRef}
            aria-hidden="true"
            className="absolute inset-0 py-2.5 font-mono text-[12.5px] leading-6 whitespace-pre overflow-hidden pointer-events-none select-none"
          >
            {lines.map((line, idx) => {
              const isSelectedLine =
                selectedShape !== null &&
                idx >= selectedShape.lineIndex &&
                idx <= selectedShape.endLineIndex;
              const isErrorLine = parseError?.line === idx + 1;

              return (
                <div
                  key={`bg-${idx}`}
                  className={`px-3 min-w-max transition-colors ${
                    isErrorLine
                      ? 'bg-rose-100/80'
                      : isSelectedLine
                      ? 'bg-sky-100/90'
                      : ''
                  }`}
                >
                  {renderHighlightedLine(line)}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            onScroll={syncScroll}
            onClick={(e) => handleCursorLineSelect(e.currentTarget)}
            onKeyUp={(e) => handleCursorLineSelect(e.currentTarget)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            aria-label="Editor zdrojového kódu SVG"
            className="svg-code-scroll relative z-10 w-full h-full py-2.5 px-3 font-mono text-[12.5px] leading-6 whitespace-pre bg-transparent text-transparent caret-slate-900 resize-none focus:outline-none overflow-auto selection:bg-sky-200/70"
          />
        </div>
      </div>

      {/* Diagnostika chyb */}
      <AnimatePresence initial={false}>
        {parseError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="mx-3 my-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1"
          >
            <p className="font-semibold">{parseError.message}</p>
            {parseError.hint && <p className="text-amber-900">{parseError.hint}</p>}
            <button
              type="button"
              onClick={onRevertToLastValid}
              className="inline-flex items-center gap-1.5 px-2 py-1 mt-1 bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold rounded transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Vrátit poslední platný kód
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rozbalovací tahák atributů */}
      <div className="border-t border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={() => setCheatSheetOpen((open) => !open)}
          aria-expanded={cheatSheetOpen}
          className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
            Tahák atributů SVG
          </span>
          {cheatSheetOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {cheatSheetOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden border-t border-slate-200 bg-white"
            >
              <div className="p-2.5 max-h-[210px] overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <tbody className="divide-y divide-slate-100">
                    {SVG_CHEAT_SHEET.map((item) => (
                      <tr key={item.attr}>
                        <td className="py-1 pr-2 align-top whitespace-nowrap">
                          <code className="font-mono font-semibold text-violet-700">
                            {item.attr}
                          </code>
                        </td>
                        <td className="py-1 text-slate-600 leading-snug">
                          {item.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
};
