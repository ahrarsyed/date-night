# Project Date Night

A private, multi-stage dinner invitation with birthday PIN verification and Telegram restaurant notifications. No database or account is required.

## Local development

Use Node.js 22. Run `npm install`, copy `.env.example` to `.env.local`, and fill in the values:

- `BIRTHDAY_PIN`: the eight-digit birthday PIN, in DDMMYYYY format (`12081999`).
- `SESSION_SECRET`: a unique random secret of at least 32 characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `TELEGRAM_BOT_TOKEN`: your bot token from BotFather.
- `TELEGRAM_CHAT_ID`: the destination chat ID. Send your bot a message first, then use Telegram's `getUpdates` API privately to find it.

Run `npm run dev` and open the displayed local URL. The development server runs the same API as Vercel; real Telegram credentials are required to complete a restaurant selection. `npm run build` type-checks and builds the frontend.

## Deploy on Vercel

Import this repository as a Vite project, with build command `npm run build` and output directory `dist`. Add the four variables above in Vercel project settings for the desired environments and redeploy. They are server-only: never prefix them with `VITE_`, commit `.env.local`, or expose the bot token. Open the deployment's root URL over HTTPS.

Every page load starts at the PIN screen. Verification issues a short-lived signed authorization held only in page memory, so refreshes and new openings require the PIN again. The PIN is checked on the server. An eight-digit birthday is guessable by someone who knows it; this is a personal invitation, not strong authentication. No responses are stored in a database.

Each restaurant selection sends a Telegram message with the restaurant name and an India Standard Time timestamp. A selection is confirmed only after Telegram accepts it. If delivery fails, the screen offers a retry. A network interruption after Telegram accepts a message can make the outcome uncertain and a retry can produce a duplicate. Buttons are disabled while a request is in flight; after confirmation, she can choose again as often as she likes. The other-date options can also be revisited. No booking is made automatically.

## Personalize and check

Edit `src/config.ts` for the restaurants, date and nickname; invitation copy is in `src/main.tsx`. Add permission-cleared photos at `public/images/ong.jpg`, `focaccia.jpg`, and `koox.jpg`; decorative placeholders appear until then. Test the real Telegram bot and chat, all three choices, retries, refresh, and the alternative paths on mobile before sharing. Verify the date and restaurant details yourself.
