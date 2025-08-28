import './env.mjs';
import { google } from 'googleapis';


export function getOAuth2Client() {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN } = process.env;
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) {
        const missing = [
            !GOOGLE_CLIENT_ID && 'GOOGLE_CLIENT_ID',
            !GOOGLE_CLIENT_SECRET && 'GOOGLE_CLIENT_SECRET',
            !GOOGLE_REFRESH_TOKEN && 'GOOGLE_REFRESH_TOKEN',
        ].filter(Boolean).join(', ');
        throw new Error(`Missing Google OAuth env vars: ${missing}. Add to server/.env`);
    }
    const oAuth2 = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        // For installed apps we don’t need redirect here; refresh token is enough
    );
    oAuth2.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });
    return oAuth2;
}


export function calendarApi() {
    const auth = getOAuth2Client();
    return google.calendar({ version: 'v3', auth });
}


export function todayRange(tz = process.env.DEFAULT_TZ || 'UTC') {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return {
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        timeZone: tz,
    };
}