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
  username: 'LANI',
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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-futlendas-estudio-editor-v3');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('Iniciando Chrome para captura do Estúdio e Editor de Foto...');
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9229',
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
      const res = await fetch('http://127.0.0.1:9229/json/version');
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

  // Navegar inicialmente para o domínio para setar localStorage
  await sendSession('Page.navigate', { url: 'http://localhost:5174/' });
  await sleep(1500);

  console.log('Injetando autenticação no localStorage...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const token = "${token}";
        localStorage.setItem('token', token);
        localStorage.setItem('futlendas-auth-storage', JSON.stringify({
          state: {
            token: token,
            user: { id: 1, name: 'LANI', role: 'admin', email: 'admin@futlendas.com.br', jogadorId: 1, jogador_id: 1 },
            isLoading: false
          },
          version: 0
        }));
      })()
    `
  });
  await sleep(1000);

  console.log('Navegando para /vestiario...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/vestiario' });
  await sleep(4000);

  async function captureView(width, height, outputPath, isMobile = false) {
    console.log(`Capturando: ${width}x${height} (Mobile: ${isMobile}) -> ${outputPath}`);
    await sendSession('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: isMobile
    });
    await sendSession('Emulation.setVisibleSize', { width, height });
    await sleep(1200);

    const { data } = await sendSession('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false
    });
    fs.writeFileSync(outputPath, Buffer.from(data, 'base64'));
    console.log('Salvo com sucesso:', outputPath);
  }

  // 1. Abrir Estúdio do Vestiário Desktop (1440x960)
  console.log('Abrindo Estúdio do Vestiário...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').toLowerCase().includes('estúdio')
        );
        if (btn) btn.click();
      })()
    `
  });
  await sleep(2500);

  const estudioDesktopPath = path.join(artifactDir, 'estudio_11_brasoes_desktop.png');
  await captureView(1440, 960, estudioDesktopPath, false);

  // 2. Abrir o Editor de Enquadramento clicando no botão "Enquadramento"
  console.log('Abrindo Editor de Enquadramento da Foto...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').includes('Enquadramento')
        );
        if (btn) btn.click();
      })()
    `
  });
  await sleep(2500);

  const editorDesktopPath = path.join(artifactDir, 'editor_enquadramento_desktop.png');
  await captureView(1440, 960, editorDesktopPath, false);

  // 3. Captura Mobile do Editor de Enquadramento (390x844)
  console.log('Capturando Editor de Enquadramento no Mobile...');
  const editorMobilePath = path.join(artifactDir, 'editor_enquadramento_mobile_390.png');
  await captureView(390, 844, editorMobilePath, true);

  // Fechar o Editor de Enquadramento
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const closeBtn = btns.find(b => b.querySelector('svg.lucide-x'));
        if (closeBtn) closeBtn.click();
      })()
    `
  });
  await sleep(1500);

  // 4. Captura Mobile do Estúdio do Vestiário (390x844)
  console.log('Capturando Estúdio do Vestiário no Mobile...');
  const estudioMobilePath = path.join(artifactDir, 'estudio_mobile_390.png');
  await captureView(390, 844, estudioMobilePath, true);

  // Fechar Estúdio
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const cancelBtn = btns.find(b => (b.textContent || '').includes('Cancelar'));
        if (cancelBtn) cancelBtn.click();
      })()
    `
  });
  await sleep(1500);

  // 5. Abrir Modal de Compartilhamento para validar Canvas 1080x1920
  console.log('Abrindo Modal de Compartilhamento Social...');
  await sendSession('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 960,
    deviceScaleFactor: 2,
    mobile: false
  });
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').toLowerCase().includes('compartilhar')
        );
        if (btn) btn.click();
      })()
    `
  });
  await sleep(4000);

  // Extrair o canvas PNG 1080x1920 diretamente
  const canvasData = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const c = document.querySelector('canvas');
        return c ? c.toDataURL('image/png') : null;
      })()
    `,
    returnByValue: true
  });

  if (canvasData.result?.value) {
    const base64Data = canvasData.result.value.replace(/^data:image\/png;base64,/, '');
    const canvasOutPath = path.join(artifactDir, 'ficha_exportada_1080x1920.png');
    fs.writeFileSync(canvasOutPath, Buffer.from(base64Data, 'base64'));
    console.log('Ficha 1080x1920 exportada com sucesso:', canvasOutPath);
  }

  const shareModalPath = path.join(artifactDir, 'share_modal_com_enquadramento.png');
  await captureView(1440, 960, shareModalPath, false);

  ws.close();
  chromeProcess.kill();
  console.log('Todas as capturas foram concluídas!');
}

run().catch(console.error);
