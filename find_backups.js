const { execSync } = require('child_process');
const keyPath = "C:/Users/Micro/OneDrive/Documentos/chaveoracle.key";
const sshCmd = `ssh -i "${keyPath}" -o StrictHostKeyChecking=no ubuntu@147.15.104.131`;

console.log(execSync(`${sshCmd} "sudo ls -lah /var/lib/mysql/db_futlendas"`).toString());
