import { Logger } from '../services/Logger';
import { ScanKind, ScanStatus } from '../model/HistoryInfo';
import { PingRecord, PingStats, PortResult } from '../model/ScanInfo';
import { HistoryRepository } from '../repository/HistoryRepository';
import { LocalNetRepository } from '../repository/LocalNetRepository';
import { ScanRepository } from '../repository/ScanRepository';

const FALLBACK_PORTS: number[] = [443, 80, 22, 8080, 3389];
const PROBE_TIMEOUT_MS: number = 2000;
const MAX_RECORDS: number = 500;
const CONTINUOUS_INTERVAL_MS: number = 1000;

function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve: () => void) => {
    setTimeout(resolve, ms);
  });
}

/**
 * ViewModel for the TCP ping view: sequential probes with optional smart
 * port fallback, count/continuous modes and running statistics.
 */
@Observed
export class PingViewModel {
  target: string = '';
  selectedPort: number = 80;
  smartFallback: boolean = true;
  count: number = 4;
  continuous: boolean = false;

  isRunning: boolean = false;
  cancelled: boolean = false;
  resolvedAddress: string = '';
  records: PingRecord[] = [];
  error: string = '';
  stats: PingStats = { sent: 0, received: 0, lossPercent: 0, avgMs: 0, minMs: 0, maxMs: 0 };

  private readonly scanRepo: ScanRepository;
  private readonly netRepo: LocalNetRepository;
  private readonly historyRepo: HistoryRepository;
  private runId: number = 0;
  private totalRttMs: number = 0;

  constructor(scanRepo: ScanRepository = new ScanRepository(),
    netRepo: LocalNetRepository = new LocalNetRepository(),
    historyRepo: HistoryRepository = new HistoryRepository()) {
    this.scanRepo = scanRepo;
    this.netRepo = netRepo;
    this.historyRepo = historyRepo;
  }

  setTarget(value: string): void {
    this.target = value;
  }

  selectPort(port: number): void {
    this.selectedPort = port;
    this.smartFallback = false;
  }

  toggleSmartFallback(): void {
    this.smartFallback = !this.smartFallback;
  }

  setCount(count: number): void {
    this.count = count;
  }

  toggleContinuous(): void {
    this.continuous = !this.continuous;
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      return;
    }
    const host: string = this.target.trim();
    if (host.length === 0) {
      this.error = '请输入目标地址';
      return;
    }

    this.error = '';
    this.records = [];
    this.resolvedAddress = '';
    this.resetStats();

    this.isRunning = true;
    this.cancelled = false;
    const runId: number = ++this.runId;

    try {
      const address: string = this.isIpLiteral(host) ? host : await this.netRepo.resolveAddress(host);
      if (runId !== this.runId) { return; }
      if (this.cancelled) { this.isRunning = false; return; }
      this.resolvedAddress = address;
    } catch (err) {
      if (runId === this.runId) {
        if (!this.cancelled) { this.error = '无法解析域名，请检查目标或网络'; }
        this.isRunning = false;
      }
      return;
    }

    if (runId !== this.runId || !this.isRunning) { return; }
    const ports: number[] = this.smartFallback ? FALLBACK_PORTS : [this.selectedPort];
    let seq: number = 0;

    while (this.isRunning && !this.cancelled && runId === this.runId) {
      seq++;
      let results: PortResult[] = [];
      try {
        results = await this.scanRepo.scan(this.resolvedAddress, ports, ports.length, PROBE_TIMEOUT_MS,
          () => {
          });
      } catch (err) {
        if (runId === this.runId && !this.cancelled) {
          this.error = '探测失败，请稍后重试';
        }
        break;
      }
      if (this.cancelled || runId !== this.runId) {
        break;
      }
      this.appendRecord(seq, results);
      if (!this.continuous && seq >= this.count) {
        break;
      }
      if (this.continuous) {
        await delay(CONTINUOUS_INTERVAL_MS);
      }
    }

