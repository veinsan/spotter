// Mirrors the result schema in docs/ARCHITECTURE.md and spotter/pipeline.py build_result.
export type Box = [number, number, number, number];
export type SecondResult = {
  t: number;
  box: Box;
  p: number;
  flag: boolean;
  calm: boolean;
  behavior: string | null;
  source: "teacher" | "yowo";
};
export type Track = { id: number; seconds: SecondResult[]; max_p: number; flagged_seconds: number; calm_flagged_seconds: number };
export type Result = {
  backend: "option1" | "yowo" | "hybrid";
  threshold: number;
  hysteresis: { on_s: number; off_s: number };
  video: { width: number; height: number; fps: number; seconds: number };
  tracks: Track[];
  timing: { compute_s: number; compute_ms_per_video_second: number };
};
export type Job = {
  status: "queued" | "running" | "done" | "failed";
  backend: string;
  progress: { done: number; total: number };
  result: Result | null;
  error: string | null;
};
export type Health = { status: string; available: Record<string, boolean>; loaded: string[]; queued: number };

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
/** Live upload is offered only when the build names an API; otherwise the site plays the analyzed samples. */
export const API_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_API_URL);

async function call<T>(path: string, init: RequestInit = {}, code?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (code) headers.set("X-Access-Code", code);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const health = () => call<Health>("/v1/health");

export function createJob(file: File, backend: string, code: string) {
  const form = new FormData();
  form.append("file", file);
  form.append("backend", backend);
  return call<{ job_id: string }>("/v1/jobs", { method: "POST", body: form }, code);
}

export const getJob = (id: string, code: string) => call<Job>(`/v1/jobs/${id}`, {}, code);

/** The per-second entry of a track at second t, if the track was scored then. */
export function at(track: Track, t: number): SecondResult | undefined {
  return track.seconds.find((s) => s.t === t);
}

export const BEHAVIOR_ID: Record<string, string> = {
  Checking_Smartwatch: "Mengecek jam tangan",
  Looking_Around: "Melihat sekitar",
  Thinking: "Berpikir",
  Writing_Answers: "Menulis jawaban",
  Looking_Under_the_Desk: "Melihat ke bawah meja",
  Reading_Hidden_Notes: "Membaca contekan",
  Repeated_Peeking: "Mengintip berulang",
  Using_Smartwatch: "Memakai jam pintar",
  Neutral: "Netral",
};

export const fmt = (p: number) => p.toFixed(2);
