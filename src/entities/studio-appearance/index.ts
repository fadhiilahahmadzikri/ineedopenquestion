export {
  ditherConfigRecordSchema,
  normalizeStoredDitherConfig,
} from './model/dither-config-codec';
export {
  mascotConfigRecordSchema,
  normalizeHexColor,
  parseMascotImportPayload,
  sanitizeMascotConfig,
  serializeMascotExportPayload,
  type MascotExportEnvelope,
} from './model/mascot-config-codec';
export {
  qrConfigRecordSchema,
  sanitizeQrConfig,
} from './model/qr-config-codec';
export {
  StudioQrConfigProvider,
  broadcastQrConfigChange,
  useStudioQrConfig,
} from './ui/StudioQrConfigProvider';
