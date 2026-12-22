/**
 * How the two halves of the extension talk. Content scripts can't see the
 * page's JavaScript objects, so a small script in the page's world answers
 * questions about them. Events are delivered synchronously, and the answer
 * is a JSON string because objects don't cross between the two worlds.
 */
import { parseWeightsState, type WeightsState } from '../core/weights-state';
import { readWeightsState } from './read-weights';

const ASK = 'upgrade-radar:ask-weights';
const ANSWER = 'upgrade-radar:weights';

/** In the page's world: answers with the weights in use at the element. */
export function answerWeightQuestions(doc: Document = document): () => void {
  const answer = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    const detail = JSON.stringify(readWeightsState(event.target));
    doc.dispatchEvent(new CustomEvent(ANSWER, { detail }));
  };
  doc.addEventListener(ASK, answer);
  return () => {
    doc.removeEventListener(ASK, answer);
  };
}

/** In the extension's world: the weights in use, or null if unknown. */
export function askWeights(element: Element): WeightsState | null {
  const doc = element.ownerDocument;
  let state: WeightsState | null = null;
  const receive = (event: Event) => {
    state = parseWeightsState((event as CustomEvent<unknown>).detail);
  };
  doc.addEventListener(ANSWER, receive);
  element.dispatchEvent(new CustomEvent(ASK, { bubbles: true }));
  doc.removeEventListener(ANSWER, receive);
  return state;
}
