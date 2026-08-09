import React, { useMemo, useState } from "react";
import { SimRunResult } from "../utils/simulator";
import { 
  BarChart4, 
  HelpCircle, 
  Flame, 
  IceCream, 
  Thermometer, 
  Percent,
  Timer
} from "lucide-react";

interface Props {
  simResult: SimRunResult;
  serverCount: number;
  maxTime?: number;
}

interface HeatmapCell {
  serverId: number;
  binIndex: number;
  timeStart: number;
  timeEnd: number;
  busyTime: number;
  utilization: number; // 0 to 1
}

export const ServerLoadHeatmap: React.FC<Props> = ({ 
  simResult, 
  serverCount, 
  maxTime = 500 
}) => {
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  // Define bin width and count
  const binWidth = 20; // 20s per cell
  const binCount = Math.ceil(maxTime / binWidth);

  // Compute heatmap grid cells
  const heatmapData = useMemo(() => {
    const grid: HeatmapCell[][] = [];

    for (let sId = 1; sId <= serverCount; sId++) {
      const serverRow: HeatmapCell[] = [];
      const busyIntervals = simResult.serverBusyIntervals[sId] || [];

      for (let bin = 0; bin < binCount; bin++) {
        const timeStart = bin * binWidth;
        const timeEnd = Math.min(maxTime, (bin + 1) * binWidth);
        const duration = timeEnd - timeStart;

        // Calculate overlapping busy time in this specific interval
        let busyTime = 0;
        busyIntervals.forEach((interval) => {
          const overlapStart = Math.max(interval.start, timeStart);
          const overlapEnd = Math.min(interval.end, timeEnd);
          if (overlapEnd > overlapStart) {
            busyTime += (overlapEnd - overlapStart);
          }
        });

        const utilization = duration > 0 ? Math.min(1, busyTime / duration) : 0;

        serverRow.push({
          serverId: sId,
          binIndex: bin,
          timeStart,
          timeEnd,
          busyTime,
          utilization,
        });
      }
      grid.push(serverRow);
    }

    return grid;
  }, [simResult, serverCount, maxTime, binCount]);

  // Color helper based on utilization
  const getCellColor = (util: number) => {
    if (util === 0) return "bg-slate-50 border-slate-100 hover:bg-slate-100";
    if (util < 0.15) return "bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100";
    if (util < 0.35) return "bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-100";
    if (util < 0.6) return "bg-indigo-200 text-indigo-900 border-indigo-300 hover:bg-indigo-300";
    if (util < 0.8) return "bg-amber-100 text-amber-900 border-amber-200 hover:bg-amber-200";
    if (util < 0.95) return "bg-orange-200 text-orange-950 border-orange-300 hover:bg-orange-300";
    return "bg-rose-500 text-white border-rose-600 hover:bg-rose-600 animate-pulse-slow";
  };

  // Color legend items
  const legendItems = [
    { label: "闲置 (0%)", color: "bg-slate-50 border-slate-100" },
    { label: "极轻 (0-15%)", color: "bg-emerald-50 border-emerald-100" },
    { label: "温和 (15-35%)", color: "bg-indigo-50 border-indigo-100" },
    { label: "半负荷 (35-60%)", color: "bg-indigo-200 border-indigo-300" },
    { label: "高负荷 (60-80%)", color: "bg-amber-100 border-amber-200" },
    { label: "重载 (80-95%)", color: "bg-orange-200 border-orange-300" },
    { label: "极限 (95%+)", color: "bg-rose-500 border-rose-600" },
  ];

  return (
    <div className="flex flex-col gap-3 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
          <BarChart4 className="w-4 h-4 text-slate-500" />
          服务台负荷分布热力图 (Server Load Heatmap)
        </h3>
        <Flame className="w-4 h-4 text-rose-500 animate-pulse" />
      </div>

      {/* Main Heatmap Grid */}
      <div className="overflow-x-auto pb-2 mt-1">
        <div className="min-w-[480px] space-y-1.5">
          {heatmapData.map((row, rIdx) => {
            const sId = rIdx + 1;
            return (
              <div key={sId} className="flex items-center gap-2">
                {/* Left server label */}
                <span className="w-16 text-[11px] font-bold text-slate-600 font-sans truncate shrink-0">
                  柜台 #{sId}
                </span>

                {/* Horizontal row of cells */}
                <div 
                  className="flex-1 grid gap-1"
                  style={{ gridTemplateColumns: "repeat(25, minmax(0, 1fr))" }}
                >
                  {row.map((cell, cIdx) => (
                    <div
                      key={cIdx}
                      className={`h-6 rounded border transition-all duration-150 cursor-crosshair flex items-center justify-center text-[8px] font-mono select-none ${getCellColor(
                        cell.utilization
                      )} ${
                        hoveredCell &&
                        hoveredCell.serverId === sId &&
                        hoveredCell.binIndex === cIdx
                          ? "ring-2 ring-indigo-500 ring-offset-1 scale-105 z-10"
                          : ""
                      }`}
                      onMouseEnter={() => setHoveredCell(cell)}
                      onMouseLeave={() => setHoveredCell(null)}
                    >
                      {cell.utilization > 0 ? `${(cell.utilization * 100).toFixed(0)}` : ""}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Horizontal Time Axis Labels */}
      <div className="flex justify-between items-center text-[9px] text-slate-400 font-mono border-t border-slate-100 pt-2 px-1">
        <span className="ml-16">0s (Sim Start)</span>
        <span>250s (Midpoint)</span>
        <span>{maxTime}s (Sim End)</span>
      </div>

      {/* Dynamic Hover Tooltip Info */}
      <div className="h-10 mt-1 border border-slate-100 rounded bg-slate-50/50 flex items-center justify-center text-[10px] text-slate-500 px-3">
        {hoveredCell ? (
          <div className="flex items-center gap-2.5 font-mono">
            <span className="font-sans font-bold text-slate-700">服务台 #{hoveredCell.serverId}</span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1">
              <Timer className="w-3 h-3 text-slate-400" />
              区间: <strong className="text-slate-800">[{hoveredCell.timeStart}s - {hoveredCell.timeEnd}s]</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1">
              <Percent className="w-3 h-3 text-slate-400" />
              实测利用率:{" "}
              <strong className={`font-black text-xs ${
                hoveredCell.utilization >= 0.8 ? "text-rose-600 animate-pulse" : "text-slate-700"
              }`}>
                {(hoveredCell.utilization * 100).toFixed(1)}%
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>忙碌时长: <strong className="text-slate-800">{hoveredCell.busyTime.toFixed(1)}s</strong></span>
          </div>
        ) : (
          <span className="text-slate-400 italic">💡 悬停在热力图方格上，查看对应 20 秒时间段内服务台的精确瞬时负荷</span>
        )}
      </div>

      {/* Heatmap Color Legend */}
      <div className="border-t border-slate-100 pt-3 flex flex-wrap gap-2 justify-center">
        {legendItems.map((item, idx) => (
          <div key={idx} className="flex items-center gap-1 text-[10px] text-slate-500">
            <span className={`w-3.5 h-3.5 rounded border ${item.color}`} />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
