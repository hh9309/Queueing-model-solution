import React, { useMemo, useState, useEffect, useRef } from "react";
import { KendallParams, Customer, SimEvent, ServerStatus } from "../types";
import { SimRunResult } from "../utils/simulator";
import { 
  Clock, 
  Activity, 
  AlertTriangle, 
  User, 
  Layers, 
  Grid3X3, 
  Tv, 
  HelpCircle,
  TrendingUp 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Props {
  params: KendallParams;
  simResult: SimRunResult;
  currentTime: number;
}

export const DiscreteEventVisualizer: React.FC<Props> = ({
  params,
  simResult,
  currentTime,
}) => {
  const [viewMode, setViewMode] = useState<"isometric" | "pipeline">("isometric");
  
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // 1. Calculate active entities at the exact playback time 'currentTime'
  const activeState = useMemo(() => {
    const queue: Customer[] = [];
    const servers: {
      id: number;
      status: ServerStatus;
      customerId: string | null;
      customer: Customer | null;
      elapsed: number;
      duration: number;
      pct: number;
    }[] = Array.from({ length: params.c }, (_, i) => ({
      id: i + 1,
      status: "idle",
      customerId: null,
      customer: null,
      elapsed: 0,
      duration: 0,
      pct: 0,
    }));

    // Find all customers processed up to now
    for (const c of simResult.customers) {
      if (c.arrivalTime <= currentTime) {
        // Did the customer arrive and is waiting in queue?
        const isWaiting =
          !c.wasDropped &&
          (c.serviceStartTime === null || c.serviceStartTime > currentTime);

        if (isWaiting) {
          queue.push(c);
        }

        // Is the customer currently in service?
        const isBeingServed =
          !c.wasDropped &&
          c.serviceStartTime !== null &&
          c.serviceStartTime <= currentTime &&
          (c.departureTime === null || c.departureTime > currentTime);

        if (isBeingServed) {
          // Find which server was serving them at currentTime
          const matchedEvent = simResult.events.find(
            (e) => e.type === "departure" && e.customerId === c.id
          );
          const serverId = matchedEvent?.serverId || 1; // default fallback

          const sIndex = servers.findIndex((s) => s.id === serverId);
          if (sIndex !== -1) {
            const start = c.serviceStartTime!;
            const end = c.serviceEndTime!;
            const duration = end - start;
            const elapsed = currentTime - start;
            const pct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;

            servers[sIndex] = {
              id: serverId,
              status: "busy",
              customerId: c.id,
              customer: c,
              elapsed,
              duration,
              pct,
            };
          }
        }
      }
    }

    // Sort queue by priority
    queue.sort((a, b) => a.priority - b.priority);

    return { queue, servers };
  }, [simResult, currentTime, params.c]);

  // 2. Compute upcoming events (Future Event List) at 'currentTime'
  const upcomingEvents = useMemo(() => {
    return simResult.events
      .filter((e) => e.time > currentTime)
      .sort((a, b) => a.time - b.time)
      .slice(0, 4);
  }, [simResult.events, currentTime]);

  // 3. Compute system utilization
  const utilization = useMemo(() => {
    const lambda = params.lambda;
    const c = params.c;
    const mu = params.mu;
    return lambda / (c * mu);
  }, [params]);

  // 4. Drawing loop for 2.5D Isometric Canvas
  useEffect(() => {
    if (viewMode !== "isometric" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const handleResize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = 360 * window.devicePixelRatio;
      canvas.style.width = "100%";
      canvas.style.height = "360px";
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Helpers
    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;

    const isoProj = (x: number, y: number, z: number = 0) => {
      const cx = width / 2;
      const cy = height / 5 + 20;
      // standard isometric math coordinates
      const screenX = cx + (x - y) * 0.866;
      const screenY = cy + (x + y) * 0.5 - z;
      return { x: screenX, y: screenY };
    };

    // Draw the isometric world
    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Draw floor grid grid-lines (checkers)
      const gridSizeX = 220;
      const gridSizeY = 160;
      const step = 20;

      for (let x = 0; x < gridSizeX; x += step) {
        for (let y = 0; y < gridSizeY; y += step) {
          ctx.beginPath();
          const p1 = isoProj(x, y);
          const p2 = isoProj(x + step, y);
          const p3 = isoProj(x + step, y + step);
          const p4 = isoProj(x, y + step);

          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p4.x, p4.y);
          ctx.closePath();

          // Dark blueprints grid coloring
          ctx.fillStyle = ((x + y) / step) % 2 === 0 ? "#1e293b" : "#0f172a";
          ctx.fill();
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }

      // Draw thick border around floor
      ctx.beginPath();
      const b1 = isoProj(0, 0);
      const b2 = isoProj(gridSizeX, 0);
      const b3 = isoProj(gridSizeX, gridSizeY);
      const b4 = isoProj(0, gridSizeY);
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.lineTo(b3.x, b3.y);
      ctx.lineTo(b4.x, b4.y);
      ctx.closePath();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 2. Draw Velvet Queue Barriers (Ropes)
      const barrierCoords = [
        { x: 120, y: 15 },
        { x: 30, y: 15 },
        { x: 30, y: 135 },
        { x: 120, y: 135 }
      ];

      barrierCoords.forEach(pt => {
        const base = isoProj(pt.x, pt.y);
        const top = isoProj(pt.x, pt.y, 16);

        // draw gold post
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.strokeStyle = "#d97706"; // gold
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(base.x, base.y, 4, 2, 0, 0, 2 * Math.PI);
        ctx.fillStyle = "#92400e";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(top.x, top.y, 2.2, 0, 2 * Math.PI);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
      });

      // Red velvet lines connecting barriers
      ctx.beginPath();
      const r1 = isoProj(120, 15, 12);
      const r2 = isoProj(30, 15, 12);
      const r3 = isoProj(30, 135, 12);
      const r4 = isoProj(120, 135, 12);

      // curve sag calculation
      ctx.moveTo(r1.x, r1.y);
      ctx.quadraticCurveTo((r1.x + r2.x) / 2, (r1.y + r2.y) / 2 + 3, r2.x, r2.y);
      ctx.quadraticCurveTo((r2.x + r3.x) / 2, (r2.y + r3.y) / 2 + 3, r3.x, r3.y);
      ctx.quadraticCurveTo((r3.x + r4.x) / 2, (r3.y + r4.y) / 2 + 3, r4.x, r4.y);

      ctx.strokeStyle = "#ef4444"; // velvet red rope
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 3. Draw Gate indicators
      // Arrival Gate (Entrance)
      const entPoint = isoProj(10, 75);
      ctx.beginPath();
      ctx.ellipse(entPoint.x, entPoint.y, 10, 5, 0, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
      ctx.fill();
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 1;
      ctx.stroke();
      
      ctx.fillStyle = "#10b981";
      ctx.font = "bold 8px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("到达入口 (ENT)", entPoint.x, entPoint.y - 4);

      // Exit sign
      const extPoint = isoProj(210, 75);
      ctx.beginPath();
      ctx.ellipse(extPoint.x, extPoint.y, 10, 5, 0, 0, 2 * Math.PI);
      ctx.fillStyle = "rgba(100, 116, 139, 0.2)";
      ctx.fill();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 8px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("出口 (EXIT)", extPoint.x, extPoint.y - 4);

      // 4. Gather objects to sort by depth (y-sorting)
      interface IsoObject {
        type: "server" | "customer";
        x: number;
        y: number;
        depth: number;
        data: any;
      }

      const isoObjects: IsoObject[] = [];

      // Add servers
      activeState.servers.forEach((s) => {
        const deskX = 175;
        const deskY = 30 + (s.id - 1) * 35;
        isoObjects.push({
          type: "server",
          x: deskX,
          y: deskY,
          depth: deskX + deskY,
          data: s
        });

        // If server is busy, put customer in front of counter
        if (s.status === "busy" && s.customer) {
          const custX = deskX - 22; // stands in front
          const custY = deskY;
          isoObjects.push({
            type: "customer",
            x: custX,
            y: custY,
            depth: custX + custY + 2, // slightly higher depth to draw in front
            data: {
              ...s.customer,
              inService: true,
              serverId: s.id
            }
          });
        }
      });

      // Add queueing customers along custom path
      const queuePath = [
        { x: 110, y: 35 },
        { x: 90, y: 35 },
        { x: 70, y: 35 },
        { x: 50, y: 35 },
        { x: 50, y: 65 },
        { x: 50, y: 95 },
        { x: 50, y: 125 },
        { x: 70, y: 125 },
        { x: 90, y: 125 },
        { x: 110, y: 125 }
      ];

      activeState.queue.forEach((cust, qIdx) => {
        const pt = queuePath[Math.min(qIdx, queuePath.length - 1)];
        // offset if crowded
        const ptX = pt.x - (qIdx >= queuePath.length ? (qIdx - queuePath.length + 1) * 6 : 0);
        const ptY = pt.y;

        isoObjects.push({
          type: "customer",
          x: ptX,
          y: ptY,
          depth: ptX + ptY,
          data: {
            ...cust,
            inService: false,
            qIndex: qIdx
          }
        });
      });

      // Sort by depth
      isoObjects.sort((a, b) => a.depth - b.depth);

      // Draw all sorted elements
      isoObjects.forEach((obj) => {
        if (obj.type === "server") {
          const s = obj.data;
          const deskX = obj.x;
          const deskY = obj.y;
          const isBusy = s.status === "busy";

          const base = isoProj(deskX, deskY);

          // 1. Draw block counter base
          ctx.beginPath();
          const d1 = isoProj(deskX - 12, deskY - 12);
          const d2 = isoProj(deskX + 12, deskY - 12);
          const d3 = isoProj(deskX + 12, deskY + 12);
          const d4 = isoProj(deskX - 12, deskY + 12);
          ctx.moveTo(d1.x, d1.y);
          ctx.lineTo(d2.x, d2.y);
          ctx.lineTo(d3.x, d3.y);
          ctx.lineTo(d4.x, d4.y);
          ctx.closePath();
          ctx.fillStyle = isBusy ? "#334155" : "#1e293b";
          ctx.fill();
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1;
          ctx.stroke();

          // 3D block wall front sides
          ctx.beginPath();
          const f1 = isoProj(deskX - 12, deskY + 12);
          const f2 = isoProj(deskX + 12, deskY + 12);
          const f3 = isoProj(deskX + 12, deskY + 12, -10);
          const f4 = isoProj(deskX - 12, deskY + 12, -10);
          ctx.moveTo(f1.x, f1.y);
          ctx.lineTo(f2.x, f2.y);
          ctx.lineTo(f3.x, f3.y);
          ctx.lineTo(f4.x, f4.y);
          ctx.closePath();
          ctx.fillStyle = "#0f172a";
          ctx.fill();

          // Computer screen
          ctx.beginPath();
          const s1 = isoProj(deskX - 4, deskY - 4, 12);
          const s2 = isoProj(deskX + 4, deskY - 4, 12);
          const s3 = isoProj(deskX + 4, deskY + 4, 12);
          const s4 = isoProj(deskX - 4, deskY + 4, 12);
          ctx.moveTo(s1.x, s1.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.lineTo(s3.x, s3.y);
          ctx.lineTo(s4.x, s4.y);
          ctx.closePath();
          ctx.fillStyle = isBusy ? "#4f46e5" : "#10b981"; // neon computer light
          ctx.fill();
          ctx.strokeStyle = "#000000";
          ctx.stroke();

          // Status light sphere on desk
          const light = isoProj(deskX, deskY, 15);
          ctx.beginPath();
          ctx.arc(light.x, light.y, 2.5, 0, 2 * Math.PI);
          ctx.fillStyle = isBusy ? "#6366f1" : "#10b981";
          ctx.fill();

          if (isBusy) {
            ctx.beginPath();
            ctx.arc(light.x, light.y, 4 + Math.sin(Date.now() / 150) * 1.5, 0, 2 * Math.PI);
            ctx.strokeStyle = "rgba(99, 102, 241, 0.4)";
            ctx.stroke();
          }

          // Counter ID text
          ctx.fillStyle = "#94a3b8";
          ctx.font = "9px monospace";
          ctx.textAlign = "center";
          ctx.fillText(`柜台 ${s.id}`, base.x, base.y + 18);

        } else if (obj.type === "customer") {
          const cust = obj.data;
          const isBusy = cust.inService;
          const base = isoProj(obj.x, obj.y);

          // Draw ground footprint shadow
          ctx.beginPath();
          ctx.ellipse(base.x, base.y, 6, 3, 0, 0, 2 * Math.PI);
          ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
          ctx.fill();

          // Draw 3D pill cylinder
          const h = 14; // height of avatar
          const top = isoProj(obj.x, obj.y, h);

          // Priority color
          let color = "#64748b"; // normal
          if (cust.priority === 1) color = "#ef4444"; // high
          else if (cust.priority === 2) color = "#f59e0b"; // medium

          // Gradient cylinder
          ctx.beginPath();
          ctx.moveTo(base.x - 4.5, base.y);
          ctx.lineTo(top.x - 4.5, top.y);
          ctx.ellipse(top.x, top.y, 4.5, 2.2, 0, Math.PI, 0);
          ctx.lineTo(base.x + 4.5, base.y);
          ctx.ellipse(base.x, base.y, 4.5, 2.2, 0, 0, Math.PI);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();

          // Head sphere
          const head = isoProj(obj.x, obj.y, h + 6);
          ctx.beginPath();
          ctx.arc(head.x, head.y, 3.5, 0, 2 * Math.PI);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 0.5;
          ctx.stroke();

          // Floating tag above head
          ctx.fillStyle = isBusy ? "#a5b4fc" : "#cbd5e1";
          ctx.font = "bold 8px monospace";
          ctx.textAlign = "center";
          ctx.fillText(`#${cust.id}`, head.x, head.y - 6);

          // Busy process indicator line
          if (isBusy) {
            // Draw floating small bubble
            ctx.beginPath();
            ctx.ellipse(head.x, head.y - 12, 12, 5, 0, 0, 2 * Math.PI);
            ctx.fillStyle = "#1e1b4b";
            ctx.fill();
            ctx.strokeStyle = "#818cf8";
            ctx.lineWidth = 0.75;
            ctx.stroke();

            ctx.fillStyle = "#e0e7ff";
            ctx.font = "2xs font-sans";
            ctx.fillText("Serving", head.x, head.y - 10);
          }
        }
      });

      // Show real-time overlay counts
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(10, 10, 115, 45);
      ctx.strokeStyle = "#334155";
      ctx.strokeRect(10, 10, 115, 45);

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText("● 2.5D 仿真大厅", 18, 22);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "9px system-ui";
      ctx.fillText(`排队数量: ${activeState.queue.length} 人`, 18, 35);
      ctx.fillText(`空闲柜台: ${activeState.servers.filter(s => s.status === "idle").length} 台`, 18, 47);
    };

    // Keep it animating dynamically (pulses, lights, loops)
    const renderLoop = () => {
      draw();
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
    };
  }, [viewMode, activeState, currentTime, params]);

  return (
    <div className="flex flex-col gap-3.5 p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-black text-slate-800">
              离散事件仿真（DES）时空排队视图
            </h2>
            <p className="text-[10px] text-slate-400">实时反映排队拥堵状态、吞吐能力、损失及事件流</p>
          </div>
        </div>
        
        {/* View Mode Toggle Controls */}
        <div className="flex items-center gap-1.5 self-end sm:self-center">
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode("isometric")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                viewMode === "isometric"
                  ? "bg-white text-indigo-700 shadow-2xs border border-slate-200/50"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              2.5D 等角透视
            </button>
            <button
              onClick={() => setViewMode("pipeline")}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition-all cursor-pointer ${
                viewMode === "pipeline"
                  ? "bg-white text-indigo-700 shadow-2xs border border-slate-200/50"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              1D 流水线
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-100 px-2 py-1 rounded-md text-xs text-indigo-800 font-mono font-bold shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            时间: <span>{currentTime.toFixed(2)}s</span>
          </div>
        </div>
      </div>

      {/* 1. Future Event List (FEL) Viewer */}
      <div className="bg-slate-50 text-slate-700 p-3 rounded-lg border border-slate-200/80 shadow-inner">
        <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-200">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
            未来事件队列 (FEL - Future Event List)
          </span>
          <span className="text-[9px] text-slate-400 font-mono">
            事件驱动推进机制 (DES-driven)
          </span>
        </div>
        {upcomingEvents.length === 0 ? (
          <div className="text-[11px] text-slate-400 py-2 text-center italic">
            仿真终点已到达，无后续计划事件
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {upcomingEvents.map((evt, idx) => {
              const countdown = evt.time - currentTime;
              const isArrival = evt.type === "arrival";
              return (
                <div
                  key={evt.id}
                  className={`p-2 rounded border text-xs relative overflow-hidden transition-all duration-200 ${
                    idx === 0
                      ? isArrival
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-indigo-50 border-indigo-200 text-indigo-800"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  {/* Countdown completion indicator */}
                  <div
                    className="absolute bottom-0 left-0 h-0.5 bg-current opacity-20"
                    style={{ width: `${Math.max(0, Math.min(100, (1 - countdown / 5) * 100))}%` }}
                  />
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-[10px] uppercase tracking-wide">
                      {isArrival ? "到达 (Arr)" : "离去 (Dep)"}
                    </span>
                    <span className={`text-[9px] font-mono px-1 rounded font-normal ${
                      idx === 0
                        ? isArrival
                          ? "bg-emerald-100"
                          : "bg-indigo-100"
                        : "bg-slate-100 text-slate-500"
                    }`}>
                      #{evt.customerId}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline font-mono">
                    <span className="text-[9px] text-slate-400">t = {evt.time.toFixed(1)}s</span>
                    <span className="font-bold text-[11px]">
                      -{countdown.toFixed(1)}s
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Main Visual Canvas Container */}
      <div className="relative overflow-hidden min-h-[360px] rounded-xl border border-slate-200 bg-slate-950 flex flex-col justify-center">
        
        {viewMode === "isometric" ? (
          /* Isometric View Canvas */
          <div className="w-full h-full relative">
            <canvas ref={canvasRef} className="block w-full h-[360px]" />
            <div className="absolute bottom-3 right-3 text-[9px] text-slate-500 font-mono bg-slate-900/90 border border-slate-800 px-2 py-1 rounded shadow-md pointer-events-none">
              视角: 3D Isometric View
            </div>
          </div>
        ) : (
          /* Original Pipeline view enhanced with Framer Motion Shared Layouts */
          <div className="p-4 flex flex-col justify-center bg-slate-50 min-h-[360px]">
            {/* Connection pipes background */}
            <div className="absolute top-1/2 left-0 right-0 h-12 bg-slate-250/20 -translate-y-1/2 border-y border-slate-200/50 pointer-events-none" />

            <div className="relative flex justify-between items-center gap-3 z-10">
              {/* Incoming Pipe Area */}
              <div className="flex flex-col items-center justify-center w-20 h-20 bg-emerald-50 border border-emerald-200 rounded shadow-2xs">
                <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold animate-bounce mb-1">
                  λ
                </div>
                <span className="text-[11px] font-bold text-emerald-800">顾客到达流</span>
                <span className="text-[9px] text-emerald-500 font-mono">Rate: {params.lambda}/s</span>
              </div>

              {/* Connect arrow/pipe */}
              <div className="flex-1 max-w-[30px] flex items-center justify-center">
                <svg className="w-full h-5 text-slate-300 animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </div>

              {/* Queue Waiting Area */}
              <div className="flex-1 flex flex-col justify-between border border-dashed border-indigo-200 bg-indigo-50/20 rounded p-2.5 min-h-[140px] relative">
                <div className="absolute top-2 left-2 flex items-center gap-1">
                  <span className="text-[10px] font-bold text-indigo-900">排队等待区</span>
                  <span className="text-[9px] font-mono bg-indigo-100 text-indigo-800 px-1.5 py-0.25 rounded-full">
                    {activeState.queue.length} / {params.K}
                  </span>
                </div>

                {/* Warning indicator for overload */}
                {activeState.queue.length >= params.K - 2 && (
                  <div className="absolute top-2 right-2 text-rose-500 animate-pulse flex items-center gap-1 text-[9px] font-bold">
                    <AlertTriangle className="w-3 h-3" /> 拥堵!
                  </div>
                )}

                {/* Floating Particles in Queue with Framer Motion layoutId */}
                <div className="flex flex-wrap items-center justify-center gap-2 mt-6 py-2 max-h-[160px] overflow-y-auto">
                  <AnimatePresence>
                    {activeState.queue.length === 0 ? (
                      <div className="text-[10px] text-indigo-400 italic py-4">
                        队列空闲中...
                      </div>
                    ) : (
                      activeState.queue.map((cust) => {
                        const priorityColor =
                          cust.priority === 1
                            ? "text-rose-600 bg-rose-50 border-rose-200"
                            : cust.priority === 2
                            ? "text-amber-600 bg-amber-50 border-amber-200"
                            : "text-slate-500 bg-slate-50 border-slate-200";

                        const priorityLabel =
                          cust.priority === 1 ? "高优先级" : cust.priority === 2 ? "中优先级" : "普通";

                        return (
                          <motion.div
                            layoutId={`cust-${cust.id}`}
                            key={cust.id}
                            className={`flex flex-col items-center justify-center border rounded p-1 min-w-[32px] h-10 text-[9px] font-semibold shadow-2xs relative bg-white transition-all hover:scale-105 duration-150 ${priorityColor}`}
                            title={`顾客 ${cust.id} | 优先级: ${priorityLabel}${cust.assignedServerId ? ` | 已加入柜台 #${cust.assignedServerId} 队列` : ""}`}
                            transition={{ type: "spring", stiffness: 350, damping: 28 }}
                          >
                            {cust.assignedServerId && params.routingPolicy === "JSQ" && (
                              <span className="absolute -top-1.5 -right-1.5 px-1 py-0.25 bg-indigo-600 text-white rounded-full font-mono font-black text-[7px] border border-white leading-none scale-90">
                                q{cust.assignedServerId}
                              </span>
                            )}
                            <User className={`w-4 h-4 ${cust.priority === 1 ? "animate-pulse" : ""}`} />
                            <span className="text-[8px] font-mono leading-none mt-0.5 text-slate-500">#{cust.id}</span>
                          </motion.div>
                        );
                      })
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Connect arrow/pipe */}
              <div className="flex-1 max-w-[30px] flex items-center justify-center">
                <svg className="w-full h-5 text-slate-300 animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </div>

              {/* Servers parallel area */}
              <div className="flex flex-col gap-1.5 min-w-[150px]">
                {activeState.servers.map((server) => {
                  const isIdle = server.status === "idle";
                  const serverBorderColor = isIdle
                    ? "border-emerald-250 bg-emerald-50/40 text-slate-700"
                    : "border-blue-250 bg-blue-50/40 text-slate-700";

                  return (
                    <div
                      key={server.id}
                      className={`flex items-center justify-between p-1.5 rounded border shadow-2xs transition-all ${serverBorderColor}`}
                    >
                      <div className="flex items-center gap-1.5">
                        {/* Ring progress indicating remaining service */}
                        <div className="relative w-6 h-6 flex items-center justify-center">
                          <svg className="absolute w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path
                              className="text-slate-200"
                              strokeWidth="4"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                              className={isIdle ? "text-emerald-500" : "text-indigo-600"}
                              strokeWidth="4"
                              strokeDasharray={`${server.pct}, 100`}
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="none"
                              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                          </svg>
                          <span className="text-[9px] font-mono font-bold text-slate-700">
                            {server.id}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-slate-800">柜台 {server.id}</span>
                          <span
                            className={`text-[8px] uppercase px-1 rounded font-mono font-semibold max-w-max ${
                              isIdle
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200/50"
                                : "bg-blue-100 text-blue-800 border border-blue-250/50"
                            }`}
                          >
                            {isIdle ? "闲置" : "服务"}
                          </span>
                        </div>
                      </div>

                      {/* Customer details in server with Shared Layout fly-in animation */}
                      {!isIdle && (
                        <motion.div 
                          layoutId={`cust-${server.customerId}`}
                          className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-100 rounded px-1.5 py-1"
                          transition={{ type: "spring", stiffness: 350, damping: 28 }}
                        >
                          <User className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                          <div className="flex flex-col items-end text-right font-mono leading-none">
                            <span className="text-[9px] font-bold text-indigo-700">
                              #{server.customerId}
                            </span>
                            <span className="text-[8px] text-slate-400 mt-0.5">
                              {server.elapsed.toFixed(1)}s
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Connect arrow/pipe */}
              <div className="flex-1 max-w-[30px] flex items-center justify-center">
                <svg className="w-full h-5 text-slate-300 animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </div>

              {/* Departure Area */}
              <div className="flex flex-col items-center justify-center w-20 h-20 bg-slate-100 border border-slate-200 rounded shadow-2xs">
                <div className="w-7 h-7 rounded-full bg-slate-400 flex items-center justify-center text-white text-xs font-bold mb-1">
                  μ
                </div>
                <span className="text-[11px] font-bold text-slate-700">服务离去</span>
                <span className="text-[9px] text-slate-400 font-mono">Rate: {params.mu}/s</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. System Load Warning Panel */}
      {utilization >= 1.0 && (
        <div className="bg-rose-50 border border-rose-100 rounded-lg p-3 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 animate-bounce" />
          <div className="text-[11px] text-rose-900 leading-normal">
            <span className="font-bold">高负载预警!</span> 当前系统服务强度 ρ ={" "}
            {(utilization * 100).toFixed(1)}% &gt;= 100%。顾客到达率快于系统的总服务能力，系统处于不稳态，队列在物理上会无限延长（若非容量限制 K 截断，系统会彻底崩溃）。
          </div>
        </div>
      )}
    </div>
  );
};
