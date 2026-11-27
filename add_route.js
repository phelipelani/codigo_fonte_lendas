const fs = require('fs');
const filePath = 'C:/Users/Micro/.gemini/antigravity/scratch/futlendas/apihostinguer/public/index.php';
let content = fs.readFileSync(filePath, 'utf8');

const target = '(new RodadaController())->updateRachaoConfig((int)$m[1]); exit;\n    }';
const targetCRLF = '(new RodadaController())->updateRachaoConfig((int)$m[1]); exit;\r\n    }';

const addition = `
    if (preg_match('#^/rachoes/(\\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->destroy((int)$m[1]); exit;
    }`;

if (content.includes(targetCRLF)) {
  content = content.replace(targetCRLF, targetCRLF + addition.replace(/\n/g, '\r\n'));
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('REPLACED_CRLF');
} else if (content.includes(target)) {
  content = content.replace(target, target + addition);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('REPLACED_LF');
} else {
  console.error('TARGET_NOT_FOUND');
}
