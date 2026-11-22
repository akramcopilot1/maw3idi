export type QueueItem = {
  id: string;
  status: "arrived" | "in_consultation";
  arrived_at: string | null;
  started_at: string | null;
};

export type QueueInfo = {
  position: number;        // 1 = next after the current consultation
  patientsAhead: number;   // waiting patients before you
  inConsultation: boolean; // someone is with the doctor now
  estimatedMinutes: number;
};

export function computeQueueInfo(
  targetId: string,
  items: QueueItem[],
  avgMinutes: number,
  now: Date = new Date()
): QueueInfo | null {
  const waiting = items
    .filter((i) => i.status === "arrived")
    .sort(
      (a, b) =>
        new Date(a.arrived_at ?? 0).getTime() -
        new Date(b.arrived_at ?? 0).getTime()
    );

  const index = waiting.findIndex((i) => i.id === targetId);
  if (index === -1) return null;

  const current = items.find((i) => i.status === "in_consultation");

  // Time left for the current consultation (at least 2 min so we never show 0)
  let remainingCurrent = 0;
  if (current) {
    const elapsed = current.started_at
      ? (now.getTime() - new Date(current.started_at).getTime()) / 60000
      : 0;
    remainingCurrent = Math.max(avgMinutes - elapsed, 2);
  }

  return {
    position: index + 1,
    patientsAhead: index,
    inConsultation: Boolean(current),
    estimatedMinutes: Math.round(remainingCurrent + index * avgMinutes),
  };
}