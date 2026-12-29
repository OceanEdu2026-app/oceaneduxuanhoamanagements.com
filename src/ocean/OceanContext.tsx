import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  ALL_MODULES,
  createInitialSeedFiles,
  getCurrentMonthStr,
  getTodayStr,
} from './seedOceanData';
import { REAL_DATASET_TAG, fetchBundledRealOceanData } from './importLegacyOceanJson';
import {
  checkCloudAccess,
  createEmptyTracker,
  formatCloudErrorMessage,
  listCloudMembers,
  loadOceanCloudData,
  removeCloudMember as removeCloudMemberDoc,
  syncOceanChangesToCloud,
  upsertCloudMember as upsertCloudMemberDoc,
  type CloudMemberRecord,
  type CloudSyncTracker,
} from './cloudSync';
import { applyThemeToDocument, getThemeById, type OceanTheme } from './themes';
import type {
  AccountRole,
  AttendanceCode,
  ModuleId,
  OceanClassesFile,
  OceanDataFile,
  OceanRemarksFile,
  PermissionAction,
  RemarkLabel,
  ToastItem,
  UserAccount,
} from './types';

const STORAGE_KEYS = {
  data: 'ocean-edu-cloud-cache-data',
  classes: 'ocean-edu-cloud-cache-classes',
  remarks: 'ocean-edu-cloud-cache-remarks',
  legacyData: 'ocean-edu-data.json',
  legacyClasses: 'ocean-edu-classes.json',
  legacyRemarks: 'ocean-edu-remarks.json',
  datasetTag: 'ocean-edu-dataset-tag',
  rememberedLogin: 'ocean-edu-remembered-login',
  activeSession: 'ocean-edu-active-session',
  cmConfirmedDate: 'ocean-edu-cm-confirmed',
  penguinEnabled: 'ocean-edu-penguin-enabled',
};

export interface SaveStatus {
  state: 'idle' | 'saving' | 'confirmed' | 'error';
  lastSavedAt: string | null;
  errorMessage?: string | null;
}

export type CloudSyncStatus = 'disconnected' | 'loading' | 'ready' | 'saving' | 'error';

export interface CloudUserInfo {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
}

export interface ModuleFocusTarget {
  moduleId: ModuleId;
  classId?: string;
  studentId?: string;
  nonce: number;
}

interface OceanContextValue {
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
  currentUser: UserAccount | null;
  activeTheme: OceanTheme;
  toasts: ToastItem[];
  saveStatus: SaveStatus;
  showCmReminder: boolean;
  penguinEnabled: boolean;
  focusTarget: ModuleFocusTarget | null;

  // Cloud sync v1.4 state & actions
  cloudUser: CloudUserInfo | null;
  cloudAuthReady: boolean;
  cloudAuthorized: boolean;
  isCloudAdmin: boolean;
  cloudStatus: CloudSyncStatus;
  cloudError: string | null;
  lastCloudSyncAt: string | null;
  hasPendingCloudChanges: boolean;
  cloudMembers: CloudMemberRecord[];
  connectGoogleCloud: () => Promise<void>;
  disconnectGoogleCloud: () => Promise<void>;
  reloadFromCloud: () => Promise<void>;
  addCloudMember: (email: string, displayName: string, role: 'admin' | 'member') => Promise<boolean>;
  removeCloudMember: (memberId: string) => Promise<void>;

  setFocusTarget: (target: Omit<ModuleFocusTarget, 'nonce'> | null) => void;
  setPenguinEnabled: (enabled: boolean) => void;
  confirmCmReminder: () => void;
  loginWithCredentials: (username: string, password: string, remember: boolean) => boolean;
  loginAsGuest: () => void;
  logout: () => void;
  can: (moduleId: ModuleId, action: PermissionAction) => boolean;
  setThemeId: (themeId: string) => void;
  updateDataFile: (updater: (prev: OceanDataFile) => OceanDataFile) => void;
  updateClassesFile: (updater: (prev: OceanClassesFile) => OceanClassesFile) => void;
  updateRemarksFile: (updater: (prev: OceanRemarksFile) => OceanRemarksFile) => void;
  addSystemLog: (
    category: OceanDataFile['announcements'][number]['category'],
    title: string,
    detail: string,
  ) => void;
  syncRemarkToAttendance: (
    classId: string,
    studentId: string,
    date: string,
    sessionNum: number,
    label: RemarkLabel,
  ) => void;
  syncHandbookToSheet: () => Promise<boolean>;
  triggerAdminSaveData: () => Promise<void>;
  resetDemoWorkspace: () => void;
  notify: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
  getRememberedCredentials: () => { username: string; password: string; remember: boolean };
}

