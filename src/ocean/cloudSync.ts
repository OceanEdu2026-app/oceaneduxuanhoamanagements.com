import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import type {
  ClassProgram,
  OceanClass,
  OceanClassesFile,
  OceanDataFile,
  OceanRemarksFile,
  StudentRemarkEntry,
} from './types';

export const OCEAN_WORKSPACE_ID = 'ocean_default';

export type OceanModuleKey = 'core' | 'announcements' | 'exams' | 'books' | 'care' | 'lifecycle';

export interface CloudMemberRecord {
  id: string;
  email: string;
  displayName: string;
  role: 'admin' | 'member';
  active: boolean;
  addedByUid: string;
}

export interface CloudSyncTracker {
  knownDocPaths: Set<string>;
  hashes: Map<string, string>;
  cloudClassIds: Set<string>;
  cloudRemarkClassIds: Set<string>;
}

export function createEmptyTracker(): CloudSyncTracker {
  return {
    knownDocPaths: new Set(),
    hashes: new Map(),
    cloudClassIds: new Set(),
    cloudRemarkClassIds: new Set(),
  };
}

export function emailToMemberId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

export function toSafeDocId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return (cleaned || 'item_default').slice(0, 120);
}

/** Recursively strip undefined fields because Firestore rejects undefined values inside maps/arrays */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

const VALID_PROGRAMS = new Set<ClassProgram>(['KINDY', 'KIDS', 'TEENS', 'IELTS', 'Custom']);

function normalizeProgram(program: string | undefined): ClassProgram {
  return program && VALID_PROGRAMS.has(program as ClassProgram)
    ? (program as ClassProgram)
    : 'Custom';
}

export function formatCloudErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions')
  ) {
    return 'Không đủ quyền đồng bộ Cloud. Hãy đảm bảo tài khoản Google của bạn là Admin hoặc đã được Admin cấp quyền truy cập Cloud.';
  }
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Đã chạm hạn mức lượt đọc/ghi miễn phí trong ngày của Firestore (tự làm mới vào ngày hôm sau theo giờ Pacific).';
  }
  if (
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return 'Mất kết nối mạng tới máy chủ đám mây (Firestore). Dữ liệu vẫn được giữ trên máy — hãy bấm Save data để tải lên lại khi có mạng.';
  }
  if (lower.includes('exceeds the maximum allowed size')) {
    return 'Một bản ghi vượt quá giới hạn dung lượng 1MB của Firestore nên không thể tải lên.';
  }
  return `Không thể tải dữ liệu lên đám mây: ${raw.slice(0, 180) || 'Lỗi không xác định'}`;
}

function buildModulePayloads(dataFile: OceanDataFile, classesFile: OceanClassesFile) {
  return {
    core: stripUndefinedDeep({
      activeThemeId: dataFile.activeThemeId,
      staff: dataFile.staff,
      handbookWebhookUrl: dataFile.handbookWebhookUrl,
      textbookCatalog: dataFile.textbookCatalog,
      warehouseDiscrepancies: dataFile.warehouseDiscrepancies,
      soaEntries: dataFile.soaEntries,
      teacherHoursMeta: dataFile.teacherHoursMeta,
    }),
    announcements: stripUndefinedDeep({
      announcements: dataFile.announcements,
      bulletins: dataFile.bulletins,
      proposals: dataFile.proposals,
    }),
    exams: stripUndefinedDeep({
      exams: dataFile.exams,
    }),
    books: stripUndefinedDeep({
      bookRecords: dataFile.bookRecords,
    }),
    care: stripUndefinedDeep({
      careRecords: dataFile.careRecords,
    }),
    lifecycle: stripUndefinedDeep({
      stoppedStudents: classesFile.stoppedStudents,
      archivedStudents: classesFile.archivedStudents,
    }),
  } satisfies Record<OceanModuleKey, Record<string, unknown>>;
}

function buildAdminAccountsPayload(dataFile: OceanDataFile) {
  return stripUndefinedDeep({
    accounts: dataFile.accounts,
    permissions: dataFile.permissions,
  });
}

function groupRemarksByClass(remarksFile: OceanRemarksFile) {
  const byClass = new Map<
    string,
    {
      attendance: Record<string, OceanRemarksFile['attendance'][string]>;
      remarks: Record<string, StudentRemarkEntry>;
    }
  >();

  const ensure = (cid: string) => {
    const safeId = toSafeDocId(cid || '_general');
    let bucket = byClass.get(safeId);
    if (!bucket) {
      bucket = { attendance: {}, remarks: {} };
      byClass.set(safeId, bucket);
    }
    return bucket;
  };

  for (const [k, v] of Object.entries(remarksFile.attendance)) {
    const cid = k.split('__')[0] || '_general';
    ensure(cid).attendance[k] = v;
  }

  for (const [k, entry] of Object.entries(remarksFile.remarks)) {
    const cid = entry?.classId || k.split('__')[0] || '_general';
    ensure(cid).remarks[k] = stripUndefinedDeep(entry);
  }

  return byClass;
}

