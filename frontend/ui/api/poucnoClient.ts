import {
  isInsideCountry,
  nearestCountryBoundaryDistance,
} from './countryShapes';
import type {
  CheckCountryGuess,
  CheckQuestionAnswer,
  CountryGuessFeedback,
  CountryGuessGame,
  CountryGuessResult,
  CountryGuessRound,
  HistoryAnswer,
  HistoryEra,
  HistoryFeedback,
  HistoryMapReveal,
  HistoryMapSliceId,
  HistoryMapView,
  HistoryOption,
  HistoryQuestion,
  HistorySource,
  LeaderboardEntry,
  LngLat,
  Question,
  QuestionAnswerFeedback,
  QuestionType,
} from './types';

const MAX_POINTS = 1000;
const COUNTRY_GUESS_ROUNDS = 10;
const COUNTRY_GUESS_POINTS_PER_HIT = 1000;
const COUNTRY_GUESS_MAX_TIME_PENALTY = 500;
const HISTORY_LOCATION_VIEW = { center: { lat: 48.8, lng: 12.5 }, zoom: 3.9 };
const QUESTIONS_PER_KIND = { location: 5, participants: 3, interpretation: 2 } as const;

type StoredMapQuestion = Question & {
  correctAnswer: LngLat;
  country?: string | null;
};

type RawPoucnoMapQuestion = {
  id: number;
  prompt: string;
  hint: string;
  fact: string;
  locationName?: string | null;
  lng: number;
  lat: number;
  country?: string | null;
};

type RawGuessCountry = {
  id: number;
  name: string;
  aliases?: string[] | null;
  mapCountries: string[];
};

type RawHistoryQuestionData =
  | {
      kind: 'location';
      coordinates: LngLat;
      fullRadiusKm: number;
      outerRadiusKm: number;
      reference: string;
      map: HistoryMapView;
    }
  | {
      kind: 'participants';
      options: HistoryOption[];
      correctOptionIds: string[];
      map: HistoryMapView;
    }
  | {
      kind: 'interpretation';
      options: HistoryOption[];
      correctOptionId: string;
      map: HistoryMapView;
      evidence: string;
      revealSlice?: HistoryMapSliceId;
      revealHighlightIds: string[];
    };

type RawHistoryQuestion = {
  id: number;
  era: HistoryEra;
  prompt: string;
  hint: string;
  period: string;
  answerLabel: string;
  explanation: string;
  significance: string;
  sources: HistorySource[];
  data: RawHistoryQuestionData;
};

type CustomMapQuestionInput = {
  question: string;
  hint?: string | null;
  latitude: number;
  longitude: number;
  locationName?: string | null;
  fact?: string | null;
  country?: string | null;
};

const mapQuestionStore = new Map<number, StoredMapQuestion>();
const historyQuestionStore = new Map<number, RawHistoryQuestion>();

type CountryGuessSession = {
  countries: RawGuessCountry[];
  rounds: {
    questionId: number;
    correctAnswer: string;
    submittedAnswer: string | null;
    isCorrect: boolean;
  }[];
  startedAt: number;
  pausedAt: number | null;
  accumulatedMs: number;
};

const countryGuessSessions = new Map<string, CountryGuessSession>();

export function getPoucnoApiBase(): string {
  if (typeof window !== 'undefined') {
    const apiParam = new URLSearchParams(window.location.search).get('api');
    if (apiParam && /^https?:\/\//i.test(apiParam)) {
      return apiParam.replace(/\/+$/, '');
    }
  }
  return (
    process.env.NEXT_PUBLIC_POUCNO_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:8080'
  ).replace(/\/+$/, '');
}

async function fetchPoucnoJson<T>(path: string): Promise<T> {
  const response = await fetch(`${getPoucnoApiBase()}${path}`);
  if (!response.ok) {
    throw new Error(`Napaka pri branju podatkov (${response.status})`);
  }
  return (await response.json()) as T;
}

