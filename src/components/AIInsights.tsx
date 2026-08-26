import React, { useState } from "react";
import { KendallParams, SliceStats } from "../types";
import { 
  BrainCircuit, 
  Sparkles, 
  Printer, 
  Loader2, 
  AlertCircle, 
  HelpCircle, 
  ArrowRight, 
  Settings, 
  Send, 
  Key, 
  MessageSquare, 
  Eye, 
  EyeOff, 
  CheckCircle2,
  ChevronDown
} from "lucide-react";

interface Props {
  params: KendallParams;
  stats: SliceStats;
  pythonOutput: string;
}

// Simple, high-fidelity custom Markdown parser to avoid external dependencies
const SimpleMarkdown: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split("\n");
  let inList = false;

  return (
    <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed font-sans">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        // Headers
        if (trimmed.startsWith("### ")) {
          inList = false;
          return (
            <h4 key={idx} className="text-xs font-bold text-slate-800 mt-3 mb-1 flex items-center gap-1.5 border-b border-slate-100 pb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith("## ")) {
          inList = false;
          return (
            <h3 key={idx} className="text-xs font-bold text-indigo-900 mt-3.5 mb-1.5 border-b border-indigo-100 pb-1">
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith("# ")) {
          inList = false;
          return (
            <h2 key={idx} className="text-sm font-bold text-indigo-950 mt-4 mb-2">
              {trimmed.slice(2)}
            </h2>
          );
        }

        // Bullet points
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          inList = true;
          const content = trimmed.slice(2);
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1.5">
              <span className="text-indigo-500 select-none mt-1 text-[10px]">•</span>
              <span className="flex-1 text-xs text-slate-600 leading-relaxed">{parseInlineStyles(content)}</span>
            </div>
          );
        }

        // Ordered lists
        const numMatch = trimmed.match(/^(\d+)\.\s(.*)/);
        if (numMatch) {
          inList = true;
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1.5">
              <span className="text-indigo-600 font-mono font-bold text-[11px] mt-0.5">{numMatch[1]}.</span>
              <span className="flex-1 text-xs text-slate-600 leading-relaxed">{parseInlineStyles(numMatch[2])}</span>
            </div>
          );
        }

        // Blockquotes
        if (trimmed.startsWith("> ")) {
          inList = false;
          return (
            <blockquote key={idx} className="pl-3 border-l-2 border-indigo-300 bg-indigo-50/40 py-1 my-1.5 rounded-r text-xs italic text-indigo-900">
              {parseInlineStyles(trimmed.slice(2))}
            </blockquote>
          );
        }

        // Code block indicator (skip line)
        if (trimmed.startsWith("```")) {
          inList = false;
          return null;
        }

        // Empty lines
        if (!trimmed) {
          inList = false;
          return <div key={idx} className="h-1" />;
        }

        // Normal paragraph
        return (
          <p key={idx} className="text-xs text-slate-600 leading-relaxed my-0.5">
            {parseInlineStyles(trimmed)}
          </p>
        );
      })}
    </div>
  );
};

