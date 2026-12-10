import { answerQuestion, type AnswerResult } from './answer.js';
import { createLlm } from './llm.js';
import { retrieve, type RetrievalResult, type RetrieveOptions } from './retrieve.js';
import type { Runtime } from './runtime.js';

export interface AskResult {
  question: string;
  retrieval: RetrievalResult;
  answer: AnswerResult;
  totalMs: number;
}

/** Retrieve, then answer. The single entry point used by the API and the tests. */
export async function ask(
  runtime: Runtime,
  question: string,
  options: RetrieveOptions = {},
): Promise<AskResult> {
  const started = Number(process.hrtime.bigint() / 1_000_000n);
  const retrieval = await retrieve(runtime, question, options);
  const { llm } = createLlm();
  const answer = await answerQuestion(retrieval, { llm });
  return {
    question,
    retrieval,
    answer,
    totalMs: Number(process.hrtime.bigint() / 1_000_000n) - started,
  };
}
