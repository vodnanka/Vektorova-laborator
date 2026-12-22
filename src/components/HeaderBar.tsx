import React from 'react';
import { Code2, Download, Printer } from 'lucide-react';

interface HeaderBarProps {
  isCodeOpen: boolean;
  onToggleCode: () => void;
  onDownloadSvg: () => void;
  onPrint: () => void;
}

/**
 * Jednoduchá a čistá horní lišta aplikace.
 */
export const HeaderBar: React.FC<HeaderBarProps> = ({
  isCodeOpen,
  onToggleCode,
  onDownloadSvg,
  onPrint,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
        <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Vektorová laboratoř (SVG)
        </h1>

        <nav
          aria-label="Ovládání panelů a tisku"
          className="flex items-center gap-5 text-sm font-medium"
        >
          <button
            type="button"
            onClick={onToggleCode}
            aria-pressed={isCodeOpen}
            className={`inline-flex items-center gap-1.5 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xs ${
              isCodeOpen
                ? 'text-sky-700 border-sky-600 font-semibold'
                : 'text-slate-600 border-transparent hover:text-slate-900'
            }`}
          >
            <Code2 className="w-4 h-4" aria-hidden="true" />
            <span>{isCodeOpen ? 'Skrýt SVG kód' : 'Zobrazit SVG kód'}</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="hidden sm:inline-flex items-center gap-1.5 py-1 text-slate-600 hover:text-slate-900 border-b-2 border-transparent transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xs"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Tisk</span>
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDownloadSvg}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 active:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Stáhnout .svg</span>
          </button>
        </div>
      </div>
    </header>
  );
};
