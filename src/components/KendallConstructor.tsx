import React from "react";
import { KendallParams, Preset, DistributionType } from "../types";
import { Sliders, HelpCircle, FileText, Server as ServerIcon, Users, Settings } from "lucide-react";

interface Props {
  params: KendallParams;
  onChange: (newParams: KendallParams) => void;
  selectedPresetId: string;
  onSelectPreset: (preset: Preset) => void;
}

export const PRESETS: Preset[] = [
  {
    id: "bank",
    name: "银行服务窗口 (Bank Teller)",
    description: "典型多柜台排队系统。到达为泊松流(M)，服务为指数分布(M)，3个柜台，容量无限制。",
    params: {
      arrivalDist: "M",
      serviceDist: "M",
      c: 3,
      K: 15,
      lambda: 1.8,
      mu: 0.7,
    },
  },
  {
    id: "hospital_er",
    name: "医院急诊通道 (Hospital ER)",
    description: "高随机性系统。到达为泊松流(M)，医生治疗时间波动较大(G)，2个服务台，容量10人（满员流失）。",
    params: {
      arrivalDist: "M",
      serviceDist: "G",
      c: 2,
      K: 10,
      lambda: 1.2,
      mu: 0.8,
    },
  },
  {
    id: "cloud_server",
    name: "云服务器并发任务 (Cloud Server)",
    description: "高吞吐确定型系统。任务定时到达(D)，处理速度也极快且稳定(D)，5个核心，容量限制50个并发。",
    params: {
      arrivalDist: "D",
      serviceDist: "D",
      c: 5,
      K: 30,
      lambda: 4.0,
      mu: 1.0,
    },
  }
];

