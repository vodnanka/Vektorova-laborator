import React from 'react';
import { SvgShape } from '../types/svg';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../utils/svgParser';

interface PrintReportProps {
  shapes: SvgShape[];
  validSvgCode: string;
  viewBoxWidth?: number;
  viewBoxHeight?: number;
}

/**
 * Čistá tisková sestava (@media print) s výsledným vektorovým obrázkem a SVG kódem.
 */
export const PrintReport: React.FC<PrintReportProps> = ({
  shapes,
  validSvgCode,
  viewBoxWidth = CANVAS_WIDTH,
  viewBoxHeight = CANVAS_HEIGHT,
}) => {
  const today = new Date().toLocaleDateString('cs-CZ', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="hidden print-only max-w-[800px] mx-auto text-slate-900">
      <div className="border-b-2 border-slate-900 pb-3 mb-5 flex items-end justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Vektorová laboratoř (SVG)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Vektorový obrázek a jeho textový SVG zápis
          </p>
        </div>
        <div className="text-right text-xs text-slate-600">
          Datum: {today}
        </div>
      </div>

      <section className="mb-6">
        <h2 className="font-display text-base font-bold mb-2">
          1. Výsledný obrázek ({viewBoxWidth} × {viewBoxHeight})
        </h2>
        <div className="border border-slate-300 rounded-lg p-3 bg-white flex justify-center">
          <svg
            viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
            className="w-full max-w-[480px] h-auto border border-slate-200 bg-white"
          >
            {shapes.map((shape) => {
              const commonProps: Record<string, string | undefined> = {
                fill: shape.attrs.fill,
                stroke: shape.attrs.stroke,
                strokeWidth: shape.attrs['stroke-width'],
                strokeLinecap: shape.attrs['stroke-linecap'],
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
                    {...commonProps}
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
                    {...commonProps}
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
                    {...commonProps}
                  />
                );
              }
              if (shape.type === 'line') {
                return (
                  <line
                    key={shape.id}
                    x1={shape.attrs.x1 || '0'}
                    y1={shape.attrs.y1 || '0'}
                    x2={shape.attrs.x2 || '0'}
                    y2={shape.attrs.y2 || '0'}
                    {...commonProps}
                  />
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
                    {...commonProps}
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
                    {...commonProps}
                  />
                );
              }
              if (shape.type === 'polyline') {
                return (
                  <polyline
                    key={shape.id}
                    points={shape.attrs.points || ''}
                    {...commonProps}
                  />
                );
              }
              if (shape.type === 'path') {
                return (
                  <path
                    key={shape.id}
                    d={shape.attrs.d || ''}
                    {...commonProps}
                  />
                );
              }
              return null;
            })}
          </svg>
        </div>
      </section>

      <section>
        <h2 className="font-display text-base font-bold mb-2">
          2. SVG kód
        </h2>
        <pre className="font-mono text-xs bg-slate-50 border border-slate-300 rounded-lg p-3 whitespace-pre-wrap break-all leading-relaxed">
          {validSvgCode}
        </pre>
      </section>
    </div>
  );
};
