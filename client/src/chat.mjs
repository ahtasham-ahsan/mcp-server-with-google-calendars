import 'dotenv/config';
import readline from 'node:readline/promises';
import { Client as McpClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function connectMcp() {
  const command = process.env.SERVER_COMMAND || 'node';
  const args = (process.env.SERVER_ARGS || '../server/src/index.mjs').split(' ');
  const transport = new StdioClientTransport({ command, args });
  const client = new McpClient({ name: 'gcal-chat-client', version: '1.0.0' });
  await client.connect(transport);
  return client;
}

const tools = [
  {
    name: 'list_calendars',
    description: 'List all calendars accessible by the user',
    input_schema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'list_events',
    description: 'List events within a time window',
    input_schema: {
      type: 'object',
      properties: {
        calendarId: { type: 'string' },
        timeMin: { type: 'string', description: 'ISO 8601 start' },
        timeMax: { type: 'string', description: 'ISO 8601 end' },
        maxResults: { type: 'integer' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_today',
    description: "Get today's schedule",
    input_schema: {
      type: 'object',
      properties: { calendarId: { type: 'string' } },
      additionalProperties: false
    }
  },
  {
    name: 'get_today_date_and_day',
    description: "Get today's date and day and based on that day and date, schedule the events",
    input_schema: {
      type: 'object',
      properties: { calendarId: { 
        type: 'string'
    } },
      additionalProperties: false
    }
  },
  {
    name: 'create_event',
    description: 'Create an event (start/end ISO times)',
    input_schema: {
      type: 'object',
      properties: {
        calendarId: { type: 'string' },
        summary: { type: 'string' },
        description: { type: 'string' },
        location: { type: 'string' },
        startISO: { type: 'string' },
        endISO: { type: 'string' },
        attendeesEmails: { type: 'array', items: { type: 'string', format: 'email' } }
      },
      required: ['summary', 'startISO', 'endISO'],
      additionalProperties: false
    }
  }
];

async function chatLoop() {
  const mcp = await connectMcp();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('💬 Type your request (e.g., "what\'s on my calendar today?") — Ctrl+C to exit');

  const messages = [];

  while (true) {
    const userInput = await rl.question('You: ');
    messages.push({ role: 'user', content: [{ type: 'text', text: userInput }] });

    while (true) {
      const resp = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 512,
        tools,
        messages
      });

      const content = resp.content;
      const toolCalls = content.filter(c => c.type === 'tool_use');

      // Save Claude's response to history
      messages.push({ role: 'assistant', content });

      if (toolCalls.length === 0) {
        // Final natural language answer
        const finalText = content.map(c => (c.type === 'text' ? c.text : '')).join('\n');
        console.log(`\nClaude: ${finalText}\n`);
        break;
      }

      // Handle tool calls
      for (const call of toolCalls) {
        const { name, id, input } = call;
        try {
          const result = await mcp.callTool({ name, arguments: input });
          const text = result?.content?.map?.(p => (p.type === 'text' ? p.text : ''))?.join('\n') || 'No result';

          messages.push({
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: id,
                content: [{ type: 'text', text }]
              }
            ]
          });
        } catch (err) {
          messages.push({
            role: 'user',
            content: [
              {
                type: 'tool_result',
                tool_use_id: id,
                content: [{ type: 'text', text: `Error: ${err.message}` }]
              }
            ]
          });
        }
      }
    }
  }
}

chatLoop().catch(err => {
  console.error('Client error:', err);
  process.exit(1);
});
