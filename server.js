const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const port = 3000;

const DATA_FILE = path.join(__dirname, 'data.json');

app.use(express.static('public'));
app.use(express.json());

function readData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { users: {} };
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Zitere is alive' });
});

app.post('/api/send-otp', (req, res) => {
  const { phone } = req.body;
  console.log('OTP requested for:', phone);
  res.json({ success: true, message: 'Code sent' });
});

app.post('/api/verify-otp', (req, res) => {
  const { phone, otp } = req.body;
  console.log('Verifying OTP for', phone, 'code:', otp);

  if (otp && otp.length >= 4) {
    const data = readData();

    if (!data.users[phone]) {
      data.users[phone] = {
        phone,
        balanceUSD: 0,
        createdAt: new Date().toISOString()
      };
      writeData(data);
      console.log('New user created:', phone);
    }

    // Create Fiber identity if it doesn’t exist
    if (!data.users[phone].fiberId) {
      data.users[phone].fiberId = 'ztr_' + Math.random().toString(36).substring(2, 10);
      writeData(data);
      console.log('Fiber identity created:', data.users[phone].fiberId);
    }

    res.json({ success: true, message: 'Verified', user: data.users[phone] });
  } else {
    res.json({ success: false, message: 'Invalid code' });
  }
});

app.post('/api/add-money', (req, res) => {
  const { phone, amountNGN } = req.body;
  console.log('Add money:', phone, amountNGN);

  const data = readData();

  if (!data.users[phone]) {
    return res.json({ success: false, message: 'User not found' });
  }

  const usdAdded = Number(amountNGN) / 1600;
  data.users[phone].balanceUSD += usdAdded;
  writeData(data);

  res.json({
    success: true,
    balanceUSD: data.users[phone].balanceUSD,
    addedUSD: usdAdded
  });
});

app.listen(port, () => {
  console.log(`Zitere running at http://localhost:${port}`);
});