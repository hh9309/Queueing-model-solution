import { KendallParams, Customer, Server, SimEvent, SimState, SliceStats } from "../types";

// Seedable random number generator for reproducible runs
class SeededRandom {
  private seed: number;

  constructor(seed: number = 42) {
    this.seed = seed;
  }

  // Returns a pseudo-random float between 0 and 1
  next(): number {
    const a = 1664525;
    const c = 1013904223;
    const m = Math.pow(2, 32);
    this.seed = (a * this.seed + c) % m;
    return this.seed / m;
  }
}

// Helper to generate random variable based on distribution type
function getSample(dist: "M" | "D" | "G", rate: number, rng: SeededRandom): number {
  const mean = 1 / rate;
  if (dist === "M") {
    // Exponential distribution: -mean * ln(U)
    const u = rng.next();
    return -mean * Math.log(Math.max(u, 0.00001));
  } else if (dist === "D") {
    // Deterministic
    return mean;
  } else {
    // General: Uniform between [0.2 * mean, 1.8 * mean] (High variance)
    const u = rng.next();
    return mean * (0.2 + 1.6 * u);
  }
}

export interface SimRunResult {
  events: SimEvent[];
  customers: Customer[];
  statesOverTime: { time: number; queueSize: number; systemSize: number; activeServerCount: number }[];
  serverBusyIntervals: { [serverId: number]: { start: number; end: number }[] };
  maxTime: number;
}

