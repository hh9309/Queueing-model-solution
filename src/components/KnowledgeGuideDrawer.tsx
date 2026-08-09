import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  X, 
  BookOpen, 
  Layers, 
  Clock, 
  Calculator, 
  TrendingUp, 
  HelpCircle, 
  Activity, 
  Award,
  Book,
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
  Scissors,
  Terminal
} from "lucide-react";
import { PythonSandbox } from "./PythonSandbox";
import { KendallParams } from "../types";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialTab: "knowledge" | "python";
  params: KendallParams;
  onRunFinished?: (consoleOutput: string) => void;
}

export const KnowledgeGuideDrawer: React.FC<Props> = ({ 
  isOpen, 
  onClose, 
  initialTab,
  params,
  onRunFinished
}) => {
  const [activeTab, setActiveTab] = React.useState<"knowledge" | "python">(initialTab);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 no-print"
          />

          {/* Sliding Drawer Container */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 220 }}
            className={`fixed right-0 top-0 bottom-0 w-full ${
              activeTab === "python" ? "sm:w-[640px] md:w-[760px] lg:w-[920px]" : "sm:w-[480px]"
            } bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col no-print font-sans transition-all duration-300`}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center">
                  {activeTab === "knowledge" ? (
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                  ) : (
                    <Terminal className="w-4 h-4 text-slate-700" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                    {activeTab === "knowledge" ? "排队论经典知识导引" : "Python 孪生仿真验证沙箱"}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">仿真平台辅助决策专家系统</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all active:scale-95"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Premium Tab Selector */}
            <div className="px-4 pt-3 pb-1.5 border-b border-slate-100 bg-white grid grid-cols-2 gap-2">
              <button
                onClick={() => setActiveTab("knowledge")}
                className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] sm:text-xs font-bold transition-all border ${
                  activeTab === "knowledge"
                    ? "bg-indigo-600 border-indigo-700 text-white shadow-sm"
                    : "bg-slate-50 border-slate-200/60 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                知识导引
              </button>
              <button
                onClick={() => setActiveTab("python")}
                className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[10px] sm:text-xs font-bold transition-all border ${
                  activeTab === "python"
                    ? "bg-slate-800 border-slate-900 text-white shadow-sm"
                    : "bg-slate-50 border-slate-200/60 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Terminal className="w-3.5 h-3.5 shrink-0" />
                Python 孪生
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/30">
              
              {activeTab === "knowledge" ? (
                /* Tab 1: Queueing Theory Guide */
                <div className="space-y-5 animate-fade-in">
                  
                  {/* Part 1: Kendall's Notation */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-1.5">
                      <Award className="w-4 h-4 text-indigo-600" />
                      1. 肯德尔记号系统 (Kendall&apos;s Notation)
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      排队论之父大卫·肯德尔提出用简记符号描述排队模型。其标准格式为：
                    </p>
                    <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-2.5 text-center font-mono text-indigo-900 font-black text-sm">
                      A / B / c / K
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-sans">
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <strong className="text-indigo-950 block">A - 顾客到达时间分布</strong>
                        <span className="text-slate-500 mt-0.5 block">
                          - <strong>M (Markovian)</strong>: 泊松流 / 指数分布<br />
                          - <strong>D (Deterministic)</strong>: 确定型<br />
                          - <strong>G (General)</strong>: 一般任意分布
                        </span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <strong className="text-indigo-950 block">B - 服务台服务时间分布</strong>
                        <span className="text-slate-500 mt-0.5 block">
                          - <strong>M (Exponential)</strong>: 指数服务分布<br />
                          - <strong>D (Deterministic)</strong>: 均匀固定时间<br />
                          - <strong>G (General)</strong>: 一般服务时间分布
                        </span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <strong className="text-indigo-950 block">c - 并行服务台数量</strong>
                        <span className="text-slate-500 mt-0.5 block">
                          系统里同时在运作、互不干扰的柜台/服务器个数。
                        </span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded border border-slate-100">
                        <strong className="text-indigo-950 block">K - 系统最大容量限制</strong>
                        <span className="text-slate-500 mt-0.5 block">
                          等待区+服务区总人数。若队伍排满，新到达的顾客流失。
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Part 2: Little's Law */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-1.5">
                      <Calculator className="w-4 h-4 text-indigo-600" />
                      2. 利特尔法则 (Little&apos;s Law)
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      这是排队论中最具普适性的定理，不受分布类型限制。描述了数量、到达率与时间的稳态物理守恒关系：
                    </p>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono text-center space-y-1">
                      <div className="text-slate-900 font-bold text-xs">
                        系统队长 L_s = λ_eff * W_s
                      </div>
                      <div className="text-indigo-600 font-bold text-xs">
                        排队长 L_q = λ_eff * W_q
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 leading-normal space-y-1 pl-1">
                      <p>• <strong>L_s (队长) / L_q (排队长)</strong>: 系统内或队列中的加权平均人数。</p>
                      <p>• <strong>W_s (停留) / W_q (等待)</strong>: 顾客从进入到离开的总时间，或纯粹在队列中排队的时间。</p>
                      <p>• <strong>λ_eff (有效到达率)</strong>: 扣除流失顾客后，真实进入系统接受服务的到达速率。</p>
                    </div>
                  </div>

                  {/* Part 3: P-K Formula & Coefficient of Variation */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-600" />
                      3. 波动危害：Pollaczek-Khinchine 公式
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      在单服务台一般服务分布 <span className="font-semibold font-mono">M/G/1</span> 系统中，平均等待时间不仅取决于速度，还受<strong>变异系数 C_v (服务波动的离散度)</strong> 控制：
                    </p>
                    <div className="bg-indigo-50/50 border border-indigo-100 rounded-lg p-2.5 text-center font-mono text-indigo-900 font-bold text-xs">
                      W_q = [ λ * (1 + C_v^2) ] / [ 2μ * (μ - λ) ]
                    </div>
                    <div className="text-[11px] text-slate-500 leading-relaxed space-y-1 bg-slate-50 p-2.5 rounded border border-slate-100">
                      <p>
                        💡 <strong>波动引发等待</strong>：当服务是确定性的 (D, C_v=0) 时，等待时间最少；当服务是高度波动的 (G, C_v &gt; 1) 时，队列长度将呈 <strong>(1 + C_v²) 的平方级剧烈扩张</strong>。
                      </p>
                      <p>
                        也就是说，即便两个系统平均服务速度一模一样，服务节奏不均匀、无序波动大的系统，排队时间也是确定性系统的数倍！
                      </p>
                    </div>
                  </div>

                  {/* Part 4: M/M/c Pooling Effect */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wide border-b border-slate-100 pb-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      4. 服务台聚合效应 (Resource Pooling)
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      排队论中的一个重要结论 is：<strong>“合二为一优于分兵作战”</strong>。
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      将 3 个相互独立、各自排队的 $M/M/1$ 服务台合并为大排队 $M/M/3$（共享单个等待队列），在总负荷不变的情况下，能将平均等待时间大幅减少 <strong>60% - 80%</strong>。这因为聚合消除了单个柜台闲置但其他队列排长队的“死角效应”。
                    </p>
                  </div>

                </div>
              ) : (
                /* Tab 3: Python Twin Sandbox */
                <div className="space-y-4 animate-fade-in pb-12">
                  <PythonSandbox params={params} onRunFinished={onRunFinished} />
                </div>
              )}

            </div>

            {/* Bottom hint bar */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2 justify-center text-2xs text-slate-400">
              <Book className="w-3.5 h-3.5 text-slate-400" />
              <span>排队论智能仿真与优化平台 v2.4.0 · 科学精准决策</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
