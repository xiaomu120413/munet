import { mdns } from '@kit.NetworkKit';
import { common } from '@kit.AbilityKit';

const SERVICE_TYPES: string[] = [
  '_http._tcp', '_https._tcp', '_ssh._tcp', '_smb._tcp', '_ipp._tcp',
  '_airplay._tcp', '_googlecast._tcp', '_device-info._tcp', '_workstation._tcp'
];

/**
 * Data source: best-effort mDNS hostname discovery. Discovered hostnames are
 * keyed by IPv4/IPv6 address and merged onto sweep results by the caller.
 */
export class MdnsSession {
  private services: mdns.DiscoveryService[] = [];
  private names: Map<string, string> = new Map<string, string>();
  private pending: Set<Promise<void>> = new Set<Promise<void>>();
  private resolving: Set<string> = new Set<string>();
  private active: boolean = false;

  private remember(info: mdns.LocalServiceInfo): boolean {
    if (info.host === undefined || info.host.address === undefined || info.host.address.length === 0 ||
      info.serviceName.trim().length === 0) {
      return false;
    }
    this.names.set(info.host.address, info.serviceName);
    return true;
  }

  private resolve(context: common.Context, info: mdns.LocalServiceInfo): void {
    if (!this.active || this.remember(info)) { return; }
    const key: string = info.serviceType + ':' + info.serviceName;
    if (this.resolving.has(key)) { return; }
    this.resolving.add(key);
    const request: Promise<void> = Promise.resolve().then(() => mdns.resolveLocalService(context, info))
      .then((resolved: mdns.LocalServiceInfo) => {
      if (this.active) { this.remember(resolved); }
    }).catch(() => {
      // A service may disappear between discovery and resolution.
    }).finally(() => {
      this.pending.delete(request);
      this.resolving.delete(key);
    });
    this.pending.add(request);
  }

  start(context: common.Context): void {
    this.active = true;
    for (const type of SERVICE_TYPES) {
      try {
        const service: mdns.DiscoveryService = mdns.createDiscoveryService(context, type);
        service.on('serviceFound', (info: mdns.LocalServiceInfo) => {
          this.resolve(context, info);
        });
        this.services.push(service);
        service.startSearchingMDNS();
      } catch (err) {
        // Unsupported service type: ignore and keep the rest.
      }
    }
  }

  async stop(): Promise<void> {
    for (const service of this.services) {
      try {
        service.stopSearchingMDNS();
      } catch (err) {
      }
      try { service.off('serviceFound'); } catch (err) {}
    }
    this.services = [];
    // Give in-flight resolutions a short grace period without hanging a stop.
    let timer: number = -1;
    try {
      await Promise.race([
        Promise.all(Array.from(this.pending)).then(() => {}),
        new Promise<void>((resolve: () => void) => { timer = setTimeout(resolve, 300); })
      ]);
    } finally {
      clearTimeout(timer);
      this.active = false;
      this.pending.clear();
      this.resolving.clear();
    }
  }

  hostnames(): Map<string, string> {
    return this.names;
  }
}
