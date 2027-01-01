import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkPoucnoQuestionAnswer,
  registerCustomMapQuestions,
} from '../api/poucnoClient.ts';

test('registerCustomMapQuestions and checkPoucnoQuestionAnswer grade pin distance', async () => {
  const [q] = registerCustomMapQuestions([
    {
      question: 'Poišči Ljubljano',
      hint: 'Glavno mesto Slovenije',
      latitude: 46.0569,
      longitude: 14.5058,
      locationName: 'Ljubljana',
      fact: 'Mesto zmajev.',
    },
  ]);

  assert.equal(q.prompt, 'Poišči Ljubljano');
  assert.equal(q.locationName, 'Ljubljana');

  const exact = await checkPoucnoQuestionAnswer({
    questionId: q.id,
    answer: { lat: 46.0569, lng: 14.5058 },
  });
  assert.equal(exact.correctness, 'yes');
  assert.equal(exact.points, 1000);

  const far = await checkPoucnoQuestionAnswer({
    questionId: q.id,
    answer: { lat: 48.8566, lng: 2.3522 },
  });
  assert.equal(far.correctness, 'no');
  assert.ok(far.distanceKm > 800);
});

test('registerCustomMapQuestions supports country-polygon grading', async () => {
  const [q] = registerCustomMapQuestions([
    {
      question: 'Poišči Slovenijo',
      latitude: 46.12,
      longitude: 14.82,
      locationName: 'Slovenija',
      country: 'Slovenia',
    },
  ]);

  const inside = await checkPoucnoQuestionAnswer({
    questionId: q.id,
    answer: { lat: 46.5547, lng: 15.6459 }, // Maribor, inside Slovenia
  });
  assert.equal(inside.correctness, 'yes');
  assert.equal(inside.points, 1000);
  assert.equal(inside.distanceKm, 0);
});
