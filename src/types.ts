export type DistributionType = "M" | "D" | "G";

export interface KendallParams {
  arrivalDist: DistributionType; // A
  serviceDist: DistributionType; // B
  c: number;                    // number of servers
  K: number;                    // system capacity limit
  lambda: number;               // arrival rate (customers / time unit)
  mu: number;                   // service rate (customers / time unit)
  routingPolicy?: "FIFO" | "JSQ"; // "FIFO" = Centralized Queue, "JSQ" = Shortest Queue First
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  params: KendallParams;
}

export type ServerStatus = "idle" | "busy" | "blocked";

export interface Server {
  id: number;
  status: ServerStatus;
  currentCustomerId: string | null;
  serviceStartedAt: number | null;
  serviceDuration: number | null;
  accumulatedBusyTime: number; // For utilization stats
}

export interface Customer {
  id: string;
  arrivalTime: number;
  serviceStartTime: number | null;
  serviceEndTime: number | null;
  departureTime: number | null;
  wasDropped: boolean;
  priority: number; // 1 = High, 2 = Normal, 3 = Low
  assignedServerId?: number; // Server assigned to (for JSQ policy)
}

export interface SimEvent {
  id: string;
  time: number;
  type: "arrival" | "departure";
  customerId: string;
  serverId?: number;
}

export interface SimState {
  time: number;
  queue: Customer[]; // Waiting queue
  servers: Server[];
  customers: Customer[]; // All customers processed or active
  futureEvents: SimEvent[];
}

export interface SliceStats {
  utilization: number; // average server utilization in slice
  Ls: number;          // average system size N(t) in slice
  Lq: number;          // average queue size Nq(t) in slice
  Ws: number;          // average time spent in system (wait + service)
  Wq: number;          // average time spent in queue
  lossRate: number;    // ratio of customers dropped due to capacity
}
