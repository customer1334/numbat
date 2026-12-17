// 把相对路径的静态导入改为自包含模块地址，保留各 ES 模块自己的作用域。
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

function moduleUrl(path) {
  const code = readFileSync(path, 'utf8').replace(
    /(from\s+['"])(\.\.?\/[^'"]+\.js)(['"])/g,
    (_, prefix, dependency, suffix) => prefix + moduleUrl(resolve(dirname(path), dependency)) + suffix,
  );
  return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
}

const output = readFileSync('index.html', 'utf8')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,
    (_, path) => '<style>' + readFileSync(path, 'utf8') + '</style>')
  .replace('./client/app.js', moduleUrl('./client/app.js'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/NUMBAT.html', output);
console.log('离线版已生成在 dist/NUMBAT.html');
