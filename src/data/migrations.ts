/**
 * The ordered list of database schema versions (forward-only).
 *
 * To change the storage structure, APPEND a new entry; never edit or remove a
 * released one. Each entry may carry a pure `migrate` transform that turns all
 * records of the previous version into the new shape. The same transform is
 * used for the on-disk upgrade (inside Dexie's single upgrade transaction, so a
 * throw leaves the stored data untouched) and for migrating an older backup in
 * memory before it is restored. Every migration needs a fixture-based test.
 */

/** All records of a database or backup, keyed by table name. */
export type TableData = Record<string, unknown[]>;

export interface SchemaVersion {
  /** Positive integer, strictly increasing through the list. */
  version: number;
  /** Dexie store definitions for this version (`null` deletes a table). */
  stores: Record<string, string | null>;
  /**
   * Pure transform from the previous version's records to this version's.
   * Must not mutate its input. Throwing aborts the upgrade or restore.
   */
  migrate?: (tables: TableData) => TableData;
}

export const SCHEMA_VERSIONS: readonly SchemaVersion[] = [
  {
    version: 1,
    stores: {
      meta: 'key',
      settings: 'id',
    },
  },
  {
    // Budget meal plan: profile, plans, grocery check-offs and price overrides.
    // Adds tables only, so no record transform is needed.
    version: 2,
    stores: {
      meta: 'key',
      settings: 'id',
      profile: 'id',
      plans: 'id, startDate',
      groceryChecks: 'id, planId',
      priceOverrides: 'unit',
    },
  },
];

export function latestVersion(versions: readonly SchemaVersion[]): number {
  const last = versions.at(-1);
  if (!last) throw new Error('At least one schema version is required.');
  return last.version;
}

export const CURRENT_SCHEMA_VERSION = latestVersion(SCHEMA_VERSIONS);

/** Throws if the list is empty, does not start at 1 or is not strictly increasing. */
export function assertVersionList(versions: readonly SchemaVersion[]): void {
  versions.forEach((entry, index) => {
    const expected = index === 0 ? 1 : (versions[index - 1]?.version ?? 0) + 1;
    if (!Number.isInteger(entry.version) || entry.version !== expected) {
      throw new Error(
        `Schema version list must be 1, 2, 3, ...; found ${entry.version} at position ${index}.`,
      );
    }
  });
  latestVersion(versions);
}

export class SnapshotVersionError extends Error {
  override readonly name = 'SnapshotVersionError';
  constructor(
    readonly snapshotVersion: number,
    readonly supportedVersion: number,
  ) {
    super(
      snapshotVersion > supportedVersion
        ? `Data is from a newer app version (${snapshotVersion} > ${supportedVersion}).`
        : `Invalid schema version ${snapshotVersion}.`,
    );
  }
}

export interface VersionedTables {
  appSchemaVersion: number;
  tables: TableData;
}

/**
 * Migrates a snapshot of all tables (for example a decrypted backup) to the
 * latest version in memory, applying each later version's `migrate` in order.
 * A no-op when the snapshot is already current. Pure: the input is not changed.
 */
export function migrateSnapshot<T extends VersionedTables>(
  snapshot: T,
  versions: readonly SchemaVersion[] = SCHEMA_VERSIONS,
): T {
  const target = latestVersion(versions);
  const from = snapshot.appSchemaVersion;
  if (!Number.isInteger(from) || from < 1 || from > target) {
    throw new SnapshotVersionError(from, target);
  }
  let tables = snapshot.tables;
  for (const entry of versions) {
    if (entry.version > from && entry.migrate) tables = entry.migrate(tables);
  }
  return { ...snapshot, appSchemaVersion: target, tables };
}
