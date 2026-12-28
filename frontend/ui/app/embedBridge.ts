import type { HistoryEra } from '@/api/types';

export type EmbedConfig = {
  isEmbedded: boolean;
  modeId: number | null;
  era: HistoryEra | undefined;
};

export type OtokGameResult = {
  score: number;
  correct: number;
  wrong: number;
  missed: number;
  totalQuestions: number;
  durationMs: number;
};

const VALID_ERAS = new Set<HistoryEra>(['ww1', 'ww2']);

export function parseEmbedConfig(search: string): EmbedConfig {
  const params = new URLSearchParams(search);
  const embedParam = params.get('embed')?.toLowerCase();
  const isEmbedded = embedParam === '1' || embedParam === 'true';

  const rawMode = params.get('mode');
  const parsedMode = rawMode !== null && /^\d+$/.test(rawMode.trim()) ? Number(rawMode.trim()) : null;
  const modeId = parsedMode !== null && Number.isInteger(parsedMode) && parsedMode > 0 ? parsedMode : null;

  const rawEra = params.get('era')?.toLowerCase() as HistoryEra | undefined;
  const era = rawEra && VALID_ERAS.has(rawEra) ? rawEra : undefined;

  return { isEmbedded, modeId, era };
}

export function postGameReady(): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage(JSON.stringify({ type: 'ready' }), '*');
}

export function postGameResult(payload: OtokGameResult): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage(JSON.stringify({ type: 'result', payload }), '*');
}
