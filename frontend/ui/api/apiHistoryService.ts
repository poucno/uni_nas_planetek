import {
  checkPoucnoHistoryAnswer,
  getPoucnoHistoryQuestions,
} from './poucnoClient';
import type {
  HistoryAnswer,
  HistoryEra,
  HistoryFeedback,
  HistoryQuestion,
} from './types';

export const getHistoryQuestions = async (era: HistoryEra): Promise<HistoryQuestion[]> =>
  getPoucnoHistoryQuestions(era);

export const checkHistoryAnswer = async (questionId: number, answer: HistoryAnswer): Promise<HistoryFeedback> =>
  checkPoucnoHistoryAnswer(questionId, answer);
