import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// 빌드가 끝나면 dist의 모든 파일을 미리 캐시하는 sw.js를 쓴다. 내용이 바뀌면 캐시 이름도 바뀐다.
function serviceWorker(): Plugin {
  return {
    name: 'precache-sw',
    apply: 'build',
    closeBundle() {
      const dist = 'dist';
      const walk = (d: string): string[] =>
        readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
      const files = walk(dist).filter((f) => !f.endsWith('sw.js'));
      const hash = createHash('sha256');
      for (const f of files) hash.update(readFileSync(f));
      const urls = ['./', ...files.map((f) => './' + relative(dist, f).replace(/\\/g, '/'))];
      const src = readFileSync('src/sw-template.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(urls));
      writeFileSync(join(dist, 'sw.js'), src);
    },
  };
}

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, target: 'es2019' },
  plugins: [serviceWorker()],
});
