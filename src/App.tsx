import React, { useState, useEffect, useMemo } from "react";
import { KendallParams, Preset, SliceStats } from "./types";
import { runSimulation, calculateSliceStats } from "./utils/simulator";
import { KendallConstructor, PRESETS } from "./components/KendallConstructor";
import { DiscreteEventVisualizer } from "./components/DiscreteEventVisualizer";
import { SimulationControls } from "./components/SimulationControls";
import { LiveCharts } from "./components/LiveCharts";
import { PythonSandbox } from "./components/PythonSandbox";
import { AIInsights } from "./components/AIInsights";
import { KnowledgeGuideDrawer } from "./components/KnowledgeGuideDrawer";
import { ReportPreviewModal } from "./components/ReportPreviewModal";
import { ServerGanttChart } from "./components/ServerGanttChart";
import { ServerLoadHeatmap } from "./components/ServerLoadHeatmap";
import { QueueBubbleScatterPlot } from "./components/QueueBubbleScatterPlot";

import {
  Activity,
  Layers,
  Clock,
  ArrowRightLeft,
  Percent,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  Printer,
  ChevronRight,
  TrendingUp,
  BookOpen,
  Terminal,
} from "lucide-react";

export default function App() {
  // 1. Core Model Parameters (default to bank teller)
  const [params, setParams] = useState<KendallParams>({
    arrivalDist: "M",
    serviceDist: "M",
    c: 3,
    K: 15,
    lambda: 1.8,
    mu: 0.7,
    routingPolicy: "FIFO",
  });

  const [selectedPresetId, setSelectedPresetId] = useState<string>("bank");

  // Drawer states for Knowledge Guide and Python Sandbox
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<"knowledge" | "python">("knowledge");
  
  // Report preview modal state
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);

  const handleOpenDrawer = (tab: "knowledge" | "python") => {
    setDrawerTab(tab);
    setIsDrawerOpen(true);
  };

  // 2. Pre-generate full simulation runs (duration 500s)
  const simResult = useMemo(() => {
    return runSimulation(params, 500, 101);
  }, [params]);

  // 3. Playback / Clock Controls
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(5); // 5x default

  // 4. Slicing Interval State
  const [sliceStart, setSliceStart] = useState<number>(0);
  const [sliceEnd, setSliceEnd] = useState<number>(500);

  // 5. Store running Python outputs to feed into AI contexts
  const [pythonOutput, setPythonOutput] = useState<string>("");

  // Playback timer ticker
  useEffect(() => {
    let timerId: any = null;
    if (isPlaying) {
      const intervalMs = 50;
      timerId = setInterval(() => {
        setCurrentTime((prev) => {
          // Time delta is interval in seconds multiplied by speed
          const delta = (intervalMs / 1000) * playbackSpeed;
          const next = prev + delta;
          if (next >= 500) {
            setIsPlaying(false);
            return 500;
          }
          return next;
        });
      }, intervalMs);
    }
    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, [isPlaying, playbackSpeed]);

  // Sync slice values with bounds on param change
  useEffect(() => {
    setCurrentTime(0);
    setIsPlaying(false);
  }, [params]);

  // 6. Calculate statistics in current slice interval
  const sliceStats = useMemo(() => {
    return calculateSliceStats(simResult, params, sliceStart, sliceEnd);
  }, [simResult, params, sliceStart, sliceEnd]);

  // Handler: Change preset
  const handleSelectPreset = (preset: Preset) => {
    setParams(preset.params);
    setSelectedPresetId(preset.id);
  };

  // Handler: Step forward to the next future event in FEL
  const handleStepForward = () => {
    if (isPlaying) return;
    // Find next event time
    const nextEvent = simResult.events
      .filter((e) => e.time > currentTime)
      .sort((a, b) => a.time - b.time)[0];

    if (nextEvent) {
      setCurrentTime(nextEvent.time);
    } else {
      setCurrentTime(500);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSliceChange = (start: number, end: number) => {
    setSliceStart(start);
    setSliceEnd(end);
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] text-slate-700 font-sans print:bg-white print:text-black">
      {/* Printable Title Block (Only shown when printing) */}
      <div className="hidden print:block p-8 border-b-2 border-slate-900 mb-6">
        <h1 className="text-3xl font-black tracking-tight text-slate-950 mb-2">
          排队论系统多维性能仿真与 AI 调优评估报告
        </h1>
        <div className="grid grid-cols-2 gap-4 text-xs font-mono">
          <div>
            <strong>系统 Kendall 拓扑:</strong> {params.arrivalDist}/{params.serviceDist}/{params.c}/{params.K}
          </div>
          <div>
            <strong>评估时间区间:</strong> [{sliceStart.toFixed(1)}s - {sliceEnd.toFixed(1)}s]
          </div>
          <div>
            <strong>平均到达率 λ:</strong> {params.lambda.toFixed(2)} 人/秒
          </div>
          <div>
            <strong>平均服务率 μ:</strong> {params.mu.toFixed(2)} 人/秒
          </div>
        </div>
      </div>

      {/* Header Bar */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 sticky top-0 z-50 shadow-sm flex items-center justify-between shrink-0 no-print">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center text-white font-bold text-lg">Q</div>
          <div className="flex items-baseline gap-2 sm:gap-4 flex-wrap">
            <h1 className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-slate-800 font-sans">
              排队论智能仿真与优化平台 <span className="text-slate-400 font-normal text-xs sm:text-sm ml-1 font-mono hidden sm:inline">v2.4.0-Enterprise</span>
            </h1>
            
            {/* Interactive Slicing & Knowledge triggers inline with title */}
            <div className="flex items-center gap-1.5 sm:gap-2 ml-1 sm:ml-2 border-l border-slate-200 pl-2 sm:pl-3">
              <button
                onClick={() => handleOpenDrawer("knowledge")}
                className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-indigo-700 bg-indigo-50/80 border border-indigo-100/50 hover:bg-indigo-100 active:scale-95 transition-all cursor-pointer shadow-3xs"
              >
                <BookOpen className="w-3 h-3 text-indigo-600" />
                知识导引
              </button>
              <button
                onClick={() => handleOpenDrawer("python")}
                className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer shadow-3xs"
              >
                <Terminal className="w-3 h-3 text-slate-500 animate-pulse" />
                Python 孪生沙箱
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100">
            <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
            <span className="text-xs font-medium">仿真引擎：就绪 (Pyodide)</span>
          </div>
          <button
            onClick={() => setIsReportOpen(true)}
            className="px-4 py-1.5 bg-indigo-600 text-white rounded text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm active:scale-95 duration-150 flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            导出报告
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto p-3 flex flex-col gap-3 print:p-0">
        
        {/* Row 1: Left configuration, Center Visualizer & Control, Right Insights */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
          
          {/* Left Column (Span 1) - Configuration */}
          <div className="lg:col-span-1 flex flex-col gap-3 no-print">
            <KendallConstructor
              params={params}
              onChange={(newParams) => {
                setParams(newParams);
                setSelectedPresetId("");
              }}
              selectedPresetId={selectedPresetId}
              onSelectPreset={handleSelectPreset}
            />
            <ServerGanttChart
              simResult={simResult}
              currentTime={currentTime}
              serverCount={params.c}
            />
            <ServerLoadHeatmap
              simResult={simResult}
              serverCount={params.c}
              maxTime={500}
            />
            <QueueBubbleScatterPlot
              simResult={simResult}
              maxTime={500}
            />
          </div>

          {/* Center/Main Column (Span 3 on standard layouts, combines center and right column structures) */}
          <div className="lg:col-span-3 flex flex-col gap-3 print:col-span-4">
            
            {/* Real-time simulation viewport (Vis + Controls) */}
            <div className="flex flex-col gap-3">
              
              {/* Discrete Event Visualizer Canvas */}
              <DiscreteEventVisualizer
                params={params}
                simResult={simResult}
                currentTime={currentTime}
                maxTime={500}
                onSeekTime={(t) => setCurrentTime(t)}
                isPlaying={isPlaying}
              />

              {/* Step & Timeline Controller */}
              <div className="no-print">
                <SimulationControls
                  isPlaying={isPlaying}
                  onPlayPause={() => setIsPlaying(!isPlaying)}
                  onStepForward={handleStepForward}
                  onReset={handleReset}
                  playbackSpeed={playbackSpeed}
                  onSpeedChange={(s) => setPlaybackSpeed(s)}
                  sliceStart={sliceStart}
                  sliceEnd={sliceEnd}
                  onSliceChange={handleSliceChange}
                  maxTime={500}
                />
              </div>
            </div>

            {/* Slicing metrics stats board */}
            <div className="bg-white text-slate-800 p-4 rounded-lg border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    实时分析看板
                  </h3>
                </div>
                <div className="text-[11px] font-mono text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded">
                  当前切片区间: [{sliceStart.toFixed(0)}s - {sliceEnd.toFixed(0)}s]
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {/* 1. Ls */}
                <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex flex-col justify-between shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    系统队长 L_s
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-xl font-bold text-slate-700 font-mono">
                      {sliceStats.Ls.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400">人</span>
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 leading-tight">
                    系统内加权平均人数
                  </span>
                </div>

                {/* 2. Lq */}
                <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex flex-col justify-between shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    排队长 L_q
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-xl font-bold text-indigo-600 font-mono">
                      {sliceStats.Lq.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400">人</span>
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 leading-tight">
                    等待队列平均长度
                  </span>
                </div>

                {/* 3. Ws */}
                <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex flex-col justify-between shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    停留时间 W_s
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-xl font-bold text-emerald-600 font-mono">
                      {sliceStats.Ws.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400">秒</span>
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 leading-tight">
                    平均系统逗留时间
                  </span>
                </div>

                {/* 4. Wq */}
                <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex flex-col justify-between shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    等待时间 W_q
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-xl font-bold text-teal-600 font-mono">
                      {sliceStats.Wq.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400">秒</span>
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 leading-tight">
                    平均队列等待停留
                  </span>
                </div>

                {/* 5. Loss rate */}
                <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex flex-col justify-between col-span-2 md:col-span-1 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    流失率 Loss Rate
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1">
                    <span
                      className={`text-xl font-bold font-mono ${
                        sliceStats.lossRate > 0.05 ? "text-rose-600 animate-pulse" : "text-slate-700"
                      }`}
                    >
                      {(sliceStats.lossRate * 100).toFixed(1)}%
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 leading-tight">
                    因容量满而流失比例
                  </span>
                </div>
              </div>
            </div>

            {/* Live Synchronized Charts Panel */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
              <div className="flex items-center gap-1.5 mb-3">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  多维数据仿真运行统计图表
                </h3>
              </div>
              <LiveCharts
                simResult={simResult}
                params={params}
                sliceStart={sliceStart}
                sliceEnd={sliceEnd}
              />
            </div>

            {/* AI Insights and Diagnoses */}
            <div className="print-page-break">
              <AIInsights
                params={params}
                stats={sliceStats}
                pythonOutput={pythonOutput}
              />
            </div>

          </div>
        </div>
      </main>

      {/* Footer copyright */}
      <footer className="bg-white border-t border-slate-200 mt-8 py-6 text-center text-xs text-slate-400 no-print">
        <p>© 2026 排队论智能仿真与优化平台 · 基于离散事件仿真（DES）技术与 WebAssembly 引擎构建</p>
      </footer>

      {/* Floating Expert System Knowledge Guide Drawer */}
      <KnowledgeGuideDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        initialTab={drawerTab}
        params={params}
        onRunFinished={(output) => setPythonOutput(output)}
      />

      {/* Interactive Enterprise Report Preview Modal */}
      <ReportPreviewModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        params={params}
        stats={sliceStats}
        sliceStart={sliceStart}
        sliceEnd={sliceEnd}
      />
    </div>
  );
}
