import React from 'react';
import { Code2, Download, Printer } from 'lucide-react';

interface HeaderBarProps {
  isCodeOpen: boolean;
  onToggleCode: () => void;
  onDownloadSvg: () => void;
  onPrint: () => void;
}

/**
 * Kompaktní horní lišta aplikace (desktop styl Inkscape).
 */
export const HeaderBar: React.FC<HeaderBarProps> = ({
  isCodeOpen,
  onToggleCode,
  onDownloadSvg,
  onPrint,
}) => {
  return (
    <header className="no-print shrink-0 bg-white border-b border-slate-200">
      <div className="w-full px-4 h-12 flex items-center justify-between gap-6">
        <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Vektorová laboratoř (SVG)
        </h1>

        <nav
          aria-label="Hlavní akce"
          className="flex items-center gap-5 text-xs sm:text-sm font-medium"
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 active:bg-sky-800 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Stáhnout .svg</span>
          </button>
        </div>
      </div>
    </header>
  );
};
