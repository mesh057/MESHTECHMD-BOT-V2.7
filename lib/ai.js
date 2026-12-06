'use strict';

/**
 * MESH TECH MD - shared AI engine
 * ------------------------------------------------------------
 * Every AI command goes through `askAI()`. It tries, in order:
 *   1. Any OpenAI-compatible provider configured through environment
 *      variables (AI_PROVIDER_1..10_API_KEY / _BASE_URL / _MODEL, or
 *      OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL).
 *   2. Free public providers that need no key, with per-request timeouts
 *      and result validation, so a dead endpoint never kills the command.
 *
 * If everything fails a clear, user-friendly error is thrown so the
 * command can always reply instead of staying silent.
 */

const axios = require('axios');

const DEFAULT_TIMEOUT = 25000;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const BAD_TEXT = [
    'service unavailable', 'bad gateway', 'not found', 'internal server error',
    'error', 'undefined', 'null', 'loading...', 'too many requests',
    'rate limit', 'invalid', 'unauthorized', 'forbidden'
];

/** True when a value looks like a real answer rather than an API error page. */
function isUsefulResult(value) {
    if (typeof value !== 'string') return false;
    const text = value.trim();
    if (!text) return false;
    const lower = text.toLowerCase();
    if (['{}', '[]', 'null', 'undefined', 'none', 'n/a'].includes(lower)) return false;
    if (text.length < 2) return false;
    if (/^\s*</.test(text)) return false;                     // HTML page
    if (/^(?:4\d{2}|5\d{2})(?:\s|$)/.test(text)) return false; // "404 ..." style
    if (BAD_TEXT.some(word => lower.includes(word)) && text.length < 160) return false;
    return true;
}

/** Read the answer out of the many different response shapes in the wild. */
function pickText(data) {
    if (typeof data === 'string') return data;
    if (!data || typeof data !== 'object') return null;
    const candidates = [
        data.reply,
        data.answer,
        data.message,
        data.result,
        data.response,
        data.output,
        data.text,
        data.data?.response,
        data.data?.message,
        data.data?.result,
        data.data?.answer,
        data.data?.reply,
        data.choices?.[0]?.message?.content,
        data.choices?.[0]?.text,
    ];
    for (const candidate of candidates) {
        if (isUsefulResult(candidate)) return candidate.trim();
    }
    return null;
}

/** Providers configured by the bot owner (highest priority). */
function configuredProviders() {
    const providers = [];
    for (let index = 1; index <= 10; index += 1) {
        const apiKey = process.env[`AI_PROVIDER_${index}_API_KEY`];
        const baseURL = process.env[`AI_PROVIDER_${index}_BASE_URL`];
        const model = process.env[`AI_PROVIDER_${index}_MODEL`];
        if (apiKey && baseURL && model) {
            providers.push({ id: `env-${index}`, kind: 'openai', apiKey, baseURL, model });
        }
    }
    if (!providers.length && process.env.OPENAI_API_KEY) {
        providers.push({
            id: 'openai',
            kind: 'openai',
            apiKey: process.env.OPENAI_API_KEY,
            baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        });
    }
    return providers;
}

/**
 * Free public providers. `prefer` lists the ids to try first for a
 * specific command (for example `.deepseek` prefers a DeepSeek model);
 * everything else still runs afterwards as a safety net.
 */
const FREE_PROVIDERS = [
    {
        id: 'bj-gpt',
        label: 'GPT-3.5',
        request: (query, timeout) => axios.get('https://gpt-3-5.apis-bj-devs.workers.dev/', {
            params: { prompt: query }, timeout, headers: { 'User-Agent': USER_AGENT }
        }),
        pick: data => data?.reply
    },
    {
        id: 'siputzx-gpt',
        label: 'GPT OSS 120B',
        request: (query, timeout) => axios.get('https://api.siputzx.my.id/api/ai/gptoss120b', {
            params: { prompt: query }, timeout, headers: { 'User-Agent': USER_AGENT }
        }),
        pick: data => data?.data?.response
    },
    {
        id: 'siputzx-deepseek',
        label: 'DeepSeek R1',
        request: (query, timeout) => axios.get('https://api.siputzx.my.id/api/ai/deepseekr1', {
            params: { prompt: query }, timeout, headers: { 'User-Agent': USER_AGENT }
        }),
        pick: data => data?.data?.response
    },
    {
        id: 'pollinations',
        label: 'Pollinations',
        request: (query, timeout) => axios.post('https://text.pollinations.ai/openai', {
            model: 'openai',
            messages: [{ role: 'user', content: query }]
        }, { timeout, headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT } }),
        pick: data => data?.choices?.[0]?.message?.content
    },
    {
        id: 'siputzx-duckai',
        label: 'DuckDuckGo AI',
        request: (query, timeout) => axios.get('https://api.siputzx.my.id/api/ai/duckai', {
            params: { message: query }, timeout, headers: { 'User-Agent': USER_AGENT }
        }),
        pick: data => data?.data?.response || data?.data?.message
    }
];

