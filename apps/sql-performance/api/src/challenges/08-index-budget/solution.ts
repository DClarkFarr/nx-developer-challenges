export {
  entityTimelineRaw, entityTimelineDrizzle, activityOnDayRaw, activityOnDayDrizzle,
} from './challenge';

export const indexes: string[] = [
  // A: two equalities, then the sort column → newest-first without a sort
  'CREATE INDEX idx_logs_entity_time ON logs (entity_type, entity_id, created_at)',
  // B: one equality, then the day range
  'CREATE INDEX idx_logs_type_time ON logs (entity_type, created_at)',
];
