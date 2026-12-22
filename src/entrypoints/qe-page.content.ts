import { answerWeightQuestions } from '../page/bridge';

/** Answers the extension's questions about QE Live's in-memory state. */
export default defineContentScript({
  matches: ['https://questionablyepic.com/live/*', 'https://questionablyepic.com/ptr/*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    answerWeightQuestions();
  },
});
