/**
 * How the two halves of the extension talk. Content scripts can't see the
 * page's JavaScript objects, so a small script in the page's world answers
 * for them. Events are delivered synchronously, and their data is a JSON
 * string because objects don't cross between the two worlds.
 */
import { toFullWeights, type FullWeights } from '../core/weights';
import { parseWeightsState, type WeightsState } from '../core/weights-state';
import { readWeightsState, useWeights } from './read-weights';

const ASK = 'upgrade-radar:ask-weights';
const USE = 'upgrade-radar:use-weights';
const ANSWER = 'upgrade-radar:weights';

function parseDetail(event: Event): unknown {
  const { detail } = event as CustomEvent<unknown>;
  try {
    return typeof detail === 'string' ? (JSON.parse(detail) as unknown) : null;
  } catch {
    return null;
  }
}

/** In the page's world: reads or sets the weights around an element. */
export function answerWeightQuestions(doc: Document = document): () => void {
  const answer = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    if (event.type === USE) {
      const weights = toFullWeights(parseDetail(event));
      if (weights) useWeights(event.target, weights);
    }
    const detail = JSON.stringify(readWeightsState(event.target));
    doc.dispatchEvent(new CustomEvent(ANSWER, { detail }));
  };
  doc.addEventListener(ASK, answer);
  doc.addEventListener(USE, answer);
  return () => {
    doc.removeEventListener(ASK, answer);
    doc.removeEventListener(USE, answer);
  };
}

function send(element: Element, type: string, detail?: string): WeightsState | null {
  const doc = element.ownerDocument;
  let state: WeightsState | null = null;
  const receive = (event: Event) => {
    state = parseWeightsState((event as CustomEvent<unknown>).detail);
  };
  doc.addEventListener(ANSWER, receive);
  element.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
  doc.removeEventListener(ANSWER, receive);
  return state;
}

/** How the extension reaches QE Live's weights; null when it can't. */
export interface WeightsPage {
  /** The weights in use around an element of the page. */
  ask: (element: Element) => WeightsState | null;
  /** Puts weights in use for the current content; returns the new state. */
  use: (element: Element, weights: FullWeights) => WeightsState | null;
}

export const weightsPage: WeightsPage = {
  ask: (element) => send(element, ASK),
  use: (element, weights) => send(element, USE, JSON.stringify(weights)),
};
