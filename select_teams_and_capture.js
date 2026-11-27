const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');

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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-profile-verify-partidas6');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9222',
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
      const res = await fetch('http://127.0.0.1:9222/json/version');
      const data = await res.json();
      webSocketDebuggerUrl = data.webSocketDebuggerUrl;
      if (webSocketDebuggerUrl) break;
    } catch (e) {}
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

  ws.onmessage = (evt) => {
    const data = JSON.parse(evt.data);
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
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(3500);

  async function captureView(width, height, outputPath, isMobile = false) {
    await sendSession('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: isMobile
    });
    await sendSession('Emulation.setVisibleSize', { width, height });
    await sleep(2000);

    const { data } = await sendSession('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false
    });
    fs.writeFileSync(outputPath, Buffer.from(data, 'base64'));
    console.log(`Screenshot salva: ${outputPath}`);
  }

  // Partidas do Rachão 108
  await sendSession('Page.navigate', { url: 'http://localhost:5174/rachoes/108/partidas' });
  await sleep(3500);

  // 1. Clicar em Time 1 para abrir modal
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const time1Btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('TIME 1'));
        if (time1Btn) time1Btn.click();
      })()
    `
  });
  await sleep(1000);

  // Selecionar primeiro time disponível no modal
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const teamButtons = Array.from(document.querySelectorAll('div[class*="fixed"] button')).filter(b => b.textContent && b.textContent.includes('TIME'));
        if (teamButtons.length > 0) teamButtons[0].click();
      })()
    `
  });
  await sleep(1000);

  // 2. Clicar em Time 2 para abrir modal
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const time2Btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('TIME 2'));
        if (time2Btn) time2Btn.click();
      })()
    `
  });
  await sleep(1000);

  // Selecionar segundo time disponível no modal
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const teamButtons = Array.from(document.querySelectorAll('div[class*="fixed"] button')).filter(b => b.textContent && b.textContent.includes('TIME'));
        if (teamButtons.length > 0) teamButtons[0].click();
      })()
    `
  });
  await sleep(1000);

  // Capturar tela com os dois times e seus jogadores escalados!
  await captureView(1440, 900, path.join(artifactDir, 'rachoes_partida_times_escalados_desktop.png'), false);
  await captureView(390, 844, path.join(artifactDir, 'rachoes_partida_times_escalados_mobile.png'), true);

  // 3. Teste do Delete Modal no Dashboard
  await sendSession('Page.navigate', { url: 'http://localhost:5174/rachoes' });
  await sleep(3000);

  // Abrir modal de exclusão
  const openRes = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = document.querySelector('button[title*="Excluir este rachão"]');
        if (btn) {
          btn.click();
          return 'MODAL_ABERTO';
        }
        return 'BTN_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  console.log('Resultado abrir modal:', openRes.result?.value);
  await sleep(800);

  await captureView(1440, 900, path.join(artifactDir, 'rachoes_delete_modal_aberto.png'), false);

  // Clicar no botão de exclusão
  const delRes = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const confirmBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Confirmar Exclusão'));
        if (confirmBtn) {
          confirmBtn.click();
          return 'CLICOU_CONFIRMAR';
        }
        return 'CONFIRMAR_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  console.log('Resultado confirmar exclusão:', delRes.result?.value);
  await sleep(1000);

  await captureView(1440, 900, path.join(artifactDir, 'rachoes_delete_modal_fechado_sucesso.png'), false);

  ws.close();
  chromeProcess.kill();
  console.log('Script finalizado!');
}

run().catch(e => {
  console.error('Erro:', e);
  process.exit(1);
});
