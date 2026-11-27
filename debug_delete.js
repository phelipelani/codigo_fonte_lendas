const WebSocket = require('ws');
(async () => {
  const v = await fetch('http://127.0.0.1:9222/json/version').then(r => r.json());
  const ws = new WebSocket(v.webSocketDebuggerUrl);
  let id = 1;
  const callbacks = new Map();
  function send(m, p={}) {
    return new Promise((res, rej) => {
      const i = id++;
      callbacks.set(i, {res, rej});
      ws.send(JSON.stringify({id: i, method: m, params: p}));
    });
  }
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.id && callbacks.has(d.id)) {
      const {res, rej} = callbacks.get(d.id);
      callbacks.delete(d.id);
      if (d.error) rej(d.error); else res(d.result);
    }
  };
  await new Promise(r => ws.onopen = r);
  const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
  const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
  function s(m, p={}) {
    return new Promise((res, rej) => {
      const i = id++;
      callbacks.set(i, {res, rej});
      ws.send(JSON.stringify({id: i, sessionId, method: m, params: p}));
    });
  }
  await s('Runtime.enable');
  await s('Network.enable');
  ws.on('message', m => {
    const parsed = JSON.parse(m.toString());
    if (parsed.method === 'Runtime.consoleAPICalled') {
      console.log('CONSOLE:', parsed.params.type, parsed.params.args.map(a => a.value || a.description));
    }
    if (parsed.method === 'Network.responseReceived') {
      console.log('NET RESP:', parsed.params.response.url, parsed.params.response.status);
    }
  });

  await s('Page.navigate', {url: 'http://localhost:5174/rachoes'});
  await new Promise(r => setTimeout(r, 2000));
  await s('Runtime.evaluate', {expression: 'document.querySelector("button[title*=\\"Excluir este rachão\\"]")?.click()'});
  await new Promise(r => setTimeout(r, 600));
  await s('Runtime.evaluate', {expression: 'Array.from(document.querySelectorAll("button")).find(b => b.textContent?.includes("Confirmar Exclusão"))?.click()'});
  await new Promise(r => setTimeout(r, 2500));
  ws.close();
  process.exit(0);
})();
