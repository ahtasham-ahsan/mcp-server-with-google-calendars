import './env.mjs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { calendarApi, todayRange } from './googleAuth.mjs';

const server = new McpServer({ name: 'gcal-mcp', version: '1.0.0' });

import { DateTime } from "luxon";  // install with: npm i luxon

server.registerTool("get_today_date_and_day", {
  description: "Get the current date and day based on system clock with timezone",
  parameters: {}
}, async () => {
  const tz = process.env.TIMEZONE || "UTC";
  const now = DateTime.now().setZone(tz);

  return {
    content: [
      {
        type: "text",
        text: `Today is ${now.toFormat("cccc, LLLL dd yyyy")} (${now.toFormat("ZZZZ")})`
      }
    ]
  };
});

// Tool: list_calendars
server.registerTool(
    'list_calendars',
    {
        title: 'List Calendars',
        description: 'List all calendars accessible by the user',
        inputSchema: {},
    },
    async () => {
        try {
            const calendar = calendarApi();
            const res = await calendar.calendarList.list();
            const items = res.data.items || [];
            const lines = items.map(c => `• ${c.summary} (id: ${c.id})`);
            return { content: [{ type: 'text', text: lines.join('\n') || 'No calendars found.' }] };
        } catch (e) {
            console.error('list_calendars error:', e);
            throw e;
        }
    }
);

// Tool: list_events
server.registerTool(
    'list_events',
    {
        title: 'List Events',
        description: 'List events in a time range for a calendar',
        inputSchema: {
            calendarId: z.string().optional().describe('Calendar ID (default: primary)'),
            timeMin: z.string().optional().describe('ISO 8601 start time'),
            timeMax: z.string().optional().describe('ISO 8601 end time'),
            maxResults: z.number().int().optional().describe('Max results, default 50')
        }
    },
    async ({ calendarId = 'primary', timeMin, timeMax, maxResults = 50 }) => {
        try {
            const calendar = calendarApi();
            const res = await calendar.events.list({
                calendarId,
                timeMin: timeMin || undefined,
                timeMax: timeMax || undefined,
                maxResults,
                singleEvents: true,
                orderBy: 'startTime'
            });
            const events = res.data.items || [];
            const lines = events.map(ev => {
                const start = ev.start?.dateTime || ev.start?.date;
                const end = ev.end?.dateTime || ev.end?.date;
                return `• ${ev.summary || '(no title)'} — ${start} → ${end} (id: ${ev.id})`;
            });
            return { content: [{ type: 'text', text: lines.join('\n') || 'No events found.' }] };
        } catch (e) {
            console.error('list_events error:', e);
            throw e;
        }
    }
);

// Tool: get_today
server.registerTool(
    'get_today',
    {
        title: 'Get Today\'s Schedule',
        description: 'List events scheduled for today',
        inputSchema: { calendarId: z.string().optional().describe('Calendar ID (default: primary)') }
    },
    async ({ calendarId = 'primary' }) => {
        try {
            const calendar = calendarApi();
            const { timeMin, timeMax } = todayRange();
            const res = await calendar.events.list({
                calendarId,
                timeMin,
                timeMax,
                singleEvents: true,
                orderBy: 'startTime'
            });
            const events = res.data.items || [];
            const lines = events.map(ev => `• ${ev.summary || '(no title)'} — ${ev.start?.dateTime || ev.start?.date}`);
            const header = `Today\'s events (${new Date().toDateString()}):`;
            return { content: [{ type: 'text', text: `${header}\n${lines.join('\n') || 'No events today.'}` }] };
        } catch (e) {
            console.error('get_today error:', e);
            throw e;
        }
    }
);


// Tool: create_event
server.registerTool(
    'create_event',
    {
        title: 'Create Calendar Event',
        description: 'Create a calendar event with start/end ISO times',
        inputSchema: {
            calendarId: z.string().optional().describe('Calendar ID (default: primary)'),
            summary: z.string().describe('Event title'),
            description: z.string().optional(),
            location: z.string().optional(),
            startISO: z.string().describe('Start ISO 8601, e.g. 2025-08-28T16:00:00+05:00'),
            endISO: z.string().describe('End ISO 8601'),
            attendeesEmails: z.array(z.string()).optional().describe('List of attendee emails')
        }
    },
    async ({ calendarId = 'primary', summary, description, location, startISO, endISO, attendeesEmails = [] }) => {
        try {
            const calendar = calendarApi();
            const event = {
                summary,
                description,
                location,
                start: {
                    dateTime: startISO,
                    timeZone: 'Asia/Karachi'
                },
                end: {
                    dateTime: endISO,
                    timeZone: 'Asia/Karachi'
                },
                attendees: attendeesEmails.map(e => ({ email: e }))
            };
            const res = await calendar.events.insert({ calendarId, requestBody: event });
            return { content: [{ type: 'text', text: `Created: ${res.data.htmlLink || res.data.id}` }] };
        } catch (e) {
            console.error('create_event error:', e);
            throw e;
        }
    }
);

// Start stdio transport (don’t write to stdout except via transport)
const transport = new StdioServerTransport();
await server.connect(transport).then(() => {
    console.log("✅ MCP Google Calendar server is running");
});
