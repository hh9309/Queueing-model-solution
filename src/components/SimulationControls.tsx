import React from "react";
import { Play, Pause, SkipForward, RotateCcw, FastForward, SlidersHorizontal, Calendar } from "lucide-react";

interface Props {
  isPlaying: boolean;
  onPlayPause: () => void;
  onStepForward: () => void;
  onReset: () => void;
  playbackSpeed: number;
  onSpeedChange: (speed: number) => void;
  
  // Slicing State
  sliceStart: number;
  sliceEnd: number;
  onSliceChange: (start: number, end: number) => void;
  maxTime: number;
}

export const SimulationControls: React.FC<Props> = ({
  isPlaying,
  onPlayPause,
  onStepForward,
  onReset,
  playbackSpeed,
  onSpeedChange,
  sliceStart,
  sliceEnd,
  onSliceChange,
  maxTime,
}) => {
  // Handle double sliders for slicing
  const handleStartChange = (val: number) => {
    const clampedVal = Math.min(val, sliceEnd - 10);
    onSliceChange(clampedVal, sliceEnd);
  };

  const handleEndChange = (val: number) => {
    const clampedVal = Math.max(val, sliceStart + 10);
    onSliceChange(sliceStart, clampedVal);
  };

  const setSlicingPreset = (preset: "full" | "peak" | "middle" | "late") => {
    if (preset === "full") {
      onSliceChange(0, maxTime);
    } else if (preset === "peak") {
      onSliceChange(10, 100);
    } else if (preset === "middle") {
      onSliceChange(100, 300);
    } else if (preset === "late") {
      onSliceChange(300, maxTime);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* 1. Playback & Step Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {/* Play / Pause */}
          <button
            onClick={onPlayPause}
            className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold text-white shadow-2xs transition-all duration-150 ${
              isPlaying
                ? "bg-amber-500 hover:bg-amber-600 active:scale-95"
                : "bg-indigo-600 hover:bg-indigo-700 active:scale-95"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-white" /> 暂停
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-white" /> 播放仿真
              </>
            )}
          </button>

          {/* Step Forward */}
          <button
            onClick={onStepForward}
            disabled={isPlaying}
            title={isPlaying ? "暂停后可使用步进调试" : "微观步进推进（按事件驱动推进）"}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border border-slate-250 bg-white text-slate-700 hover:bg-slate-50 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" /> 步进事件
          </button>

          {/* Reset */}
          <button
            onClick={onReset}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border border-slate-250 bg-white text-slate-700 hover:bg-slate-50 active:scale-95 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 重置
          </button>
        </div>

        {/* Playback speed selector */}
        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded p-0.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase px-1.5">
            倍速:
          </span>
          {[1, 2, 5, 10, 20].map((speed) => (
            <button
              key={speed}
              onClick={() => onSpeedChange(speed)}
              className={`px-1.5 py-0.5 rounded text-xs font-mono font-bold transition-all ${
                playbackSpeed === speed
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-500 hover:bg-slate-200/50"
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>

      {/* Divider */}
      <hr className="border-slate-100" />

      {/* 2. Interactive Data Slicing Timeline */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">多维时间段数据切片</h3>
          </div>
          <span className="text-[10px] font-mono font-semibold text-indigo-600 bg-indigo-50/70 px-1.5 py-0.25 rounded">
            [{sliceStart.toFixed(0)}s - {sliceEnd.toFixed(0)}s]
          </span>
        </div>

        {/* Dual Handle Slider Track */}
        <div className="relative py-2.5 select-none">
          {/* Custom Dual Range Slider Background Track */}
          <div className="h-1.5 bg-slate-100 rounded-lg w-full relative">
            {/* Highlighted Slicing Zone */}
            <div
              className="absolute h-1.5 bg-indigo-500/30 rounded-lg border-x-2 border-indigo-500"
              style={{
                left: `${(sliceStart / maxTime) * 100}%`,
                right: `${100 - (sliceEnd / maxTime) * 100}%`,
              }}
            />
          </div>

          {/* HTML synchronized range elements absolutely stacked */}
          <input
            type="range"
            min="0"
            max={maxTime}
            value={sliceStart}
            onChange={(e) => handleStartChange(parseFloat(e.target.value))}
            className="absolute top-2 left-0 w-full h-1.5 appearance-none bg-transparent pointer-events-none focus:outline-none accent-indigo-600 [&::-webkit-slider-thumb]:pointer-events-auto"
          />
          <input
            type="range"
            min="0"
            max={maxTime}
            value={sliceEnd}
            onChange={(e) => handleEndChange(parseFloat(e.target.value))}
            className="absolute top-2 left-0 w-full h-1.5 appearance-none bg-transparent pointer-events-none focus:outline-none accent-indigo-600 [&::-webkit-slider-thumb]:pointer-events-auto"
          />
        </div>

        {/* Slicing Quick Selection Presets */}
        <div className="flex justify-between items-center pt-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">快速切片预设:</span>
          <div className="flex gap-1">
            <button
              onClick={() => setSlicingPreset("full")}
              className={`text-[10px] font-bold px-2 py-1 rounded transition-all border ${
                sliceStart === 0 && sliceEnd === maxTime
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
              }`}
            >
              全量观测 [0-500s]
            </button>
            <button
              onClick={() => setSlicingPreset("peak")}
              className={`text-[10px] font-bold px-2 py-1 rounded transition-all border ${
                sliceStart === 10 && sliceEnd === 100
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
              }`}
            >
              初期波动 [10-100s]
            </button>
            <button
              onClick={() => setSlicingPreset("middle")}
              className={`text-[10px] font-bold px-2 py-1 rounded transition-all border ${
                sliceStart === 100 && sliceEnd === 300
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
              }`}
            >
              稳态演进 [100-300s]
            </button>
            <button
              onClick={() => setSlicingPreset("late")}
              className={`text-[10px] font-bold px-2 py-1 rounded transition-all border ${
                sliceStart === 300 && sliceEnd === maxTime
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100"
              }`}
            >
              收尾观测 [300-500s]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