const OceanContext = createContext<OceanContextValue | null>(null);

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function remarkLabelToAttendance(label: RemarkLabel): AttendanceCode | null {
  switch (label) {
    case 'Homework finished':
      return 'DONE';
    case 'Test cam':
      return 'TEST';
    case 'Unfinished xanh':
      return 'MISS';
    case 'Absent':
      return 'ABSENT';
    case 'Issue':
    case 'Unfinished đỏ':
    case 'Uncategorized':
    default:
      return null;
  }
}

function toCloudUserInfo(u: FirebaseUser | null): CloudUserInfo | null {
  if (!u || !u.email) return null;
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName || u.email.split('@')[0],
    photoURL: u.photoURL,
  };
}

export function OceanProvider({ children }: { children: React.ReactNode }) {
  const initialBundle = useMemo(() => {
    const seed = createInitialSeedFiles();
    const storedData =
      safeParse<OceanDataFile & { version?: string }>(localStorage.getItem(STORAGE_KEYS.data)) ||
      safeParse<OceanDataFile & { version?: string }>(localStorage.getItem(STORAGE_KEYS.legacyData));
    const storedClasses =
      safeParse<OceanClassesFile & { version?: string }>(
        localStorage.getItem(STORAGE_KEYS.classes),
      ) ||
      safeParse<OceanClassesFile & { version?: string }>(
        localStorage.getItem(STORAGE_KEYS.legacyClasses),
      );
    const storedRemarks =
      safeParse<OceanRemarksFile & { version?: string }>(
        localStorage.getItem(STORAGE_KEYS.remarks),
      ) ||
      safeParse<OceanRemarksFile & { version?: string }>(
        localStorage.getItem(STORAGE_KEYS.legacyRemarks),
      );

    const validVer = (v?: string) => v === '1.1' || v === '1.0';

    return {
      dataFile:
        storedData && validVer(storedData.version)
          ? { ...storedData, version: '1.1' as const }
          : seed.dataFile,
      classesFile:
        storedClasses && validVer(storedClasses.version)
          ? { ...storedClasses, version: '1.1' as const }
          : seed.classesFile,
      remarksFile:
        storedRemarks && validVer(storedRemarks.version)
          ? { ...storedRemarks, version: '1.1' as const }
          : seed.remarksFile,
    };
  }, []);

  const [dataFile, setDataFile] = useState<OceanDataFile>(initialBundle.dataFile);
  const [classesFile, setClassesFile] = useState<OceanClassesFile>(initialBundle.classesFile);
  const [remarksFile, setRemarksFile] = useState<OceanRemarksFile>(initialBundle.remarksFile);

  // Refs always pointing to latest state for async cloud operations
  const dataFileRef = useRef<OceanDataFile>(dataFile);
  const classesFileRef = useRef<OceanClassesFile>(classesFile);
  const remarksFileRef = useRef<OceanRemarksFile>(remarksFile);
  dataFileRef.current = dataFile;
  classesFileRef.current = classesFile;
  remarksFileRef.current = remarksFile;

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const saved = safeParse<UserAccount>(localStorage.getItem(STORAGE_KEYS.activeSession));
    if (!saved) return null;
    if (saved.role === 'Guest') return saved;
    const matched = initialBundle.dataFile.accounts.find(
      (a) => a.active && a.username === saved.username && a.role === saved.role,
    );
    return matched || null;
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({
    state: 'idle',
    lastSavedAt: null,
    errorMessage: null,
  });
  const [showCmReminder, setShowCmReminder] = useState(false);

  // Cloud state (v1.4)
  const [cloudUser, setCloudUser] = useState<CloudUserInfo | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudAuthorized, setCloudAuthorized] = useState(false);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('disconnected');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [hasPendingCloudChanges, setHasPendingCloudChanges] = useState(false);
  const [cloudMembers, setCloudMembers] = useState<CloudMemberRecord[]>([]);
  const [localChangeVersion, setLocalChangeVersion] = useState(0);

  const trackerRef = useRef<CloudSyncTracker>(createEmptyTracker());
  const cloudInitializedRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const warnedDisconnectedEditRef = useRef(false);

  const [penguinEnabled, setPenguinEnabledState] = useState<boolean>(() => {
    const raw = localStorage.getItem(STORAGE_KEYS.penguinEnabled);
    return raw === null ? true : raw === 'true';
  });

  const [focusTarget, setFocusTargetState] = useState<ModuleFocusTarget | null>(null);
  const setFocusTarget = useCallback((target: Omit<ModuleFocusTarget, 'nonce'> | null) => {
    setFocusTargetState(target ? { ...target, nonce: Date.now() } : null);
  }, []);

  const setPenguinEnabled = useCallback((enabled: boolean) => {
    setPenguinEnabledState(enabled);
    localStorage.setItem(STORAGE_KEYS.penguinEnabled, String(enabled));
  }, []);

  const activeTheme = useMemo(
    () => getThemeById(dataFile.activeThemeId),
    [dataFile.activeThemeId],
  );

  useEffect(() => {
    applyThemeToDocument(activeTheme);
  }, [activeTheme]);

  // Keep offline local cache mirrored so edits are never lost if network drops
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.data, JSON.stringify(dataFile));
    } catch {
      // ignore quota errors
    }
  }, [dataFile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.classes, JSON.stringify(classesFile));
    } catch {
      // ignore
    }
  }, [classesFile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.remarks, JSON.stringify(remarksFile));
    } catch {
      // ignore
    }
  }, [remarksFile]);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 6500 : 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const markLocalDirty = useCallback(() => {
    setHasPendingCloudChanges(true);
    setLocalChangeVersion((v) => v + 1);
  }, []);

  // Hydrate bundled baseline dataset once on fresh browser if cloud has not loaded yet
  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEYS.datasetTag) === REAL_DATASET_TAG) {
      return;
    }
    let cancelled = false;
    fetchBundledRealOceanData()
      .then((bundle) => {
        if (cancelled || cloudInitializedRef.current) return;
        setDataFile((prev) => ({
          ...bundle.dataFile,
          activeThemeId: prev.activeThemeId || bundle.dataFile.activeThemeId,
        }));
        setClassesFile(bundle.classesFile);
        setRemarksFile(bundle.remarksFile);
        localStorage.setItem(STORAGE_KEYS.datasetTag, REAL_DATASET_TAG);
      })
      .catch(() => {
        // Keep fallback seed
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Core cloud loader (used on Google sign-in and manual "Tải lại từ Cloud")
  const hydrateWorkspaceFromCloud = useCallback(
    async (
      fbUser: CloudUserInfo,
      adminFlag: boolean,
      opts?: { silentSuccess?: boolean },
    ): Promise<void> => {
      setCloudStatus('loading');
      setCloudError(null);
      try {
        const res = await loadOceanCloudData({
          dataFile: dataFileRef.current,
          classesFile: classesFileRef.current,
          remarksFile: remarksFileRef.current,
        });

        if (res.hasCloudData) {
          trackerRef.current = res.tracker;
          cloudInitializedRef.current = true;
          setDataFile(res.dataFile);
          setClassesFile(res.classesFile);
          setRemarksFile(res.remarksFile);
          setHasPendingCloudChanges(false);
          const timeLabel = new Date().toLocaleTimeString('vi-VN');
          setLastCloudSyncAt(timeLabel);
          setCloudStatus('ready');
          setCloudError(null);
          if (!opts?.silentSuccess) {
            const totalStudents = res.classesFile.classes.reduce(
              (acc, c) => acc + c.students.length,
              0,
            );
            notify(
              'success',
              `Đã tải dữ liệu từ đám mây: ${res.classesFile.classes.length} lớp, ${totalStudents} học viên & ${Object.keys(res.remarksFile.remarks).length} nhận xét.`,
            );
          }
        } else {
          // First-time cloud initialization: ensure real bundled data is ready, then upload to Cloud
          let seedData = dataFileRef.current;
          let seedClasses = classesFileRef.current;
          let seedRemarks = remarksFileRef.current;

          if (localStorage.getItem(STORAGE_KEYS.datasetTag) !== REAL_DATASET_TAG) {
            try {
              const bundle = await fetchBundledRealOceanData();
              seedData = {
                ...bundle.dataFile,
                activeThemeId: seedData.activeThemeId || bundle.dataFile.activeThemeId,
              };
              seedClasses = bundle.classesFile;
              seedRemarks = bundle.remarksFile;
              setDataFile(seedData);
              setClassesFile(seedClasses);
              setRemarksFile(seedRemarks);
              localStorage.setItem(STORAGE_KEYS.datasetTag, REAL_DATASET_TAG);
            } catch {
              // Use existing in-memory data
            }
          }

          setCloudStatus('saving');
          const tracker = createEmptyTracker();
          await syncOceanChangesToCloud({
            dataFile: seedData,
            classesFile: seedClasses,
            remarksFile: seedRemarks,
            uid: fbUser.uid,
            isCloudAdmin: adminFlag,
            forceAll: true,
            tracker,
          });
          trackerRef.current = tracker;
          cloudInitializedRef.current = true;
          const timeLabel = new Date().toLocaleTimeString('vi-VN');
          setLastCloudSyncAt(timeLabel);
          setHasPendingCloudChanges(false);
          setCloudStatus('ready');
          setCloudError(null);
          notify(
            'success',
            `Đã khởi tạo và tải toàn bộ dữ liệu Ocean EDU (${seedClasses.classes.length} lớp) lên đám mây!`,
          );
        }

        if (adminFlag) {
          try {
            const members = await listCloudMembers();
            setCloudMembers(members);
          } catch {
            // Non-blocking
          }
        }
      } catch (err) {
        const msg = formatCloudErrorMessage(err);
        setCloudStatus('error');
        setCloudError(msg);
        setSaveStatus((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
        notify('error', `Lỗi đồng bộ đám mây: ${msg}`);
      }
    },
    [notify],
  );

  // Firebase Auth listener: automatically loads cloud data whenever Google account is connected
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      const info = toCloudUserInfo(fbUser);
      setCloudUser(info);
      setCloudAuthReady(true);

      if (!info) {
        cloudInitializedRef.current = false;
        trackerRef.current = createEmptyTracker();
        setCloudAuthorized(false);
        setIsCloudAdmin(false);
        setCloudMembers([]);
        setCloudStatus('disconnected');
        setCloudError(null);
        return;
      }

      if (!fbUser?.emailVerified) {
        setCloudAuthorized(false);
        setIsCloudAdmin(false);
        setCloudStatus('error');
        const msg = 'Email Google chưa được xác minh nên không thể đồng bộ Cloud.';
        setCloudError(msg);
        notify('error', msg);
        return;
      }

      void (async () => {
        try {
          const access = await checkCloudAccess(info.email);
          if (!access.allowed) {
            setCloudAuthorized(false);
            setIsCloudAdmin(false);
            setCloudStatus('error');
            const msg = `Tài khoản Google (${info.email}) chưa được Admin cấp quyền đồng bộ Cloud Ocean EDU.`;
            setCloudError(msg);
            notify('error', msg);
            return;
          }
          setCloudAuthorized(true);
          setIsCloudAdmin(access.isCloudAdmin);
          await hydrateWorkspaceFromCloud(info, access.isCloudAdmin);
        } catch (err) {
          const msg = formatCloudErrorMessage(err);
          setCloudAuthorized(false);
          setIsCloudAdmin(false);
          setCloudStatus('error');
          setCloudError(msg);
          notify('error', msg);
        }
      })();
    });

    return unsub;
  }, [hydrateWorkspaceFromCloud, notify]);

  // Debounced AUTO-SAVE to Firestore Cloud whenever classes, remarks, student status, book orders, etc. change
  useEffect(() => {
    if (localChangeVersion === 0) return;

    if (!cloudUser || !cloudAuthorized) {
      if (!warnedDisconnectedEditRef.current && currentUser && currentUser.role !== 'Guest') {
        warnedDisconnectedEditRef.current = true;
        notify(
          'warning',
          'Chưa kết nối Google Cloud — thay đổi đang lưu tạm trên máy. Hãy kết nối Google Cloud để bật tự động lưu đám mây.',
        );
      }
      return;
    }

    if (!cloudInitializedRef.current) return;

    const timer = window.setTimeout(() => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setCloudStatus('saving');
      setSaveStatus((prev) => ({ ...prev, state: 'saving', errorMessage: null }));

      void syncOceanChangesToCloud({
        dataFile: dataFileRef.current,
        classesFile: classesFileRef.current,
        remarksFile: remarksFileRef.current,
        uid: cloudUser.uid,
        isCloudAdmin,
        forceAll: false,
        tracker: trackerRef.current,
      })
        .then(({ writtenCount, deletedCount }) => {
          const timeLabel = new Date().toLocaleTimeString('vi-VN');
          setCloudStatus('ready');
          setCloudError(null);
          setHasPendingCloudChanges(false);
          if (writtenCount > 0 || deletedCount > 0) {
            setLastCloudSyncAt(timeLabel);
            setSaveStatus({ state: 'confirmed', lastSavedAt: timeLabel, errorMessage: null });
            window.setTimeout(() => {
              setSaveStatus((prev) =>
                prev.state === 'confirmed' ? { ...prev, state: 'idle' } : prev,
              );
            }, 2600);
          } else {
            setSaveStatus((prev) =>
              prev.state === 'saving' ? { ...prev, state: 'idle' } : prev,
            );
          }
        })
        .catch((err) => {
          const msg = formatCloudErrorMessage(err);
          setCloudStatus('error');
          setCloudError(msg);
          setHasPendingCloudChanges(true);
          setSaveStatus((prev) => ({
            ...prev,
            state: 'error',
            errorMessage: msg,
          }));
          notify('error', `Auto-save lên Cloud thất bại: ${msg}`);
        })
        .finally(() => {
          syncInFlightRef.current = false;
        });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [cloudAuthorized, cloudUser, currentUser, isCloudAdmin, localChangeVersion, notify]);

  // Auto-check 7-day countdown expiry for Stopped Students -> archive to Mục E
  useEffect(() => {
    const today = getTodayStr();
    const expired = classesFile.stoppedStudents.filter((s) => s.expiresAt <= today);
    if (expired.length === 0) return;

    setClassesFile((prev) => {
      const stillCounting = prev.stoppedStudents.filter((s) => s.expiresAt > today);
      const newlyArchived = expired.map((item) => ({
        id: `arc_${item.id}_${Date.now()}`,
        student: item.student,
        lastClassCode: item.fromClassCode,
        program:
          item.fromClassCode.includes('KINDY')
            ? ('KINDY' as const)
            : item.fromClassCode.includes('KIDS')
              ? ('KIDS' as const)
              : item.fromClassCode.includes('TEENS')
                ? ('TEENS' as const)
                : item.fromClassCode.includes('IELTS')
                  ? ('IELTS' as const)
                  : ('Custom' as const),
        archivedDate: today,
        reason: 'Dừng học (hết 7 ngày)' as const,
        note: item.reason,
      }));
      return {
        ...prev,
        updatedAt: Date.now(),
        stoppedStudents: stillCounting,
        archivedStudents: [...newlyArchived, ...prev.archivedStudents],
      };
    });
    markLocalDirty();
  }, [classesFile.stoppedStudents, markLocalDirty]);

  // Auto-archive Trial students whose trialDate passed by >= 7 days -> Mục E
  useEffect(() => {
    const todayMs = new Date(getTodayStr()).getTime();
    const expiredTrials: {
      classId: string;
      classCode: string;
      program: OceanClassesFile['classes'][number]['program'];
      student: OceanClassesFile['classes'][number]['students'][number];
    }[] = [];
    for (const cls of classesFile.classes) {
      for (const st of cls.students) {
        if (st.type === 'Trial' && st.trialDate) {
          const tMs = new Date(st.trialDate).getTime();
          if (!Number.isNaN(tMs) && todayMs - tMs >= 7 * 24 * 60 * 60 * 1000) {
            expiredTrials.push({
              classId: cls.id,
              classCode: cls.code,
              program: cls.program,
              student: st,
            });
          }
        }
      }
    }
    if (expiredTrials.length === 0) return;

    const expiredIds = new Set(expiredTrials.map((e) => e.student.id));
    const today = getTodayStr();
    setClassesFile((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      classes: prev.classes.map((c) => ({
        ...c,
        students: c.students.filter((s) => !expiredIds.has(s.id)),
      })),
      archivedStudents: [
        ...expiredTrials.map((e) => ({
          id: `arc_trial_${e.student.id}_${Date.now()}`,
          student: e.student,
          lastClassCode: e.classCode,
          program: e.program,
          archivedDate: today,
          reason: 'Hết hạn Trial' as const,
          note: `Học thử ngày ${e.student.trialDate} — quá 7 ngày chưa chuyển Chính thức`,
        })),
        ...prev.archivedStudents,
      ],
    }));
    markLocalDirty();
  }, [classesFile.classes, markLocalDirty]);

  // Mandatory daily CM reminder popup once per day
  useEffect(() => {
    if (!currentUser) {
      setShowCmReminder(false);
      return;
    }
    const isCmOrAdmin =
      currentUser.staffTitle === 'CM' ||
      currentUser.role === 'Admin' ||
      currentUser.role === 'Commenter';
    if (!isCmOrAdmin) {
      setShowCmReminder(false);
      return;
    }
    const key = `${STORAGE_KEYS.cmConfirmedDate}__${currentUser.username}`;
    const lastConfirmed = localStorage.getItem(key);
    const today = getTodayStr();
    if (lastConfirmed !== today) {
      setShowCmReminder(true);
    }
  }, [currentUser]);

  const connectGoogleCloud = useCallback(async () => {
    try {
      setCloudError(null);
      await signInWithPopup(auth, googleProvider);
      warnedDisconnectedEditRef.current = false;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      const msg = formatCloudErrorMessage(err);
      setCloudStatus('error');
      setCloudError(msg);
      notify('error', `Không thể đăng nhập Google Cloud: ${msg}`);
    }
  }, [notify]);

  const disconnectGoogleCloud = useCallback(async () => {
    try {
      await signOut(auth);
      notify('info', 'Đã ngắt kết nối tài khoản Google Cloud.');
    } catch (err) {
      notify('error', `Không thể đăng xuất Google Cloud: ${formatCloudErrorMessage(err)}`);
    }
  }, [notify]);

  const reloadFromCloud = useCallback(async () => {
    if (!cloudUser || !cloudAuthorized) {
      notify('error', 'Chưa kết nối tài khoản Google Cloud có quyền truy cập.');
      return;
    }
    await hydrateWorkspaceFromCloud(cloudUser, isCloudAdmin);
  }, [cloudAuthorized, cloudUser, hydrateWorkspaceFromCloud, isCloudAdmin, notify]);

  const addCloudMember = useCallback(
    async (email: string, displayName: string, role: 'admin' | 'member'): Promise<boolean> => {
      if (!cloudUser || !isCloudAdmin) {
        notify('error', 'Chỉ Cloud Admin mới có quyền cấp quyền đồng bộ Cloud.');
        return false;
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
        notify('warning', 'Email Google không hợp lệ.');
        return false;
      }
      try {
        await upsertCloudMemberDoc(cleanEmail, displayName, role, cloudUser.uid);
        const members = await listCloudMembers();
        setCloudMembers(members);
        notify('success', `Đã cấp quyền đồng bộ Cloud cho ${cleanEmail}.`);
        return true;
      } catch (err) {
        notify('error', formatCloudErrorMessage(err));
        return false;
      }
    },
    [cloudUser, isCloudAdmin, notify],
  );

  const removeCloudMember = useCallback(
    async (memberId: string) => {
      if (!cloudUser || !isCloudAdmin) {
        notify('error', 'Chỉ Cloud Admin mới có quyền gỡ quyền đồng bộ Cloud.');
        return;
      }
      try {
        await removeCloudMemberDoc(memberId);
        setCloudMembers((prev) => prev.filter((m) => m.id !== memberId));
        notify('info', 'Đã gỡ quyền đồng bộ Cloud của tài khoản.');
      } catch (err) {
        notify('error', formatCloudErrorMessage(err));
      }
    },
    [cloudUser, isCloudAdmin, notify],
  );

  const confirmCmReminder = useCallback(() => {
    if (currentUser) {
      localStorage.setItem(
        `${STORAGE_KEYS.cmConfirmedDate}__${currentUser.username}`,
        getTodayStr(),
      );
    }
    setShowCmReminder(false);
    notify('success', 'Đã xác nhận nhắc việc CM hôm nay.');
  }, [currentUser, notify]);

  const getRememberedCredentials = useCallback(() => {
    const parsed = safeParse<{ username: string; password: string; remember: boolean }>(
      localStorage.getItem(STORAGE_KEYS.rememberedLogin),
    );
    return parsed || { username: '', password: '', remember: false };
  }, []);

  const loginWithCredentials = useCallback(
    (username: string, password: string, remember: boolean): boolean => {
      const found = dataFile.accounts.find(
        (acc) =>
          acc.active &&
          acc.username.trim().toLowerCase() === username.trim().toLowerCase() &&
          acc.password === password,
      );
      if (!found) {
        return false;
      }

      if (remember) {
        localStorage.setItem(
          STORAGE_KEYS.rememberedLogin,
          JSON.stringify({ username: found.username, password, remember: true }),
        );
      } else {
        localStorage.removeItem(STORAGE_KEYS.rememberedLogin);
      }

      setCurrentUser(found);
      localStorage.setItem(STORAGE_KEYS.activeSession, JSON.stringify(found));
      notify('success', `Xin chào ${found.displayName} (${found.role})`);
      return true;
    },
    [dataFile.accounts, notify],
  );

  const loginAsGuest = useCallback(() => {
    const guestUser: UserAccount = {
      id: 'acc_guest',
      username: 'guest',
      password: '',
      displayName: 'Khách (Guest)',
      role: 'Guest',
      active: true,
    };
    setCurrentUser(guestUser);
    localStorage.setItem(STORAGE_KEYS.activeSession, JSON.stringify(guestUser));
    notify('info', 'Đã đăng nhập chế độ Guest (Chỉ xem mặc định).');
  }, [notify]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    setShowCmReminder(false);
    localStorage.removeItem(STORAGE_KEYS.activeSession);
  }, []);

  const can = useCallback(
    (moduleId: ModuleId, action: PermissionAction): boolean => {
      if (!currentUser) return false;
      if (currentUser.role === 'Admin') return true;
      const roleMatrix = dataFile.permissions[currentUser.role as Exclude<AccountRole, 'Admin'>];
      if (!roleMatrix || !roleMatrix[moduleId]) return false;
      return Boolean(roleMatrix[moduleId][action]);
    },
    [currentUser, dataFile.permissions],
  );

  const updateDataFile = useCallback(
    (updater: (prev: OceanDataFile) => OceanDataFile) => {
      setDataFile((prev) => ({ ...updater(prev), updatedAt: Date.now() }));
      markLocalDirty();
    },
    [markLocalDirty],
  );

  const updateClassesFile = useCallback(
    (updater: (prev: OceanClassesFile) => OceanClassesFile) => {
      setClassesFile((prev) => ({ ...updater(prev), updatedAt: Date.now() }));
      markLocalDirty();
    },
    [markLocalDirty],
  );

  const updateRemarksFile = useCallback(
    (updater: (prev: OceanRemarksFile) => OceanRemarksFile) => {
      setRemarksFile((prev) => ({ ...updater(prev), updatedAt: Date.now() }));
      markLocalDirty();
    },
    [markLocalDirty],
  );

  const setThemeId = useCallback(
    (themeId: string) => {
      updateDataFile((prev) => ({ ...prev, activeThemeId: themeId }));
    },
    [updateDataFile],
  );

  const addSystemLog = useCallback(
    (
      category: OceanDataFile['announcements'][number]['category'],
      title: string,
      detail: string,
    ) => {
      const today = getTodayStr();
      const month = getCurrentMonthStr();
      updateDataFile((prev) => ({
        ...prev,
        announcements: [
          {
            id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            month,
            date: today,
            category,
            title,
            detail,
            actor: currentUser?.displayName || 'Hệ thống',
          },
          ...prev.announcements,
        ],
      }));
    },
    [currentUser?.displayName, updateDataFile],
  );

  const syncRemarkToAttendance = useCallback(
    (
      classId: string,
      studentId: string,
      date: string,
      sessionNum: number,
      label: RemarkLabel,
    ) => {
      const mapped = remarkLabelToAttendance(label);
      if (!mapped) return;
      const monthKey = date.slice(0, 7);
      const attKey = `${classId}__${monthKey}__${studentId}__${sessionNum}`;
      updateRemarksFile((prev) => ({
        ...prev,
        attendance: {
          ...prev.attendance,
          [attKey]: mapped,
        },
      }));
    },
    [updateRemarksFile],
  );

  const syncHandbookToSheet = useCallback(async (): Promise<boolean> => {
    const url = (dataFile.handbookWebhookUrl || '').trim();
    if (!url) {
      notify(
        'warning',
        'Chưa cấu hình URL Google Sheet Web App — vào Mục D > URL Web App để dán đường dẫn.',
      );
      return false;
    }
    const payload = {
      app: 'Ocean EDU - Student management list (Unofficial) v1.4',
      syncedAt: new Date().toISOString(),
      actor: currentUser?.displayName || 'Staff',
      summary: {
        totalClasses: classesFile.classes.length,
        totalStudents: classesFile.classes.reduce((acc, c) => acc + c.students.length, 0),
        pendingProposals: dataFile.proposals.filter((p) => p.status === 'Chờ duyệt').length,
      },
      announcements: dataFile.announcements.slice(0, 30),
      proposals: dataFile.proposals.slice(0, 30),
    };
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      addSystemLog(
        'Hệ thống',
        'Cập nhật sổ tay lên Google Sheet',
        `Đã đồng bộ ${payload.summary.totalClasses} lớp & ${payload.summary.totalStudents} HV tới Web App.`,
      );
      notify('success', 'Đã gửi cập nhật Sổ tay lên Google Sheet Web App!');
      return true;
    } catch {
      notify('error', 'Không thể kết nối Google Sheet Web App.');
      return false;
    }
  }, [addSystemLog, classesFile.classes, currentUser?.displayName, dataFile, notify]);

  // Manual Save data -> uploads immediately to Firestore Cloud with explicit error alert on failure
  const triggerAdminSaveData = useCallback(async () => {
    if (currentUser?.role !== 'Admin' && currentUser?.role !== 'Commenter') {
      notify('error', 'Tài khoản chỉ xem không có quyền lưu dữ liệu lên Cloud (Save data).');
      return;
    }
    if (!cloudUser) {
      const msg =
        'Không thể tải dữ liệu lên Cloud: chưa kết nối tài khoản Google Cloud. Hãy bấm "Kết nối Cloud" trước.';
      setCloudStatus('error');
      setCloudError(msg);
      setSaveStatus((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      notify('error', msg);
      return;
    }
    if (!cloudAuthorized) {
      const msg = `Không thể tải dữ liệu lên Cloud: tài khoản ${cloudUser.email} chưa được Admin cấp quyền đồng bộ Cloud.`;
      setCloudStatus('error');
      setCloudError(msg);
      setSaveStatus((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      notify('error', msg);
      return;
    }

    if (syncInFlightRef.current) {
      notify('info', 'Đang đồng bộ dữ liệu lên Cloud, vui lòng chờ trong giây lát...');
      return;
    }

    syncInFlightRef.current = true;
    setCloudStatus('saving');
    setCloudError(null);
    setSaveStatus((prev) => ({ ...prev, state: 'saving', errorMessage: null }));

    try {
      const ts = Date.now();
      const nextData = { ...dataFileRef.current, updatedAt: ts };
      const nextClasses = { ...classesFileRef.current, updatedAt: ts };
      const nextRemarks = { ...remarksFileRef.current, updatedAt: ts };

      const { writtenCount, deletedCount } = await syncOceanChangesToCloud({
        dataFile: nextData,
        classesFile: nextClasses,
        remarksFile: nextRemarks,
        uid: cloudUser.uid,
        isCloudAdmin,
        forceAll: true,
        tracker: trackerRef.current,
      });

      cloudInitializedRef.current = true;
      setDataFile(nextData);
      setClassesFile(nextClasses);
      setRemarksFile(nextRemarks);

      const timeLabel = new Date(ts).toLocaleTimeString('vi-VN');
      setLastCloudSyncAt(timeLabel);
      setHasPendingCloudChanges(false);
      setCloudStatus('ready');
      setCloudError(null);
      setSaveStatus({ state: 'confirmed', lastSavedAt: timeLabel, errorMessage: null });

      notify(
        'success',
        `Đã lưu dữ liệu lên Cloud lúc ${timeLabel} (${writtenCount} mục cập nhật${
          deletedCount > 0 ? `, ${deletedCount} mục xóa` : ''
        }) — confirmed!`,
      );

      window.setTimeout(() => {
        setSaveStatus((prev) => (prev.state === 'confirmed' ? { ...prev, state: 'idle' } : prev));
      }, 4500);
    } catch (err) {
      const msg = formatCloudErrorMessage(err);
      setCloudStatus('error');
      setCloudError(msg);
      setHasPendingCloudChanges(true);
      setSaveStatus((prev) => ({ ...prev, state: 'error', errorMessage: msg }));
      notify('error', `Lỗi Save data lên Cloud: ${msg}`);
    } finally {
      syncInFlightRef.current = false;
    }
  }, [cloudAuthorized, cloudUser, currentUser?.role, isCloudAdmin, notify]);

  const resetDemoWorkspace = useCallback(() => {
    fetchBundledRealOceanData()
      .then((bundle) => {
        setDataFile((prev) => ({
          ...bundle.dataFile,
          activeThemeId: prev.activeThemeId || bundle.dataFile.activeThemeId,
        }));
        setClassesFile(bundle.classesFile);
        setRemarksFile(bundle.remarksFile);
        localStorage.setItem(STORAGE_KEYS.datasetTag, REAL_DATASET_TAG);
        markLocalDirty();
        notify(
          'success',
          `Đã khôi phục dữ liệu gốc Ocean EDU (${bundle.classesFile.classes.length} lớp) và đang đồng bộ lên Cloud.`,
        );
      })
      .catch(() => {
        const seed = createInitialSeedFiles();
        setDataFile(seed.dataFile);
        setClassesFile(seed.classesFile);
        setRemarksFile(seed.remarksFile);
        markLocalDirty();
        notify('info', 'Đã khôi phục dữ liệu mẫu Ocean EDU.');
      });
  }, [markLocalDirty, notify]);

  const value = useMemo<OceanContextValue>(
    () => ({
      dataFile,
      classesFile,
      remarksFile,
      currentUser,
      activeTheme,
      toasts,
      saveStatus,
      showCmReminder,
      penguinEnabled,
      focusTarget,
      cloudUser,
      cloudAuthReady,
      cloudAuthorized,
      isCloudAdmin,
      cloudStatus,
      cloudError,
      lastCloudSyncAt,
      hasPendingCloudChanges,
      cloudMembers,
      connectGoogleCloud,
      disconnectGoogleCloud,
      reloadFromCloud,
      addCloudMember,
      removeCloudMember,
      setFocusTarget,
      setPenguinEnabled,
      confirmCmReminder,
      loginWithCredentials,
      loginAsGuest,
      logout,
      can,
      setThemeId,
      updateDataFile,
      updateClassesFile,
      updateRemarksFile,
      addSystemLog,
      syncRemarkToAttendance,
      syncHandbookToSheet,
      triggerAdminSaveData,
      resetDemoWorkspace,
      notify,
      dismissToast,
      getRememberedCredentials,
    }),
    [
      dataFile,
      classesFile,
      remarksFile,
      currentUser,
      activeTheme,
      toasts,
      saveStatus,
      showCmReminder,
      penguinEnabled,
      focusTarget,
      cloudUser,
      cloudAuthReady,
      cloudAuthorized,
      isCloudAdmin,
      cloudStatus,
      cloudError,
      lastCloudSyncAt,
      hasPendingCloudChanges,
      cloudMembers,
      connectGoogleCloud,
      disconnectGoogleCloud,
      reloadFromCloud,
      addCloudMember,
      removeCloudMember,
      setFocusTarget,
      setPenguinEnabled,
      confirmCmReminder,
      loginWithCredentials,
      loginAsGuest,
      logout,
      can,
      setThemeId,
      updateDataFile,
      updateClassesFile,
      updateRemarksFile,
      addSystemLog,
      syncRemarkToAttendance,
      syncHandbookToSheet,
      triggerAdminSaveData,
      resetDemoWorkspace,
      notify,
      dismissToast,
      getRememberedCredentials,
    ],
  );

  return <OceanContext.Provider value={value}>{children}</OceanContext.Provider>;
}

export function useOcean(): OceanContextValue {
  const ctx = useContext(OceanContext);
  if (!ctx) throw new Error('useOcean must be used within OceanProvider');
  return ctx;
}

export { ALL_MODULES };
