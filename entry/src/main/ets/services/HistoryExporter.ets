import { common } from '@kit.AbilityKit';
import { fileIo as fs, picker } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { Logger } from './Logger';
import { ExportFormat, ScanRecord } from '../model/HistoryInfo';
import { buildExportFileName, recordsToCsv, recordsToJson } from './HistoryExportFormat';

/**
 * Data source: writes scan history to a user-chosen file via the system
 * document picker. Serialization lives in HistoryExportFormat.
 */
export async function exportHistory(context: common.Context, records: ScanRecord[],
  format: ExportFormat): Promise<boolean> {
  if (records.length === 0) {
    return false;
  }
  const content: string = format === ExportFormat.CSV
    ? recordsToCsv(records)
    : recordsToJson(records);

  const documentPicker: picker.DocumentViewPicker = new picker.DocumentViewPicker(context);
  const options: picker.DocumentSaveOptions = {
    newFileNames: [buildExportFileName(format)]
  };
  const uris: string[] = await documentPicker.save(options);
  if (uris.length === 0) {
    return false;
  }

  const bytes: Uint8Array = new util.TextEncoder().encodeInto(content);
  const file: fs.File = await fs.open(uris[0],
    fs.OpenMode.READ_WRITE | fs.OpenMode.CREATE | fs.OpenMode.TRUNC);
  try {
    let written: number = 0;
    while (written < bytes.byteLength) {
      const remaining: ArrayBuffer = bytes.slice(written).buffer as ArrayBuffer;
      const count: number = await fs.write(file.fd, remaining);
      if (count <= 0 || count > remaining.byteLength) {
        throw new Error('history export write made no progress');
      }
      written += count;
    }
    Logger.info('history exported %{public}d bytes as %{public}s',
      written, format);
  } finally {
    await fs.close(file);
  }
  return true;
}
