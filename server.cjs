var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json());
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });
  app.post("/api/gemini/insights", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: "GEMINI_API_KEY is not configured in the application environment. Please configure it in Settings > Secrets."
        });
      }
      const { modelParams, stats, pythonConsoleOutput } = req.body;
      const ai = new import_genai.GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const prompt = `\u4F60\u662F\u4E00\u4E2A\u6392\u961F\u8BBA\u4E0E\u79BB\u6563\u4E8B\u4EF6\u4EFF\u771F\uFF08DES\uFF09\u7684\u8D44\u6DF1\u4E13\u5BB6\u53CA\u7CFB\u7EDF\u6027\u80FD\u8C03\u4F18\u5927\u5E08\u3002
\u8BF7\u9488\u5BF9\u4EE5\u4E0B\u6392\u961F\u7CFB\u7EDF\uFF08Kendall\u8BB0\u53F7\u3001\u5E38\u6570\u53C2\u6570\u53CA\u4EFF\u771F\u8FD0\u884C\u7EDF\u8BA1\u6570\u636E\uFF09\u8FDB\u884C\u6DF1\u5EA6\u7684\u201CAI\u8FB9\u7F18\u6781\u9650\u8BCA\u65AD\u201D\u4E0E\u201C\u7CFB\u7EDF\u5BB9\u91CF\u4F18\u5316\u8BBE\u8BA1\u201D\u5206\u6790\uFF1A

\u3010\u7CFB\u7EDF\u57FA\u672C\u5EFA\u6A21\u4E0E\u53C2\u6570\u3011
- Kendall \u8BB0\u53F7: ${modelParams.kendall}
- \u5230\u8FBE\u7387 \u03BB (Lambda): ${modelParams.lambda} (\u4EBA/\u65F6\u95F4\u5355\u4F4D)
- \u670D\u52A1\u7387 \u03BC (Mu): ${modelParams.mu} (\u4EBA/\u65F6\u95F4\u5355\u4F4D)
- \u670D\u52A1\u53F0\u6570\u91CF c: ${modelParams.c}
- \u7CFB\u7EDF\u5BB9\u91CF\u9650\u5236 K: ${modelParams.K}
- \u5230\u8FBE\u5206\u5E03\u7C7B\u578B: ${modelParams.arrivalDist}
- \u670D\u52A1\u5206\u5E03\u7C7B\u578B: ${modelParams.serviceDist}

\u3010\u4EFF\u771F\u8FD0\u884C\u7EDF\u8BA1\u6570\u636E (\u6570\u636E\u5207\u7247/\u5168\u91CF\u7EDF\u8BA1)\u3011
- \u7CFB\u7EDF\u5229\u7528\u7387 \u03C1: ${(stats.utilization * 100).toFixed(2)}%
- \u5E73\u5747\u7CFB\u7EDF\u5185\u987E\u5BA2\u6570 Ls: ${stats.Ls.toFixed(3)}
- \u5E73\u5747\u6392\u961F\u987E\u5BA2\u6570 Lq: ${stats.Lq.toFixed(3)}
- \u5E73\u5747\u7CFB\u7EDF\u505C\u7559\u65F6\u95F4 Ws: ${stats.Ws.toFixed(3)}
- \u5E73\u5747\u961F\u5217\u7B49\u5F85\u65F6\u95F4 Wq: ${stats.Wq.toFixed(3)}
- \u987E\u5BA2\u6D41\u5931\u7387 (\u7531\u4E8E\u5BB9\u91CF\u9650\u5236\u800C\u88AB\u62D2\u7EDD): ${(stats.lossRate * 100).toFixed(2)}%

\u3010Python \u6C99\u7BB1\u5B6A\u751F\u9A8C\u8BC1\u65E5\u5FD7\uFF08\u5982\u6709\uFF09\u3011
${pythonConsoleOutput ? `\`\`\`
${pythonConsoleOutput}
\`\`\`` : "\u672A\u63D0\u4F9B\u6216\u672A\u8FD0\u884C"}

