// Kiểm tra nhanh các thư viện build được ép phiên bản bằng "overrides" trong package.json.
// Gọi đúng như electron-builder / node-gyp đang gọi, nạp từ thư mục của chính gói đó.
// Chạy: node scripts/check-build-deps.cjs
const { createRequire } = require('node:module');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const from = (pkg) => createRequire(require.resolve(pkg + '/package.json'));
const ver = (req, name) => req(name + '/package.json').version;

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pthub-deps-'));
  try {
    // 1) tar qua app-builder-lib (targets/archive.js: create, portable, prefix) và electronGet.js (extract, strip: 1)
    const abl = from('app-builder-lib'); const tar = abl('tar');
    const src = path.join(tmp, 'src'); fs.mkdirSync(path.join(src, 'sub'), { recursive: true });
    fs.writeFileSync(path.join(src, 'a.txt'), 'xin chào'); fs.writeFileSync(path.join(src, 'sub', 'b.bin'), Buffer.from([0, 1, 2, 255]));
    const file = path.join(tmp, 'out.tar');
    await tar.create({ file, portable: true, cwd: src, prefix: 'pthub-1.0' }, ['.']);
    const out = path.join(tmp, 'x'); fs.mkdirSync(out);
    await tar.extract({ file, cwd: out, strip: 1 });
    assert.equal(fs.readFileSync(path.join(out, 'a.txt'), 'utf8'), 'xin chào');
    assert.deepEqual([...fs.readFileSync(path.join(out, 'sub', 'b.bin'))], [0, 1, 2, 255]);
    // gzip + filter như node-gyp/lib/install.js
    const gz = path.join(tmp, 'out.tgz'); await tar.create({ file: gz, gzip: true, portable: true, cwd: src, prefix: 'node-v0' }, ['.']);
    const out2 = path.join(tmp, 'y'); fs.mkdirSync(out2);
    await tar.extract({ file: gz, cwd: out2, strip: 1, filter: (p) => !p.endsWith('.bin') });
    assert.ok(fs.existsSync(path.join(out2, 'a.txt')) && !fs.existsSync(path.join(out2, 'sub', 'b.bin')));
    // chống thoát thư mục: entry "../" phải bị bỏ
    const evil = path.join(tmp, 'evil.tar'); const esrc = path.join(tmp, 'e'); fs.mkdirSync(esrc); fs.writeFileSync(path.join(esrc, 'z'), 'z');
    await tar.create({ file: evil, cwd: esrc, prefix: '../../thoat' }, ['z']);
    const out3 = path.join(tmp, 'w', 'in'); fs.mkdirSync(out3, { recursive: true });
    await tar.extract({ file: evil, cwd: out3 });
    assert.ok(!fs.existsSync(path.join(tmp, 'thoat')), 'không được ghi ra ngoài thư mục giải nén');
    const ng = from('node-gyp');
    console.log(`tar ${ver(abl, 'tar')} (app-builder-lib) / ${ver(ng, 'tar')} (node-gyp): tạo, giải nén, gzip, filter, chặn ../ — đạt`);

    // 2) minimatch qua app-builder-lib (fileMatcher.js: new Minimatch(pattern, options)) và @electron/universal
    for (const pkg of ['app-builder-lib', '@electron/universal']) {
      const { Minimatch, minimatch } = from(pkg)('minimatch');
      const o = { dot: true };
      assert.ok(new Minimatch('dist/**/*', o).match('dist/assets/a.js'));
      assert.ok(new Minimatch('!**/*.map', { ...o, flipNegate: false }).negate);
      assert.ok(!new Minimatch('electron/**/*', o).match('src/main.jsx'));
      assert.ok(minimatch('Contents/Resources/app.asar', '**/*.asar', o));
      console.log(`minimatch ${ver(from(pkg), 'minimatch')} (${pkg}): Minimatch, minimatch, negate, dot — đạt`);
    }
    // 3) cross-spawn qua builder-util
    const cs = from('builder-util')('cross-spawn');
    const r = cs.sync(process.execPath, ['-e', 'process.stdout.write("ok")']);
    assert.equal(String(r.stdout), 'ok');
    console.log(`cross-spawn ${ver(from('builder-util'), 'cross-spawn')} (builder-util): chạy lệnh — đạt`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
})().catch((e) => { console.error('LỖI', e); process.exit(1); });
