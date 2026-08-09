import React, { useMemo, useState } from "react";
import { SimRunResult } from "../utils/simulator";
import { 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  ZAxis, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  CartesianGrid
} from "recharts";
import { 
  TrendingUp, 
  HelpCircle, 
  Clock, 
  Users, 
  Layers, 
  SlidersHorizontal,
  Sparkles
} from "lucide-react";

interface Props {
  simResult: SimRunResult;
  maxTime?: number;
}

export const QueueBubbleScatterPlot: React.FC<Props> = ({ 
  simResult, 
  maxTime = 500 
}) => {
  const [priorityFilter, setPriorityFilter] = useState<number>(0); // 0 = All, 1 = High, 2 = Normal, 3 = Low
  const [showDropped, setShowDropped] = useState<boolean>(true);

  // Compute bubble scatter data
  const scatterData = useMemo(() => {
    const rawCustomers = simResult.customers;

    const data = rawCustomers.map((c) => {
      // Calculate queue length at c's arrival time
      const queueLengthAtArrival = rawCustomers.filter((other) => {
        return (
          other.id !== c.id &&
          other.arrivalTime < c.arrivalTime &&
          !other.wasDropped &&
          (other.serviceStartTime === null || other.serviceStartTime > c.arrivalTime)
        );
      }).length;

      // Calculate actual wait time in queue
      let waitTime = 0;
      if (c.wasDropped) {
        waitTime = 0; // dropped customers don't wait in line to be served
      } else if (c.serviceStartTime !== null) {
        waitTime = Math.max(0, c.serviceStartTime - c.arrivalTime);
      } else {
        // Still waiting at the end of simulation
        waitTime = Math.max(0, maxTime - c.arrivalTime);
      }

      return {
        id: c.id,
        arrivalTime: parseFloat(c.arrivalTime.toFixed(1)),
        queueLength: queueLengthAtArrival,
        waitTime: parseFloat(waitTime.toFixed(1)),
        priority: c.priority,
        wasDropped: c.wasDropped,
        zValue: Math.max(1, waitTime), // Ensure size is at least visible
      };
    });

    // Apply active filters
    return data.filter((item) => {
      const matchPriority = priorityFilter === 0 || item.priority === priorityFilter;
      const matchDropped = showDropped || !item.wasDropped;
      return matchPriority && matchDropped;
    });
  }, [simResult, maxTime, priorityFilter, showDropped]);

  // Color mapper for bubble based on wait time & drop status
  const getBubbleColor = (item: any) => {
    if (item.wasDropped) return "#ef4444"; // Bold Red for loss/drop
    if (item.waitTime < 2) return "#10b981"; // Emerald green for super fast
    if (item.waitTime < 6) return "#6366f1"; // Indigo for mild wait
    if (item.waitTime < 15) return "#f59e0b"; // Amber for moderate wait
    return "#ea580c"; // Orange-red for long congestion wait
  };

  // Custom Tooltip Renderer
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 border border-slate-800 text-slate-100 p-3 rounded-lg shadow-xl text-xs font-sans max-w-[220px]">
          <div className="flex justify-between items-center border-b border-slate-800 pb-1.5 mb-1.5">
            <span className="font-bold text-sky-400">顾客 #{data.id}</span>
            <span className={`px-1.5 py-0.25 rounded-[4px] text-[9px] font-bold ${
              data.priority === 1 ? "bg-rose-950 text-rose-400" :
              data.priority === 2 ? "bg-amber-950 text-amber-400" : "bg-slate-800 text-slate-400"
            }`}>
              {data.priority === 1 ? "高优先级" : data.priority === 2 ? "普通" : "低优先级"}
            </span>
          </div>
          <div className="space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">到达时刻:</span>
              <span className="font-bold text-slate-200">{data.arrivalTime}s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">到达时排队:</span>
              <span className="font-bold text-slate-200">{data.queueLength} 人</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">排队等待时间:</span>
              <span className={`font-bold ${data.wasDropped ? "text-rose-400" : "text-emerald-400"}`}>
                {data.wasDropped ? "流失 (Dropped)" : `${data.waitTime}s`}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Title & Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-600" />
          <div>
            <h3 className="text-sm font-black text-slate-800">
              顾客等待时间与队列长度三维关联图 (Association Bubble Chart)
            </h3>
            <p className="text-[10px] text-slate-400">
              探究“到达时队列拥挤度”（Y轴）与“实际等待时间”（气泡大小/颜色）的非线性因果映射
            </p>
          </div>
        </div>
        <Sparkles className="w-4 h-4 text-amber-500 hidden sm:block animate-pulse" />
      </div>

      {/* Interactive Toolbar Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-bold text-slate-600">筛选视图:</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Priority filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">优先级:</span>
            <div className="flex bg-slate-200 p-0.5 rounded-md text-[11px] border border-slate-200">
              {[
                { label: "全部", val: 0 },
                { label: "高", val: 1 },
                { label: "中", val: 2 },
                { label: "低", val: 3 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  onClick={() => setPriorityFilter(opt.val)}
                  className={`px-2 py-0.5 rounded font-bold transition-all cursor-pointer ${
                    priorityFilter === opt.val
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <span className="text-slate-200">|</span>

          {/* Toggle dropped customers */}
          <label className="flex items-center gap-1.5 font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showDropped}
              onChange={(e) => setShowDropped(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>包含流失顾客 (Was Dropped)</span>
          </label>
        </div>
      </div>

      {/* Chart Area */}
      <div className="h-64 w-full relative mt-1 bg-slate-50/20 border border-slate-100 rounded-xl p-2">
        {scatterData.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400 italic">
            当前筛选条件下无可用顾客记录数据
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 15, right: 15, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis 
                type="number" 
                dataKey="arrivalTime" 
                name="到达时刻" 
                unit="s" 
                stroke="#94a3b8" 
                fontSize={10} 
                domain={[0, maxTime]}
              />
              <YAxis 
                type="number" 
                dataKey="queueLength" 
                name="到达排队数" 
                unit="人" 
                stroke="#94a3b8" 
                fontSize={10}
                allowDecimals={false}
              />
              <ZAxis 
                type="number" 
                dataKey="zValue" 
                range={[30, 450]} 
                name="等待时间" 
              />
              <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3", stroke: "#cbd5e1" }} />
              <Scatter data={scatterData}>
                {scatterData.map((entry, idx) => (
                  <Cell 
                    key={`cell-${idx}`} 
                    fill={getBubbleColor(entry)} 
                    fillOpacity={0.7} 
                    stroke={entry.wasDropped ? "#dc2626" : "#ffffff"} 
                    strokeWidth={entry.wasDropped ? 1.5 : 0.75}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Axis & Legend Helper Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-3xs text-slate-400 border-t border-slate-100 pt-3 px-1">
        <div className="flex flex-wrap gap-2.5 items-center">
          <strong className="text-slate-500">气泡色谱:</strong>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 opacity-80" />
            <span>极速 (Wq &lt; 2s)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 opacity-80" />
            <span>轻微 (2s - 6s)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 opacity-80" />
            <span>中度 (6s - 15s)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-600 opacity-80" />
            <span>严重 (15s+)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 border border-red-600 opacity-90" />
            <span>超限流失 (Dropped)</span>
          </div>
        </div>
        <span className="font-mono bg-indigo-50/50 px-2 py-0.5 rounded border border-indigo-100/50 text-indigo-700">
          * 气泡半径大小与“实际等待秒数”成单调递增比例正相关
        </span>
      </div>
    </div>
  );
};