const distanceInKilometers = (first: LngLat, second: LngLat) => {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = radians(second.lat - first.lat);
  const longitudeDifference = radians(second.lng - first.lng);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(first.lat)) *
      Math.cos(radians(second.lat)) *
      Math.sin(longitudeDifference / 2) ** 2;
  const clamped = Math.min(1, haversine);
  return 6371 * 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
};

const pointsForDistance = (distanceKm: number): number =>
  distanceKm <= 25
    ? MAX_POINTS
    : Math.round(MAX_POINTS * Math.exp(-(distanceKm - 25) / 600));

const correctnessForDistance = (
  distanceKm: number,
): 'yes' | 'partially' | 'no' =>
  distanceKm <= 50 ? 'yes' : distanceKm <= 250 ? 'partially' : 'no';

const shuffle = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const normalizeName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export function registerCustomMapQuestions(
  items: CustomMapQuestionInput[],
): Question[] {
  return items.map((item, index) => {
    const id = 900_000 + index;
    const stored: StoredMapQuestion = {
      id,
      prompt: item.question,
      hint: item.hint ?? '',
      fact: item.fact ?? '',
      locationName: item.locationName ?? undefined,
      correctAnswer: { lng: item.longitude, lat: item.latitude },
      country: item.country ?? null,
    };
    mapQuestionStore.set(id, stored);
    return {
      id: stored.id,
      prompt: stored.prompt,
      hint: stored.hint,
      fact: stored.fact,
      locationName: stored.locationName,
    };
  });
}

export async function getPoucnoQuestionsForType(
  type: QuestionType,
): Promise<Question[]> {
  const query = new URLSearchParams({ type });
  const raw = await fetchPoucnoJson<RawPoucnoMapQuestion[]>(
    `/nas-planetek/questions?${query}`,
  );
  return raw.map((q) => {
    const stored: StoredMapQuestion = {
      id: q.id,
      prompt: q.prompt,
      hint: q.hint ?? '',
      fact: q.fact ?? '',
      locationName: q.locationName ?? undefined,
      correctAnswer: { lng: q.lng, lat: q.lat },
      country: q.country ?? null,
    };
    mapQuestionStore.set(q.id, stored);
    return {
      id: stored.id,
      prompt: stored.prompt,
      hint: stored.hint,
      fact: stored.fact,
      locationName: stored.locationName,
    };
  });
}

export async function checkPoucnoQuestionAnswer({
  questionId,
  answer,
}: CheckQuestionAnswer): Promise<QuestionAnswerFeedback> {
  const question = mapQuestionStore.get(questionId);
  if (!question) {
    throw new RangeError(`Vprašanje ${questionId} ne obstaja.`);
  }

  if (question.country) {
    if (isInsideCountry(answer, question.country)) {
      return {
        correctAnswer: question.correctAnswer,
        distanceKm: 0,
        correctness: 'yes',
        points: MAX_POINTS,
      };
    }
    const distanceKm = nearestCountryBoundaryDistance(answer, question.country);
    return {
      correctAnswer: question.correctAnswer,
      distanceKm,
      correctness: correctnessForDistance(distanceKm),
      points: pointsForDistance(distanceKm),
    };
  }

  const distanceKm = distanceInKilometers(answer, question.correctAnswer);
  return {
    correctAnswer: question.correctAnswer,
    distanceKm,
    correctness: correctnessForDistance(distanceKm),
    points: pointsForDistance(distanceKm),
  };
}

export async function getPoucnoLeaderboard(
  _gameModeId: number,
): Promise<LeaderboardEntry[]> {
  return [];
}