\u8BF7\u7ED9\u51FA\u4EE5\u4E0B\u7EF4\u5EA6\u7684\u4E13\u4E1A\u8C03\u4F18\u62A5\u544A\uFF0C\u4F7F\u7528 Markdown \u683C\u5F0F\uFF0C\u8BED\u8A00\u7B80\u6D01\u3001\u6743\u5A01\u3001\u4F18\u96C5\uFF1A
1. **\u7CFB\u7EDF\u8FB9\u7F18\u6781\u9650\u8BCA\u65AD**\uFF1A
   - \u8BC4\u4F30\u5F53\u524D\u7CFB\u7EDF\u5229\u7528\u7387 \u03C1\u3002\u5982\u679C \u03C1 >= 1 \u8B66\u544A\u7CFB\u7EDF\u4E0D\u7A33\u5B9A\u6027\u4E0E\u65E0\u7A77\u6392\u961F\u98CE\u9669\uFF1B\u5982\u679C \u03C1 \u8FC7\u9AD8\uFF0C\u6307\u51FA\u6F5C\u5728\u7684\u4E25\u91CD\u62E5\u5835\u98CE\u9669\u3002
   - \u7279\u522B\u9488\u5BF9\u975E\u6307\u6570\u5206\u5E03\uFF08\u4F8B\u5982 G/M/1, M/G/1 \u6216\u662F D \u786E\u5B9A\u578B\uFF09\uFF0C\u8BF7\u7ED3\u5408 P-K \u516C\u5F0F\uFF08Pollaczek-Khinchine Formula\uFF09\u8BF4\u660E\u670D\u52A1\u53D8\u5F02\u7CFB\u6570\uFF08Variance\uFF09\u7684\u5927\u5C0F\u5982\u4F55\u7269\u7406\u6027\u5730\u5BFC\u81F4\u6392\u961F\u957F $L_q$ \u98D9\u5347\u3002
   - \u5206\u6790\u5BB9\u91CF\u9650\u5236 $K$ \u5BF9\u987E\u5BA2\u6D41\u5931\u7387\u7684\u5F71\u54CD\u3002
2. **\u5BB9\u91CF\u4E0E\u6027\u80FD\u4F18\u5316\u8BBE\u8BA1\uFF08What-If \u66FF\u4EE3\u65B9\u6848\uFF09**\uFF1A
   - \u63D0\u51FA\u5177\u4F53\u4E14\u53EF\u91CF\u5316\u7684\u6539\u8FDB\u65B9\u6848\u3002\u4F8B\u5982\uFF1A
     a) \u589E\u52A0\u670D\u52A1\u53F0 c \u8FD8\u662F\u63D0\u5347\u5355\u4E2A\u670D\u52A1\u53F0\u7684\u670D\u52A1\u7387 \u03BC \u66F4\u6709\u6548\u7387\uFF1F\uFF08\u6BD4\u8F83\u589E\u52A0 c \u4E0E\u63D0\u9AD8 \u03BC \u7684\u8FB9\u9645\u6548\u76CA\uFF0C\u4EE5\u53CA\u5B83\u4EEC\u5728\u5408\u5E76\u961F\u5217 M/M/c \u4E2D\u7684\u4F18\u52BF\uFF09\u3002
     b) \u82E5\u4E3A\u591A\u4E2A\u72EC\u7ACB\u5355\u6392\u961F\u901A\u9053\uFF08c\u4E2AM/M/1\uFF09\uFF0C\u5EFA\u8BAE\u5408\u5E76\u4E3A\u5927\u6392\u961F\u5355\u961F\u5217\u7CFB\u7EDF\uFF081\u4E2AM/M/c\uFF09\uFF0C\u5E76\u7B97\u4E00\u7B97\u53EF\u4EE5\u51CF\u5C11\u591A\u5C11\u6BD4\u4F8B\u7684\u7B49\u5F85\u65F6\u95F4\u3002
3. **\u8C03\u4F18\u65B9\u6848\u91CF\u5316\u9884\u671F**\uFF1A
   - \u4F30\u8BA1\u6539\u8FDB\u540E\u7684\u7CFB\u7EDF\u5229\u7528\u7387 \u03C1' \u4E0E\u7B49\u5F85\u65F6\u95F4\u9884\u671F\u524A\u51CF\u6BD4\u4F8B\u3002

\u8BF7\u7528\u4E13\u4E1A\u7684\u3001\u5DE5\u7A0B\u7EA7\u7684\u4E2D\u6587\u56DE\u590D\u3002`;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      res.json({ insights: response.text });
    } catch (error) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "An error occurred calling Gemini API." });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
//# sourceMappingURL=server.cjs.map