function stableHash(obj: unknown): string {
  return JSON.stringify(obj);
}

/** Check whether the signed-in Google email is allowed to access the Ocean EDU cloud workspace */
export async function checkCloudAccess(
  email: string | null | undefined,
): Promise<{ allowed: boolean; isCloudAdmin: boolean }> {
  if (!email) return { allowed: false, isCloudAdmin: false };
  const normalized = email.trim().toLowerCase();
  if (normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return { allowed: true, isCloudAdmin: true };
  }
  const memberId = emailToMemberId(normalized);
  const path = `cloudMembers/${memberId}`;
  try {
    const snap = await getDoc(doc(db, 'cloudMembers', memberId));
    if (!snap.exists()) {
      return { allowed: false, isCloudAdmin: false };
    }
    const data = snap.data() as Partial<CloudMemberRecord>;
    const active = Boolean(data.active);
    return {
      allowed: active,
      isCloudAdmin: active && data.role === 'admin',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listCloudMembers(): Promise<CloudMemberRecord[]> {
  const path = 'cloudMembers';
  try {
    const q = query(
      collection(db, path),
      where('workspaceId', '==', OCEAN_WORKSPACE_ID),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || ''),
        role: data.role === 'admin' ? 'admin' : 'member',
        active: Boolean(data.active),
        addedByUid: String(data.addedByUid || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertCloudMember(
  email: string,
  displayName: string,
  role: 'admin' | 'member',
  uid: string,
): Promise<CloudMemberRecord> {
  const cleanEmail = email.trim().toLowerCase();
  const memberId = emailToMemberId(cleanEmail);
  const path = `cloudMembers/${memberId}`;
  const ref = doc(db, 'cloudMembers', memberId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: displayName.trim().slice(0, 100) || cleanEmail.split('@')[0],
        role,
        active: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        displayName: displayName.trim().slice(0, 100) || cleanEmail.split('@')[0],
        role,
        active: true,
        workspaceId: OCEAN_WORKSPACE_ID,
        addedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: memberId,
      email: cleanEmail,
      displayName: displayName.trim() || cleanEmail.split('@')[0],
      role,
      active: true,
      addedByUid: uid,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeCloudMember(memberId: string): Promise<void> {
  const path = `cloudMembers/${memberId}`;
  try {
    await deleteDoc(doc(db, 'cloudMembers', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Load entire Ocean EDU workspace from Firestore Cloud */
export async function loadOceanCloudData(fallback: {
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
}): Promise<{
  hasCloudData: boolean;
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
  tracker: CloudSyncTracker;
}> {
  const tracker = createEmptyTracker();

  let classesSnap;
  try {
    classesSnap = await getDocs(
      query(
        collection(db, 'oceanClasses'),
        where('workspaceId', '==', OCEAN_WORKSPACE_ID),
        limit(200),
      ),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'oceanClasses');
  }

  let remarksSnap;
  try {
    remarksSnap = await getDocs(
      query(
        collection(db, 'oceanClassRemarks'),
        where('workspaceId', '==', OCEAN_WORKSPACE_ID),
        limit(200),
      ),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'oceanClassRemarks');
  }

  let modulesSnap;
  try {
    modulesSnap = await getDocs(
      query(
        collection(db, 'oceanModules'),
        where('workspaceId', '==', OCEAN_WORKSPACE_ID),
        limit(20),
      ),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'oceanModules');
  }

  let accountsSnap;
  try {
    accountsSnap = await getDoc(doc(db, 'oceanAdminConfig', 'accounts'));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'oceanAdminConfig/accounts');
  }

  const hasCloudData =
    classesSnap.docs.length > 0 || modulesSnap.docs.length > 0 || accountsSnap.exists();

  if (!hasCloudData) {
    return {
      hasCloudData: false,
      dataFile: fallback.dataFile,
      classesFile: fallback.classesFile,
      remarksFile: fallback.remarksFile,
      tracker,
    };
  }

  // 1. Hydrate classes
  const classes: OceanClass[] = [];
  let maxClassUpdated = fallback.classesFile.updatedAt;
  for (const d of classesSnap.docs) {
    const raw = d.data() as { payload?: OceanClass; updatedAtMs?: number };
    const path = `oceanClasses/${d.id}`;
    tracker.knownDocPaths.add(path);
    tracker.cloudClassIds.add(d.id);
    if (raw.payload) {
      classes.push(raw.payload);
      tracker.hashes.set(path, stableHash(stripUndefinedDeep(raw.payload)));
    }
    if (typeof raw.updatedAtMs === 'number' && raw.updatedAtMs > maxClassUpdated) {
      maxClassUpdated = raw.updatedAtMs;
    }
  }

  // 2. Hydrate remarks & attendance
  const attendance: OceanRemarksFile['attendance'] = {};
  const remarks: OceanRemarksFile['remarks'] = {};
  let maxRemarksUpdated = fallback.remarksFile.updatedAt;
  for (const d of remarksSnap.docs) {
    const raw = d.data() as {
      attendance?: OceanRemarksFile['attendance'];
      remarks?: OceanRemarksFile['remarks'];
      updatedAtMs?: number;
    };
    const path = `oceanClassRemarks/${d.id}`;
    tracker.knownDocPaths.add(path);
    tracker.cloudRemarkClassIds.add(d.id);
    const attPart = raw.attendance || {};
    const remPart = raw.remarks || {};
    Object.assign(attendance, attPart);
    Object.assign(remarks, remPart);
    tracker.hashes.set(
      path,
      stableHash({
        attendance: stripUndefinedDeep(attPart),
        remarks: stripUndefinedDeep(remPart),
      }),
    );
    if (typeof raw.updatedAtMs === 'number' && raw.updatedAtMs > maxRemarksUpdated) {
      maxRemarksUpdated = raw.updatedAtMs;
    }
  }

  // 3. Hydrate module segments
  let nextDataFile: OceanDataFile = { ...fallback.dataFile };
  let stoppedStudents = fallback.classesFile.stoppedStudents;
  let archivedStudents = fallback.classesFile.archivedStudents;
  let maxDataUpdated = fallback.dataFile.updatedAt;

  for (const d of modulesSnap.docs) {
    const key = d.id as OceanModuleKey;
    const path = `oceanModules/${key}`;
    const raw = d.data() as { payload?: Record<string, unknown>; updatedAtMs?: number };
    tracker.knownDocPaths.add(path);
    const payload = raw.payload || {};
    tracker.hashes.set(path, stableHash(stripUndefinedDeep(payload)));
    if (typeof raw.updatedAtMs === 'number' && raw.updatedAtMs > maxDataUpdated) {
      maxDataUpdated = raw.updatedAtMs;
    }

    if (key === 'core') {
      nextDataFile = {
        ...nextDataFile,
        activeThemeId: (payload.activeThemeId as string) || nextDataFile.activeThemeId,
        staff: (payload.staff as OceanDataFile['staff']) || nextDataFile.staff,
        handbookWebhookUrl:
          typeof payload.handbookWebhookUrl === 'string'
            ? payload.handbookWebhookUrl
            : nextDataFile.handbookWebhookUrl,
        textbookCatalog:
          (payload.textbookCatalog as OceanDataFile['textbookCatalog']) ||
          nextDataFile.textbookCatalog,
        warehouseDiscrepancies:
          (payload.warehouseDiscrepancies as OceanDataFile['warehouseDiscrepancies']) ||
          nextDataFile.warehouseDiscrepancies,
        soaEntries:
          (payload.soaEntries as OceanDataFile['soaEntries']) || nextDataFile.soaEntries,
        teacherHoursMeta:
          (payload.teacherHoursMeta as OceanDataFile['teacherHoursMeta']) ||
          nextDataFile.teacherHoursMeta,
      };
    } else if (key === 'announcements') {
      nextDataFile = {
        ...nextDataFile,
        announcements:
          (payload.announcements as OceanDataFile['announcements']) || nextDataFile.announcements,
        bulletins:
          (payload.bulletins as OceanDataFile['bulletins']) || nextDataFile.bulletins,
        proposals:
          (payload.proposals as OceanDataFile['proposals']) || nextDataFile.proposals,
      };
    } else if (key === 'exams') {
      nextDataFile = {
        ...nextDataFile,
        exams: (payload.exams as OceanDataFile['exams']) || nextDataFile.exams,
      };
    } else if (key === 'books') {
      nextDataFile = {
        ...nextDataFile,
        bookRecords:
          (payload.bookRecords as OceanDataFile['bookRecords']) || nextDataFile.bookRecords,
      };
    } else if (key === 'care') {
      nextDataFile = {
        ...nextDataFile,
        careRecords:
          (payload.careRecords as OceanDataFile['careRecords']) || nextDataFile.careRecords,
      };
    } else if (key === 'lifecycle') {
      stoppedStudents =
        (payload.stoppedStudents as OceanClassesFile['stoppedStudents']) || stoppedStudents;
      archivedStudents =
        (payload.archivedStudents as OceanClassesFile['archivedStudents']) || archivedStudents;
    }
  }

  // 4. Hydrate isolated admin accounts/permissions
  if (accountsSnap.exists()) {
    const path = 'oceanAdminConfig/accounts';
    const raw = accountsSnap.data() as {
      payload?: {
        accounts?: OceanDataFile['accounts'];
        permissions?: OceanDataFile['permissions'];
      };
      updatedAtMs?: number;
    };
    tracker.knownDocPaths.add(path);
    if (raw.payload) {
      tracker.hashes.set(path, stableHash(stripUndefinedDeep(raw.payload)));
      if (Array.isArray(raw.payload.accounts) && raw.payload.accounts.length > 0) {
        nextDataFile.accounts = raw.payload.accounts;
      }
      if (raw.payload.permissions) {
        nextDataFile.permissions = raw.payload.permissions;
      }
    }
    if (typeof raw.updatedAtMs === 'number' && raw.updatedAtMs > maxDataUpdated) {
      maxDataUpdated = raw.updatedAtMs;
    }
  }

  nextDataFile.updatedAt = maxDataUpdated;

  const nextClassesFile: OceanClassesFile = {
    version: '1.1',
    updatedAt: maxClassUpdated,
    classes: classes.sort((a, b) => a.code.localeCompare(b.code)),
    stoppedStudents,
    archivedStudents,
  };

  const nextRemarksFile: OceanRemarksFile = {
    version: '1.1',
    updatedAt: maxRemarksUpdated,
    attendance,
    remarks,
  };

  return {
    hasCloudData: true,
    dataFile: nextDataFile,
    classesFile: nextClassesFile,
    remarksFile: nextRemarksFile,
    tracker,
  };
}

/** Upsert a single Firestore document respecting immutable createdAt & strict affectedKeys */
async function upsertWithTimestampGuard(
  collectionName: string,
  docId: string,
  createPayload: Record<string, unknown>,
  updatePayload: Record<string, unknown>,
  tracker: CloudSyncTracker,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  const ref = doc(db, collectionName, docId);

  if (tracker.knownDocPaths.has(path)) {
    try {
      await updateDoc(ref, {
        ...updatePayload,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('no document to update') || msg.includes('not-found')) {
        tracker.knownDocPaths.delete(path);
      } else {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  }

  try {
    await setDoc(ref, {
      ...createPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tracker.knownDocPaths.add(path);
  } catch (err) {
    // Handle multi-device race where doc was created concurrently on another device
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        tracker.knownDocPaths.add(path);
        await updateDoc(ref, {
          ...updatePayload,
          updatedAt: serverTimestamp(),
        });
        return;
      }
    } catch {
      // Fall through to structured error handler below
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/** Run async tasks with bounded concurrency to stay fast and friendly to browser/Firestore */
async function runWithConcurrency(tasks: (() => Promise<void>)[], concurrency = 6): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor;
      cursor += 1;
      await tasks[idx]();
    }
  });
  await Promise.all(workers);
}

/**
 * Syncs Ocean EDU state to Firestore Cloud.
 * - When `forceAll` is false (auto-save), ONLY writes changed classes, changed class remarks, or changed module segments.
 * - When `forceAll` is true (manual Save data or initial cloud seed), uploads every document cleanly.
 */
export async function syncOceanChangesToCloud(params: {
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
  uid: string;
  isCloudAdmin: boolean;
  forceAll: boolean;
  tracker: CloudSyncTracker;
}): Promise<{ writtenCount: number; deletedCount: number }> {
  const { dataFile, classesFile, remarksFile, uid, isCloudAdmin, forceAll, tracker } = params;
  const nowMs = Date.now();
  const tasks: (() => Promise<void>)[] = [];
  let writtenCount = 0;
  let deletedCount = 0;

  // 1. Classes (1 doc per class)
  const activeSafeClassIds = new Set<string>();
  for (const cls of classesFile.classes) {
    const safeId = toSafeDocId(cls.id);
    activeSafeClassIds.add(safeId);
    const path = `oceanClasses/${safeId}`;
    const cleanPayload = stripUndefinedDeep(cls);
    const hash = stableHash(cleanPayload);

    if (forceAll || tracker.hashes.get(path) !== hash) {
      const safeCode = (cls.code || safeId).trim().slice(0, 80) || safeId;
      const safeProgram = normalizeProgram(cls.program);
      tasks.push(async () => {
        await upsertWithTimestampGuard(
          'oceanClasses',
          safeId,
          {
            workspaceId: OCEAN_WORKSPACE_ID,
            classId: safeId,
            code: safeCode,
            program: safeProgram,
            payload: cleanPayload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          {
            code: safeCode,
            program: safeProgram,
            payload: cleanPayload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          tracker,
        );
        tracker.hashes.set(path, hash);
        tracker.cloudClassIds.add(safeId);
        writtenCount += 1;
      });
    }
  }

  // Delete classes removed locally
  for (const oldId of Array.from(tracker.cloudClassIds)) {
    if (!activeSafeClassIds.has(oldId)) {
      const path = `oceanClasses/${oldId}`;
      tasks.push(async () => {
        try {
          await deleteDoc(doc(db, 'oceanClasses', oldId));
          tracker.cloudClassIds.delete(oldId);
          tracker.knownDocPaths.delete(path);
          tracker.hashes.delete(path);
          deletedCount += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      });
    }
  }

  // 2. Per-class remarks & attendance
  const remarksByClass = groupRemarksByClass(remarksFile);
  for (const [safeClassId, bucket] of remarksByClass.entries()) {
    const path = `oceanClassRemarks/${safeClassId}`;
    const cleanBucket = {
      attendance: stripUndefinedDeep(bucket.attendance),
      remarks: stripUndefinedDeep(bucket.remarks),
    };
    const hash = stableHash(cleanBucket);
    if (forceAll || tracker.hashes.get(path) !== hash) {
      tasks.push(async () => {
        await upsertWithTimestampGuard(
          'oceanClassRemarks',
          safeClassId,
          {
            workspaceId: OCEAN_WORKSPACE_ID,
            classId: safeClassId,
            attendance: cleanBucket.attendance,
            remarks: cleanBucket.remarks,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          {
            attendance: cleanBucket.attendance,
            remarks: cleanBucket.remarks,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          tracker,
        );
        tracker.hashes.set(path, hash);
        tracker.cloudRemarkClassIds.add(safeClassId);
        writtenCount += 1;
      });
    }
  }

  // Delete remark docs for classes that no longer have any remarks/attendance
  for (const oldRemarkId of Array.from(tracker.cloudRemarkClassIds)) {
    if (!remarksByClass.has(oldRemarkId)) {
      const path = `oceanClassRemarks/${oldRemarkId}`;
      tasks.push(async () => {
        try {
          await deleteDoc(doc(db, 'oceanClassRemarks', oldRemarkId));
          tracker.cloudRemarkClassIds.delete(oldRemarkId);
          tracker.knownDocPaths.delete(path);
          tracker.hashes.delete(path);
          deletedCount += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      });
    }
  }

  // 3. Operational module segments (core, announcements, exams, books, care, lifecycle)
  const modulePayloads = buildModulePayloads(dataFile, classesFile);
  for (const [moduleKey, payload] of Object.entries(modulePayloads) as [
    OceanModuleKey,
    Record<string, unknown>,
  ][]) {
    const path = `oceanModules/${moduleKey}`;
    const hash = stableHash(payload);
    if (forceAll || tracker.hashes.get(path) !== hash) {
      tasks.push(async () => {
        await upsertWithTimestampGuard(
          'oceanModules',
          moduleKey,
          {
            workspaceId: OCEAN_WORKSPACE_ID,
            moduleKey,
            payload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          {
            payload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          tracker,
        );
        tracker.hashes.set(path, hash);
        writtenCount += 1;
      });
    }
  }

  // 4. Isolated admin config (accounts & permissions) — only Cloud Admins can write
  if (isCloudAdmin) {
    const path = 'oceanAdminConfig/accounts';
    const payload = buildAdminAccountsPayload(dataFile);
    const hash = stableHash(payload);
    if (forceAll || tracker.hashes.get(path) !== hash) {
      tasks.push(async () => {
        await upsertWithTimestampGuard(
          'oceanAdminConfig',
          'accounts',
          {
            workspaceId: OCEAN_WORKSPACE_ID,
            configKey: 'accounts',
            payload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          {
            payload,
            updatedAtMs: nowMs,
            updatedByUid: uid,
          },
          tracker,
        );
        tracker.hashes.set(path, hash);
        writtenCount += 1;
      });
    }
  }

  if (tasks.length === 0) {
    return { writtenCount: 0, deletedCount: 0 };
  }

  await runWithConcurrency(tasks, 6);
  return { writtenCount, deletedCount };
}