export const KendallConstructor: React.FC<Props> = ({
  params,
  onChange,
  selectedPresetId,
  onSelectPreset,
}) => {
  const handleDistributionChange = (field: "arrivalDist" | "serviceDist", value: DistributionType) => {
    onChange({ ...params, [field]: value });
  };

  const handleParamChange = (field: keyof KendallParams, value: number) => {
    onChange({ ...params, [field]: value });
  };

  // Kendall notation rendering: A/B/c/K
  const kendallText = `${params.arrivalDist}/${params.serviceDist}/${params.c}/${params.K}`;

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Header */}
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-2">
        <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
        </svg>
        Kendall 建模配置
      </h2>

      {/* Preset templates */}
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
          预设场景
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => onSelectPreset(preset)}
              className={`w-full text-left p-2 rounded text-xs transition-all duration-150 border ${
                selectedPresetId === preset.id
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-medium"
                  : "bg-slate-50 border-slate-100 text-slate-600 hover:bg-slate-100 hover:border-slate-200"
              }`}
            >
              <div className="flex justify-between items-center mb-0.5">
                <span className="font-semibold">{preset.name}</span>
                <span className="text-[10px] font-mono bg-white/70 px-1 py-0.25 rounded border border-slate-200/50">
                  {preset.params.arrivalDist}/{preset.params.serviceDist}/{preset.params.c}/{preset.params.K}
                </span>
              </div>
              <p className="text-[11px] opacity-80 leading-normal">{preset.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Divider */}
      <hr className="border-slate-100" />

      {/* Kendall Notation Guide */}
      <div className="bg-slate-50 rounded p-3 border border-slate-150">
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            当前 Kendall 记号模型
          </span>
          <span className="text-[10px] text-indigo-600 font-medium flex items-center gap-1 cursor-pointer hover:underline group">
            <HelpCircle className="w-3 h-3" /> 
            记号导引
          </span>
        </div>
        <div className="flex justify-center items-center py-1">
          <div className="text-xl font-mono font-black text-indigo-700 bg-white border border-slate-200 rounded px-2.5 py-1 shadow-2xs tracking-wider">
            {kendallText}
          </div>
        </div>
        <p className="text-[10px] text-slate-400 text-center leading-normal mt-1">
          格式: 到达分布 <span className="font-semibold font-mono">{params.arrivalDist}</span> / 服务分布 <span className="font-semibold font-mono">{params.serviceDist}</span> / 服务台 <span className="font-semibold font-mono">{params.c}</span> / 容量上限 <span className="font-semibold font-mono">{params.K}</span>
        </p>
      </div>

      {/* Parameter inputs */}
      <div className="flex flex-col gap-3">
        {/* A: Arrival Distribution */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[11px] font-bold text-slate-400 block uppercase">顾客到达分布 (A)</label>
            <span className="text-[10px] text-slate-400 font-mono">Arrival Dist.</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(["M", "D", "G"] as DistributionType[]).map((type) => (
              <button
                key={type}
                onClick={() => handleDistributionChange("arrivalDist", type)}
                className={`py-1 text-xs font-mono font-semibold rounded border transition-all ${
                  params.arrivalDist === type
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {type === "M" ? "M (泊松)" : type === "D" ? "D (确定型)" : "G (一般)"}
              </button>
            ))}
          </div>
        </div>

        {/* B: Service Distribution */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-[11px] font-bold text-slate-400 block uppercase">服务时间分布 (B)</label>
            <span className="text-[10px] text-slate-400 font-mono">Service Dist.</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(["M", "D", "G"] as DistributionType[]).map((type) => (
              <button
                key={type}
                onClick={() => handleDistributionChange("serviceDist", type)}
                className={`py-1 text-xs font-mono font-semibold rounded border transition-all ${
                  params.serviceDist === type
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {type === "M" ? "M (指数)" : type === "D" ? "D (确定型)" : "G (一般)"}
              </button>
            ))}
          </div>
        </div>

        {/* Lambda (Arrival Rate) */}
        <div className="space-y-0.5">
          <div className="flex justify-between items-center">
            <label className="text-[11px] font-bold text-slate-400 uppercase">
              到达率 (λ)
            </label>
            <span className="text-[11px] font-mono font-semibold text-indigo-600 bg-indigo-50/70 px-1.5 py-0.25 rounded">
              {params.lambda.toFixed(1)} 人/s
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="0.1"
              max="5.0"
              step="0.1"
              value={params.lambda}
              onChange={(e) => handleParamChange("lambda", parseFloat(e.target.value))}
              className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <input
              type="number"
              min="0.1"
              max="10"
              step="0.1"
              value={params.lambda}
              onChange={(e) => handleParamChange("lambda", parseFloat(e.target.value) || 1)}
              className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center font-mono text-xs text-slate-700 bg-slate-50"
            />
          </div>
        </div>

        {/* Mu (Service Rate) */}
        <div className="space-y-0.5">
          <div className="flex justify-between items-center">
            <label className="text-[11px] font-bold text-slate-400 uppercase">
              服务率 (μ)
            </label>
            <span className="text-[11px] font-mono font-semibold text-indigo-600 bg-indigo-50/70 px-1.5 py-0.25 rounded">
              {params.mu.toFixed(1)} 人/s
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="0.1"
              max="5.0"
              step="0.1"
              value={params.mu}
              onChange={(e) => handleParamChange("mu", parseFloat(e.target.value))}
              className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <input
              type="number"
              min="0.1"
              max="10"
              step="0.1"
              value={params.mu}
              onChange={(e) => handleParamChange("mu", parseFloat(e.target.value) || 1)}
              className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center font-mono text-xs text-slate-700 bg-slate-50"
            />
          </div>
        </div>

        {/* c (Servers count) */}
        <div className="space-y-0.5">
          <div className="flex justify-between items-center">
            <label className="text-[11px] font-bold text-slate-400 uppercase">
              服务台数量 (c)
            </label>
            <span className="text-[11px] font-mono font-semibold text-indigo-600 bg-indigo-50/70 px-1.5 py-0.25 rounded">
              {params.c} 台
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={params.c}
              onChange={(e) => handleParamChange("c", parseInt(e.target.value))}
              className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <input
              type="number"
              min="1"
              max="10"
              step="1"
              value={params.c}
              onChange={(e) => handleParamChange("c", parseInt(e.target.value) || 1)}
              className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center font-mono text-xs text-slate-700 bg-slate-50"
            />
          </div>
        </div>

        {/* K (System Capacity) */}
        <div className="space-y-0.5">
          <div className="flex justify-between items-center">
            <label className="text-[11px] font-bold text-slate-400 uppercase">
              系统容量上限 (K)
            </label>
            <span className="text-[11px] font-mono font-semibold text-indigo-600 bg-indigo-50/70 px-1.5 py-0.25 rounded">
              {params.K} 人
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min="2"
              max="30"
              step="1"
              value={params.K}
              onChange={(e) => handleParamChange("K", parseInt(e.target.value))}
              className="flex-1 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              value={params.K}
              onChange={(e) => handleParamChange("K", parseInt(e.target.value) || 20)}
              className="w-14 border border-slate-200 rounded px-1 py-0.5 text-center font-mono text-xs text-slate-700 bg-slate-50"
            />
          </div>
        </div>

        {/* Routing Policy (Only relevant when c > 1) */}
        {params.c > 1 && (
          <div className="space-y-1.5 mt-1.5 bg-indigo-50/30 border border-indigo-100 rounded-lg p-2.5">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-indigo-500" />
                柜台排队分流策略
              </label>
              <span className="text-[10px] text-indigo-500 font-mono font-bold">Policy</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...params, routingPolicy: "FIFO" })}
                className={`py-1 px-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  (params.routingPolicy || "FIFO") === "FIFO"
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-3xs"
                    : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                中央单排队 (FIFO)
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...params, routingPolicy: "JSQ" })}
                className={`py-1 px-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                  params.routingPolicy === "JSQ"
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-3xs"
                    : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                最短队优先 (JSQ)
              </button>
            </div>
            <p className="text-[10px] text-slate-400 leading-normal">
              {(params.routingPolicy || "FIFO") === "FIFO" 
                ? "💡 典型 M/M/c 中央统一队列：利用率最大化，且完全消除由于前人卡住导致后人卡死的滞后（无队头阻塞）。" 
                : "💡 独立排队分流 (Shortest Queue)：顾客在到达时加入当时人最少的队列。因为缺乏统一调度，一旦某队服务变慢，极易引发局部的漫长等待（发生队头阻塞）。"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