export function runSimulation(params: KendallParams, duration: number = 500, seed: number = 100): SimRunResult {
  const rng = new SeededRandom(seed);
  
  const servers: Server[] = Array.from({ length: params.c }, (_, i) => ({
    id: i + 1,
    status: "idle",
    currentCustomerId: null,
    serviceStartedAt: null,
    serviceDuration: null,
    accumulatedBusyTime: 0,
  }));

  const customers: Customer[] = [];
  const events: SimEvent[] = [];
  const statesOverTime: { time: number; queueSize: number; systemSize: number; activeServerCount: number }[] = [
    { time: 0, queueSize: 0, systemSize: 0, activeServerCount: 0 }
  ];

  // Map to track busy intervals of each server for slicing
  const serverBusyIntervals: { [serverId: number]: { start: number; end: number }[] } = {};
  for (let i = 1; i <= params.c; i++) {
    serverBusyIntervals[i] = [];
  }

  // Generate arrivals up to duration
  let currentTime = 0;
  let customerCount = 0;
  const fel: SimEvent[] = []; // Future Event List

  // Schedule first arrival
  const firstInterarrival = getSample(params.arrivalDist, params.lambda, rng);
  currentTime += firstInterarrival;
  
  if (currentTime < duration) {
    customerCount++;
    const firstCustId = `C${customerCount}`;
    fel.push({
      id: `evt-arr-${firstCustId}`,
      time: currentTime,
      type: "arrival",
      customerId: firstCustId,
    });
  }

  // Active state lists
  const queue: Customer[] = [];
  const activeServersMap = new Map<number, Server>(servers.map(s => [s.id, s]));

  // Setup server queues if using JSQ (Shortest Queue First) routing policy
  const routingPolicy = params.routingPolicy || "FIFO";
  const jsqQueues = new Map<number, Customer[]>();
  if (routingPolicy === "JSQ") {
    for (let i = 1; i <= params.c; i++) {
      jsqQueues.set(i, []);
    }
  }

  // Process FEL
  let safetyLoop = 0;
  const maxEvents = 10000;

  while (fel.length > 0 && safetyLoop < maxEvents) {
    safetyLoop++;
    // Sort FEL by time
    fel.sort((a, b) => a.time - b.time);
    const event = fel.shift()!;
    const t = event.time;
    if (t > duration) break;

    events.push(event);

    if (event.type === "arrival") {
      // 1. Process Arrival
      const newCust: Customer = {
        id: event.customerId,
        arrivalTime: t,
        serviceStartTime: null,
        serviceEndTime: null,
        departureTime: null,
        wasDropped: false,
        priority: rng.next() < 0.15 ? 1 : rng.next() < 0.4 ? 2 : 3, // Priority 1=High, 2=Normal, 3=Low
      };
      customers.push(newCust);

      // Check system capacity limit
      const currentQueueSize = routingPolicy === "JSQ"
        ? Array.from(jsqQueues.values()).reduce((sum, q) => sum + q.length, 0)
        : queue.length;
      const currentSystemSize = currentQueueSize + Array.from(activeServersMap.values()).filter(s => s.status === "busy").length;
      
      if (currentSystemSize >= params.K) {
        // Drop customer
        newCust.wasDropped = true;
        newCust.departureTime = t;
      } else {
        // Try to find an idle server
        const idleServer = Array.from(activeServersMap.values()).find(s => s.status === "idle");
        if (idleServer) {
          // Put directly into service
          idleServer.status = "busy";
          idleServer.currentCustomerId = newCust.id;
          idleServer.serviceStartedAt = t;
          
          const sDur = getSample(params.serviceDist, params.mu, rng);
          idleServer.serviceDuration = sDur;
          newCust.serviceStartTime = t;
          newCust.serviceEndTime = t + sDur;
          newCust.departureTime = t + sDur;
          newCust.assignedServerId = idleServer.id;

          // Add departure event to FEL
          fel.push({
            id: `evt-dep-${newCust.id}`,
            time: t + sDur,
            type: "departure",
            customerId: newCust.id,
            serverId: idleServer.id,
          });
        } else {
          // Put in queue
          if (routingPolicy === "JSQ") {
            // Find server with the shortest queue
            let shortestServerId = 1;
            let minQueueLen = Infinity;
            for (let i = 1; i <= params.c; i++) {
              const len = jsqQueues.get(i)!.length;
              if (len < minQueueLen) {
                minQueueLen = len;
                shortestServerId = i;
              }
            }
            const targetQueue = jsqQueues.get(shortestServerId)!;
            targetQueue.push(newCust);
            targetQueue.sort((a, b) => a.priority - b.priority);
            newCust.assignedServerId = shortestServerId;
          } else {
            queue.push(newCust);
            // Sort queue by priority (1=High, 2=Normal, 3=Low)
            queue.sort((a, b) => a.priority - b.priority);
          }
        }
      }

      // Schedule next arrival
      const interarrival = getSample(params.arrivalDist, params.lambda, rng);
      const nextArrivalTime = t + interarrival;
      if (nextArrivalTime < duration) {
        customerCount++;
        const nextCustId = `C${customerCount}`;
        fel.push({
          id: `evt-arr-${nextCustId}`,
          time: nextArrivalTime,
          type: "arrival",
          customerId: nextCustId,
        });
      }

    } else if (event.type === "departure") {
      // 2. Process Departure
      const serverId = event.serverId!;
      const server = activeServersMap.get(serverId)!;
      const departedCustId = event.customerId;

      // Log the server busy interval
      if (server.serviceStartedAt !== null) {
        serverBusyIntervals[serverId].push({
          start: server.serviceStartedAt,
          end: t,
        });
      }

      // Free the server
      server.status = "idle";
      server.currentCustomerId = null;
      server.serviceStartedAt = null;
      server.serviceDuration = null;

      // Pull next from queue if any
      const hasNext = routingPolicy === "JSQ"
        ? jsqQueues.get(serverId)!.length > 0
        : queue.length > 0;

      if (hasNext) {
        const nextCust = routingPolicy === "JSQ"
          ? jsqQueues.get(serverId)!.shift()!
          : queue.shift()!;
        server.status = "busy";
        server.currentCustomerId = nextCust.id;
        server.serviceStartedAt = t;
        
        const sDur = getSample(params.serviceDist, params.mu, rng);
        server.serviceDuration = sDur;
        nextCust.serviceStartTime = t;
        nextCust.serviceEndTime = t + sDur;
        nextCust.departureTime = t + sDur;

        // Schedule departure
        fel.push({
          id: `evt-dep-${nextCust.id}`,
          time: t + sDur,
          type: "departure",
          customerId: nextCust.id,
          serverId: server.id,
        });
      }
    }

    // Record state change
    const busyCount = Array.from(activeServersMap.values()).filter(s => s.status === "busy").length;
    const currentQueueSize = routingPolicy === "JSQ"
      ? Array.from(jsqQueues.values()).reduce((sum, q) => sum + q.length, 0)
      : queue.length;

    statesOverTime.push({
      time: t,
      queueSize: currentQueueSize,
      systemSize: currentQueueSize + busyCount,
      activeServerCount: busyCount,
    });
  }

  // Handle any servers still busy at the end of simulation
  for (const server of activeServersMap.values()) {
    if (server.status === "busy" && server.serviceStartedAt !== null) {
      serverBusyIntervals[server.id].push({
        start: server.serviceStartedAt,
        end: duration, // truncated at simulation duration
      });
    }
  }

  // Add final state at duration
  const finalBusy = Array.from(activeServersMap.values()).filter(s => s.status === "busy").length;
  const finalQueueSize = routingPolicy === "JSQ"
    ? Array.from(jsqQueues.values()).reduce((sum, q) => sum + q.length, 0)
    : queue.length;
  statesOverTime.push({
    time: duration,
    queueSize: finalQueueSize,
    systemSize: finalQueueSize + finalBusy,
    activeServerCount: finalBusy,
  });

  return {
    events,
    customers,
    statesOverTime,
    serverBusyIntervals,
    maxTime: duration,
  };
}

