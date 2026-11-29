import { create } from 'zustand';

/**
 * Optional AI features use the person's OWN Claude API key. It is kept only in this browser
 * (localStorage), sent only to api.anthropic.com, and never bundled or committed.
 */
const KEY = 'slidecraft.claudeApiKey';

export const MODEL = 'claude-opus-5-5';

function readKey(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export const useClaudeKey = create<{ key: string }>(() => ({ key: readKey() }));

export function setClaudeKey(key: string) {
  const k = key.trim();
  try {
    if (k) localStorage.setItem(KEY, k);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: key lasts for this tab only */
  }
  useClaudeKey.setState({ key: k });
}

export const hasClaudeKey = () => !!useClaudeKey.getState().key;

/** The SDK client, loaded only when an AI feature is used. */
export async function claudeClient() {
  const key = useClaudeKey.getState().key;
  if (!key) throw new Error('Add your Claude API key first (AI settings).');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // The key belongs to the person using this page and stays in their browser, so calling the
  // API directly from the browser is intended here.
  return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
}

/** Turn SDK errors into short, human messages. */
export async function friendlyError(e: unknown): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  if (e instanceof Anthropic.AuthenticationError) return 'Your Claude API key was rejected. Check it in AI settings.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'This API key is not allowed to use this model.';
  if (e instanceof Anthropic.RateLimitError) return 'Too many requests right now. Wait a minute and try again.';
  if (e instanceof Anthropic.BadRequestError) return `The request was not accepted: ${e.message}`;
  if (e instanceof Anthropic.APIConnectionError) return 'Could not reach Claude. Check your internet connection.';
  if (e instanceof Anthropic.APIError) return `Claude returned an error (${e.status ?? 'network'}). Try again.`;
  return e instanceof Error ? e.message : String(e);
}
