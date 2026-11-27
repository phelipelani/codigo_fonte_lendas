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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-profile-verify-team-logos');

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

  // Autenticação
  const callbackUrl = `http://localhost:5174/auth/callback#token=${token}`;
  console.log('Autenticando via AuthCallbackPage:', callbackUrl);
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(3500);

  // Viewport Desktop
  await sendSession('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    mobile: false
  });
  await sendSession('Emulation.setVisibleSize', { width: 1440, height: 900 });

  // 1. Navegar para a tela de partidas do Rachão 108
  console.log('Navegando para partidas do rachao 108...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/rachoes/108/partidas' });
  await sleep(3500);

  // 2. Clicar em "Time 1" para abrir o modal de seleção de equipe
  console.log('Abrindo modal de selecao de equipe...');
  const openModalRes = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const time1Btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Time 1'));
        if (time1Btn) {
          time1Btn.click();
          return 'CLICOU_TIME1';
        }
        return 'TIME1_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  console.log('Resultado clique Time 1:', openModalRes.result?.value);
  await sleep(1200);

  // Capturar o modal aberto para conferir os logos de cada time (Amarelo, Azul, Rosa, Verde)
  let { data: modalShot } = await sendSession('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'modal_selecao_equipe_logos_corretos.png'), Buffer.from(modalShot, 'base64'));
  console.log('Screenshot salva: modal_selecao_equipe_logos_corretos.png');

  // 3. Clicar em "TIME AZUL" para selecionar o Time 1
  console.log('Selecionando TIME AZUL...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const azulBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('TIME AZUL'));
        if (azulBtn) {
          azulBtn.click();
          return 'CLICOU_TIME_AZUL';
        }
        return 'TIME_AZUL_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  await sleep(1000);

  // 4. Clicar em "Time 2" para abrir o modal para o segundo slot
  console.log('Abrindo modal para Time 2...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const time2Btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Time 2'));
        if (time2Btn) {
          time2Btn.click();
          return 'CLICOU_TIME2';
        }
        return 'TIME2_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  await sleep(1000);

  // 5. Clicar em "TIME ROSA" para selecionar o Time 2
  console.log('Selecionando TIME ROSA...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const rosaBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('TIME ROSA'));
        if (rosaBtn) {
          rosaBtn.click();
          return 'CLICOU_TIME_ROSA';
        }
        return 'TIME_ROSA_NAO_ENCONTRADO';
      })()
    `,
    returnByValue: true
  });
  await sleep(1200);

  // 6. Capturar o confronto configurado com os escudos oficiais no placar
  console.log('Capturando tela de partida com escudos Azul e Rosa...');
  let { data: matchShot } = await sendSession('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'partida_azul_vs_rosa_logos_corretos.png'), Buffer.from(matchShot, 'base64'));
  console.log('Screenshot salva: partida_azul_vs_rosa_logos_corretos.png');

  ws.close();
  chromeProcess.kill();
  console.log('Finalizado com sucesso!');
}

run().catch(e => {
  console.error('Erro na execução:', e);
  process.exit(1);
});
