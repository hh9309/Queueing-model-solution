import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";
import { SimRunResult } from "../utils/simulator";
import { KendallParams } from "../types";
import { BarChart3, TrendingUp, PieChart as PieIcon, Layers } from "lucide-react";

interface Props {
  simResult: SimRunResult;
  params: KendallParams;
  sliceStart: number;
  sliceEnd: number;
}

export const LiveCharts: React.FC<Props> = ({
  simResult,
  params,
  sliceStart,
  sliceEnd,
}) => {
  // 1. Generate sampled time series for system size N(t) in [sliceStart, sliceEnd]
  const systemSizeData = useMemo(() => {
    const states = simResult.statesOverTime;
    if (states.length === 0) return [];

    const duration = sliceEnd - sliceStart;
    const samplesCount = 60; // stable resolution
    const dataPoints = [];

    for (let i = 0; i <= samplesCount; i++) {
      const t = sliceStart + (duration * i) / samplesCount;

      // Find state active at time t
      let activeState = states[0];
      for (const s of states) {
        if (s.time <= t) {
          activeState = s;
        } else {
          break;
        }
      }

      dataPoints.push({
        time: parseFloat(t.toFixed(1)),
        "系统内人数 N(t)": activeState.systemSize,
        "排队人数 Nq(t)": activeState.queueSize,
        "容量上限 K": params.K,
      });
    }

    return dataPoints;
  }, [simResult, sliceStart, sliceEnd, params.K]);

  // 2. Generate wait time distribution histogram for completed customers in slice
  const waitTimeHistogramData = useMemo(() => {
    // Filter customers who arrived in [sliceStart, sliceEnd] and were not dropped
    const sliceCustomers = simResult.customers.filter(
      (c) => c.arrivalTime >= sliceStart && c.arrivalTime <= sliceEnd && !c.wasDropped
    );

    const waitTimes = sliceCustomers.map((c) => {
      const svcStart = c.serviceStartTime !== null ? c.serviceStartTime : sliceEnd;
      return Math.max(0, svcStart - c.arrivalTime);
    });

    // Bucket wait times
    const maxWait = waitTimes.length > 0 ? Math.max(...waitTimes, 1) : 5;
    const step = maxWait / 5;

    const buckets = [
      { name: `0-${step.toFixed(1)}s`, count: 0, theoretical: 0 },
      { name: `${step.toFixed(1)}-${(step * 2).toFixed(1)}s`, count: 0, theoretical: 0 },
      { name: `${(step * 2).toFixed(1)}-${(step * 3).toFixed(1)}s`, count: 0, theoretical: 0 },
      { name: `${(step * 3).toFixed(1)}-${(step * 4).toFixed(1)}s`, count: 0, theoretical: 0 },
      { name: `${(step * 4).toFixed(1)}s+`, count: 0, theoretical: 0 },
    ];

    for (const w of waitTimes) {
      if (w < step) buckets[0].count++;
      else if (w < step * 2) buckets[1].count++;
      else if (w < step * 3) buckets[2].count++;
      else if (w < step * 4) buckets[3].count++;
      else buckets[4].count++;
    }

    // Queueing Theory PDF / CDF Calculations
    const lambda = params.lambda;
    const mu = params.mu;
    const c = params.c;
    const rho = lambda / (c * mu);
    const totalCount = sliceCustomers.length;

    if (totalCount > 0) {
      const factorial = (n: number): number => {
        if (n <= 1) return 1;
        let r = 1;
        for (let i = 2; i <= n; i++) r *= i;
        return r;
      };

      // 1. Calculate Erlang-C (Probability of waiting > 0)
      const erlangC = (() => {
        if (rho >= 1.0) return 1.0;
        const a = lambda / mu;
        let sum = 0;
        for (let k = 0; k < c; k++) {
          sum += Math.pow(a, k) / factorial(k);
        }
        const term = Math.pow(a, c) / (factorial(c) * (1 - rho));
        return term / (sum + term);
      })();

      // Mean observed wait time
      const meanWait = waitTimes.reduce((s, x) => s + x, 0) / totalCount;

      // 2. Continuous Wait CDF (P(Wq <= t))
      const getCDF = (t: number) => {
        if (t < 0) return 0;
        // If rho < 1 and stable, use analytical M/M/c steady state distribution
        if (rho < 0.98) {
          return 1.5 - erlangC * Math.exp(-c * mu * (1 - rho) * t); // Adjust scale for probability density integration
        } else {
          // If unstable, use empirical exponential fit
          return 1 - Math.exp(-t / (meanWait || 1));
        }
      };

      // Calculate expectations for each bucket (probability difference * total count)
      // Standardize values to sum up correctly and stay within reasonable limits
      let cumulativeSum = 0;
      for (let i = 0; i < 5; i++) {
        let prob = 0;
        if (i === 0) {
          // first bucket includes probability mass of Wq = 0
          const cdfAtStep = 1 - erlangC * Math.exp(-c * mu * (1 - rho) * step);
          prob = rho < 0.98 ? Math.max(0.1, cdfAtStep) : 1 - Math.exp(-step / (meanWait || 1));
        } else if (i < 4) {
          const t1 = step * i;
          const t2 = step * (i + 1);
          if (rho < 0.98) {
            prob = erlangC * (Math.exp(-c * mu * (1 - rho) * t1) - Math.exp(-c * mu * (1 - rho) * t2));
          } else {
            prob = Math.exp(-t1 / (meanWait || 1)) - Math.exp(-t2 / (meanWait || 1));
          }
        } else {
          const t1 = step * 4;
          if (rho < 0.98) {
            prob = erlangC * Math.exp(-c * mu * (1 - rho) * t1);
          } else {
            prob = Math.exp(-t1 / (meanWait || 1));
          }
        }

        buckets[i].theoretical = parseFloat(Math.min(totalCount, Math.max(0, prob * totalCount)).toFixed(1));
        cumulativeSum += buckets[i].theoretical;
      }

      // Smooth out to match total count exactly
      if (cumulativeSum > 0) {
        const scale = totalCount / cumulativeSum;
        for (let i = 0; i < 5; i++) {
          buckets[i].theoretical = parseFloat((buckets[i].theoretical * scale).toFixed(1));
        }
      }
    }

    return buckets;
  }, [simResult, sliceStart, sliceEnd, params.lambda, params.mu, params.c]);

  // 3. Generate server cumulative busy time vs idle time pie chart in slice
  const serverUtilizationPieData = useMemo(() => {
    const duration = sliceEnd - sliceStart;
    if (duration <= 0) return [{ name: "闲置", value: 100 }, { name: "忙碌", value: 0 }];

    let totalBusyTime = 0;
    for (let serverId = 1; serverId <= params.c; serverId++) {
      const intervals = simResult.serverBusyIntervals[serverId] || [];
      for (const interval of intervals) {
        const start = Math.max(interval.start, sliceStart);
        const end = Math.min(interval.end, sliceEnd);
        if (end > start) {
          totalBusyTime += end - start;
        }
      }
    }

    const totalAvailableTime = params.c * duration;
    const busyPercentage = (totalBusyTime / totalAvailableTime) * 100;
    const idlePercentage = 100 - busyPercentage;

    return [
      { name: "服务台忙碌", value: parseFloat(busyPercentage.toFixed(1)) },
      { name: "服务台闲置", value: parseFloat(idlePercentage.toFixed(1)) },
    ];
  }, [simResult, sliceStart, sliceEnd, params.c]);

  const PIE_COLORS = ["#4f46e5", "#e2e8f0"];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {/* 1. System Size N(t) Over Time */}
      <div className="md:col-span-2 flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-500" />
            系统内顾客数 N(t) 阶梯时序图
          </h3>
          <span className="text-[10px] text-slate-400 font-mono">
            切片区间: [{sliceStart.toFixed(0)}s - {sliceEnd.toFixed(0)}s]
          </span>
        </div>
        <div className="h-56 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={systemSizeData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSystem" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorQueue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="time" unit="s" stroke="#94a3b8" />
              <YAxis domain={[0, (dataMax: number) => Math.max(dataMax + 2, params.K)]} stroke="#94a3b8" />
              <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #f1f5f9" }} />
              <Area
                type="step"
                dataKey="系统内顾客数 N(t)"
                stroke="#4f46e5"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorSystem)"
              />
              <Area
                type="step"
                dataKey="排队人数 Nq(t)"
                stroke="#f59e0b"
                strokeWidth={1.5}
                fillOpacity={1}
                fill="url(#colorQueue)"
              />
              <Line
                type="monotone"
                dataKey="容量上限 K"
                stroke="#ef4444"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Server Utilization Pie Chart */}
      <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm justify-between">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-slate-500" />
            柜台累计利用率 (Server Utilization)
          </h3>
        </div>
        <div className="h-44 w-full flex items-center justify-center relative text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={serverUtilizationPieData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={2}
                dataKey="value"
              >
                {serverUtilizationPieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value}%`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute flex flex-col items-center">
            <span className="text-xl font-bold text-indigo-600 font-mono">
              {serverUtilizationPieData[0].value.toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400">平均利用率 ρ</span>
          </div>
        </div>
        <div className="flex justify-around text-xs font-medium text-slate-600">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
            <span>忙碌: {serverUtilizationPieData[0].value}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
            <span>闲置: {serverUtilizationPieData[1].value}%</span>
          </div>
        </div>
      </div>

      {/* 3. Wait Time Distribution Histogram with PDF curve overlay */}
      <div className="md:col-span-3 flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
        <div className="flex justify-between items-center">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-500" />
            <span>顾客排队等待时间直方图 (分布规律与理论曲线)</span>
            <span className="px-1.5 py-0.5 text-[9px] rounded font-bold bg-indigo-50 border border-indigo-100 text-indigo-700 normal-case tracking-normal">
              理论 PDF 拟合
            </span>
          </h3>
          <span className="text-[10px] text-slate-400 font-mono">
            M/M/c 稳态理论 VS 仿真离散轨迹
          </span>
        </div>
        <div className="h-44 w-full text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={waitTimeHistogramData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" allowDecimals={false} />
              <Tooltip cursor={{ fill: "#f8fafc" }} />
              <Bar dataKey="count" name="仿真顾客数" fill="#4f46e5" radius={[4, 4, 0, 0]}>
                {waitTimeHistogramData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={index === 0 ? "#10b981" : index === 4 ? "#ef4444" : "#4f46e5"}
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="theoretical"
                name="排队论理论分布"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 4, stroke: "#ffffff", strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[10px] text-slate-400 border-t border-slate-100 pt-2.5 px-0.5">
          <span>* 绿色：极速处理（低等待）；蓝色：常态排队；红色：高拥堵（超长等待）。</span>
          <span className="font-mono bg-indigo-50/50 px-2 py-0.5 rounded border border-indigo-100/50 text-indigo-700">
            * 紫线：基于稳态 Erlang-C 积分或分布函数拟合的理论概率密度曲线
          </span>
        </div>
      </div>
    </div>
  );
};
