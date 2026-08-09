import React, { useState, useEffect, useRef } from "react";
import { KendallParams } from "../types";
import { generatePythonScript } from "../utils/simulator";
import { Terminal, Play, RefreshCw, Loader2, Image as ImageIcon, AlertCircle } from "lucide-react";

interface Props {
  params: KendallParams;
  onRunFinished?: (consoleOutput: string) => void;
}

export const PythonSandbox: React.FC<Props> = ({ params, onRunFinished }) => {
  const [code, setCode] = useState<string>("");
  const [consoleOutput, setConsoleOutput] = useState<string>("等待运行脚本...");
  const [plotImage, setPlotImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>("");
  const [pyodideInstance, setPyodideInstance] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync Python code when parameters change on the left
  useEffect(() => {
    setCode(generatePythonScript(params));
  }, [params]);

  // Load Pyodide from official CDN
  const initPyodide = async () => {
    if (pyodideInstance) return pyodideInstance;

    setIsLoading(true);
    setError(null);
    try {
      setLoadingStep("正在从 CDN 下载 Pyodide 运行时 WebAssembly (v0.26.1)...");
      
      // Load script if not already present
      if (!(window as any).loadPyodide) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/pyodide/v0.26.1/full/pyodide.js";
        script.async = true;
        document.body.appendChild(script);
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = () => reject(new Error("Pyodide CDN 加载失败，请检查网络联通性。"));
        });
      }

      setLoadingStep("正在初始化 WebAssembly 内存与 Python 解释器...");
      const pyInstance = await (window as any).loadPyodide({
        indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.1/full/",
      });

      setLoadingStep("正在装载 NumPy & Matplotlib 等核心数学与绘图包...");
      await pyInstance.loadPackage(["numpy", "matplotlib"]);

      setLoadingStep("正在下载并配置离散事件仿真微内核 SimPy...");
      await pyInstance.loadPackage("micropip");
      const micropip = pyInstance.pyimport("micropip");
      await micropip.install("simpy");

      setLoadingStep("Python 沙箱加载成功！");
      setPyodideInstance(pyInstance);
      setIsLoading(false);
      return pyInstance;
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to initialize Pyodide");
      setIsLoading(false);
      return null;
    }
  };

  const handleRun = async () => {
    setIsLoading(true);
    setConsoleOutput("正在运行 Python 脚本...\n");
    setPlotImage(null);
    setError(null);

    try {
      let pyInstance = pyodideInstance;
      if (!pyInstance) {
        pyInstance = await initPyodide();
      }

      if (!pyInstance) {
        throw new Error("Python 运行环境不可用");
      }

      setLoadingStep("正在执行仿真分析并收集控制台输出...");

      // Intercept python print outputs
      let outputBuffer = "";
      pyInstance.setStdout({
        write: (text: string) => {
          outputBuffer += text;
          setConsoleOutput((prev) => prev + text);
          return text.length;
        },
      });

      // Prepare execution wrapper to capture standard Matplotlib outputs and generate a base64 plot
      const executionWrapper = `
import sys
import io
import base64

# 重定向 stdout 以截获输出
sys.stdout = io.StringIO()

# 执行用户代码
user_code = """${code.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"""
exec(user_code)

output = sys.stdout.getvalue()

# 尝试生成时序图
import matplotlib.pyplot as plt
try:
    # 重新创建一个画板并绘制
    plt.figure(figsize=(7, 3.5))
    # 访问 exec 环境中生成的 system 变量
    if 'system' in locals():
        sys_obj = locals()['system']
        plt.step(sys_obj.history_time, sys_obj.history_size, where='post', color='#4f46e5', label='N(t)')
        plt.axhline(y=sys_obj.capacity, color='#ef4444', linestyle='--', label='K (Capacity)')
        plt.title('Python SimPy: System Size N(t) over Time', fontsize=10, fontweight='bold')
        plt.xlabel('Time (s)', fontsize=8)
        plt.ylabel('Customers in System', fontsize=8)
        plt.grid(True, linestyle=':', alpha=0.5)
        plt.legend(fontsize=8)
        
        # 保存为 base64
        buf = io.BytesIO()
        plt.savefig(buf, format='png', bbox_inches='tight', dpi=120)
        buf.seek(0)
        img_str = base64.b64encode(buf.read()).decode('utf-8')
        plt.close()
    else:
        img_str = ""
except Exception as e:
    print(f"Matplotlib 绘图失败: {str(e)}")
    img_str = ""

# 返回结果给 JS
(output, img_str)
`;

      const resultTuple = await pyInstance.runPythonAsync(executionWrapper);
      const pythonLogs = resultTuple.get(0);
      const pythonImageBase64 = resultTuple.get(1);

      setConsoleOutput(pythonLogs || "没有控制台输出。");
      
      if (pythonImageBase64) {
        setPlotImage(`data:image/png;base64,${pythonImageBase64}`);
      }

      if (onRunFinished) {
        onRunFinished(pythonLogs);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Execution error");
      setConsoleOutput((prev) => prev + `\n运行时发生异常:\n${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const resetCode = () => {
    setCode(generatePythonScript(params));
    setError(null);
  };

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Terminal className="w-4 h-4 text-slate-500" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-sans">
            Python 孪生仿真验证沙箱
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={resetCode}
            className="flex items-center gap-1 text-[10px] text-slate-500 hover:text-indigo-600 font-semibold px-2 py-1 rounded bg-slate-50 border border-slate-100 hover:border-indigo-100 transition-all"
          >
            <RefreshCw className="w-3 h-3" /> 重置代码
          </button>
        </div>
      </div>

      {/* Editor Description */}
      <p className="text-xs text-slate-500 leading-relaxed">
        系统会根据左侧 Kendall 参数实时更新一个基于 <span className="font-semibold font-mono">SimPy</span> 和 <span className="font-semibold font-mono">NumPy</span> 的离散事件仿真（DES）代码。你可以直接在下方修改脚本逻辑（如调整优先级、加入服务台故障率、随机分布等），并在浏览器沙箱内运行。
      </p>

      {/* Grid: Editor + Console/Plot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Code Editor */}
        <div className="flex flex-col gap-1.5 border border-slate-200 rounded overflow-hidden shadow-2xs">
          <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between text-xs text-slate-700 font-mono">
            <span>simpy_queue_model.py</span>
            <span className="text-emerald-600 font-bold flex items-center gap-1 text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Python 3.11 Runtime
            </span>
          </div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full h-80 p-3 font-mono text-[11px] text-slate-800 bg-slate-50 focus:bg-white border-none focus:outline-none resize-none leading-relaxed transition-colors duration-150"
            spellCheck="false"
          />
          <div className="bg-slate-50 border-t border-slate-100 p-2 flex justify-end">
            <button
              onClick={handleRun}
              disabled={isLoading}
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-semibold shadow-2xs active:scale-95 transition-all duration-150"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  加载中...
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-white" />
                  在沙箱中运行 Python 代码
                </>
              )}
            </button>
          </div>
        </div>

        {/* Console / Output Tabs */}
        <div className="flex flex-col gap-3.5">
          {/* Console logs */}
          <div className="flex-1 flex flex-col border border-slate-200 rounded overflow-hidden shadow-2xs">
            <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center gap-1.5 text-xs text-slate-600 font-mono">
              <Terminal className="w-3 h-3 text-slate-400" />
              <span>标准控制台输出 (Stdout)</span>
            </div>
            <pre className="flex-1 h-36 p-3 font-mono text-[11px] text-slate-700 bg-slate-50 overflow-y-auto whitespace-pre-wrap leading-relaxed shadow-inner border-none">
              {consoleOutput}
            </pre>
          </div>

          {/* Graphical plot */}
          <div className="flex-1 flex flex-col border border-slate-200 rounded overflow-hidden shadow-2xs min-h-[140px]">
            <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between text-xs text-slate-700 font-mono">
              <span className="flex items-center gap-1.5">
                <ImageIcon className="w-3 h-3 text-slate-500" />
                Matplotlib 孪生时序图
              </span>
              <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-1.5 py-0.5 rounded">
                1:1 动态绘制
              </span>
            </div>
            <div className="flex-1 bg-white flex items-center justify-center p-2 text-xs text-slate-400 italic min-h-[120px] relative">
              {plotImage ? (
                <img
                  src={plotImage}
                  alt="SimPy Matplotlib Plot"
                  className="max-h-full object-contain rounded border border-slate-100 shadow-2xs"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1">
                  <ImageIcon className="w-5 h-5 text-slate-300 animate-pulse" />
                  <span className="text-center text-[11px]">运行代码后，Python 自动生成的 Matplotlib 图表将在此渲染</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Loading overlay messages */}
      {isLoading && (
        <div className="bg-indigo-50/50 border border-indigo-100 rounded p-2 flex items-center gap-2 animate-pulse">
          <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
          <div className="text-xs text-indigo-900 font-medium">
            {loadingStep || "正在调用 WebAssembly 环境..."}
          </div>
        </div>
      )}

      {/* Error Indicator */}
      {error && (
        <div className="bg-rose-50 border border-rose-100 rounded p-2.5 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-900 leading-relaxed">
            <span className="font-bold">沙箱异常:</span> {error}。如若首次加载较慢，请确保网络通畅以使浏览器顺利加载 Pyodide JS Core 包。
          </div>
        </div>
      )}
    </div>
  );
};