// Function to calculate exact statistics for a specific time slice [t1, t2]
export function calculateSliceStats(
  result: SimRunResult,
  params: KendallParams,
  t1: number,
  t2: number
): SliceStats {
  if (t2 <= t1) {
    return { utilization: 0, Ls: 0, Lq: 0, Ws: 0, Wq: 0, lossRate: 0 };
  }

  const duration = t2 - t1;

  // 1. Calculate average system size Ls and queue size Lq (time-weighted average)
  let totalLsWeighted = 0;
  let totalLqWeighted = 0;

  const states = result.statesOverTime;
  for (let i = 0; i < states.length - 1; i++) {
    const s1 = states[i];
    const s2 = states[i + 1];

    const startTime = Math.max(s1.time, t1);
    const endTime = Math.min(s2.time, t2);

    if (endTime > startTime) {
      const overlap = endTime - startTime;
      totalLsWeighted += s1.systemSize * overlap;
      totalLqWeighted += s1.queueSize * overlap;
    }
  }

  const Ls = totalLsWeighted / duration;
  const Lq = totalLqWeighted / duration;

  // 2. Calculate average server utilization ρ
  let totalServerBusyTime = 0;
  for (let serverId = 1; serverId <= params.c; serverId++) {
    const intervals = result.serverBusyIntervals[serverId] || [];
    for (const interval of intervals) {
      const startTime = Math.max(interval.start, t1);
      const endTime = Math.min(interval.end, t2);
      if (endTime > startTime) {
        totalServerBusyTime += (endTime - startTime);
      }
    }
  }
  const utilization = totalServerBusyTime / (params.c * duration);

  // 3. Calculate customer average metrics Ws, Wq and lossRate
  // We consider customers who ARRIVED in [t1, t2]
  const sliceCustomers = result.customers.filter(
    c => c.arrivalTime >= t1 && c.arrivalTime <= t2
  );

  let totalWs = 0;
  let totalWq = 0;
  let nonDroppedCount = 0;
  let droppedCount = 0;

  for (const c of sliceCustomers) {
    if (c.wasDropped) {
      droppedCount++;
    } else {
      nonDroppedCount++;
      // Time spent in system (departureTime can be null if beyond simulation duration, 
      // but in our generator we generated up to departures or capped at duration)
      const depTime = c.departureTime !== null ? c.departureTime : result.maxTime;
      const sysTime = Math.max(0, depTime - c.arrivalTime);
      totalWs += sysTime;

      // Time spent in queue
      const svcStart = c.serviceStartTime !== null ? c.serviceStartTime : result.maxTime;
      const qTime = Math.max(0, svcStart - c.arrivalTime);
      totalWq += qTime;
    }
  }

  const Ws = nonDroppedCount > 0 ? totalWs / nonDroppedCount : 0;
  const Wq = nonDroppedCount > 0 ? totalWq / nonDroppedCount : 0;
  const lossRate = sliceCustomers.length > 0 ? droppedCount / sliceCustomers.length : 0;

  return {
    utilization: Math.min(1, Math.max(0, utilization)),
    Ls,
    Lq,
    Ws,
    Wq,
    lossRate,
  };
}

