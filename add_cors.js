const fs = require('fs');
const filePath = 'C:/Users/Micro/.gemini/antigravity/scratch/futlendas/apihostinguer/public/index.php';
let content = fs.readFileSync(filePath, 'utf8');

const target = "if (in_array($origin, $allowedOrigins, true)) {";
const replacement = "$isLocalhost = (bool)preg_match('#^https?://(localhost|127\\\\.0\\\\.0\\\\.1)(:\\\\d+)?$#', $origin);\r\nif (in_array($origin, $allowedOrigins, true) || $isLocalhost) {";

if (content.includes(target)) {
  content = content.replace(target, replacement);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('CORS_UPDATED');
} else {
  console.error('TARGET_NOT_FOUND');
}
