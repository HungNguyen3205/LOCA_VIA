import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { evidenceKinds, extractionFields, relevanceDimensions, type ExtractionCapabilities, type ExtractionJob } from '@locavia/shared';
import { EXTRACTION_PROMPT, IMAGE_EXTRACTION_INSTRUCTIONS } from './extraction.prompt';
import { MAX_MENU_IMAGE_BYTES } from './extraction-image';
import { ExtractionError, type PreparedExtraction } from './extraction.validation';

const GEMINI_CHAT_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const GEMINI_REQUEST_ERRORS = new Map([
  [400, 'AI_PROVIDER_BAD_REQUEST'],
  [401, 'AI_PROVIDER_UNAUTHORIZED'],
  [403, 'AI_PROVIDER_FORBIDDEN'],
  [404, 'AI_PROVIDER_MODEL_NOT_FOUND'],
]);

function bound(config: ConfigService, key: string, fallback: number, min: number, max: number) {
  const value = Number(config.get(key));
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export async function readProviderBody(response: Response, maxBytes: number) {
  if (!response.body) throw new ExtractionError('AI_INVALID_OUTPUT');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new ExtractionError('AI_OUTPUT_TOO_LARGE');
    }
    chunks.push(next.value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function geminiResponseFormat(includeImage: boolean) {
  const text = { type: 'string' };
  const objectWith = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
    type: 'object', properties, required, additionalProperties: false,
  });
  const evidence = objectWith({ value: text, quote: text, kind: { type: 'string', enum: evidenceKinds } });
  const factFields = Object.fromEntries(extractionFields.map((key) => [key,
    key === 'name' ? { ...evidence, type: ['object', 'null'] } : evidence]));
  const localFields = Object.fromEntries(relevanceDimensions.map((key) => [key, text]));
  const conflictFields = Object.fromEntries(extractionFields.map((key) => [key, { type: 'array', items: text }]));
  // Gemini's constraint engine can reject nested array bounds. Enforce sizes in the validator.
  const candidate = objectWith({
    anchor: objectWith({ segment: text, excerpt: text }),
    facts: objectWith(factFields, ['name']),
    menu: { type: 'array', items: objectWith({ name: text, price: { type: ['string', 'null'] }, quote: text }) },
    local: objectWith(localFields, []),
    conflicts: objectWith(conflictFields, []),
  });
  return { type: 'json_schema', json_schema: { name: 'locavia_food_extraction', schema: objectWith({
    candidates: { type: 'array', items: candidate },
    ...(includeImage ? { imageTranscript: text } : {}),
  }) } };
}

export function geminiRateLimitCode(payload: unknown) {
  const envelope = asRecord(Array.isArray(payload) ? payload[0] : payload);
  const error = asRecord(envelope?.error);
  const details = error?.details;
  const violations = Array.isArray(details) ? details.flatMap((value: unknown) => {
    const detail = asRecord(value);
    return detail?.['@type'] === 'type.googleapis.com/google.rpc.QuotaFailure' && Array.isArray(detail.violations)
      ? detail.violations.map(asRecord)
      : [];
  }) : [];
  const message = typeof error?.message === 'string' ? error.message : '';
  const quotaNames = violations.flatMap((violation) =>
    [violation?.quotaId, violation?.quotaMetric].filter((value): value is string => typeof value === 'string'),
  );

  // Keep only a known error code. Response messages may contain private project details.
  if (violations.some((violation) => violation?.quotaValue === 0 || violation?.quotaValue === '0') ||
      /\blimit:\s*0(?=\s|[,;]|$)/i.test(message)) return 'AI_PROVIDER_QUOTA_ZERO';
  if (quotaNames.some((name) => /spend.?cap|spend.?limit/i.test(name)) ||
      /\bspend(?:-based)? (?:rate )?(?:limit|cap)\b/i.test(message)) return 'AI_PROVIDER_SPEND_LIMIT';
  if (quotaNames.some((name) => /per.?day|daily/i.test(name))) return 'AI_PROVIDER_DAILY_QUOTA';
  if (quotaNames.some((name) => /token/i.test(name))) return 'AI_PROVIDER_TOKEN_LIMIT';
  if (quotaNames.some((name) => /per.?minute/i.test(name))) return 'AI_PROVIDER_MINUTE_LIMIT';
  return 'AI_RATE_LIMITED';
}

export interface FoodExtractionProvider {
  readonly model?: string;
  capabilities(): ExtractionCapabilities;
  extract(input: PreparedExtraction): Promise<{ output: unknown; usage: ExtractionJob['usage'] }>;
}

@Injectable()
export class ChatExtractionProvider implements FoodExtractionProvider {
  private readonly url?: URL;
  private readonly key?: string;
  readonly model: string;
  private readonly maxInputChars: number;
  private readonly outputTokens: number;
  private readonly maxCandidates: number;
  private readonly timeoutMs: number;
  private readonly imageEnabled: boolean;
  readonly maxConcurrent: number;

