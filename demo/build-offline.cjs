const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('demo/index.html')
  .replace('<body data-fit-demo>', '<body data-fit-demo data-standalone>')
  .replace(/<link rel="stylesheet" href="\/([^"]+)">/, (_, file) => '<style>' + read(file) + '</style>')
  .replace(/<script src="\/([^"]+)"><\/script>/g, (_, file) =>
    '<script>\n' + read(file === 'demo/boot.js' ? 'extension/app.js' : file) + '\n</script>')
  .replaceAll('/demo/?item=', '?item=');
fs.writeFileSync(process.argv[2] || path.join(__dirname, 'offline.html'), html);
