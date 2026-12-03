const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
const REQUEST_TIMEOUT_MS = 8000;

const TASK_ENHANCE_SCHEMA = {
  name: 'task_enhancement',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'A clear, concise, action-oriented task title (max 80 chars).',
      },
      description: {
        type: 'string',
        description: 'A brief, actionable description with concrete next steps (1-2 sentences).',
      },
    },
    required: ['title', 'description'],
    additionalProperties: false,
  },
};

const buildFallback = (rawInput, reason) => {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  const title = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);

  return {
    title: title.slice(0, 80),
    description: '',
    enhanced: false,
    fallbackReason: reason,
  };
};

exports.enhanceTaskText = async (rawInput) => {
  if (!process.env.GROQ_API_KEY) {
    return buildFallback(rawInput, 'AI service is not configured');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        temperature: 0.3,
        max_completion_tokens: 200,
        messages: [
          {
            role: 'system',
            content:
              'You turn brief user task notes into a clear, action-oriented task title and a concise 1-2 sentence description with concrete next steps. Do not invent dates, people, or facts not implied by the input.',
          },
          {
            role: 'user',
            content: rawInput,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: TASK_ENHANCE_SCHEMA,
        },
      }),
    });

    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      console.warn(`Groq rate limit hit. Retry-After: ${retryAfter || 'unknown'}`);
      return buildFallback(rawInput, 'AI rate limit reached; using original text');
    }

    if (!response.ok) {
      console.error(`Groq API error: ${response.status} ${response.statusText}`);
      return buildFallback(rawInput, 'AI service temporarily unavailable');
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return buildFallback(rawInput, 'Empty response from AI service');
    }

    const parsed = JSON.parse(content);
    const title = typeof parsed.title === 'string' ? parsed.title.trim() : '';
    const description =
      typeof parsed.description === 'string' ? parsed.description.trim() : '';

    if (!title) {
      return buildFallback(rawInput, 'Invalid AI output structure');
    }

    return {
      title,
      description,
      enhanced: true,
    };
  } catch (err) {
    const reason =
      err.name === 'AbortError'
        ? 'AI request timed out'
        : 'AI request failed unexpectedly';
    console.error(`enhanceTaskText failed (${reason}):`, err.message);
    return buildFallback(rawInput, reason);
  } finally {
    clearTimeout(timeoutId);
  }
};