// Simple inline parser for **bold**, `code`, and equations
function parseInlineStyles(text: string): React.ReactNode[] {
  const parts = [];
  let currentText = text;
  let key = 0;

  // Pattern matchers
  while (currentText.length > 0) {
    // 1. Bold text **text**
    const boldMatch = currentText.match(/\*\*(.*?)\*\*/);
    // 2. Inline code `code`
    const codeMatch = currentText.match(/`(.*?)`/);

    const matches = [];
    if (boldMatch && boldMatch.index !== undefined) {
      matches.push({ type: "bold", index: boldMatch.index, length: boldMatch[0].length, content: boldMatch[1] });
    }
    if (codeMatch && codeMatch.index !== undefined) {
      matches.push({ type: "code", index: codeMatch.index, length: codeMatch[0].length, content: codeMatch[1] });
    }

    if (matches.length === 0) {
      parts.push(<span key={key++}>{currentText}</span>);
      break;
    }

    // Sort matches to find the earliest one
    matches.sort((a, b) => a.index - b.index);
    const earliest = matches[0];

    // Push preceding normal text
    if (earliest.index > 0) {
      parts.push(<span key={key++}>{currentText.slice(0, earliest.index)}</span>);
    }

    // Push matched styled element
    if (earliest.type === "bold") {
      parts.push(<strong key={key++} className="font-bold text-slate-900">{earliest.content}</strong>);
    } else if (earliest.type === "code") {
      parts.push(<code key={key++} className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-indigo-600">{earliest.content}</code>);
    }

    // Advance cursor
    currentText = currentText.slice(earliest.index + earliest.length);
  }

  return parts;
}

export const AIInsights: React.FC<Props> = ({ params, stats, pythonOutput }) => {
  const [insights, setInsights] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Settings states
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem("llm_api_key") || "");
  const [modelProvider, setModelProvider] = useState<"gemini" | "deepseek">(() => (localStorage.getItem("llm_model_provider") as "gemini" | "deepseek") || "gemini");
  const [customEndpoint, setCustomEndpoint] = useState<string>(() => localStorage.getItem("llm_custom_endpoint") || "");
  const [showApiKey, setShowApiKey] = useState<boolean>(false);

  // Temporary local states for the settings form input
  const [tempApiKey, setTempApiKey] = useState<string>(apiKey);
  const [tempProvider, setTempProvider] = useState<"gemini" | "deepseek">(modelProvider);
  const [tempEndpoint, setTempEndpoint] = useState<string>(customEndpoint);

  // Chat conversation states
  const [chatQuery, setChatQuery] = useState<string>("");
  const [chatAnswer, setChatAnswer] = useState<string>("");
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const saveSettings = () => {
    localStorage.setItem("llm_api_key", tempApiKey.trim());
    localStorage.setItem("llm_model_provider", tempProvider);
    localStorage.setItem("llm_custom_endpoint", tempEndpoint.trim());
    setApiKey(tempApiKey.trim());
    setModelProvider(tempProvider);
    setCustomEndpoint(tempEndpoint.trim());
    setShowSettings(false);
    setError(null);
    setChatError(null);
  };

  const handleOpenSettings = () => {
    setTempApiKey(apiKey);
    setTempProvider(modelProvider);
    setTempEndpoint(customEndpoint);
    setShowSettings(!showSettings);
  };

  const callLLM = async (promptText: string) => {
    if (!apiKey.trim()) {
      throw new Error("请先设置大模型 API-Key！点击右上角齿轮 ⚙️ 进行配置。");
    }

    if (modelProvider === "gemini") {
      // Using compliant modern Gemini alias/model 'gemini-2.5-flash' for optimal browser REST direct calling
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey.trim()}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.5 }
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Gemini API 调用失败 (HTTP ${response.status})`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Gemini API 未返回任何有效的文本内容。");
      return text;
    } else {
      // DeepSeek V4 Pro / chat compatible endpoint
      const defaultEndpoint = "https://api.deepseek.com/v1/chat/completions";
      let endpointUrl = customEndpoint.trim() || defaultEndpoint;
      
      // Ensure the endpoint has /chat/completions if only a base domain is given
      if (!endpointUrl.endsWith("/chat/completions") && !endpointUrl.endsWith("/completions")) {
        if (endpointUrl.endsWith("/")) {
          endpointUrl += "chat/completions";
        } else {
          endpointUrl += "/chat/completions";
        }
      }

      const modelName = "deepseek-v4-pro";

      const response = await fetch(endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey.trim()}`
        },
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: "user", content: promptText }]
        })
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`DeepSeek API 调用失败 (HTTP ${response.status}): ${errText}`);
      }

      const data = await response.json();
      const choice = data.choices?.[0]?.message;
      if (!choice) throw new Error("DeepSeek API 未返回任何消息。");

      let answerText = "";
      if (choice.reasoning_content) {
        answerText += `> **思考过程 (Reasoning Process):**\n> ${choice.reasoning_content.replace(/\n/g, "\n> ")}\n\n`;
      }
      answerText += choice.content || "";
      return answerText;
    }
  };

  const fetchAIInsights = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const prompt = `你是一个排队论与离散事件仿真（DES）专家。
目前系统配置与运行数据如下：
- Kendall 记号模型：${params.arrivalDist}/${params.serviceDist}/${params.c}/${params.K}
- 到达率 (λ)：${params.lambda} 人/秒 (${params.arrivalDist === "M" ? "泊松分布" : params.arrivalDist === "D" ? "确定型" : "一般分布"})
- 服务率 (μ)：${params.mu} 人/秒 (${params.serviceDist === "M" ? "指数分布" : params.serviceDist === "D" ? "确定型" : "一般分布"})
- 服务台数量 (c)：${params.c} 台
- 系统容量限制 (K)：${params.K} 人

当前切片统计指标：
- 系统利用率 (ρ)：${(stats.utilization * 100).toFixed(1)}%
- 系统队长 L_s：${stats.Ls.toFixed(3)} 人
- 排队长 L_q：${stats.Lq.toFixed(3)} 人
- 停留时间 W_s：${stats.Ws.toFixed(3)} 秒
- 等待时间 W_q：${stats.Wq.toFixed(3)} 秒
- 顾客流失率：${(stats.lossRate * 100).toFixed(1)}%

请根据上述指标，展开极限瓶颈诊断，并结合排队论经典模型（如 P-K 公式、多服务台互补效应等）给出容量调优建议。
请用精炼、专业的中文 Markdown 格式回答（使用 ### 小标题），不要输出无关系统元数据。`;

      const result = await callLLM(prompt);
      setInsights(result);
      localStorage.setItem("latest_ai_insights", result);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "获取 AI 诊断报告失败，请检查 API-Key 配置及网络连接。");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendChat = async (customText?: string) => {
    const queryToSend = customText || chatQuery;
    if (!queryToSend.trim()) return;

    setIsChatLoading(true);
    setChatError(null);
    try {
      const prompt = `你是一个排队论与离散事件仿真（DES）专家。
目前系统配置与运行数据如下：
- Kendall 记号模型：${params.arrivalDist}/${params.serviceDist}/${params.c}/${params.K}
- 到达率 (λ)：${params.lambda} 人/秒
- 服务率 (μ)：${params.mu} 人/秒
- 服务台数量 (c)：${params.c} 台
- 系统利用率 (ρ)：${(stats.utilization * 100).toFixed(1)}%
- 平均停留时间 W_s：${stats.Ws.toFixed(3)} 秒
- 顾客流失率：${(stats.lossRate * 100).toFixed(1)}%

顾客提问：${queryToSend}

请根据仿真系统运行的物理规律、排队论理论（如 Little 公式、M/M/c、M/G/1 模型）回答用户的问题。
请用专业的、浅显易懂的中文 Markdown 格式回答，直接切入核心。`;

      const result = await callLLM(prompt);
      setChatAnswer(result);
      if (!customText) {
        setChatQuery("");
      }
    } catch (err: any) {
      console.error(err);
      setChatError(err.message || "AI 问答调用失败，请检查 API-Key 配置及网络。");
    } finally {
      setIsChatLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const suggestions = [
    "如何有效降低当前系统的排队等待时间 (W_q)？",
    "变异系数在 M/G/1 模型中起到了什么物理作用？",
    "当前的系统流失率是否合理？如何通过扩容 K 减少流失？"
  ];

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-slate-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            AI 智能洞察与报告导出
          </h3>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            onClick={handleOpenSettings}
            title="大模型配置"
            className={`flex items-center justify-center p-1.5 rounded-lg border transition-all ${
              showSettings 
                ? "bg-indigo-50 border-indigo-200 text-indigo-600" 
                : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 active:scale-95"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 active:scale-95 px-2.5 py-1.5 rounded-lg border border-indigo-100 font-bold transition-all"
          >
            <Printer className="w-3.5 h-3.5" /> 导出报告
          </button>
        </div>
      </div>

      {/* Model Configuration Pane */}
      {showSettings && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3 shadow-sm animate-fade-in no-print">
          <div className="flex items-center gap-1.5 pb-1 border-b border-slate-200">
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">大模型调用参数配置</h4>
          </div>
          
          <div className="space-y-3">
            {/* Model select */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">选择大模型 (LLM)</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTempProvider("gemini")}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold text-center transition-all ${
                    tempProvider === "gemini"
                      ? "bg-indigo-600 border-indigo-700 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Gemini 2.5 Flash
                </button>
                <button
                  type="button"
                  onClick={() => setTempProvider("deepseek")}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold text-center transition-all ${
                    tempProvider === "deepseek"
                      ? "bg-indigo-600 border-indigo-700 text-white shadow-sm"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  DeepSeek-V4-Pro
                </button>
              </div>
            </div>

            {/* API Key */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 flex justify-between items-center">
                <span>API-Key (前端浏览器直连)</span>
                <span className="text-[10px] text-amber-600 font-normal normal-case">仅保存在本地 LocalStorage</span>
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? "text" : "password"}
                  value={tempApiKey}
                  onChange={(e) => setTempApiKey(e.target.value)}
                  placeholder={tempProvider === "gemini" ? "AIzaSy..." : "sk-..."}
                  className="w-full pl-8 pr-10 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white text-slate-800 focus:outline-none focus:border-indigo-500"
                />
                <Key className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Custom Endpoint */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 flex justify-between items-center">
                <span>自定义 API 代理端点 (可选)</span>
              </label>
              <input
                type="text"
                value={tempEndpoint}
                onChange={(e) => setTempEndpoint(e.target.value)}
                placeholder={tempProvider === "gemini" ? "默认官方直连端点" : "https://api.deepseek.com/v1/chat/completions"}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <span className="text-[10px] text-slate-400 leading-normal block mt-1">
                {tempProvider === "gemini" 
                  ? "💡 Gemini 默认使用官方接口，若遇网络不通，可留空或使用反向代理端点。" 
                  : "💡 DeepSeek 官方接口有严格的 CORS 限制。部署到 GitHub 时，推荐使用第三方中转并填入其对应端点。"}
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-1 border-t border-slate-200/50">
            <button
              type="button"
              onClick={saveSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-2xs active:scale-95 transition-all"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> 确认并保存配置
            </button>
          </div>
        </div>
      )}

      {/* No API Key warning banner */}
      {!apiKey && (
        <div className="bg-rose-50 border border-rose-200/80 rounded-lg p-3 flex items-start gap-2.5 no-print">
          <Key className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 animate-bounce" />
          <div className="flex-1 space-y-1 text-xs">
            <h4 className="font-bold text-rose-900 text-xs">⚠️ 未检测到 API-Key 凭证</h4>
            <p className="text-rose-700 leading-normal text-xs">
              为了在 GitHub Pages 部署后直接在浏览器中运行，本项目采用无服务器（Serverless）直连模式。请点击右上角齿轮 ⚙️ 按钮，手工配置您的 API-Key 之后再使用大模型智能诊断与对话框。
            </p>
          </div>
        </div>
      )}

      {/* Math PK Formula Banner for non-exponential models */}
      {params.serviceDist === "G" && (
        <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
          <div className="flex items-center gap-1.5 mb-1 text-xs font-bold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-spin" />
            排队论经典公式：P-K 公式 (Pollaczek-Khinchine Formula)
          </div>
          <div className="text-xs text-slate-600 leading-relaxed space-y-1">
            <p>
              针对单服务台一般服务分布 <span className="font-semibold font-mono">M/G/1</span> 系统，平均排队等待时间由下式决定：
            </p>
            <div className="bg-white border border-slate-100 p-2 rounded text-center my-1.5 font-mono text-indigo-700 font-bold overflow-x-auto text-xs">
              Wq = [ λ * (1 + C_v^2) ] / [ 2 * μ * (μ - λ) ]
            </div>
            <p>
              其中 <span className="font-semibold font-mono">C_v</span> 为服务时间变异系数。当服务分布从 <span className="font-semibold">D (确定型, C_v=0)</span> 变为 <span className="font-semibold">M (指数型, C_v=1)</span> 再到某些高波动的 <span className="font-semibold">G (一般分布)</span> 时，变异系数的增大将使等待时间 <span className="font-semibold">呈翻倍甚至几何级爆发增长</span>。
            </p>
          </div>
        </div>
      )}

      {/* AI Button & Loading */}
      <div className="space-y-3.5">
        {insights ? (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 relative max-h-[380px] overflow-y-auto shadow-inner">
            <SimpleMarkdown text={insights} />
            <div className="mt-3.5 pt-2.5 border-t border-slate-200/50 flex justify-between items-center no-print">
              <span className="text-[10px] text-slate-400">驱动模型：{modelProvider === "gemini" ? "Gemini 2.5 Flash" : "DeepSeek-V4-Pro"}</span>
              <button
                onClick={fetchAIInsights}
                disabled={isLoading || !apiKey}
                className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "重新诊断"}
              </button>
            </div>
          </div>
        ) : (
          <div className="border border-dashed border-slate-200 rounded-lg p-5 text-center bg-slate-50/50 flex flex-col items-center justify-center gap-2.5">
            <BrainCircuit className="w-7 h-7 text-indigo-400 animate-pulse" />
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-slate-800">未生成 AI 极限瓶颈诊断</h4>
              <p className="text-[11px] text-slate-500 max-w-sm">
                点击下方按钮，AI 会根据当前的 Kendall 建模、到达率、服务率、排队数据切片指标，进行 PK 公式理论偏差计算与 marginal-benefit 容量优化估算。
              </p>
            </div>
            <button
              onClick={fetchAIInsights}
              disabled={isLoading || !apiKey}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm active:scale-95 transition-all disabled:bg-indigo-400 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  正在开展极限瓶颈诊断...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  生成 AI 极限诊断与容量调优建议 (需要 API-Key)
                </>
              )}
            </button>
          </div>
        )}

        {/* Error Notification */}
        {error && (
          <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-900 leading-relaxed">
              <span className="font-bold">分析未激活:</span> {error}
            </div>
          </div>
        )}

        {/* Interactive LLM Q&A Dialogue box */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5 no-print">
          <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
            💬 孪生仿真专家在线问答 (Interactive AI Chat)
          </h4>

          {/* Preset Chips */}
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((sug, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setChatQuery(sug)}
                disabled={isChatLoading || !apiKey}
                className="text-[10px] text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/90 border border-indigo-100/60 px-2 py-0.5 rounded transition-colors text-left font-sans disabled:opacity-50"
              >
                {sug}
              </button>
            ))}
          </div>

          {/* Query input field */}
          <div className="flex gap-2">
            <textarea
              value={chatQuery}
              onChange={(e) => setChatQuery(e.target.value)}
              placeholder="请输入您的排队论相关疑问，或点击上方预设常用问题提问..."
              disabled={isChatLoading || !apiKey}
              className="flex-1 min-h-[48px] max-h-[120px] p-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-none focus:border-indigo-500 placeholder:text-slate-400 resize-y leading-relaxed disabled:bg-slate-150"
            />
            <button
              onClick={() => handleSendChat()}
              disabled={isChatLoading || !chatQuery.trim() || !apiKey}
              className="flex flex-col items-center justify-center px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-2xs active:scale-95 disabled:bg-indigo-400"
            >
              {isChatLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span className="text-[9px] font-bold mt-0.5">提问</span>
            </button>
          </div>

          {/* Answer display box */}
          {(chatAnswer || chatError) && (
            <div className="bg-white border border-slate-200 rounded-lg p-3 relative space-y-2 max-h-[300px] overflow-y-auto shadow-2xs animate-fade-in">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <span className="text-[10px] text-indigo-600 font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  大模型专家回复 ({modelProvider === "gemini" ? "Gemini 2.5 Flash" : "DeepSeek-V4-Pro"})
                </span>
                <button
                  onClick={() => setChatAnswer("")}
                  className="text-[9px] text-slate-400 hover:text-slate-600"
                >
                  清除记录
                </button>
              </div>
              {chatError ? (
                <div className="text-xs text-rose-600 flex items-center gap-1.5 py-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {chatError}
                </div>
              ) : (
                <div className="pt-0.5">
                  <SimpleMarkdown text={chatAnswer} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Capacity alternative design */}
        <div className="bg-indigo-50/30 border border-indigo-100/50 rounded-lg p-3.5 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            Capacity &quot;What-If&quot; 系统容量决策矩阵
          </h4>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-white p-2.5 rounded-lg border border-indigo-50 shadow-2xs">
              <span className="font-bold text-indigo-900 block mb-1 text-xs">
                方案 A: 提高服务速度 μ
              </span>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                保持柜台台数不变，通过技术升级将柜台速度提升一倍，根据 PK 模型其平均队列队长 $L_q$ 将大幅削减 75% 以上。
              </p>
            </div>
            <div className="bg-white p-2.5 rounded-lg border border-indigo-50 shadow-2xs">
              <span className="font-bold text-indigo-900 block mb-1 text-xs">
                方案 B: 合并多个单队列
              </span>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                若有三个单柜台单队列 $M/M/1$，合并为统一大排队 $M/M/3$，可利用服务台互补效应使顾客等待时间降低 60%-85%，减少柜台空闲死角。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
