/**
 * Pure IPv4 subnet helpers (data source layer; no UI dependencies).
 */

/** Parses canonical dotted-decimal IPv4, matching native inet_pton validation. */
function ipv4Value(address: string): number | undefined {
  const parts: string[] = address.split('.');
  if (parts.length !== 4) {
    return undefined;
  }
  let value: number = 0;
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255) {
      return undefined;
    }
    value = value * 256 + Number(part);
  }
  return value;
}

/** Network address of `address/prefixLength`, e.g. 192.168.1.23/24 -> 192.168.1.0/24. */
export function deriveCidr(address: string, prefixLength: number): string {
  const value: number | undefined = ipv4Value(address);
  if (value === undefined || !Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > 32) {
    return '';
  }
  const block: number = Math.pow(2, 32 - prefixLength);
  const network: number = Math.floor(value / block) * block;
  const a: number = Math.floor(network / 16777216) % 256;
  const b: number = Math.floor(network / 65536) % 256;
  const c: number = Math.floor(network / 256) % 256;
  const d: number = network % 256;
  return a + '.' + b + '.' + c + '.' + d + '/' + prefixLength;
}

/** Usable host count for a CIDR string; 0 when invalid or above 65536. */
export function hostCountForCidr(cidr: string): number {
  const parts: string[] = cidr.split('/');
  if (parts.length !== 2 || ipv4Value(parts[0]) === undefined ||
    !/^([1-9]|[12]\d|3[0-2])$/.test(parts[1])) {
    return 0;
  }
  const prefix: number = Number(parts[1]);
  if (prefix === 32) {
    return 1;
  }
  if (prefix === 31) {
    return 2;
  }
  const count: number = Math.pow(2, 32 - prefix) - 2;
  return count > 65536 ? 0 : count;
}