    if (runId === this.runId) {
      const completed: boolean = !this.cancelled;
      this.isRunning = false;
      if (this.records.length > 0) {
        const status: ScanStatus = this.error.length > 0 ? ScanStatus.ERROR : completed ? ScanStatus.DONE : ScanStatus.CANCELLED;
        const summary: string = JSON.stringify({
          sent: this.stats.sent,
          recv: this.stats.received,
          loss: this.stats.lossPercent,
          avg: this.stats.avgMs
        });
        this.historyRepo.addScanRecord({
          id: 0,
          ts: Date.now(),
          kind: ScanKind.PING,
          target: host,
          status: status,
          summary: summary
        }).catch((err: Error) => {
          Logger.error('ping history write failed: %{public}s', err.message);
        });
      }
    }
  }

  stop(): void {
    if (!this.isRunning || this.cancelled) { return; }
    this.cancelled = true;
    this.scanRepo.cancel();
  }

  leave(): void {
    if (this.isRunning) {
      this.stop();
    }
  }

  dismissError(): void {
    this.error = '';
  }

  errorLabel(error: string): string {
    if (error === 'refused') {
      return '拒绝连接';
    }
    if (error === 'dns') {
      return '解析失败';
    }
    if (error === 'timeout') {
      return '超时';
    }
    return '失败';
  }

  formatTime(timestamp: number): string {
    const date: Date = new Date(timestamp);
    return this.pad(date.getHours(), 2) + ':' + this.pad(date.getMinutes(), 2) + ':' +
      this.pad(date.getSeconds(), 2) + '.' + this.pad(date.getMilliseconds(), 3);
  }

  private pad(value: number, width: number): string {
    let text: string = String(value);
    while (text.length < width) {
      text = '0' + text;
    }
    return text;
  }

  private appendRecord(seq: number, results: PortResult[]): void {
    let best: PortResult | undefined = undefined;
    for (const result of results) {
      if (!result.open) {
        continue;
      }
      if (best === undefined) {
        best = result;
      } else if (result.rttMs < best.rttMs) {
        best = result;
      }
    }

    let errorCode: string = 'timeout';
    if (best === undefined) {
      for (const result of results) {
        if (result.error === 'refused') {
          errorCode = 'refused';
          break;
        }
      }
    }

    const record: PingRecord = {
      seq: seq,
      ok: best !== undefined,
      rttMs: best === undefined ? 0 : best.rttMs,
      error: best === undefined ? errorCode : '',
      port: best === undefined ? 0 : best.port,
      timestamp: Date.now()
    };

    const records: PingRecord[] = this.records.slice();
    records.push(record);
    this.records = records.length > MAX_RECORDS
      ? records.slice(records.length - MAX_RECORDS)
      : records;
    this.updateStats(record);
  }

  private resetStats(): void {
    this.totalRttMs = 0;
    this.stats = { sent: 0, received: 0, lossPercent: 0, avgMs: 0, minMs: 0, maxMs: 0 };
  }

  private updateStats(record: PingRecord): void {
    const previous: PingStats = this.stats;
    const sent: number = previous.sent + 1;
    const received: number = previous.received + (record.ok ? 1 : 0);
    if (record.ok) {
      this.totalRttMs += record.rttMs;
    }
    this.stats = {
      sent: sent,
      received: received,
      lossPercent: sent === 0 ? 0 : Math.round((sent - received) * 100 / sent),
      avgMs: received === 0 ? 0 : Math.round(this.totalRttMs / received),
      minMs: record.ok ? (previous.received === 0 ? record.rttMs : Math.min(previous.minMs, record.rttMs)) : previous.minMs,
      maxMs: record.ok ? (previous.received === 0 ? record.rttMs : Math.max(previous.maxMs, record.rttMs)) : previous.maxMs
    };
  }

  private isIpLiteral(host: string): boolean {
    if (host.includes(':')) {
      return true;
    }
    const parts: string[] = host.split('.');
    if (parts.length !== 4) {
      return false;
    }
    for (const part of parts) {
      if (part.length === 0) {
        return false;
      }
      const value: number = Number(part);
      if (Number.isNaN(value) || value < 0 || value > 255) {
        return false;
      }
    }
    return true;
  }
}
