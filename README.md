# WORLDSTATE AI

A realistic, AI-refereed open-world life simulator.

## Architecture
- `public/`: mobile-friendly browser game
- `server.js`: Express API and secure OpenAI proxy
- AI credentials are read from server environment variables only

## Run locally
1. Install Node.js 20+
2. Run `npm install`
3. Set `OPENAI_API_KEY` in your shell
4. Run `npm start`
5. Open `http://localhost:10000`

## Deploy on Render
Create a **Web Service** from this repository:
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Add environment variable `OPENAI_API_KEY` with your secret key
- Optional: `OPENAI_MODEL` = `gpt-4.1-mini`

Do not commit `.env` or expose API keys in frontend code.

## Current persistence
Player state is stored in browser localStorage. It persists on the same browser/device but is not cloud-synchronised. A managed database and authentication are required for cross-device accounts and durable cloud saves.

## Safety and realism
AI outputs are bounded server-side, but generated outcomes are simulations, not verified real-world events. The game must not be used for legal, financial, medical or employment decisions.