export async function createPoucnoCountryGuessGame(): Promise<CountryGuessGame> {
  const all = await fetchPoucnoJson<RawGuessCountry[]>(
    '/nas-planetek/country-guess',
  );
  const selected = shuffle(all).slice(0, COUNTRY_GUESS_ROUNDS);
  const id = `cg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  countryGuessSessions.set(id, {
    countries: selected,
    rounds: [],
    startedAt: Date.now(),
    pausedAt: null,
    accumulatedMs: 0,
  });

  return {
    id,
    questions: selected.map((c) => ({
      id: c.id,
      prompt: 'Katera država je označena?',
      hint: '',
      fact: '',
      mapCountries: c.mapCountries,
    })),
  };
}

export async function checkPoucnoCountryGuess({
  gameId,
  questionId,
  answer,
}: CheckCountryGuess): Promise<CountryGuessFeedback> {
  const session = countryGuessSessions.get(gameId);
  const country = session?.countries.find((c) => c.id === questionId);
  if (!session || !country) {
    throw new RangeError('Igra ali država ne obstaja.');
  }

  const accepted = [country.name, ...(country.aliases ?? [])];
  const isCorrect = accepted.some(
    (candidate) => normalizeName(candidate) === normalizeName(answer),
  );
  if (!isCorrect) {
    return { isCorrect: false, correctAnswer: null, finished: false };
  }

  session.rounds.push({
    questionId,
    correctAnswer: country.name,
    submittedAnswer: answer,
    isCorrect: true,
  });
  const finished = session.rounds.length >= session.countries.length;
  return { isCorrect: true, correctAnswer: country.name, finished };
}

export async function skipPoucnoCountry({
  gameId,
  questionId,
}: CountryGuessRound): Promise<CountryGuessFeedback> {
  const session = countryGuessSessions.get(gameId);
  const country = session?.countries.find((c) => c.id === questionId);
  if (!session || !country) {
    throw new RangeError('Igra ali država ne obstaja.');
  }

  session.rounds.push({
    questionId,
    correctAnswer: country.name,
    submittedAnswer: null,
    isCorrect: false,
  });
  const finished = session.rounds.length >= session.countries.length;
  return { isCorrect: false, correctAnswer: country.name, finished };
}

export async function pausePoucnoCountryGuessGame(gameId: string): Promise<void> {
  const session = countryGuessSessions.get(gameId);
  if (!session || session.pausedAt !== null) return;
  session.accumulatedMs += Date.now() - session.startedAt;
  session.pausedAt = Date.now();
}

export async function resumePoucnoCountryGuessGame(gameId: string): Promise<void> {
  const session = countryGuessSessions.get(gameId);
  if (!session || session.pausedAt === null) return;
  session.startedAt = Date.now();
  session.pausedAt = null;
}

export async function finishPoucnoCountryGuessGame(
  gameId: string,
): Promise<CountryGuessResult> {
  const session = countryGuessSessions.get(gameId);
  if (!session) {
    throw new RangeError('Igra ne obstaja.');
  }

  const elapsedMs =
    session.accumulatedMs +
    (session.pausedAt === null ? Date.now() - session.startedAt : 0);
  const hits = session.rounds.filter((r) => r.isCorrect).length;
  const timePenalty = Math.min(
    COUNTRY_GUESS_MAX_TIME_PENALTY,
    Math.round(elapsedMs / 1000),
  );
  const score = Math.max(0, hits * COUNTRY_GUESS_POINTS_PER_HIT - timePenalty);

  countryGuessSessions.delete(gameId);
  return {
    hits,
    score,
    totalQuestions: session.countries.length,
    elapsedMs,
    rounds: session.rounds,
  };
}

const pointsForBattleDistance = (
  distanceKm: number,
  fullRadiusKm: number,
  outerRadiusKm: number,
) => {
  if (distanceKm <= fullRadiusKm) return MAX_POINTS;
  if (distanceKm >= outerRadiusKm) return 0;
  const points = Math.round(
    (MAX_POINTS * (outerRadiusKm - distanceKm)) / (outerRadiusKm - fullRadiusKm),
  );
  return Math.min(MAX_POINTS - 1, Math.max(1, points));
};

const correctnessForPoints = (points: number): 'yes' | 'partially' | 'no' =>
  points === MAX_POINTS ? 'yes' : points > 0 ? 'partially' : 'no';

export async function getPoucnoHistoryQuestions(
  era: HistoryEra,
): Promise<HistoryQuestion[]> {
  const raw = await fetchPoucnoJson<RawHistoryQuestion[]>(
    `/nas-planetek/history?${new URLSearchParams({ era })}`,
  );
  const shuffled = shuffle(raw);
  const remaining: Record<keyof typeof QUESTIONS_PER_KIND, number> = {
    ...QUESTIONS_PER_KIND,
  };
  const round = shuffled.filter((q) => {
    if (remaining[q.data.kind] === 0) return false;
    remaining[q.data.kind] -= 1;
    return true;
  });

  return round.map((q) => {
    historyQuestionStore.set(q.id, q);
    const { id, prompt, hint, period, data } = q;
    const map =
      data.kind === 'location'
        ? { ...data.map, ...HISTORY_LOCATION_VIEW }
        : data.map;
    if (data.kind === 'location') {
      return { id, prompt, hint, period, kind: 'location', map };
    }
    if (data.kind === 'participants') {
      return {
        id,
        prompt,
        hint,
        period,
        kind: 'participants',
        map,
        options: shuffle(data.options),
      };
    }
    return {
      id,
      prompt,
      hint,
      period,
      kind: 'interpretation',
      map,
      options: shuffle(data.options),
      evidence: data.evidence,
    };
  });
}

export async function checkPoucnoHistoryAnswer(
  questionId: number,
  answer: HistoryAnswer,
): Promise<HistoryFeedback> {
  const question = historyQuestionStore.get(questionId);
  if (!question) {
    throw new RangeError(`Zgodovinsko vprašanje ${questionId} ne obstaja.`);
  }

  const { data, answerLabel, explanation, significance, sources } = question;
  const context = { answerLabel, explanation, significance, sources };

  if (data.kind === 'location' && answer.kind === 'location') {
    const distanceKm = distanceInKilometers(answer.coordinates, data.coordinates);
    const points = pointsForBattleDistance(
      distanceKm,
      data.fullRadiusKm,
      data.outerRadiusKm,
    );
    const reveal: HistoryMapReveal = {
      slice: data.map.slice,
      center: data.coordinates,
      zoom: 6,
      highlightIds: [],
    };
    return {
      ...context,
      kind: 'location',
      correctAnswer: data.coordinates,
      distanceKm,
      points,
      correctness: correctnessForPoints(points),
      reveal,
    };
  }

  if (data.kind === 'participants' && answer.kind === 'participants') {
    const correctIds = new Set(data.correctOptionIds);
    const balance = answer.optionIds.reduce(
      (sum, id) => sum + (correctIds.has(id) ? 1 : -1),
      0,
    );
    const points = Math.round(
      (MAX_POINTS * Math.max(0, balance)) / correctIds.size,
    );
    const reveal: HistoryMapReveal = {
      slice: data.map.slice,
      center: data.map.center,
      zoom: data.map.zoom,
      highlightIds: [],
    };
    return {
      ...context,
      kind: 'participants',
      correctAnswer: data.correctOptionIds,
      points,
      correctness: correctnessForPoints(points),
      reveal,
    };
  }

  if (data.kind === 'interpretation' && answer.kind === 'interpretation') {
    const correct = answer.optionId === data.correctOptionId;
    const reveal: HistoryMapReveal = {
      slice: data.revealSlice ?? data.map.slice,
      center: data.map.center,
      zoom: data.map.zoom,
      highlightIds: data.revealHighlightIds,
    };
    return {
      ...context,
      kind: 'interpretation',
      correctAnswer: data.correctOptionId,
      points: correct ? MAX_POINTS : 0,
      correctness: correct ? 'yes' : 'no',
      reveal,
    };
  }

  throw new TypeError('Odgovor ne ustreza vprašanju.');
}
