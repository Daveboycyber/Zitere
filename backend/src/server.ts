import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { CORS_ORIGINS, FRONTEND_DIST, PORT, faucetEnabled, fiberEnabled } from './config.js';
import { checkFiberConnection } from './fiber/index.js';
import { startInvoiceWatcher } from './fiber/payments.js';
import { otpProvider } from './otp/index.js';
import { MessageCentralOtpProvider } from './otp/messagecentral.js';
import { api } from './routes.js';

const app = express();
app.disable('x-powered-by');

// The frontend on GitHub Pages calls this API from another origin. Auth is a Bearer token
// (no cookies), so allowing the listed origins is enough.
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && CORS_ORIGINS.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json());
app.use('/api', api);

// Serve the built React app when it exists (npm run build).
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Zitere API running at http://localhost:${PORT}`);
  if (otpProvider instanceof MessageCentralOtpProvider) {
    console.log('OTP: sending real email codes via Message Central');
    void otpProvider.checkConnection();
  } else {
    console.log('OTP: Message Central not configured (backend/.env.local), codes will be printed here');
  }
  if (fiberEnabled) {
    void checkFiberConnection();
    startInvoiceWatcher();
    console.log(faucetEnabled ? 'Faucet: test dollars on' : 'Faucet: off (FAUCET_RPC_URL not set)');
  }
  else console.log('Fiber: node not configured (FIBER_RPC_URL / FIBER_RPC_TOKEN in backend/.env.local)');
});
