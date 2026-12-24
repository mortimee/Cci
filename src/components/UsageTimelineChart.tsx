import { useState } from 'react';
import type { HourlyUsagePoint } from '../types/activity';
import { formatDuration } from '../utils/format';

interface UsageTimelineChartProps {
  data: HourlyUsagePoint[];
}

export function UsageTimelineChart({ data }: UsageTimelineChartProps) {
  const [showForeground, setShowForeground] = useState(true);
  const [showBackground, setShowBackground] = useState(true);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const maxMinutes = Math.max(
    15,
    ...data.map(
      (d) => (showForeground ? d.foregroundMin : 0) + (showBackground ? d.backgroundMin : 0),
    ),
  );
  // Round ceiling to clean multiple of 15
  const yCeiling = Math.ceil(maxMinutes / 15) * 15;
  const ticks = [0, Math.round(yCeiling / 2), yCeiling];

  const svgWidth = 720;
  const svgHeight = 220;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 28;
  const innerW = svgWidth - padLeft - padRight;
  const innerH = svgHeight - padTop - padBottom;
  const stepX = innerW / data.length;
  const barW = Math.max(8, stepX * 0.62);

  const activePoint = hoveredHour !== null ? data[hoveredHour] : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            24-Hour Activity Timeline
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Minutes per hour spent active on screen versus running in background.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 p-1 self-start sm:self-auto dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setShowForeground((prev) => (!prev || showBackground ? !prev : prev))}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showForeground
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="h-2 w-2 rounded-[2px] bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
            Foreground
          </button>
          <button
            type="button"
            onClick={() => setShowBackground((prev) => (!prev || showForeground ? !prev : prev))}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showBackground
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="h-2 w-2 rounded-[2px] bg-slate-300 dark:bg-slate-500" aria-hidden="true" />
            Background
          </button>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-52 w-full overflow-visible"
          role="img"
          aria-label="Hourly foreground and background phone usage chart"
        >
          {/* Horizontal gridlines */}
          {ticks.map((tick) => {
            const y = padTop + innerH - (tick / yCeiling) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
                >
                  {tick}m
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {data.map((point, idx) => {
            const fgVal = showForeground ? point.foregroundMin : 0;
            const bgVal = showBackground ? point.backgroundMin : 0;
            const fgH = (fgVal / yCeiling) * innerH;
            const bgH = (bgVal / yCeiling) * innerH;
            const x = padLeft + idx * stepX + (stepX - barW) / 2;
            const fgY = padTop + innerH - fgH;
            const bgY = fgY - bgH;
            const isHovered = hoveredHour === idx;

            return (
              <g
                key={point.hour}
                onMouseEnter={() => setHoveredHour(idx)}
                onMouseLeave={() => setHoveredHour(null)}
                className="cursor-default"
              >
                {/* Hit zone */}
                <rect
                  x={padLeft + idx * stepX}
                  y={padTop}
                  width={stepX}
                  height={innerH}
                  className={isHovered ? 'fill-slate-100/80 dark:fill-slate-800/60' : 'fill-transparent'}
                />
                {fgVal > 0 && (
                  <rect
                    x={x}
                    y={fgY}
                    width={barW}
                    height={fgH}
                    rx={bgVal > 0 ? 0 : 2}
                    className={`transition-opacity ${
                      isHovered
                        ? 'fill-blue-700 dark:fill-blue-400'
                        : 'fill-blue-600 dark:fill-blue-500'
                    }`}
                  />
                )}
                {bgVal > 0 && (
                  <rect
                    x={x}
                    y={bgY}
                    width={barW}
                    height={Math.max(bgH, 0)}
                    rx={2}
                    className={`transition-opacity ${
                      isHovered
                        ? 'fill-slate-500 dark:fill-slate-400'
                        : 'fill-slate-300 dark:fill-slate-600'
                    }`}
                  />
                )}
                {idx % 3 === 0 && (
                  <text
                    x={padLeft + idx * stepX + stepX / 2}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                  >
                    {point.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Quiet inline readout bar on hover so tooltip never clips */}
        <div className="mt-2 flex min-h-[24px] items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {activePoint ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-slate-700 dark:text-slate-200">
              <span>{String(activePoint.hour).padStart(2, '0')}:00–{String((activePoint.hour + 1) % 24).padStart(2, '0')}:00</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>Foreground {formatDuration(activePoint.foregroundMin)}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span>Background {formatDuration(activePoint.backgroundMin)}</span>
            </div>
          ) : (
            <span>Hover any hour bar to inspect exact foreground and background minutes.</span>
          )}
          <span className="hidden sm:inline font-mono tabular-nums">
            Peak {formatDuration(Math.max(...data.map((d) => d.foregroundMin + d.backgroundMin)))}/hr
          </span>
        </div>
      </div>
    </div>
  );
}