// Function to generate SimPy Python equivalent script automatically
export function generatePythonScript(params: KendallParams): string {
  const { arrivalDist, serviceDist, c, K, lambda, mu } = params;
  const routingPolicy = params.routingPolicy || "FIFO";

  let arrivalFormulaPy = "";
  if (arrivalDist === "M") {
    arrivalFormulaPy = "random.expovariate(lambda_rate)";
  } else if (arrivalDist === "D") {
    arrivalFormulaPy = "1.0 / lambda_rate";
  } else {
    arrivalFormulaPy = "random.uniform(0.2 / lambda_rate, 1.8 / lambda_rate)";
  }

  let serviceFormulaPy = "";
  if (serviceDist === "M") {
    serviceFormulaPy = "random.expovariate(mu_rate)";
  } else if (serviceDist === "D") {
    serviceFormulaPy = "1.0 / mu_rate";
  } else {
    serviceFormulaPy = "random.uniform(0.1 / mu_rate, 1.9 / mu_rate)";
  }

  return `import simpy
import random
import numpy as np

# 系统建模参数
KENDALL_SIGN = "${arrivalDist}/${serviceDist}/${c}/${K}"
lambda_rate = ${lambda}  # 到达率
mu_rate = ${mu}      # 服务率
num_servers = ${c}     # 服务台数量
system_capacity = ${K} # 系统容量限制
routing_policy = "${routingPolicy}" # 路由排队策略

SIM_TIME = 500         # 仿真总时长
random.seed(42)        # 设置随机种子保证可重复

class QueueSystem:
    def __init__(self, env, num_servers, capacity):
        self.env = env
        self.routing_policy = routing_policy
        if self.routing_policy == "JSQ":
            # 独立排队策略：每个柜台有各自的一人服务台
            self.servers = [simpy.Resource(env, 1) for _ in range(num_servers)]
        else:
            # 中央单队列策略：所有柜台共享一个多服务台资源
            self.servers = simpy.Resource(env, num_servers)
        self.capacity = capacity
        self.current_in_system = 0
        
        # 统计指标收集
        self.arrivals = 0
        self.departures = 0
        self.dropped = 0
        
        self.wait_times = []
        self.system_times = []
        self.history_time = []
        self.history_size = []
        
        # 记录服务器忙碌时间
        self.server_busy_time = 0.0
        self.last_state_change = 0.0

    def record_state(self):
        self.history_time.append(self.env.now)
        self.history_size.append(self.current_in_system)

def customer(env, name, system):
    arrival_t = env.now
    system.arrivals += 1
    
    # 容量检查
    if system.current_in_system >= system.capacity:
        system.dropped += 1
        # print(f"[{arrival_t:.2f}] {name} 因系统容量满而被流失")
        return
        
    system.current_in_system += 1
    system.record_state()
    
    # 申请服务台
    if system.routing_policy == "JSQ":
        # JSQ (Join Shortest Queue): 选择当前在排人数 + 在服人数最少的柜台
        server_loads = [s.count + len(s.queue) for s in system.servers]
        chosen_server_idx = server_loads.index(min(server_loads))
        server_request = system.servers[chosen_server_idx].request()
    else:
        server_request = system.servers.request()

    with server_request as request:
        yield request
        
        start_service_t = env.now
        wait_t = start_service_t - arrival_t
        system.wait_times.append(wait_t)
        
        # 采样服务时间
        service_duration = ${serviceFormulaPy}
        yield env.timeout(service_duration)
        
        departure_t = env.now
        system_t = departure_t - arrival_t
        system.system_times.append(system_t)
        
        system.current_in_system -= 1
        system.departures += 1
        system.record_state()

def customer_generator(env, system):
    cust_id = 0
    while True:
        # 采样到达时间间隔
        interarrival = ${arrivalFormulaPy}
        yield env.timeout(interarrival)
        cust_id += 1
        env.process(customer(env, f"Cust_{cust_id}", system))

# 运行仿真
print(f"--- 开启 Python SimPy 孪生仿真: {KENDALL_SIGN} ---")
env = simpy.Environment()
system = QueueSystem(env, num_servers, system_capacity)
env.process(customer_generator(env, system))
env.run(until=SIM_TIME)

# 统计核心指标
avg_wait = np.mean(system.wait_times) if system.wait_times else 0
avg_sys_time = np.mean(system.system_times) if system.system_times else 0
loss_rate = system.dropped / system.arrivals if system.arrivals else 0

# 积分计算平均队长 Ls
total_time_weighted_size = 0.0
for i in range(len(system.history_time) - 1):
    dt = system.history_time[i+1] - system.history_time[i]
    total_time_weighted_size += system.history_size[i] * dt
Ls = total_time_weighted_size / SIM_TIME if SIM_TIME > 0 else 0

# 输出控制台报告
print(f"仿真结束时间: {env.now:.2f}")
print(f"总到达人数: {system.arrivals}")
print(f"流失人数: {system.dropped} (流失率: {loss_rate:.2%})")
print(f"平均等待时间 Wq: {avg_wait:.3f}")
print(f"平均系统停留时间 Ws: {avg_sys_time:.3f}")
print(f"时间加权平均系统内顾客数 Ls: {Ls:.3f}")
print("---------------------------------------")
`;
}
