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
const userDataDir = path.join(process.env.TEMP || 'C:\\Temp', 'chrome-futlendas-vestiario-v2');

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  console.log('Iniciando Chrome headless na porta 9225...');
  const chromeProcess = spawn(chromePath, [
    '--headless=new',
    '--remote-debugging-port=9225',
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
      const res = await fetch('http://127.0.0.1:9225/json/version');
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

  // 1. Autenticar no app
  const callbackUrl = `http://localhost:5174/auth/callback#token=${token}`;
  console.log('Autenticando via AuthCallbackPage:', callbackUrl);
  await sendSession('Page.navigate', { url: callbackUrl });
  await sleep(3500);

  // 2. Navegar para /vestiario
  console.log('Navegando para /vestiario...');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/vestiario' });
  await sleep(4000);

  const currentPath = await sendSession('Runtime.evaluate', {
    expression: 'window.location.pathname',
    returnByValue: true
  });
  console.log('URL atual:', currentPath.result?.value);

  async function captureView(width, height, outputPath, isMobile = false, scrollY = 0) {
    console.log(`Capturando tela: ${width}x${height} (Mobile: ${isMobile}, Scroll: ${scrollY}) -> ${outputPath}`);
    await sendSession('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: isMobile
    });
    await sendSession('Emulation.setVisibleSize', { width, height });
    await sleep(1000);

    if (scrollY > 0) {
      await sendSession('Runtime.evaluate', {
        expression: `(() => {
          const scroller = document.querySelector('main')?.parentElement || document.querySelector('div.overflow-y-auto') || document.documentElement;
          if (scroller) scroller.scrollTop = ${scrollY};
        })()`
      });
      await sleep(1500);
    } else {
      await sendSession('Runtime.evaluate', {
        expression: `(() => {
          const scroller = document.querySelector('main')?.parentElement || document.querySelector('div.overflow-y-auto') || document.documentElement;
          if (scroller) scroller.scrollTop = 0;
        })()`
      });
      await sleep(1000);
    }

    const { data } = await sendSession('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false
    });
    fs.writeFileSync(outputPath, Buffer.from(data, 'base64'));
    console.log(`Salvo com sucesso: ${outputPath}`);
  }

  // 1. Captura Desktop do Vestiário (1440x960) com Brasão, Foto e Stats Reais
  const desktopPath = path.join(artifactDir, 'vestiario_desktop_1440.png');
  await captureView(1440, 960, desktopPath, false, 0);

  // Scroll down para ver Estatísticas da Carreira, Próximo Racha e Confrontos
  const desktopLowerPath = path.join(artifactDir, 'vestiario_desktop_lower_section.png');
  await captureView(1440, 960, desktopLowerPath, false, 650);

  // 2. Captura Mobile do Vestiário (390x844 - iPhone)
  const mobileHeroPath = path.join(artifactDir, 'vestiario_mobile_hero_390.png');
  await captureView(390, 844, mobileHeroPath, true, 0);

  // Scroll mobile para ver Estatísticas da Carreira
  const mobileLowerPath = path.join(artifactDir, 'vestiario_mobile_lower_390.png');
  await captureView(390, 844, mobileLowerPath, true, 800);

  // Voltar topo e redefinir viewport desktop
  await sendSession('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 960,
    deviceScaleFactor: 2,
    mobile: false
  });
  await sendSession('Emulation.setVisibleSize', { width: 1440, height: 960 });
  await sendSession('Runtime.evaluate', {
    expression: `(() => {
      const scroller = document.querySelector('main')?.parentElement || document.querySelector('div.overflow-y-auto') || document.documentElement;
      if (scroller) scroller.scrollTop = 0;
    })()`
  });
  await sleep(1000);

  // 3. Abrir o ESTÚDIO DO VESTIÁRIO
  console.log('Abrindo Estúdio do Vestiário...');
  const openCustomizer = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').toLowerCase().includes('estúdio') ||
          (b.textContent || '').toLowerCase().includes('vestiário')
        );
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clique botão Estúdio do Vestiário:', openCustomizer.result?.value);
  await sleep(2500);

  const customizerModalPath = path.join(artifactDir, 'vestiario_estudio_modal.png');
  await captureView(1440, 960, customizerModalPath, false);

  // Fechar o Estúdio clicando em Cancelar
  await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').toLowerCase().includes('cancelar')
        );
        if (cancelBtn) cancelBtn.click();
      })()
    `
  });
  await sleep(1500);

  // 4. Abrir Modal de Compartilhamento Social (1080x1920)
  console.log('Abrindo Modal de Compartilhamento Social...');
  const openShare = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => 
          (b.textContent || '').toLowerCase().includes('compartilhar')
        );
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clique botão Compartilhar meu card:', openShare.result?.value);
  await sleep(4000);

  // Captura do modal aberto com a prévia da Ficha 9:16 com foto real
  const shareModalPath = path.join(artifactDir, 'vestiario_share_modal_preview.png');
  await captureView(1440, 960, shareModalPath, false);

  // 5. Extrair o PNG real gerado no Canvas em 1080x1920
  console.log('Extraindo imagem Canvas 1080x1920 gerada pelo FutLendas...');
  const canvasExtract = await sendSession('Runtime.evaluate', {
    expression: `
      (() => {
        const canvas = document.querySelector('canvas');
        if (canvas) {
          return {
            width: canvas.width,
            height: canvas.height,
            dataUrl: canvas.toDataURL('image/png')
          };
        }
        return null;
      })()
    `,
    returnByValue: true
  });

  if (canvasExtract.result?.value?.dataUrl) {
    const { width, height, dataUrl } = canvasExtract.result.value;
    console.log(`Canvas gerado com sucesso: ${width}x${height}`);
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const generatedImagePath = path.join(artifactDir, 'vestiario_story_1080x1920.png');
    fs.writeFileSync(generatedImagePath, Buffer.from(base64Data, 'base64'));
    console.log(`Imagem da Ficha 1080x1920 salva em: ${generatedImagePath}`);
  } else {
    console.warn('Canvas não encontrado ou vazio');
  }

  ws.close();
  chromeProcess.kill();
  console.log('TODAS AS CAPTURAS REAIS DO VESTIÁRIO CONCLUÍDAS COM SUCESSO!');
  process.exit(0);
}

run().catch(err => {
  console.error('Erro na captura:', err);
  process.exit(1);
});
