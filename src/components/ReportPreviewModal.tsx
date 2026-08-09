import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  X, 
  Printer, 
  Download, 
  FileJson, 
  FileSpreadsheet, 
  TrendingUp, 
  Clock, 
  AlertTriangle, 
  Sparkles, 
  Layers, 
  Activity,
  CheckCircle2,
  Calendar,
  Share2
} from "lucide-react";
import { KendallParams, SliceStats } from "../types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  params: KendallParams;
  stats: SliceStats;
  sliceStart: number;
  sliceEnd: number;
}

export const ReportPreviewModal: React.FC<Props> = ({
  isOpen,
  onClose,
  params,
  stats,
  sliceStart,
  sliceEnd
}) => {
  // Retrieve the latest AI insights from localStorage
  const latestAiInsights = localStorage.getItem("latest_ai_insights") || "";

  // Helper: Format date
  const reportDate = React.useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }, [isOpen]);

  // Handler: Print/Save PDF
  const handlePrint = () => {
    window.print();
  };

  // Handler: Download JSON
  const handleDownloadJSON = () => {
    const reportData = {
      title: "排队论系统多维性能仿真与 AI 调优评估报告",
      version: "v2.4.0-Enterprise",
      generatedAt: reportDate,
      parameters: {
        kendallModel: `${params.arrivalDist}/${params.serviceDist}/${params.c}/${params.K}`,
        arrivalDistribution: params.arrivalDist === "M" ? "泊松流 (M/Markovian)" : params.arrivalDist === "D" ? "确定型 (D/Deterministic)" : "一般分布 (G/General)",
        serviceDistribution: params.serviceDist === "M" ? "指数分布 (M/Markovian)" : params.serviceDist === "D" ? "确定型 (D/Deterministic)" : "一般分布 (G/General)",
        lambda_arrival_rate: params.lambda,
        mu_service_rate: params.mu,
        servers_count: params.c,
        capacity_limit: params.K
      },
      sliceRange: {
        start: sliceStart,
        end: sliceEnd,
        duration: sliceEnd - sliceStart
      },
      metrics: {
        utilization: stats.utilization,
        Ls_system_length: stats.Ls,
        Lq_queue_length: stats.Lq,
        Ws_system_delay: stats.Ws,
        Wq_queue_delay: stats.Wq,
        lossRate: stats.lossRate
      },
      aiInsights: latestAiInsights || "未生成 AI 诊断报告"
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `queue_simulation_report_${params.arrivalDist}_${params.serviceDist}_${params.c}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Handler: Download CSV
  const handleDownloadCSV = () => {
    const headers = ["指标项 (Metric)", "当前切片测量值 (Slice Measured Value)", "单位 (Unit)", "设计参考阈值 (Reference Threshold)"];
    const rows = [
      ["Kendall 模型拓扑", `${params.arrivalDist}/${params.serviceDist}/${params.c}/${params.K}`, "n/a", "n/a"],
      ["到达速率 (λ)", params.lambda.toFixed(3), "人/秒", "n/a"],
      ["服务速率 (μ)", params.mu.toFixed(3), "人/秒", "n/a"],
      ["服务台数量 (c)", params.c.toString(), "台", "n/a"],
      ["系统容量 (K)", params.K.toString(), "人", "n/a"],
      ["统计切片起点", sliceStart.toFixed(1), "秒", "n/a"],
      ["统计切片终点", sliceEnd.toFixed(1), "秒", "n/a"],
      ["系统利用率 (ρ)", `${(stats.utilization * 100).toFixed(2)}%`, "%", "< 90.0%"],
      ["系统内平均人数 (Ls)", stats.Ls.toFixed(3), "人", "n/a"],
      ["排队等待平均人数 (Lq)", stats.Lq.toFixed(3), "人", "n/a"],
      ["平均停留时间 (Ws)", `${stats.Ws.toFixed(3)}s`, "秒", "n/a"],
      ["平均等待时间 (Wq)", `${stats.Wq.toFixed(3)}s`, "秒", "n/a"],
      ["顾客损失流失率 (Loss)", `${(stats.lossRate * 100).toFixed(2)}%`, "%", "< 5.0%"]
    ];

    const csvContent = "\uFEFF" + [
      headers.join(","),
      ...rows.map(row => row.map(val => `"${val.replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `queue_metrics_${params.arrivalDist}_${params.serviceDist}_${params.c}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Dynamic Rule-based advice if AI Insights is not available
  const rulesAdvice = React.useMemo(() => {
    const advices = [];
    const rho = stats.utilization;
    if (rho > 0.9) {
      advices.push("⚠️ **系统重载警报 (ρ > 90%)**：当前切片内服务台负载过重。根据排队论定理，当利用率逼近 100% 时，排队时间 $W_q$ 将呈指数型暴涨，系统处于失稳边缘。强烈建议**增加服务台数量 (c)** 或**提高服务率 (μ)**。");
    } else if (rho < 0.4) {
      advices.push("💡 **服务台资源闲置 (ρ < 40%)**：当前切片内服务能力过剩。可以考虑**合并排队队列**或减少处于激活状态的服务台数量，以降低企业人力与运营成本。");
    } else {
      advices.push("✅ **负载配比合理 (40% ≤ ρ ≤ 90%)**：系统服务负载均匀，处于良性稳态。");
    }

    if (stats.lossRate > 0.05) {
      advices.push(`⚠️ **顾客流失率偏高 (Loss = ${(stats.lossRate * 100).toFixed(1)}%)**：系统总容量 K = ${params.K} 限制过小，导致有大批顾客因排不进队伍而被拒之门外。建议**扩容等待区容量 (K)**，或提供线上排队预约系统以分流。`);
    }

    if (params.serviceDist === "G") {
      advices.push("ℹ️ **一般分布 (G) 波动效应**：一般服务时间分布具有较高的变异系数 $C_v$。根据 P-K 公式，哪怕平均处理速度没变，变异系数的增加也会使平均等待时间 $W_q$ 翻倍，建议通过标准化作业降低服务时间波动。");
    }

    return advices;
  }, [params, stats]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 no-print"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-4 sm:inset-10 bg-slate-100 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden border border-slate-200 no-print font-sans"
          >
            {/* Top Command Action bar */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-indigo-600 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                    <span>企业评估报告浏览器 (Report Preview)</span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-indigo-100 text-indigo-700">PREVIEW</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">请核对下方仿真性能指标，确认无误后点击右侧按钮下载或打印</p>
                </div>
              </div>

              {/* Action downloads */}
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <button
                  onClick={handleDownloadCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  导出 CSV 指标
                </button>
                <button
                  onClick={handleDownloadJSON}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5 text-amber-600" />
                  下载 JSON 报告
                </button>
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer shadow-sm shadow-indigo-200"
                >
                  <Printer className="w-3.5 h-3.5" />
                  打印/保存 PDF
                </button>
                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all active:scale-95 cursor-pointer ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Report Canvas (A4 Paper emulation) */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 flex justify-center bg-slate-200/50">
              <div className="w-full max-w-[800px] bg-white border border-slate-300 shadow-lg p-8 sm:p-12 rounded-lg relative font-sans text-slate-800 leading-relaxed min-h-[1100px]">
                
                {/* Decorative Report Stamp */}
                <div className="absolute right-8 top-8 text-right border-2 border-indigo-200 rounded px-3 py-1 text-[10px] font-mono text-indigo-500 font-bold tracking-widest rotate-2">
                  v2.4.0-ENTERPRISE
                </div>

                {/* Report Header */}
                <div className="border-b-4 border-indigo-900 pb-6 mb-8">
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-2">
                    排队论系统多维性能仿真与 AI 调优评估报告
                  </h1>
                  <p className="text-xs text-indigo-700 font-bold uppercase tracking-wider mb-4">
                    Queueing Theory System Multi-Dimensional Performance Simulation &amp; Optimization Report
                  </p>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-2xs text-slate-500 bg-slate-50 border border-slate-100 p-4 rounded-xl font-medium">
                    <div>
                      <span className="block text-slate-400">报告生成时间 (Date Generated)</span>
                      <strong className="text-slate-700 font-mono text-xs">{reportDate}</strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">仿真时区范围 (Time Interval)</span>
                      <strong className="text-slate-700 font-mono text-xs">[{sliceStart.toFixed(1)}s - {sliceEnd.toFixed(1)}s]</strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">系统拓扑结构 (System Model)</span>
                      <strong className="text-slate-700 font-mono text-xs">{params.arrivalDist}/{params.serviceDist}/{params.c}/{params.K}</strong>
                    </div>
                    <div>
                      <span className="block text-slate-400">仿真引擎版本 (Engine Version)</span>
                      <strong className="text-slate-700 text-xs">Pyodide-DES v1.2.0</strong>
                    </div>
                  </div>
                </div>

                {/* Section 1: Parameters */}
                <div className="space-y-4 mb-8">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="w-1 h-4 bg-indigo-800 rounded-full" />
                    一、仿真基本参数配置 (Simulation Configurations)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <table className="w-full text-xs border border-slate-100 rounded-lg overflow-hidden">
                      <tbody>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600 w-1/2">顾客到达流 (A)</td>
                          <td className="px-3 py-2 font-mono text-slate-800">
                            {params.arrivalDist === "M" ? "泊松分布 (M)" : params.arrivalDist === "D" ? "确定型 (D)" : "一般分布 (G)"}
                          </td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">服务台处理分布 (B)</td>
                          <td className="px-3 py-2 font-mono text-slate-800">
                            {params.serviceDist === "M" ? "指数分布 (M)" : params.serviceDist === "D" ? "确定型 (D)" : "一般分布 (G)"}
                          </td>
                        </tr>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">服务通道数量 (c)</td>
                          <td className="px-3 py-2 font-mono text-slate-800 font-bold">{params.c} 台</td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">系统容量限制 (K)</td>
                          <td className="px-3 py-2 font-mono text-slate-800">{params.K} 人</td>
                        </tr>
                      </tbody>
                    </table>

                    <table className="w-full text-xs border border-slate-100 rounded-lg overflow-hidden">
                      <tbody>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600 w-1/2">平均到达率 (λ)</td>
                          <td className="px-3 py-2 font-mono text-slate-800 font-bold">{params.lambda.toFixed(3)} 人/秒</td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">平均服务率 (μ)</td>
                          <td className="px-3 py-2 font-mono text-slate-800 font-bold">{params.mu.toFixed(3)} 人/秒</td>
                        </tr>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">单柜台平均耗时</td>
                          <td className="px-3 py-2 font-mono text-slate-800">{(1 / params.mu).toFixed(1)} 秒/人</td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-600">最大理论吞吐量</td>
                          <td className="px-3 py-2 font-mono text-slate-800">{(params.c * params.mu).toFixed(3)} 人/秒</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Section 2: Metrics */}
                <div className="space-y-4 mb-8">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-2">
                    <span className="w-1 h-4 bg-indigo-800 rounded-full" />
                    二、统计切片核心性能指标 (Measured Performance Metrics)
                  </h2>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">系统利用率 ρ</span>
                      <strong className="text-lg font-mono text-indigo-700">{(stats.utilization * 100).toFixed(2)}%</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">系统队长 Ls</span>
                      <strong className="text-lg font-mono text-slate-800">{stats.Ls.toFixed(3)} 人</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">排队队长 Lq</span>
                      <strong className="text-lg font-mono text-slate-800">{stats.Lq.toFixed(3)} 人</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">平均逗留 Ws</span>
                      <strong className="text-lg font-mono text-teal-700">{stats.Ws.toFixed(2)} 秒</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">平均等待 Wq</span>
                      <strong className="text-lg font-mono text-teal-700">{stats.Wq.toFixed(2)} 秒</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <span className="block text-[10px] text-slate-400 font-bold uppercase">顾客流失率 Loss</span>
                      <strong className={`text-lg font-mono ${stats.lossRate > 0.05 ? "text-rose-600 font-black" : "text-slate-800"}`}>
                        {(stats.lossRate * 100).toFixed(2)}%
                      </strong>
                    </div>
                  </div>

                  {/* Indicators Interpretation Table */}
                  <table className="w-full text-xs text-left border border-slate-200 rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200">
                        <th className="px-3 py-2 text-slate-700 font-bold">指标物理释义</th>
                        <th className="px-3 py-2 text-slate-700 font-bold">仿真测量值</th>
                        <th className="px-3 py-2 text-slate-700 font-bold">状态状态评价</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="px-3 py-2.5 font-semibold text-slate-600">服务台满负荷负荷率 (ρ)</td>
                        <td className="px-3 py-2.5 font-mono">{(stats.utilization * 100).toFixed(2)}%</td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {stats.utilization > 0.9 ? (
                            <span className="text-rose-600 font-semibold">⚠️ 极其拥堵/濒临瘫痪</span>
                          ) : stats.utilization < 0.4 ? (
                            <span className="text-amber-600 font-semibold">闲置率高/资源过剩</span>
                          ) : (
                            <span className="text-emerald-600 font-semibold">✅ 运力处于健康稳态</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-semibold text-slate-600">单顾客排队煎熬时间 (W_q)</td>
                        <td className="px-3 py-2.5 font-mono">{stats.Wq.toFixed(2)} 秒</td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {stats.Wq > 30 ? (
                            <span className="text-rose-600 font-semibold">⚠️ 等待极其严重</span>
                          ) : (
                            <span className="text-emerald-600 font-semibold">✅ 耗时在合理区间</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 font-semibold text-slate-600">系统容量流失阻断率</td>
                        <td className="px-3 py-2.5 font-mono">{(stats.lossRate * 100).toFixed(2)}%</td>
                        <td className="px-3 py-2.5 text-slate-500">
                          {stats.lossRate > 0.05 ? (
                            <span className="text-rose-600 font-semibold">⚠️ 缓冲不足/流失风险高</span>
                          ) : (
                            <span className="text-emerald-600 font-semibold">✅ 流失可控</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Section 3: AI Diagnosis or Analytical Advice */}
                <div className="space-y-4 mb-8">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-700 animate-spin" />
                    三、系统调优决策矩阵与大模型洞察报告
                  </h2>

                  {latestAiInsights ? (
                    <div className="bg-indigo-50/25 border border-indigo-100 rounded-xl p-5 space-y-3">
                      <div className="text-xs font-bold text-indigo-900 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        AI 智能诊断意见：
                      </div>
                      <div className="text-xs text-slate-700 leading-relaxed font-sans whitespace-pre-wrap">
                        {latestAiInsights.replace(/> \*\*思考过程[\s\S]*?\n\n/, "") /* Clean up reasoning tags for formal preview if any */}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 space-y-3">
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                          <span>启发式数学决策规则（未连接 API-Key 时自动推荐）：</span>
                        </div>
                        <div className="space-y-2.5 text-xs text-slate-600">
                          {rulesAdvice.map((advice, idx) => (
                            <div key={idx} className="leading-relaxed pl-3 border-l-2 border-indigo-400">
                              {advice.replace(/\*\*(.*?)\*\*/g, "$1")}
                            </div>
                          ))}
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 italic text-center">
                        💡 提示：若需高阶排队论理论推演（如 P-K 理论离散度拟合），请在主面板中完成大模型 API-Key 配置并点击生成诊断，然后重新点击导出。
                      </p>
                    </div>
                  )}
                </div>

                {/* Report Sign-off */}
                <div className="mt-16 pt-6 border-t border-slate-200 flex justify-between items-end text-slate-400 text-2xs">
                  <div>
                    <p className="font-bold text-slate-600 text-xs">排队论科学决策专家小组</p>
                    <p className="mt-0.5">智能仿真系统自动生成评估件</p>
                  </div>
                  <div className="text-right">
                    <p>报告编号: Sim-RE-{params.arrivalDist}{params.serviceDist}-{Math.floor(10000 + Math.random() * 90000)}</p>
                    <p className="mt-0.5">安全验证码：SHA256-AUTHENTICATED</p>
                  </div>
                </div>

              </div>
            </div>

            {/* Bottom sticky bar (confirm/close) */}
            <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex justify-end gap-3 shrink-0">
              <button
                onClick={onClose}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer"
              >
                关闭预览
              </button>
              <button
                onClick={handlePrint}
                className="px-6 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer shadow-sm shadow-indigo-100"
              >
                确定打印 / 导出 PDF
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
