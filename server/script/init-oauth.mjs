import '../src/env.mjs';
import open from 'open';
import readline from 'node:readline/promises';
import { google } from 'googleapis';


const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    console.error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env first');
    process.exit(1);
}


const oAuth2 = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, 'urn:ietf:wg:oauth:2.0:oob');
const SCOPES = ['https://www.googleapis.com/auth/calendar'];
const url = oAuth2.generateAuthUrl({ access_type: 'offline', scope: SCOPES, prompt: 'consent' });
console.error('\nOpen this URL to authorize and paste the code here:\n', url, '\n');
await open(url);


const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
const code = await rl.question('Enter the code from Google: ');
rl.close();


const { tokens } = await oAuth2.getToken(code.trim());
if (!tokens.refresh_token) {
    console.error('No refresh_token returned. Ensure you used Desktop app client + prompt=consent.');
    process.exit(1);
}
console.error('\nAdd this to server/.env :');
console.error('GOOGLE_REFRESH_TOKEN=' + tokens.refresh_token);