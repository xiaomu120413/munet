// Behavioral regression tests using production ArkTS and deterministic platform mocks.
const assert = require('node:assert/strict');
const path = require('node:path');
const { load, mocks, db, hosts } = require('./test_regressions.cjs');
const source = file => path.resolve(__dirname, '../entry/src/main/ets', file + '.ets');
const defer = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const history = () => ({ saved: [], async addScanRecord(record) { this.saved.push(record); }, async upsertHosts() {} });
async function main() {
  const subnet = load(source('net/Subnet'));
  for (const invalid of ['bad/24', '999.1.1.1/24', '192.168.1.0/24.5', '1.2.3/24',
    '1.2.3.4/24/1', '1.2.3.4/+24', '1.2.3.4/024', '01.2.3.4/24', '1.2.3.4/', '1.2.3.4/15']) {
    assert.equal(subnet.hostCountForCidr(invalid), 0, invalid);
  }
  for (const [cidr, count] of [['192.168.1.0/24', 254], ['0.0.0.0/16', 65534], ['1.2.3.4/31', 2], ['1.2.3.4/32', 1]]) {
    assert.equal(subnet.hostCountForCidr(cidr), count);
  }
  assert.equal(subnet.deriveCidr('1.2.3.4', 24.5), '');
  assert.equal(subnet.deriveCidr('01.2.3.4', 24), '');
  console.log('PASS strict IPv4/CIDR syntax, integer prefixes, /31, /32 and scan cap');

  const { PortScanViewModel } = load(source('viewmodel/PortScanViewModel'));
  for (const reject of [true, false]) {
    const archive = history();
    const repo = { commonPorts: () => [80, 443], async scan() {
      if (reject) throw Object.assign(new Error('dns'), { code: 'ERR_DNS_LOOKUP' });
      return [{ port: 80, open: false, error: 'dns', rttMs: 0 }];
    } };
    const scan = new PortScanViewModel(repo, archive); scan.target = 'bad.invalid';
    await scan.start();
    assert.equal(scan.failed, true); assert.match(scan.error, /域名/);
    assert.equal(scan.done, 0); assert.equal(scan.closedCount, 0);
    assert.equal(archive.saved[0].status, 'error'); assert.equal(scan.isRunning, false);
  }
  console.log('PASS native and legacy DNS failures produce error status, never closed ports or success');

  const pending = defer(), archive = history(); let oldProgress;
  const repo = { commonPorts: () => [80, 443, 22, 8080], cancel() {}, async scan(h, p, c, t, progress) {
    oldProgress = progress; return pending.promise;
  } };
  const scan = new PortScanViewModel(repo, archive); scan.target = '192.0.2.1';
  const running = scan.start(); oldProgress(3, 4); oldProgress(1, 4); assert.equal(scan.done, 3);
  scan.stop(); pending.resolve([{ port: 80, open: true, error: '', rttMs: 1 }, { port: 443, open: false, error: 'timeout', rttMs: 0 }]);
  await running; assert.equal(scan.done, 2); assert.equal(scan.total, 4); assert.equal(scan.closedCount, 1);
  assert.equal(scan.openResults.length, 1); assert.equal(archive.saved[0].status, 'cancelled');
  const stale = oldProgress; const second = defer(); repo.scan = async () => second.promise;
  const next = scan.start(); stale(4, 4); assert.equal(scan.done, 0);
  second.resolve([]); scan.stop(); await next;
  console.log('PASS cancelled port results count actual probes; stale/out-of-order progress cannot corrupt a new run');

  const events = []; let mode = 'resolved'; const never = defer();
  mocks['@kit.NetworkKit'] = { mdns: {
    createDiscoveryService() { const service = {
      on(name, callback) { this.callback = callback; },
      startSearchingMDNS() { events.push(this.callback); this.callback({ serviceType: '_http._tcp', serviceName: 'Printer' }); },
      stopSearchingMDNS() {}, off() {}
    }; return service; },
    async resolveLocalService() {
      if (mode === 'never') return never.promise;
      if (mode === 'reject') throw new Error('service disappeared');
      return { serviceName: 'Printer', host: { address: '192.0.2.1' } };
    }
  } };
  const { MdnsSession } = load(source('net/MdnsDiscovery'));
  const session = new MdnsSession(); session.start({}); await session.stop();
  assert.equal(session.hostnames().get('192.0.2.1'), 'Printer');
  const stable = session.hostnames().size; events[0]({ serviceName: 'Late', host: { address: '192.0.2.2' } });
  assert.equal(session.hostnames().size, stable);
  mode = 'never'; const slow = new MdnsSession(); slow.start({});
  const before = Date.now(); await slow.stop(); assert.ok(Date.now() - before < 1000);
  never.resolve({ serviceName: 'Late', host: { address: '192.0.2.2' } });
  await Promise.resolve(); await Promise.resolve(); assert.equal(slow.hostnames().size, 0);
  mode = 'reject'; const gone = new MdnsSession(); gone.start({}); await gone.stop();
  assert.equal(gone.hostnames().size, 0);
  console.log('PASS mDNS resolves service IP, bounds stop wait, and ignores late/rejected results');

  mocks['../repository/DiscoveryRepository'] = { DiscoveryRepository: class {} };
  const { LanDiscoveryViewModel } = load(source('viewmodel/LanDiscoveryViewModel'));
  const sweep = defer(); const lanHistory = history(); const persistence = defer();
  let archivedHosts;
  lanHistory.upsertHosts = async batch => { archivedHosts = batch; return persistence.promise; };
  const discovery = { sweepPorts: () => [80], cancel() {}, async sweep(c,p,n,t,progress) { progress(2,254); return sweep.promise; } };
  const lan = new LanDiscoveryViewModel(discovery, { hostCount: subnet.hostCountForCidr }, lanHistory);
  lan.cidr = '192.0.2.0/24'; const lanRun = lan.start(); lan.stop();
  sweep.resolve([{ ip: '192.0.2.1', online: true, openPorts: [80], completed: true },
    { ip: '192.0.2.2', online: false, openPorts: [], completed: true },
    { ip: '192.0.2.3', online: true, openPorts: [80], completed: false }]);
  for (let i=0; i<10; i++) await Promise.resolve();
  assert.equal(lan.offlineCount, 1); assert.equal(lan.onlineHosts.length, 2);
  assert.equal(lan.done, 2); assert.equal(lan.total, 254); assert.equal(lan.isRunning, true);
  assert.equal(archivedHosts.length, 1); assert.equal(archivedHosts[0].ip, '192.0.2.1');
  assert.match(lan.summaryLabel(), /未完成 252/);
  persistence.resolve(); await lanRun; assert.equal(lan.isRunning, false);
  const summary = JSON.parse(lanHistory.saved[0].summary);
  assert.equal(summary.total, 254); assert.equal(summary.scanned, 2);
  console.log('PASS LAN cancellation keeps partial online hosts, excludes unprobed hosts, and waits for persistence');

  const store = load(source('store/HistoryStore')); await store.initialize({}); hosts.clear();
  const query = defer(); const originalQuery = db.query; let queryStarted = false;
  db.query = async () => { queryStarted = true; return query.promise; };
  const log = []; let failDelete = false;
  db.createTransaction = async () => {
    const snapshot = new Map(hosts);
    return {
      async execute(sql) { log.push(sql); if (failDelete && sql.includes('discovered_host')) throw new Error('disk error'); if (sql.includes('discovered_host')) hosts.clear(); },
      async commit() { log.push('commit'); },
      async rollback() { hosts.clear(); for (const [k,v] of snapshot) hosts.set(k,v); log.push('rollback'); }
    };
  };
  const write = store.upsertDiscoveredHosts([{ ip:'192.0.2.1',online:true,openPorts:[80] }],new Map());
  await Promise.resolve(); assert.equal(queryStarted,true);
  let cleared = false; const clear = store.clearAll().then(()=>{ cleared=true; });
  await Promise.resolve(); assert.equal(cleared,false);
  query.resolve({ rowCount:0,close(){} }); await write; await clear;
  assert.equal(hosts.size,0); assert.equal(log.at(-1),'commit'); db.query=originalQuery;
  await store.upsertDiscoveredHosts([{ ip:'192.0.2.1',online:true,openPorts:[80] }],new Map());
  failDelete=true; await assert.rejects(store.clearAll()); assert.equal(hosts.size,1); assert.equal(log.at(-1),'rollback');
  failDelete=false; await store.clearAll(); assert.equal(hosts.size,0);
  console.log('PASS clear waits for pending writes, rolls back failures, and mutation queue recovers');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
