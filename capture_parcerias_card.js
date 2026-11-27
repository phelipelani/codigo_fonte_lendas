const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function base64UrlEncode(str) {
  return Buffer.from(str).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const secret = 'sua-chave-secreta-muito-segura-aqui';
const header = { typ: 'JWT', alg: 'HS256' };
const payload = {
  userId: 1,
  username: 'Administrador',
  role: 'admin',
  email: 'admin@futlendas.com.br',
  jogadorId: 1,
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 86400 * 30
};
const headerEnc = base64UrlEncode(JSON.stringify(header));
const payloadEnc = base64UrlEncode(JSON.stringify(payload));
const signature = crypto.createHmac('sha256', secret).update(headerEnc + '.' + payloadEnc).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = headerEnc + '.' + payloadEnc + '.' + signature;

const artifactDir = 'C:/Users/Micro/.gemini/antigravity/brain/0321d06c-918a-41db-bb55-c048d5aa3855';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-futlendas-parcerias');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('Iniciando Chrome para captura focada do card Parcerias...');
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9226',
    '--user-data-dir=' + userDataDir,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    'about:blank'
  ]);

  let webSocketDebuggerUrl = null;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const res = await fetch('http://127.0.0.1:9226/json/version');
      const data = await res.json();
      webSocketDebuggerUrl = data.webSocketDebuggerUrl;
      if (webSocketDebuggerUrl) break;
    } catch (e) {}
  }

  if (!webSocketDebuggerUrl) {
    console.error('Falha ao conectar no Chrome');
    chromeProcess.kill();
    process.exit(1);
  }

  const ws = new WebSocket(webSocketDebuggerUrl);
  let id = 1;
  const callbacks = new Map();

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      callbacks.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.id && callbacks.has(data.id)) {
      const { resolve, reject } = callbacks.get(data.id);
      callbacks.delete(data.id);
      if (data.error) reject(data.error);
      else resolve(data.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });

  function sendSession(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++;
      callbacks.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, sessionId, method, params }));
    });
  }

  await sendSession('Page.enable');
  await sendSession('Runtime.enable');
  await sendSession('DOM.enable');

  const callbackUrl = `http://localhost:5174/auth/callback#token=${token}`;
  console.log('Autenticando...');
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(3500);

  console.log('Navegando para /vestiario...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/vestiario' });
  await sleep(4000);

  // 1. Desktop: Scroll e foco direto no card de Parcerias
  await sendSession('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 2,
    mobile: false
  });
  await sendSession('Emulation.setVisibleSize', { width: 1440, height: 1000 });

  // Scroll até o elemento que contém "PARCERIAS DO VESTIÁRIO"
  const scrollResult = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const headings = Array.from(document.querySelectorAll('h3, span, div'));
        const el = headings.find(h => (h.textContent || '').includes('PARCERIAS DO VESTIÁRIO'));
        if (el) {
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Card Parcerias localizado no DOM:', scrollResult.result?.value);
  await sleep(1500);

  // Capturar viewport desktop alinhado no card
  const desktopCardShot = await sendSession('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false
  });
  const desktopOutPath = path.join(artifactDir, 'vestiario_parcerias_desktop.png');
  fs.writeFileSync(desktopOutPath, Buffer.from(desktopCardShot.data, 'base64'));
  console.log('Salvo:', desktopOutPath);

  // 2. Mobile: Viewport 390x844 iPhone
  await sendSession('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 900,
    deviceScaleFactor: 2,
    mobile: true
  });
  await sendSession('Emulation.setVisibleSize', { width: 390, height: 900 });

  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const headings = Array.from(document.querySelectorAll('h3, span, div'));
        const el = headings.find(h => (h.textContent || '').includes('PARCERIAS DO VESTIÁRIO'));
        if (el) {
          el.scrollIntoView({ behavior: 'instant', block: 'start' });
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  await sleep(1500);

  const mobileCardShot = await sendSession('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false
  });
  const mobileOutPath = path.join(artifactDir, 'vestiario_parcerias_mobile.png');
  fs.writeFileSync(mobileOutPath, Buffer.from(mobileCardShot.data, 'base64'));
  console.log('Salvo:', mobileOutPath);

  ws.close();
  chromeProcess.kill();
  console.log('Capturas concluídas com sucesso!');
}

run().catch(console.error);
