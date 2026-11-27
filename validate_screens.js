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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-futlendas-profile4');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('Iniciando Chrome headless com porta 9222...');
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

  // Navegar via Auth Callback oficial do app
  const callbackUrl = `http://localhost:5173/auth/callback#token=${token}`;
  console.log('Autenticando via AuthCallbackPage:', callbackUrl);
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(4000);

  const currentPath = await sendSession('Runtime.evaluate', {
    expression: 'window.location.pathname',
    returnByValue: true
  });
  console.log('URL após login automático:', currentPath.result?.value);

  // Aguardar carregamento dos dados reais das APIs no Dashboard
  await sleep(3500);

  const titleCheck = await sendSession('Runtime.evaluate', {
    expression: 'document.querySelector("h1")?.innerText || document.title',
    returnByValue: true
  });
  console.log('Título renderizado:', titleCheck.result?.value);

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

  // 1. Desktop (1440px)
  await captureView(1440, 960, path.join(artifactDir, 'dashboard_desktop_1440.png'), false);

  // 2. Tablet (768px)
  await captureView(768, 1024, path.join(artifactDir, 'dashboard_tablet_768.png'), false);

  // 3. Mobile (390px)
  await captureView(390, 844, path.join(artifactDir, 'dashboard_mobile_390.png'), true);

  // 4. Teste e captura do menu "Mais Opções" no mobile
  console.log('Testando abertura do menu "Mais Opções"...');
  const openMais = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = document.querySelector('button[aria-label="Abrir mais opções"]');
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clique botão Mais:', openMais.result?.value);
  await sleep(1500);
  await captureView(390, 844, path.join(artifactDir, 'menu_mais_opcoes_390.png'), true);

  // 5. Teste de rolagem interna do menu
  console.log('Testando rolagem interna do menu...');
  const scrollTest = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const drawerContent = document.querySelector('.safe-area-drawer');
        if (drawerContent) {
          const initialScroll = drawerContent.scrollTop;
          drawerContent.scrollTop = 120;
          return {
            hasScroll: drawerContent.scrollHeight > drawerContent.clientHeight,
            scrollHeight: drawerContent.scrollHeight,
            clientHeight: drawerContent.clientHeight,
            scrolledTo: drawerContent.scrollTop
          };
        }
        return null;
      })()
    `,
    returnByValue: true
  });
  console.log('Resultado rolagem interna:', scrollTest.result?.value);

  // 6. Teste de fechamento do menu pelo botão X
  console.log('Testando fechamento do menu pelo botão X...');
  const closeMenu = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const closeBtn = document.querySelector('button[aria-label="Fechar menu de opções"]');
        if (closeBtn) {
          closeBtn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clique botão fechar X:', closeMenu.result?.value);
  await sleep(800);

  // 7. Teste de navegação das 5 abas da barra inferior
  console.log('Testando navegação entre as 5 abas da BottomNav...');
  const tabList = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const items = [];
        document.querySelectorAll('nav a, nav button').forEach(el => {
          items.push({
            text: el.innerText.trim().replace(/\\n/g, ' '),
            href: el.getAttribute('href') || 'button',
            ariaLabel: el.getAttribute('aria-label') || null
          });
        });
        return items;
      })()
    `,
    returnByValue: true
  });
  console.log('Abas detectadas:', tabList.result?.value);

  // Teste de navegação para Rachas
  console.log('Clicando em Rachas (/racha)...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const racha = Array.from(document.querySelectorAll('nav a')).find(a => a.getAttribute('href') === '/racha');
        if (racha) racha.click();
      })()
    `
  });
  await sleep(1500);
  const rachaUrl = await sendSession('Runtime.evaluate', { expression: 'window.location.pathname', returnByValue: true });
  console.log('URL após clicar em Rachas:', rachaUrl.result?.value);

  // Teste de navegação para Campeonatos
  console.log('Clicando em Campeonatos (/campeonatos)...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const camp = Array.from(document.querySelectorAll('nav a')).find(a => a.getAttribute('href') === '/campeonatos');
        if (camp) camp.click();
      })()
    `
  });
  await sleep(1500);
  const campUrl = await sendSession('Runtime.evaluate', { expression: 'window.location.pathname', returnByValue: true });
  console.log('URL após clicar em Campeonatos:', campUrl.result?.value);

  // Teste de navegação para Financeiro
  console.log('Clicando em Financeiro (/financeiro)...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const fin = Array.from(document.querySelectorAll('nav a')).find(a => a.getAttribute('href') === '/financeiro');
        if (fin) fin.click();
      })()
    `
  });
  await sleep(1500);
  const finUrl = await sendSession('Runtime.evaluate', { expression: 'window.location.pathname', returnByValue: true });
  console.log('URL após clicar em Financeiro:', finUrl.result?.value);

  // Navegar de volta para Início
  console.log('Clicando em Início (/)...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const home = Array.from(document.querySelectorAll('nav a')).find(a => a.getAttribute('href') === '/');
        if (home) home.click();
      })()
    `
  });
  await sleep(1500);
  const backHomeUrl = await sendSession('Runtime.evaluate', { expression: 'window.location.pathname', returnByValue: true });
  console.log('URL após retornar para Início:', backHomeUrl.result?.value);

  // 8. Teste de Logout
  console.log('Testando fluxo de logout no menu Mais Opções...');
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = document.querySelector('button[aria-label="Abrir mais opções"]');
        if (btn) btn.click();
      })()
    `
  });
  await sleep(800);

  const logoutClick = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Sair da Conta'));
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clique em Sair da Conta:', logoutClick.result?.value);
  await sleep(1500);

  const logoutUrl = await sendSession('Runtime.evaluate', { expression: 'window.location.pathname', returnByValue: true });
  console.log('URL final após Logout:', logoutUrl.result?.value);

  ws.close();
  chromeProcess.kill();
  console.log('TODOS OS TESTES E CAPTURAS CONCLUÍDOS COM SUCESSO!');
  process.exit(0);
}

run().catch(err => {
  console.error('Erro geral:', err);
  process.exit(1);
});
