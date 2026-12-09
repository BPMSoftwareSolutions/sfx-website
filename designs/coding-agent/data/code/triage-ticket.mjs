// Routes a customer support ticket. A model reads the ticket, then our own
// rules decide where it goes: page whoever is on call, put it in a team's
// queue, or hand it to a person when the model isn't sure.

const QUEUES = { billing: 'BILLING', bug: 'ENGINEERING', 'how-to': 'SUPPORT' };

const TICKET = {
  type: 'object',
  additionalProperties: false,
  required: ['category', 'urgency', 'confidence'],
  properties: {
    category: { type: 'string', enum: ['billing', 'bug', 'how-to', 'outage', 'other'] },
    urgency: { type: 'string', enum: ['low', 'normal', 'high'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
};

/** Ask the model what a ticket is about. */
export async function classify(text) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      messages: [
        { role: 'system', content: 'Read a customer support ticket. Say what it is about, how urgent it is, and how sure you are.' },
        { role: 'user', content: text },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'ticket', strict: true, schema: TICKET } },
    }),
  });
  if (!res.ok) throw new Error(`model answered ${res.status}`);
  const body = await res.json();
  return JSON.parse(body.choices[0].message.content);
}

/**
 * @param {{ subject: string, body?: string, tier?: 'standard' | 'enterprise' }} ticket
 * @param {{ classify: typeof classify }} [model]
 */
export async function triageTicket({ subject, body = '', tier = 'standard' }, model = { classify }) {
  if (!subject?.trim()) throw new TypeError('a ticket needs a subject');

  let read;
  try {
    read = await model.classify(`${subject}\n\n${body}`);
  } catch {
    return { route: 'MANUAL', reason: 'model-failed' };
  }

  const { category, urgency, confidence } = read;
  if (confidence < 0.6) return { route: 'MANUAL', reason: 'unsure', category };

  if (category === 'outage' || (urgency === 'high' && tier === 'enterprise')) {
    return { route: 'PAGE_ON_CALL', category, urgency };
  }
  return { route: 'QUEUE', queue: QUEUES[category] ?? 'SUPPORT', category, urgency };
}
