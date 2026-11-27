const api = require('axios');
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

(async () => {
  try {
    const resTimes = await api.get('https://api.futlendas.com.br/rodadas/108/times', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Times count:', resTimes.data.length);
    const goleirosTimes = resTimes.data.filter(j => j.posicao && j.posicao.toLowerCase().includes('gol'));
    console.log('Goleiros em times:', goleirosTimes.map(g => ({ id: g.id, nome: g.nome, time: g.nome_time })));

    const resJog = await api.get('https://api.futlendas.com.br/rodadas/108/jogadores', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('Jogadores rodada count:', resJog.data.length);
    const goleirosJog = resJog.data.filter(j => j.posicao && j.posicao.toLowerCase().includes('gol'));
    console.log('Goleiros em rodada_jogadores:', goleirosJog.map(g => ({ id: g.id, nome: g.nome })));
  } catch (e) {
    console.error('Error:', e?.response?.data || e.message);
  }
})();
