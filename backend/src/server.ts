import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { DATA_FILE, FRONTEND_DIST, PORT, fiberEnabled } from './config.js';
import { checkFiberConnection } from './fiber/index.js';
import { startInvoiceWatcher } from './fiber/payments.js';
import { otpProvider } from './otp/index.js';
import { MessageCentralOtpProvider } from './otp/messagecentral.js';
import { api } from './routes.js';

const app = express();
app.disable('x-powered-by');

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
  console.log(`Storage: ${DATA_FILE}`);
  if (otpProvider instanceof MessageCentralOtpProvider) {
    console.log('OTP: sending real SMS via Message Central');
    void otpProvider.checkConnection();
  } else {
    console.log('OTP: Message Central not configured (backend/.env.local), codes will be printed here');
  }
  if (fiberEnabled) {
    void checkFiberConnection();
    startInvoiceWatcher();
  }
  else console.log('Fiber: node not configured (FIBER_RPC_URL / FIBER_RPC_TOKEN in backend/.env.local)');
});
