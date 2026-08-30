export type AppGate =
  | "checking"
  | "locked"
  | "server-setup"
  | "missing-key"
  | "ready"
  | "unavailable";

type HealthBody = {
  authenticated?: boolean;
  accessConfigured?: boolean;
  fishConfigured?: boolean;
};

export function resolveHealthState(status: number, body: HealthBody): AppGate {
  if (status === 401 && body.accessConfigured) return "locked";
  if (status === 503 && !body.accessConfigured) return "server-setup";
  if (status === 200 && body.authenticated && body.fishConfigured) return "ready";
  if (status === 200 && body.authenticated && !body.fishConfigured) return "missing-key";
  return "unavailable";
}