  constructor(config: ConfigService) {
    this.imageEnabled = config.get('EXTRACTION_AI_IMAGE_ENABLED') === 'true';
    this.model = (config.get<string>('EXTRACTION_AI_MODEL') ?? '').trim();
    this.key = config.get<string>('EXTRACTION_AI_API_KEY')?.trim() || undefined;
    this.maxInputChars = bound(config, 'EXTRACTION_AI_MAX_INPUT_CHARS', 24000, 500, 80000);
    this.outputTokens = bound(config, 'EXTRACTION_AI_MAX_OUTPUT_TOKENS', 4800, 512, 12000);
    this.maxCandidates = bound(config, 'EXTRACTION_AI_MAX_CANDIDATES', 6, 1, 12);
    this.timeoutMs = bound(config, 'EXTRACTION_AI_TIMEOUT_MS', 30000, 500, 45000);
    this.maxConcurrent = bound(config, 'EXTRACTION_AI_MAX_CONCURRENT', 2, 1, 4);
    const base = config.get<string>('EXTRACTION_AI_BASE_URL')?.trim();
    if (base && this.model && this.model.length <= 120 && !/[\r\n]/.test(this.key ?? '')) {
      try {
        const parsed = new URL(base);
        const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
        if (!parsed.username && !parsed.password && !parsed.search && !parsed.hash &&
            (loopback ? ['http:', 'https:'].includes(parsed.protocol) : parsed.protocol === 'https:' && !!this.key)) {
          parsed.pathname = parsed.pathname.replace(/\/+$/, '') + '/chat/completions';
          this.url = parsed;
        }
      } catch { /* An invalid server configuration has no active capability. */ }
    }
  }

  private get usesGeminiCompatibility() { return this.url?.href === GEMINI_CHAT_URL; }

  get providerKey() {
    // The response contract is unchanged, so earlier attempts can still be recovered or retried.
    if (this.usesGeminiCompatibility) return GEMINI_CHAT_URL + '#gemini-chat-v1';
    return this.url?.href ?? 'openai-compatible';
  }

  capabilities(): ExtractionCapabilities {
    return { provider: 'openai-compatible', configured: !!this.url, text: !!this.url,
      structured: !!this.url, image: !!this.url && this.imageEnabled, maxInputChars: this.maxInputChars, maxCandidates: this.maxCandidates,
      ...(this.url && this.imageEnabled ? { maxImageBytes: MAX_MENU_IMAGE_BYTES } : {}) };
  }

  async extract(input: PreparedExtraction) {
    if (!this.url) throw new ExtractionError('AI_NOT_CONFIGURED');
    if (input.image && !this.imageEnabled) throw new ExtractionError('AI_IMAGE_NOT_AVAILABLE');
    const signal = AbortSignal.timeout(this.timeoutMs);
    try {
      const result = await fetch(this.url, {
        method: 'POST', redirect: 'error', signal,
        headers: { 'Content-Type': 'application/json', ...(this.key ? { Authorization: 'Bearer ' + this.key } : {}) },
        body: JSON.stringify({
          model: this.model,
          ...(this.usesGeminiCompatibility ? {} : { store: false }),
          max_completion_tokens: this.outputTokens,
          response_format: this.usesGeminiCompatibility ? geminiResponseFormat(!!input.image)
            : { type: 'json_object' },
          messages: [{ role: 'system', content: EXTRACTION_PROMPT + '\nMaximum candidates: ' + this.maxCandidates +
            (input.image ? '\n' + IMAGE_EXTRACTION_INSTRUCTIONS : '') },
          { role: 'user', content: input.image
            ? [{ type:'text', text:input.request }, { type:'image_url',
              image_url:{ url:'data:' + input.image.mime + ';base64,' + input.image.bytes.toString('base64') } }]
            : input.request }],

        }),
      });
      if (!result.ok) {
        if (result.status === 429 && this.usesGeminiCompatibility) {
          const code = await readProviderBody(result, 32 * 1024)
            .then((body) => geminiRateLimitCode(JSON.parse(body)))
            .catch(() => 'AI_RATE_LIMITED');
          throw new ExtractionError(code, code !== 'AI_PROVIDER_QUOTA_ZERO');
        }
        await result.body?.cancel().catch(() => {});
        if (result.status === 429) throw new ExtractionError('AI_RATE_LIMITED', true);
        const geminiError = this.usesGeminiCompatibility && GEMINI_REQUEST_ERRORS.get(result.status);
        if (geminiError) throw new ExtractionError(geminiError);
        throw new ExtractionError('AI_PROVIDER_ERROR', result.status >= 500);
      }
      const body = await readProviderBody(result, 256 * 1024);
      try {
        const envelope = JSON.parse(body);
        const choice = envelope?.choices?.[0];
        if (choice?.message?.refusal || choice?.finish_reason === 'content_filter') throw new ExtractionError('AI_PROVIDER_REFUSED');
        if (!choice || (choice.finish_reason && choice.finish_reason !== 'stop') ||
            typeof choice.message?.content !== 'string' || !choice.message.content.trim()) {
          throw new ExtractionError('AI_INCOMPLETE_OUTPUT');
        }
        const { prompt_tokens: inputTokens, completion_tokens: outputTokens } = envelope.usage ?? {};
        const usage = [inputTokens, outputTokens].every((n) => Number.isSafeInteger(n) && n >= 0)
          ? { inputTokens, outputTokens } as { inputTokens: number; outputTokens: number } : null;
        const output: unknown = JSON.parse(choice.message.content);
        return { output, usage };
      } catch (error) {
        if (error instanceof ExtractionError) throw error;
        throw new ExtractionError('AI_INVALID_JSON');
      }
    } catch (error) {
      if (error instanceof ExtractionError) throw error;
      throw new ExtractionError(signal.aborted ? 'AI_TIMEOUT' : 'AI_PROVIDER_ERROR', true);
    }
  }
}
