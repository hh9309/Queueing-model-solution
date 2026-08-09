import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API Route: Gemini Queueing theory insights
  app.post("/api/gemini/insights", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: "GEMINI_API_KEY is not configured in the application environment. Please configure it in Settings > Secrets."
        });
      }

      const { modelParams, stats, pythonConsoleOutput } = req.body;
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `你是一个排队论与离散事件仿真（DES）的资深专家及系统性能调优大师。
请针对以下排队系统（Kendall记号、常数参数及仿真运行统计数据）进行深度的“AI边缘极限诊断”与“系统容量优化设计”分析：

【系统基本建模与参数】
- Kendall 记号: ${modelParams.kendall}
- 到达率 λ (Lambda): ${modelParams.lambda} (人/时间单位)
- 服务率 μ (Mu): ${modelParams.mu} (人/时间单位)
- 服务台数量 c: ${modelParams.c}
- 系统容量限制 K: ${modelParams.K}
- 到达分布类型: ${modelParams.arrivalDist}
- 服务分布类型: ${modelParams.serviceDist}

【仿真运行统计数据 (数据切片/全量统计)】
- 系统利用率 ρ: ${(stats.utilization * 100).toFixed(2)}%
- 平均系统内顾客数 Ls: ${stats.Ls.toFixed(3)}
- 平均排队顾客数 Lq: ${stats.Lq.toFixed(3)}
- 平均系统停留时间 Ws: ${stats.Ws.toFixed(3)}
- 平均队列等待时间 Wq: ${stats.Wq.toFixed(3)}
- 顾客流失率 (由于容量限制而被拒绝): ${(stats.lossRate * 100).toFixed(2)}%

【Python 沙箱孪生验证日志（如有）】
${pythonConsoleOutput ? `\`\`\`\n${pythonConsoleOutput}\n\`\`\`` : "未提供或未运行"}

请给出以下维度的专业调优报告，使用 Markdown 格式，语言简洁、权威、优雅：
1. **系统边缘极限诊断**：
   - 评估当前系统利用率 ρ。如果 ρ >= 1 警告系统不稳定性与无穷排队风险；如果 ρ 过高，指出潜在的严重拥堵风险。
   - 特别针对非指数分布（例如 G/M/1, M/G/1 或是 D 确定型），请结合 P-K 公式（Pollaczek-Khinchine Formula）说明服务变异系数（Variance）的大小如何物理性地导致排队长 $L_q$ 飙升。
   - 分析容量限制 $K$ 对顾客流失率的影响。
2. **容量与性能优化设计（What-If 替代方案）**：
   - 提出具体且可量化的改进方案。例如：
     a) 增加服务台 c 还是提升单个服务台的服务率 μ 更有效率？（比较增加 c 与提高 μ 的边际效益，以及它们在合并队列 M/M/c 中的优势）。
     b) 若为多个独立单排队通道（c个M/M/1），建议合并为大排队单队列系统（1个M/M/c），并算一算可以减少多少比例的等待时间。
3. **调优方案量化预期**：
   - 估计改进后的系统利用率 ρ' 与等待时间预期削减比例。

请用专业的、工程级的中文回复。`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({ insights: response.text });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "An error occurred calling Gemini API." });
    }
  });

  // Vite middleware or production static serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
