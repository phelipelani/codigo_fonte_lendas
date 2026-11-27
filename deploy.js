const { execSync } = require('child_process');
const fs = require('fs');

const keyPath = "C:/Users/Micro/OneDrive/Documentos/chaveoracle.key";
const host = "ubuntu@147.15.104.131";

console.log("1. Creating tar of dist...");
execSync(`tar -czf dist.tar.gz -C dist .`, { stdio: 'inherit' });

console.log("2. Uploading dist.tar.gz to server...");
execSync(`scp -i "${keyPath}" -o StrictHostKeyChecking=no dist.tar.gz ${host}:/tmp/dist.tar.gz`, { stdio: 'inherit' });

console.log("3. Extracting to /var/www/html/ and reloading nginx...");
execSync(`ssh -i "${keyPath}" -o StrictHostKeyChecking=no ${host} "sudo tar -xzf /tmp/dist.tar.gz -C /var/www/html/ && sudo chown -R www-data:www-data /var/www/html && sudo systemctl reload nginx"`, { stdio: 'inherit' });

if (fs.existsSync('dist.tar.gz')) {
  fs.unlinkSync('dist.tar.gz');
}

console.log("Deployment completed successfully!");
