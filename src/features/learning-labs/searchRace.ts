/** Invented topics, searched on this device. The delays are made up so that a short search answers last. */
export const SEARCH_TOPICS = ["Data entry", "Data protection", "Database basics", "Date formats", "Day centres", "Dental care", "Design", "Directions"];

export const searchTopics = (query: string) => {
  const text = query.trim().toLowerCase();
  return text ? SEARCH_TOPICS.filter((topic) => topic.toLowerCase().includes(text)) : [];
};

export const delayFor = (query: string) => (query.trim().length <= 2 ? 1800 : 400);

export type SearchState = { latest: number; shownFor: string; results: string[] };
export const EMPTY_SEARCH: SearchState = { latest: 0, shownFor: "", results: [] };

/** With the guard on, an answer is used only if it belongs to the newest search. */
export function receiveAnswer(state: SearchState, answer: { id: number; query: string }, guard: boolean): SearchState {
  if (guard && answer.id !== state.latest) return state;
  return { ...state, shownFor: answer.query, results: searchTopics(answer.query) };
}
