const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
// Runs production logic against deterministic platform mocks; no device required.
const studio = process.env.DEVECO_STUDIO_HOME || process.env.DEVECO_STUDIO_PATH || 'C:/Program Files/Huawei/DevEco Studio';
const ts = require(path.join(studio, 'sdk/default/openharmony/ets/build-tools/ets-loader/node_modules/typescript/lib/typescript.js'));
const root = path.resolve(__dirname, '..');
const tests = [];
const cache = new Map();
const io = { chunks: [], writes: 0, closes: 0, opens: 0, mode: 'partial', uris: ['test://history'] };
const hosts = new Map();
class Repo {}
class ScanRepo { cancel() {} }
class Predicates { constructor(table) { this.table = table; } equalTo(key, value) { this[key] = value; } }
const db = {
  async executeSql() {},
  async query(p) { return { rowCount: hosts.has(p.ip) ? 1 : 0, close() {} }; },
  async update(values, p) { hosts.set(p.ip, { ...hosts.get(p.ip), ...values }); },
  async insert(table, values) { hosts.set(values.ip, { ...values }); }
};
const mocks = {
  '@ohos/hypium': {
    describe(name, body) { body(); },
    it(name, flags, body) { tests.push({ name, body }); },
    expect(actual) { return {
      assertTrue() { assert.equal(actual, true); },
      assertFalse() { assert.equal(actual, false); },
      assertEqual(expected) { assert.equal(actual, expected); },
      assertContain(expected) { assert.ok(actual.includes(expected), `${actual} does not contain ${expected}`); }
    }; }
  },
  '@kit.AbilityKit': {},
  '@kit.ArkData': { relationalStore: { SecurityLevel: { S1: 1 }, RdbPredicates: Predicates, async getRdbStore() { return db; } } },
  '@kit.ArkTS': { util: { TextEncoder: class { encodeInto(text) { return new TextEncoder().encode(text); } } } },
  '@kit.CoreFileKit': {
    picker: { DocumentViewPicker: class { async save() { return io.uris; } } },
    fileIo: {
      OpenMode: { READ_WRITE: 1, CREATE: 2, TRUNC: 4 },
      async open() { io.opens++; return { fd: 1 }; },
      async close() { io.closes++; },
      async write(fd, buffer) {
        io.writes++;
        if (io.mode === 'fail') throw new Error('write failed');
        if (io.mode === 'zero') return 0;
        const data = Buffer.from(buffer);
        const count = Math.min(3, data.length);
        io.chunks.push(data.subarray(0, count));
        return count;
      }
    }
  }
};
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} }; cache.set(file, mod);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file.replace(/\.ets$/, '.ts'),
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, experimentalDecorators: true }
  }).outputText;
  const localRequire = (name) => {
    if (mocks[name]) return mocks[name];
    if (name.endsWith('/services/Logger') || name === './Logger') return { Logger: { info() {}, warn() {}, error() {} } };
    if (name.endsWith('/repository/ScanRepository')) return { ScanRepository: ScanRepo };
    if (name.endsWith('/repository/LocalNetRepository')) return { LocalNetRepository: Repo };
    if (name.endsWith('/repository/HistoryRepository')) return { HistoryRepository: Repo };
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name + '.ets'));
    throw new Error(`Unexpected dependency ${name}`);
  };
  const fn = vm.runInThisContext(`(function(require,module,exports,Observed){${code}\n})`, { filename: file });
  fn(localRequire, mod, mod.exports, value => value);
  return mod.exports;
}
async function main() {
  load(path.join(root, 'entry/src/ohosTest/ets/test/PingLifecycle.test.ets')).default();
  for (const test of tests) { await test.body(); console.log('PASS', test.name); }
  const store = load(path.join(root, 'entry/src/main/ets/store/HistoryStore.ets'));
  await store.initialize({});
  const host = { ip: '192.0.2.1', online: true, openPorts: [80] };
  await store.upsertDiscoveredHosts([host], new Map([[host.ip, 'Printer']]));
  const firstSeen = hosts.get(host.ip).first_seen;
  for (const names of [new Map(), new Map([[host.ip, '']]), new Map([[host.ip, '   ']])]) {
    await store.upsertDiscoveredHosts([{ ...host, openPorts: [443] }], names);
    assert.equal(hosts.get(host.ip).hostname, 'Printer');
    assert.equal(hosts.get(host.ip).open_ports, '[443]');
    assert.equal(hosts.get(host.ip).first_seen, firstSeen);
  }
  await store.upsertDiscoveredHosts([host], new Map([[host.ip, 'New printer']]));
  assert.equal(hosts.get(host.ip).hostname, 'New printer');
  await store.upsertDiscoveredHosts([{ ...host, online: false }], new Map([[host.ip, 'Offline']]));
  assert.equal(hosts.get(host.ip).hostname, 'New printer');
  console.log('PASS host names survive missing/blank discovery; new names, ports and offline filtering work');
  const { exportHistory } = load(path.join(root, 'entry/src/main/ets/services/HistoryExporter.ets'));
  const { recordsToCsv, recordsToJson } = load(path.join(root, 'entry/src/main/ets/services/HistoryExportFormat.ets'));
  const { ExportFormat } = load(path.join(root, 'entry/src/main/ets/model/HistoryInfo.ets'));
  const records = [{ id: 1, ts: 0, kind: 'ping', target: '木络😀.example', status: 'done', summary: '{"中文":"测试"}' }];
  for (const format of [ExportFormat.CSV, ExportFormat.JSON]) {
    io.chunks = []; io.closes = 0;
    assert.equal(await exportHistory({}, records, format), true);
    const expected = format === ExportFormat.CSV ? recordsToCsv(records) : recordsToJson(records);
    assert.deepEqual(Buffer.concat(io.chunks), Buffer.from(expected, 'utf8'));
    assert.equal(io.closes, 1);
  }
  console.log('PASS CSV/JSON asynchronous partial writes preserve Chinese and emoji bytes');
  for (const mode of ['fail', 'zero']) {
    io.mode = mode; io.closes = 0;
    await assert.rejects(exportHistory({}, records, ExportFormat.JSON));
    assert.equal(io.closes, 1);
  }
  const opened = io.opens; io.uris = [];
  assert.equal(await exportHistory({}, records, ExportFormat.JSON), false);
  assert.equal(await exportHistory({}, [], ExportFormat.JSON), false);
  assert.equal(io.opens, opened);
  console.log('PASS failed/zero-byte writes close the file; cancelled/empty exports never open it');
}
module.exports = { load, mocks, db, hosts };
if (require.main === module) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
