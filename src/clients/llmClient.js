import { StatusCodes } from 'http-status-codes';
import { ProblemError } from '../utils/errors.js';

const TIMEOUT_MS = 30000;

/**
 * Client for an OpenAI-compatible chat completions API (default: Google Gemini).
 */
export class LlmClient {
  constructor({ apiKey, apiUrl, model }) {
    this.apiKey = apiKey;
    this.apiUrl = apiUrl;
    this.model = model;
  }

  /** Sends the prompt to the model and returns the text of its answer. */
  async complete({ system, user }) {
    if (!this.apiKey) {
      throw new ProblemError(StatusCodes.SERVICE_UNAVAILABLE, 'Brak skonfigurowanego klucza API modelu językowego (LLM_API_KEY).');
    }

    let data;
    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        console.error(`Model językowy zwrócił błąd ${response.status}:`, await response.text());
        throw new Error(`HTTP ${response.status}`);
      }
      data = await response.json();
    } catch (err) {
      console.error('Błąd komunikacji z modelem językowym:', err.message);
      throw new ProblemError(StatusCodes.BAD_GATEWAY, 'Nie udało się uzyskać odpowiedzi od modelu językowego.');
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      throw new ProblemError(StatusCodes.BAD_GATEWAY, 'Model językowy zwrócił odpowiedź w nieoczekiwanym formacie.');
    }
    return content;
  }
}
