import {
  checkMockCountryGuess,
  createMockCountryGuessGame,
  finishMockCountryGuessGame,
  pauseMockCountryGuessGame,
  resumeMockCountryGuessGame,
  skipMockCountry,
} from "../api/mockCountryGuess";
import {
  checkPoucnoCountryGuess,
  createPoucnoCountryGuessGame,
  finishPoucnoCountryGuessGame,
  pausePoucnoCountryGuessGame,
  resumePoucnoCountryGuessGame,
  skipPoucnoCountry,
} from "../api/poucnoClient";

const service = process.env.NEXT_PUBLIC_USE_MOCK_QUESTIONS === "true"
  ? {
      checkCountryGuess: checkMockCountryGuess,
      createCountryGuessGame: createMockCountryGuessGame,
      finishCountryGuessGame: finishMockCountryGuessGame,
      pauseCountryGuessGame: pauseMockCountryGuessGame,
      resumeCountryGuessGame: resumeMockCountryGuessGame,
      skipCountry: skipMockCountry,
    }
  : {
      checkCountryGuess: checkPoucnoCountryGuess,
      createCountryGuessGame: createPoucnoCountryGuessGame,
      finishCountryGuessGame: finishPoucnoCountryGuessGame,
      pauseCountryGuessGame: pausePoucnoCountryGuessGame,
      resumeCountryGuessGame: resumePoucnoCountryGuessGame,
      skipCountry: skipPoucnoCountry,
    };

export const {
  checkCountryGuess,
  createCountryGuessGame,
  finishCountryGuessGame,
  pauseCountryGuessGame,
  resumeCountryGuessGame,
  skipCountry,
} = service;
