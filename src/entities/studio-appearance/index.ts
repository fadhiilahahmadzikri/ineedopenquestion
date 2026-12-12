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
