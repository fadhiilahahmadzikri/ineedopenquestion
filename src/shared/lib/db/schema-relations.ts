import { relations } from 'drizzle-orm';
import { emailOutbox, interviewShareAuditLogs } from './schema-sharing';
import { groqUsageLedger, sttConnectors, tenantSttSettings } from './schema-connectors';
import {
  answerDestinationBackups,
  answers,
  archiveBatches,
  archiveDestinations,
  interviewArchiveDestinations,
  interviewSessions,
  interviewShares,
  interviews,
  sessionEvents,
  workspaces,
} from './schema-tables';

export const interviewsRelations = relations(interviews, ({ many }) => ({
  sessions: many(interviewSessions),
  destinationLinks: many(interviewArchiveDestinations),
  shares: many(interviewShares),
  shareAuditLogs: many(interviewShareAuditLogs),
}));

export const interviewSharesRelations = relations(interviewShares, ({ one, many }) => ({
  interview: one(interviews, {
    fields: [interviewShares.interviewId],
    references: [interviews.id],
  }),
  sessions: many(interviewSessions),
  outboxItems: many(emailOutbox),
}));

export const emailOutboxRelations = relations(emailOutbox, ({ one }) => ({
  share: one(interviewShares, {
    fields: [emailOutbox.interviewShareId],
    references: [interviewShares.id],
  }),
}));

export const interviewShareAuditLogsRelations = relations(interviewShareAuditLogs, ({ one }) => ({
  interview: one(interviews, {
    fields: [interviewShareAuditLogs.interviewId],
    references: [interviews.id],
  }),
}));

export const interviewSessionsRelations = relations(interviewSessions, ({ one, many }) => ({
  interview: one(interviews, {
    fields: [interviewSessions.interviewId],
    references: [interviews.id],
  }),
  share: one(interviewShares, {
    fields: [interviewSessions.interviewShareId],
    references: [interviewShares.id],
  }),
  answers: many(answers),
  events: many(sessionEvents),
}));

export const answersRelations = relations(answers, ({ one, many }) => ({
  session: one(interviewSessions, {
    fields: [answers.sessionId],
    references: [interviewSessions.id],
  }),
  archiveBatch: one(archiveBatches, {
    fields: [answers.audioArchiveBatchId],
    references: [archiveBatches.id],
  }),
  destinationBackups: many(answerDestinationBackups),
}));

export const archiveBatchesRelations = relations(archiveBatches, ({ one, many }) => ({
  interview: one(interviews, {
    fields: [archiveBatches.interviewId],
    references: [interviews.id],
  }),
  archivedAnswers: many(answers),
}));

export const sessionEventsRelations = relations(sessionEvents, ({ one }) => ({
  session: one(interviewSessions, {
    fields: [sessionEvents.sessionId],
    references: [interviewSessions.id],
  }),
}));

export const archiveDestinationsRelations = relations(archiveDestinations, ({ many }) => ({
  interviewLinks: many(interviewArchiveDestinations),
  backupReceipts: many(answerDestinationBackups),
}));

export const answerDestinationBackupsRelations = relations(answerDestinationBackups, ({ one }) => ({
  answer: one(answers, {
    fields: [answerDestinationBackups.answerId],
    references: [answers.id],
  }),
  destination: one(archiveDestinations, {
    fields: [answerDestinationBackups.destinationId],
    references: [archiveDestinations.id],
  }),
  batch: one(archiveBatches, {
    fields: [answerDestinationBackups.batchId],
    references: [archiveBatches.id],
  }),
}));

export const interviewArchiveDestinationsRelations = relations(
  interviewArchiveDestinations,
  ({ one }) => ({
    interview: one(interviews, {
      fields: [interviewArchiveDestinations.interviewId],
      references: [interviews.id],
    }),
    destination: one(archiveDestinations, {
      fields: [interviewArchiveDestinations.destinationId],
      references: [archiveDestinations.id],
    }),
  }),
);

export const sttConnectorsRelations = relations(sttConnectors, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [sttConnectors.tenantId],
    references: [workspaces.id],
  }),
  usageLogs: many(groqUsageLedger),
}));

export const tenantSttSettingsRelations = relations(tenantSttSettings, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [tenantSttSettings.tenantId],
    references: [workspaces.id],
  }),
}));

export const groqUsageLedgerRelations = relations(groqUsageLedger, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [groqUsageLedger.tenantId],
    references: [workspaces.id],
  }),
  connector: one(sttConnectors, {
    fields: [groqUsageLedger.connectorId],
    references: [sttConnectors.id],
  }),
}));
