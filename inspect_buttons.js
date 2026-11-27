const { spawn } = require('child_process');
const crypto = require('crypto');
function base64UrlEncode(str) { return Buffer.from(str).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const headerEnc = base64UrlEncode(JSON.stringify({ typ: 'JWT', alg: 'HS256' }));
const payloadEnc = base64UrlEncode(JSON.stringify({ userId: 1, username: 'Administrador', role: 'admin', email: 'admin@futlendas.com.br', jogadorId: 1, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 * 30 }));
const signature = crypto.createHmac('sha256', 'sua-chave-secreta-muito-segura-aqui').update(headerEnc + '.' + payloadEnc).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = headerEnc + '.' + payloadEnc + '.' + signature;

async function check() {
  const chromeProcess = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=9224', '--no-first-run', '--disable-gpu', 'about:blank'
  ]);
  await new Promise(r => setTimeout(r, 2000));
  const res = await fetch('http://127.0.0.1:9224/json/version');
  const data = await res.json();
  const ws = new WebSocket(data.webSocketDebuggerUrl);
  let id = 1;
  const callbacks = new Map();
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = id++; callbacks.set(msgId, { resolve, reject }); ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }
  ws.onmessage = (event) => {
    const d = JSON.parse(event.data);
    if (d.id && callbacks.has(d.id)) {
      const { resolve } = callbacks.get(d.id); callbacks.delete(d.id); resolve(d.result);
    }
  };
  await new Promise(r => ws.onopen = r);
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  function sendSession(method, params = {}) {
    return new Promise(resolve => {
      const msgId = id++; callbacks.set(msgId, { resolve }); ws.send(JSON.stringify({ id: msgId, sessionId, method, params }));
    });
  }
  await sendSession('Page.enable');
  await sendSession('Runtime.enable');
  await sendSession('Page.navigate', { url: 'http://localhost:5174/auth/callback#token=' + token });
  await new Promise(r => setTimeout(r, 2500));
  await sendSession('Page.navigate', { url: 'http://localhost:5174/vestiario' });
  await new Promise(r => setTimeout(r, 3500));
  const btns = await sendSession('Runtime.evaluate', {
    expression: 'Array.from(document.querySelectorAll("button")).map(b => b.innerText.trim()).filter(Boolean)',
    returnByValue: true
  });
  console.log('Botões na tela:', JSON.stringify(btns.result?.value, null, 2));
  ws.close();
  chromeProcess.kill();
}
check();