const PROVIDER_ALIASES = {
    ai: [],
    openai: ['siputzx-gpt', 'pollinations'],
    // The public Gemini scrapers now demand a Google cookie, so `.gemini`
    // prefers the strongest general model and still answers.
    gemini: ['siputzx-gpt', 'bj-gpt'],
    deepseek: ['siputzx-deepseek'],
    venice: ['siputzx-deepseek', 'siputzx-gpt']
};

function orderFreeProviders(prefer = []) {
    const preferredIds = prefer
        .map(name => PROVIDER_ALIASES[name] ? PROVIDER_ALIASES[name] : [name])
        .flat();
    const preferred = [];
    const rest = [];
    for (const provider of FREE_PROVIDERS) {
        if (preferredIds.includes(provider.id)) preferred.push(provider);
        else rest.push(provider);
    }
    return [...preferred, ...rest];
}

async function askOpenAICompatible(provider, query, options) {
    const baseURL = String(provider.baseURL).replace(/\/+$/, '');
    const messages = [];
    if (options.system) messages.push({ role: 'system', content: options.system });
    messages.push({ role: 'user', content: query });

    const { data } = await axios.post(`${baseURL}/chat/completions`, {
        model: provider.model,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 1024
    }, {
        headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENT
        },
        timeout: options.timeout
    });
    const text = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
    if (!isUsefulResult(text)) throw new Error('Empty or invalid response');
    return text.trim();
}

async function askFreeProvider(provider, query, options) {
    const { data } = await provider.request(query, options.timeout);
    const text = provider.pick(data);
    if (!isUsefulResult(text)) throw new Error('Empty or invalid response');
    return text.trim();
}

/**
 * Ask the AI something.
 * @param {string} query
 * @param {object} [options] - { prefer: string, system: string, timeout: number }
 * @returns {Promise<{ text: string, provider: string }>}
 */
async function askAI(query, options = {}) {
    const question = String(query || '').trim();
    if (!question) throw new Error('Please provide a question or prompt.');

    const settings = {
        system: options.system || 'You are Mesh Tech AI, a helpful, friendly WhatsApp assistant. Answer clearly and concisely.',
        timeout: options.timeout || DEFAULT_TIMEOUT,
        temperature: options.temperature,
        maxTokens: options.maxTokens
    };

    const errors = [];

    for (const provider of configuredProviders()) {
        try {
            const text = await askOpenAICompatible(provider, question, settings);
            console.log(`[AI] ✅ answered by ${provider.id}`);
            return { text, provider: provider.id };
        } catch (error) {
            errors.push(`${provider.id}: ${error.message}`);
            console.error(`[AI] ❌ ${provider.id} failed: ${error.message}`);
        }
    }

    for (const provider of orderFreeProviders(options.prefer ? [options.prefer] : [])) {
        try {
            const text = await askFreeProvider(provider, question, settings);
            console.log(`[AI] ✅ answered by ${provider.id}`);
            return { text, provider: provider.id };
        } catch (error) {
            errors.push(`${provider.id}: ${error.message}`);
            console.error(`[AI] ❌ ${provider.id} failed: ${error.message}`);
        }
    }

    const detail = errors.slice(0, 3).join(' | ');
    const error = new Error(`All AI providers failed. ${detail}`);
    error.errors = errors;
    throw error;
}

/** Diagnostic helper used by `.aicheck` and the test suite. */
async function checkProviders() {
    const results = [];
    const question = 'Reply with the single word OK';

    for (const provider of configuredProviders()) {
        const started = Date.now();
        try {
            const text = await askOpenAICompatible(provider, question, { timeout: 15000 });
            results.push({ id: provider.id, ok: true, ms: Date.now() - started, sample: text.slice(0, 60) });
        } catch (error) {
            results.push({ id: provider.id, ok: false, ms: Date.now() - started, error: error.message });
        }
    }

    for (const provider of FREE_PROVIDERS) {
        const started = Date.now();
        try {
            const text = await askFreeProvider(provider, question, { timeout: 15000 });
            results.push({ id: provider.id, ok: true, ms: Date.now() - started, sample: text.slice(0, 60) });
        } catch (error) {
            results.push({ id: provider.id, ok: false, ms: Date.now() - started, error: error.message });
        }
    }
    return results;
}

module.exports = {
    askAI,
    checkProviders,
    isUsefulResult,
    pickText,
    FREE_PROVIDERS,
    configuredProviders
};
