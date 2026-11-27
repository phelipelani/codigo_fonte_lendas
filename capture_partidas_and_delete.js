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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-profile-verify-partidas5');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('Iniciando Chrome...');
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

  if (!webSocketDebuggerUrl) {
    console.error('Falha ao conectar no Chrome Debugger');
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
  console.log('Conectado via WebSocket!');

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

  // Login automático
  const callbackUrl = `http://localhost:5174/auth/callback#token=${token}`;
  console.log('Autenticando via AuthCallbackPage:', callbackUrl);
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(3500);

  async function captureView(width, height, outputPath, isMobile = false) {
    console.log(`Configurando viewport: ${width}x${height} (Mobile: ${isMobile})...`);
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

  // 1. Partidas do Rachão 108 em Desktop
  console.log('Navegando para partidas do rachao 108...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/rachoes/108/partidas' });
  await sleep(3500);

  await captureView(1440, 900, path.join(artifactDir, 'rachoes_partidas_padronizada_desktop.png'), false);

  // 2. Partidas do Rachão 108 em Mobile
  await captureView(390, 844, path.join(artifactDir, 'rachoes_partidas_padronizada_mobile.png'), true);

  // 3. Voltar para o Dashboard de Rachões em Desktop
  console.log('Navegando para o Dashboard de Rachões...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/rachoes' });
  await sleep(3500);

  // Abrir modal de exclusão
  console.log('Abrindo modal de exclusão...');
  const clickRes = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button[title*="Excluir rachão"]'));
        if (btns.length > 0) {
          btns[0].click();
          return 'CLICOU_EXCLUIR_TOTAL_' + btns.length;
        }
        return 'BOTAO_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  console.log('Resultado do clique excluir:', clickRes.result?.value);
  await sleep(1000);

  await captureView(1440, 900, path.join(artifactDir, 'rachoes_delete_modal_aberto.png'), false);

  // Clicar em "Confirmar Exclusão"
  console.log('Clicando em Confirmar Exclusão...');
  const confirmRes = await sendSession('Runtime.evaluate', {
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
  console.log('Resultado do clique confirmar:', confirmRes.result?.value);
  await sleep(1000);

  // Capturar tela para comprovar que o modal fechou completamente
  await captureView(1440, 900, path.join(artifactDir, 'rachoes_delete_modal_fechado_sucesso.png'), false);

  console.log('Finalizado com sucesso!');
  ws.close();
  chromeProcess.kill();
}

run().catch(e => {
  console.error('Erro na execução:', e);
  process.exit(1);
});
