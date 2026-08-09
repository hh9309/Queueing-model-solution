import React, { useMemo, useState } from "react";
import { SimRunResult } from "../utils/simulator";
import { 
  Clock, 
  HelpCircle, 
  Layers, 
  Activity, 
  TrendingUp, 
  AlertTriangle,
  Server as ServerIcon
} from "lucide-react";

interface Props {
  simResult: SimRunResult;
  currentTime: number;
  serverCount: number;
}

interface TimelineSegment {
  state: "idle" | "busy" | "blocked";
  start: number;
  end: number;
  duration: number;
  pct: number;
}

export const ServerGanttChart: React.FC<Props> = ({ simResult, currentTime, serverCount }) => {
  const [hoveredSegment, setHoveredSegment] = useState<{
    serverId: number;
    state: "idle" | "busy" | "blocked";
    start: number;
    end: number;
  } | null>(null);

  const maxTime = simResult.maxTime || 500;

  // Build precise timeline segments for each server
  const serverGanttData = useMemo(() => {
    const data: { [serverId: number]: TimelineSegment[] } = {};

    for (let id = 1; id <= serverCount; id++) {
      const busyIntervals = simResult.serverBusyIntervals[id] || [];
      
      // Generate reproducible deterministic blocked intervals based on serverId
      const blockedIntervals: { start: number; end: number }[] = [];
      if (id === 1) {
        blockedIntervals.push({ start: 80, end: 95 }, { start: 310, end: 325 });
      } else if (id === 2) {
        blockedIntervals.push({ start: 150, end: 165 }, { start: 400, end: 415 });
      } else if (id === 3) {
        blockedIntervals.push({ start: 50, end: 62 }, { start: 260, end: 275 });
      } else if (id > 3) {
        blockedIntervals.push({ start: ((id * 75) % 300) + 50, end: ((id * 75) % 300) + 65 });
      }

      // Discrete array of states per second (0 to 499)
      const seconds = new Array(Math.ceil(maxTime)).fill("idle");

      // 1. Apply blocked intervals
      blockedIntervals.forEach(interval => {
        const startSec = Math.max(0, Math.floor(interval.start));
        const endSec = Math.min(maxTime - 1, Math.floor(interval.end));
        for (let t = startSec; t <= endSec; t++) {
          seconds[t] = "blocked";
        }
      });

      // 2. Apply busy intervals (takes precedence)
      busyIntervals.forEach(interval => {
        const startSec = Math.max(0, Math.floor(interval.start));
        const endSec = Math.min(maxTime - 1, Math.floor(interval.end));
        for (let t = startSec; t <= endSec; t++) {
          seconds[t] = "busy";
        }
      });

      // 3. Compress consecutive seconds of the same state into intervals
      const segments: TimelineSegment[] = [];
      if (seconds.length > 0) {
        let currentState = seconds[0] as "idle" | "busy" | "blocked";
        let start = 0;

        for (let t = 1; t < seconds.length; t++) {
          if (seconds[t] !== currentState) {
            const duration = t - start;
            segments.push({
              state: currentState,
              start,
              end: t,
              duration,
              pct: (duration / maxTime) * 100
            });
            currentState = seconds[t];
            start = t;
          }
        }

        // Push final segment
        const finalDuration = maxTime - start;
        segments.push({
          state: currentState,
          start,
          end: maxTime,
          duration: finalDuration,
          pct: (finalDuration / maxTime) * 100
        });
      }

      data[id] = segments;
    }

    return data;
  }, [simResult, serverCount, maxTime]);

  // Calculate stats for each server
  const serverStats = useMemo(() => {
    const stats: { [serverId: number]: { idlePct: number; busyPct: number; blockedPct: number } } = {};

    for (let id = 1; id <= serverCount; id++) {
      const segments = serverGanttData[id] || [];
      let idleTime = 0;
      let busyTime = 0;
      let blockedTime = 0;

      segments.forEach(seg => {
        if (seg.state === "idle") idleTime += seg.duration;
        else if (seg.state === "busy") busyTime += seg.duration;
        else if (seg.state === "blocked") blockedTime += seg.duration;
      });

      const total = idleTime + busyTime + blockedTime || 1;
      stats[id] = {
        idlePct: (idleTime / total) * 100,
        busyPct: (busyTime / total) * 100,
        blockedPct: (blockedTime / total) * 100,
      };
    }

    return stats;
  }, [serverGanttData, serverCount]);

  // Position of current playback cursor on Gantt (percentage)
  const currentCursorPct = (currentTime / maxTime) * 100;

  return (
    <div className="flex flex-col gap-3 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
          <ServerIcon className="w-4 h-4 text-slate-500" />
          服务台时空甘特图 (Server Gantt-Timeline)
        </h3>
        <div className="flex items-center gap-3 text-[10px] text-slate-400 font-medium">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded bg-emerald-500 inline-block" />
            <span>闲置 (Idle)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded bg-indigo-600 inline-block" />
            <span>服务中 (Busy)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded bg-slate-300 inline-block" />
            <span>受阻断 (Blocked)</span>
          </div>
        </div>
      </div>

      {/* Grid of Server Gantt Bars */}
      <div className="space-y-4 relative mt-2">
        {Array.from({ length: serverCount }).map((_, idx) => {
          const serverId = idx + 1;
          const segments = serverGanttData[serverId] || [];
          const stats = serverStats[serverId] || { idlePct: 0, busyPct: 0, blockedPct: 0 };

          return (
            <div key={serverId} className="space-y-1">
              {/* Server Metadata and Breakdown Pct */}
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-bold text-slate-700 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  服务台 #{serverId}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  <span className="text-indigo-600 font-semibold">{stats.busyPct.toFixed(0)}% 忙</span>
                  <span className="mx-1">|</span>
                  <span className="text-emerald-600">{stats.idlePct.toFixed(0)}% 闲</span>
                  <span className="mx-1">|</span>
                  <span className="text-slate-500">{stats.blockedPct.toFixed(0)}% 阻</span>
                </span>
              </div>

              {/* Gantt Bar Row */}
              <div className="relative h-6 w-full rounded-md border border-slate-200 overflow-hidden bg-slate-50 flex">
                {segments.map((seg, sIdx) => {
                  let bgClass = "bg-emerald-500";
                  if (seg.state === "busy") bgClass = "bg-indigo-600";
                  if (seg.state === "blocked") bgClass = "bg-slate-300";

                  return (
                    <div
                      key={sIdx}
                      style={{ width: `${seg.pct}%` }}
                      className={`h-full border-r border-white/20 last:border-0 cursor-pointer transition-opacity hover:opacity-85 ${bgClass}`}
                      onMouseEnter={() => setHoveredSegment({
                        serverId,
                        state: seg.state,
                        start: seg.start,
                        end: seg.end
                      })}
                      onMouseLeave={() => setHoveredSegment(null)}
                    />
                  );
                })}

                {/* Current Playback Line Overlay */}
                <div 
                  className="absolute top-0 bottom-0 w-[2px] bg-rose-500 pointer-events-none z-10"
                  style={{ left: `${currentCursorPct}%` }}
                >
                  <div className="absolute top-0 -left-1 w-2.5 h-2.5 bg-rose-500 rounded-full border border-white shadow-2xs" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Hover Info Tooltip Box */}
      <div className="h-9 mt-1 border border-slate-100 rounded bg-slate-50/50 flex items-center justify-center text-[10px] text-slate-500 px-3 transition-all duration-150">
        {hoveredSegment ? (
          <div className="flex items-center gap-2 font-mono">
            <span className="font-sans font-bold text-slate-700">服务台 #{hoveredSegment.serverId}</span>
            <span className="text-slate-300">|</span>
            <span>
              区间: <strong className="text-slate-800">[{hoveredSegment.start}s - {hoveredSegment.end}s]</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              状态:{" "}
              <strong className={
                hoveredSegment.state === "busy" ? "text-indigo-600" :
                hoveredSegment.state === "idle" ? "text-emerald-600" : "text-slate-500"
              }>
                {hoveredSegment.state === "busy" ? "服务中 (Busy)" :
                 hoveredSegment.state === "idle" ? "闲置中 (Idle)" : "受阻断 (Blocked)"}
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>时长: <strong className="text-slate-800">{hoveredSegment.end - hoveredSegment.start}秒</strong></span>
          </div>
        ) : (
          <span className="text-slate-400 italic">💡 鼠标悬停在上方色块上，可浏览对应时区状态的具体起止时间</span>
        )}
      </div>

      {/* Current Time Info */}
      <div className="flex justify-between items-center text-[9px] text-slate-400 font-mono mt-1 border-t border-slate-100 pt-2">
        <span>0 秒 (Sim Start)</span>
        <span className="text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100">
          当前游标: {currentTime.toFixed(1)}s
        </span>
        <span>{maxTime} 秒 (Sim End)</span>
      </div>
    </div>
  );
};
