import { describe, expect, it } from '@ohos/hypium';
import { LocalNetRepository } from '../../../main/ets/repository/LocalNetRepository';
import { PingViewModel } from '../../../main/ets/viewmodel/PingViewModel';
import { ScanRepository } from '../../../main/ets/repository/ScanRepository';
import { HistoryRepository } from '../../../main/ets/repository/HistoryRepository';
import { ScanRecord } from '../../../main/ets/model/HistoryInfo';
import { PortResult } from '../../../main/ets/model/ScanInfo';

class FixedDns extends LocalNetRepository {
  calls: number = 0;
  async resolveAddress(host: string): Promise<string> {
    this.calls++;
    return '192.0.2.1';
  }
}

class CapturedHistory extends HistoryRepository {
  saved: ScanRecord[] = [];
  async addScanRecord(record: ScanRecord): Promise<void> {
    this.saved.push(record);
  }
}

class ScriptedScan extends ScanRepository {
  calls: number = 0;
  hosts: string[] = [];
  async scan(host: string, ports: number[], concurrency: number, timeoutMs: number,
    onProgress: (done: number, total: number) => void): Promise<PortResult[]> {
    this.hosts.push(host);
    this.calls++;
    // The initial high RTT and 100 failures all leave the visible window.
    const failed: boolean = this.calls >= 2 && this.calls <= 101;
    return [{ port: ports[0], open: !failed,
      rttMs: this.calls === 1 ? 1000 : 10, error: failed ? 'timeout' : '' }];
  }
  cancel(): void {}
}

class DeferredDns extends LocalNetRepository {
  calls: number = 0;
  finish: (address: string) => void = () => {};
  async resolveAddress(host: string): Promise<string> {
    this.calls++;
    return new Promise<string>((resolve: (address: string) => void) => { this.finish = resolve; });
  }
}

export default function pingLifecycleTest() {
  describe('PingLifecycle', () => {
    it('keepsLifetimeStatisticsWhenVisibleRecordsRollOverAndResetsNextRun', 0, async () => {
      const scan: ScriptedScan = new ScriptedScan();
      const history: CapturedHistory = new CapturedHistory();
      const vm: PingViewModel = new PingViewModel(scan, new FixedDns(), history);
      vm.setTarget('192.0.2.1');
      vm.setCount(602);
      await vm.start();
      expect(vm.records.length).assertEqual(500);
      expect(vm.records[0].seq).assertEqual(103);
      expect(vm.stats.sent).assertEqual(602);
      expect(vm.stats.received).assertEqual(502);
      expect(vm.stats.lossPercent).assertEqual(17);
      expect(vm.stats.avgMs).assertEqual(12);
      expect(vm.stats.minMs).assertEqual(10);
      expect(vm.stats.maxMs).assertEqual(1000);
      expect(history.saved[0].summary).assertContain('"sent":602');
      expect(history.saved[0].summary).assertContain('"recv":502');
      vm.setCount(1);
      await vm.start();
      expect(vm.stats.sent).assertEqual(1);
      expect(vm.stats.received).assertEqual(1);
      expect(vm.stats.avgMs).assertEqual(10);
      expect(vm.stats.maxMs).assertEqual(10);
    });

    it('resolvesOnceAndProbesTheDisplayedAddressEveryRound', 0, async () => {
      const scan: ScriptedScan = new ScriptedScan();
      const dns: FixedDns = new FixedDns();
      const history: CapturedHistory = new CapturedHistory();
      const vm: PingViewModel = new PingViewModel(scan, dns, history);
      vm.setTarget('example.test');
      await vm.start();
      expect(dns.calls).assertEqual(1);
      expect(scan.hosts.length).assertEqual(4);
      for (const host of scan.hosts) {
        expect(host).assertEqual(vm.resolvedAddress);
      }
      expect(history.saved[0].target).assertEqual('example.test');
    });

    it('resolvingLocksStartAndStopPreventsLateResult', 0, async () => {
      const dns: DeferredDns = new DeferredDns();
      const vm: PingViewModel = new PingViewModel(new ScanRepository(), dns);
      vm.setTarget('example.test');
      const pending: Promise<void> = vm.start();
      expect(vm.isRunning).assertTrue();
      await vm.start();
      expect(dns.calls).assertEqual(1);
      vm.stop();
      dns.finish('127.0.0.1');
      await pending;
      expect(vm.isRunning).assertFalse();
      expect(vm.resolvedAddress).assertEqual('');
      expect(vm.records.length).assertEqual(0);
    });
  });
}
