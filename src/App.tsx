/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  ExternalLink,
  Home,
  Lock,
  LogOut,
  Palette,
  RefreshCw,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { ALL_MODULES, OceanProvider, useOcean } from './ocean/OceanContext';
import { LoginView } from './ocean/components/LoginView';
import { HomeOverview } from './ocean/components/HomeOverview';
import { AdminPermissionsModal } from './ocean/components/AdminPermissionsModal';
import { CmDailyReminderModal } from './ocean/components/CmDailyReminderModal';
import {
  CloudSyncModal,
  ThemePickerModal,
  TokenCoinIcon,
} from './ocean/components/ThemeAndSyncModals';
import { CaringPenguin } from './ocean/components/CaringPenguin';
import { EasterEggOverlay, useEasterEggHotkey } from './ocean/components/EasterEggOverlay';
import { ModuleAClasses } from './ocean/modules/ModuleAClasses';
import { ModuleBSchedule } from './ocean/modules/ModuleBSchedule';
import { ModuleCAttendance } from './ocean/modules/ModuleCAttendance';
import { ModuleDAnnouncements } from './ocean/modules/ModuleDAnnouncements';
import { ModuleELibrary } from './ocean/modules/ModuleELibrary';
import { ModuleFTextbooks } from './ocean/modules/ModuleFTextbooks';
import { ModuleGExams } from './ocean/modules/ModuleGExams';
import { ModuleHTeacherHours } from './ocean/modules/ModuleHTeacherHours';
import { ModuleIDictionary } from './ocean/modules/ModuleIDictionary';
import { ModuleJStaff } from './ocean/modules/ModuleJStaff';
import { ModuleKCare } from './ocean/modules/ModuleKCare';
import { ModuleLRemarks } from './ocean/modules/ModuleLRemarks';
import { getTodayStr } from './ocean/seedOceanData';
import type { AccountRole, ModuleId } from './ocean/types';

function roleBadgeStyle(role: AccountRole): string {
  switch (role) {
    case 'Admin':
      return 'bg-red-600 text-white border-red-700';
    case 'Commenter':
      return 'bg-amber-400 text-amber-950 border-amber-500';
    case 'Guest':
      return 'bg-sky-600 text-white border-sky-700';
    case 'BSA':
      return 'bg-teal-600 text-white border-teal-700';
  }
}

function format12hClock(date: Date): { time: string; period: 'A.M' | 'P.M'; fullDate: string; time24: string } {
  const h24 = date.getHours();
  const period: 'A.M' | 'P.M' = h24 >= 12 ? 'P.M' : 'A.M';
  const h12 = h24 % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(h12)}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  const time24 = `${pad(h24)}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  const fullDate = date.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return { time, period, fullDate, time24 };
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 text-slate-900">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 shadow space-y-3">
            <h2 className="text-base font-bold text-red-600">Ocean EDU v1.1 gặp lỗi hiển thị</h2>
            <p className="text-xs text-slate-600 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function OceanShell() {
  const {
    currentUser,
    activeTheme,
    classesFile,
    remarksFile,
    can,
    saveStatus,
    cloudUser,
    cloudAuthorized,
    cloudStatus,
    cloudError,
    lastCloudSyncAt,
    hasPendingCloudChanges,
    connectGoogleCloud,
    penguinEnabled,
    setPenguinEnabled,
    triggerAdminSaveData,
    syncHandbookToSheet,
    logout,
    toasts,
    dismissToast,
    setFocusTarget,
  } = useOcean();

  const [navHistory, setNavHistory] = useState<('HOME' | ModuleId)[]>(['HOME']);
  const activeNav = navHistory[navHistory.length - 1];

  const [showThemes, setShowThemes] = useState(false);
  const [showSync, setShowSync] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showClockModal, setShowClockModal] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [syncingSheet, setSyncingSheet] = useState(false);

  const { eggs, clearAllEggs, dismissErrorBox } = useEasterEggHotkey();

  // Live real-time clock ticking every second
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Reset scroll ONLY when switching modules (preserve scroll position during in-module card edits!)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeNav]);

  const navigateTo = (target: 'HOME' | ModuleId) => {
    setNavHistory((prev) => {
      if (prev[prev.length - 1] === target) return prev;
      return target === 'HOME' ? ['HOME'] : [...prev.slice(-8), target];
    });
  };

  const goBack = () => {
    setNavHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['HOME']));
  };

  // Daily Caring Penguin completion stats for the toolbar switch
  const penguinStats = useMemo(() => {
    const today = getTodayStr();
    const total = classesFile.classes.reduce((acc, c) => acc + c.students.length, 0);
    let done = 0;
    classesFile.classes.forEach((cls) => {
      cls.students.forEach((st) => {
        if (remarksFile.remarks[`${cls.id}__${today}__${st.id}`]) done += 1;
      });
    });
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }, [classesFile.classes, remarksFile.remarks]);

  // Permission-filtered visible modules (hidden if view is off!)
  const visibleModules = useMemo(
    () => ALL_MODULES.filter((m) => can(m.id, 'view')),
    [can],
  );

  const clock = format12hClock(now);
  const currentModuleObj =
    activeNav === 'HOME' ? null : ALL_MODULES.find((m) => m.id === activeNav) || null;

  if (!currentUser) {
    return (
      <>
        <LoginView />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const renderModule = () => {
    if (activeNav === 'HOME') {
      return <HomeOverview onSelectModule={(id) => navigateTo(id)} />;
    }
    if (!can(activeNav, 'view')) {
      return (
        <div className="oe-surface p-10 text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-[var(--oe-muted)]" />
          <h3 className="text-sm font-bold">Mục {activeNav} đang bị giới hạn truy cập</h3>
          <p className="text-xs text-[var(--oe-muted)]">
            Vai trò <strong>{currentUser.role}</strong> hiện chưa được Admin cấp quyền xem phân hệ
            này.
          </p>
          <button
            type="button"
            onClick={() => navigateTo('HOME')}
            className="mt-2 px-4 py-1.5 text-xs font-semibold oe-accent-btn"
          >
            Quay về Trang chủ (Home)
          </button>
        </div>
      );
    }

    switch (activeNav) {
      case 'A':
        return (
          <ModuleAClasses
            onJumpToModule={(targetMod, opts) => {
              setFocusTarget({ moduleId: targetMod, classId: opts?.classId, studentId: opts?.studentId });
              navigateTo(targetMod);
            }}
          />
        );
      case 'B':
        return <ModuleBSchedule />;
      case 'C':
        return <ModuleCAttendance />;
      case 'D':
        return <ModuleDAnnouncements />;
      case 'E':
        return <ModuleELibrary />;
      case 'F':
        return <ModuleFTextbooks />;
      case 'G':
        return <ModuleGExams />;
      case 'H':
        return <ModuleHTeacherHours />;
      case 'I':
        return <ModuleIDictionary />;
      case 'J':
        return <ModuleJStaff />;
      case 'K':
        return <ModuleKCare />;
      case 'L':
        return <ModuleLRemarks />;
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col ${eggs.backwards ? 'oe-easter-backwards' : ''} ${
        eggs.fallGlitch ? 'oe-easter-fall-glitch' : ''
      }`}
      style={{ backgroundColor: 'var(--oe-bg)', color: 'var(--oe-text)' }}
    >
      {/* ==================== STICKY HEADER (v1.1) ==================== */}
      <header className="sticky top-0 z-30 border-b border-[var(--oe-border)] bg-[var(--oe-surface)]/95 backdrop-blur shadow-xs print:hidden">
        <div className="max-w-[1640px] mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Back + Home (always side-by-side) + Active Section Title */}
          <div className="flex items-center gap-2 min-w-0">
            {activeNav !== 'HOME' && (
              <button
                type="button"
                onClick={goBack}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] inline-flex items-center gap-1"
                title="Quay lại"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateTo('HOME')}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-md inline-flex items-center gap-1.5 border transition-colors ${
                activeNav === 'HOME'
                  ? 'oe-accent-btn border-transparent'
                  : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)]'
              }`}
              title="Về thẳng Menu chính (Home)"
            >
              <Home className="w-3.5 h-3.5" />
              Home
            </button>

            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-extrabold tracking-tight text-[var(--oe-accent)]">
                  Ocean EDU
                </span>
                <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]">
                  v1.4
                </span>
                {currentModuleObj && (
                  <span className="text-xs font-bold truncate border-l border-[var(--oe-border)] pl-2">
                    {currentModuleObj.title}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Staff Greeting + Role Badge, Real-time Clock, Settings Gear, Logout */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {/* Staff Greeting + Color-Coded Role Badge */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]">
              <span className="text-[11px] text-[var(--oe-muted)] hidden xl:inline">Xin chào,</span>
              <span className="font-bold max-w-[140px] truncate">{currentUser.displayName}</span>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${roleBadgeStyle(currentUser.role)}`}
              >
                {currentUser.role}
              </span>
            </div>

            {/* Real-time Clock (opens Date/Time A.M/P.M dialog) */}
            <button
              type="button"
              onClick={() => setShowClockModal(true)}
              className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] font-mono tabular-nums inline-flex items-center gap-1.5"
              title="Xem hộp thoại Ngày & Giờ (A.M / P.M)"
            >
              <Clock className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
              <span className="font-bold">{clock.time}</span>
              <span className="text-[10px] font-bold text-[var(--oe-accent)]">{clock.period}</span>
            </button>

            {/* Cloud Connection & Save data Button (v1.4 Cloud Auto-save + Manual Save) */}
            {(currentUser.role === 'Admin' || currentUser.role === 'Commenter') && (
              <div className="inline-flex items-center gap-1">
                {(!cloudUser || !cloudAuthorized) && (
                  <button
                    type="button"
                    onClick={() => void connectGoogleCloud()}
                    className="px-2.5 py-1.5 rounded-md border border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 font-semibold inline-flex items-center gap-1"
                    title="Đăng nhập Google Cloud để bật tự động tải & lưu dữ liệu đám mây"
                  >
                    <Cloud className="w-3.5 h-3.5 text-amber-600" />
                    <span className="hidden md:inline">Kết nối Cloud</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={saveStatus.state === 'saving' || cloudStatus === 'saving'}
                  onClick={() => void triggerAdminSaveData()}
                  className={`px-3 py-1.5 rounded-md font-bold inline-flex items-center gap-1.5 border transition-colors ${
                    saveStatus.state === 'error' || cloudStatus === 'error'
                      ? 'bg-red-600 text-white border-red-700 hover:bg-red-700'
                      : saveStatus.state === 'confirmed'
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'oe-accent-btn border-transparent'
                  }`}
                  title={
                    cloudError
                      ? `Lỗi lưu Cloud: ${cloudError}`
                      : cloudUser && cloudAuthorized
                        ? `Lưu ngay toàn bộ dữ liệu lên Cloud (${cloudUser.email})`
                        : 'Kết nối Google Cloud trước khi bấm Save data'
                  }
                >
                  {saveStatus.state === 'error' || cloudStatus === 'error' ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <TokenCoinIcon
                      spinning={saveStatus.state === 'saving' || cloudStatus === 'saving'}
                    />
                  )}
                  <span>
                    {saveStatus.state === 'saving' || cloudStatus === 'saving'
                      ? 'Đang lưu Cloud...'
                      : saveStatus.state === 'error' || cloudStatus === 'error'
                        ? 'Lỗi Save — Thử lại'
                        : saveStatus.state === 'confirmed'
                          ? 'confirmed'
                          : 'Save data'}
                  </span>
                  {hasPendingCloudChanges &&
                    cloudStatus !== 'saving' &&
                    cloudStatus !== 'error' && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-300 animate-pulse"
                        title="Có thay đổi đang chờ auto-save lên Cloud"
                      />
                    )}
                </button>
              </div>
            )}

            {/* Settings Gear Button (dropdown: 22 Themes, Cloud Sync, Admin Permissions) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSettingsMenu((v) => !v)}
                className="p-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                title="Cài đặt (22 Themes, Đồng bộ Cloud, Phân quyền)"
              >
                <Settings className="w-4 h-4 text-[var(--oe-accent)]" />
                <span className="hidden xl:inline font-semibold">Cài đặt</span>
              </button>

              {showSettingsMenu && (
                <div className="absolute right-0 top-10 z-50 w-60 oe-surface shadow-xl p-1.5 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      setShowThemes(true);
                    }}
                    className="w-full px-2.5 py-2 rounded hover:bg-[var(--oe-surface-alt)] flex items-center justify-between text-left"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Palette className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                      22 Giao diện (Themes)
                    </span>
                    <span className="text-[10px] text-[var(--oe-muted)] truncate max-w-[75px]">
                      {activeTheme.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsMenu(false);
                      setShowSync(true);
                    }}
                    className="w-full px-2.5 py-2 rounded hover:bg-[var(--oe-surface-alt)] flex items-center justify-between text-left"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Cloud className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                      Đồng bộ Đám mây (Cloud)
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        cloudStatus === 'error'
                          ? 'bg-red-500'
                          : cloudUser && cloudAuthorized
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                      }`}
                    />
                  </button>
                  {currentUser.role === 'Admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettingsMenu(false);
                        setShowAdminModal(true);
                      }}
                      className="w-full px-2.5 py-2 rounded hover:bg-[var(--oe-surface-alt)] flex items-center gap-2 font-semibold text-left"
                    >
                      <Shield className="w-3.5 h-3.5 text-red-600" />
                      Ma trận phân quyền &amp; TK
                    </button>
                  )}
                  <div className="pt-1 border-t border-[var(--oe-border)] flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowSettingsMenu(false)}
                      className="px-2 py-0.5 text-[11px] text-[var(--oe-muted)] hover:underline"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Logout */}
            <button
              type="button"
              onClick={logout}
              className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] hover:bg-red-50 hover:text-red-600 inline-flex items-center gap-1"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden lg:inline font-medium">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Sticky Permission-Filtered A-L Navigation Strip */}
        <nav className="border-t border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/85">
          <div className="max-w-[1640px] mx-auto px-3 sm:px-5 py-1.5 flex items-center gap-1 overflow-x-auto">
            {visibleModules.map((m) => {
              const active = activeNav === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigateTo(m.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap inline-flex items-center gap-1 transition-colors ${
                    active
                      ? 'oe-accent-btn'
                      : 'hover:bg-[var(--oe-surface)] text-[var(--oe-text)]'
                  }`}
                >
                  <span className="font-mono font-extrabold">{m.id}</span>
                  <span>{m.shortName}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ==================== CLOUD UPLOAD ERROR ALERT BANNER ==================== */}
      {cloudError && (
        <div className="bg-red-600 text-white px-3 sm:px-5 py-2 text-xs print:hidden">
          <div className="max-w-[1640px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="font-semibold">Sự cố đồng bộ Cloud:</span>
              <span>{cloudError}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!cloudUser ? (
                <button
                  type="button"
                  onClick={() => void connectGoogleCloud()}
                  className="px-2.5 py-1 rounded bg-white text-red-700 font-bold hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Kết nối Google Cloud
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void triggerAdminSaveData()}
                  className="px-2.5 py-1 rounded bg-white text-red-700 font-bold hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Thử tải lên lại
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSync(true)}
                className="px-2 py-1 rounded border border-white/40 hover:bg-white/10 font-medium"
              >
                Chi tiết Cloud
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MAIN WORKSPACE ==================== */}
      <main className="flex-1 max-w-[1640px] w-full mx-auto px-3 sm:px-5 py-4 pb-16">
        {renderModule()}
      </main>

      {/* ==================== BOTTOM QUICK UTILITY TOOLBAR ==================== */}
      <footer className="sticky bottom-0 z-20 border-t border-[var(--oe-border)] bg-[var(--oe-surface)]/95 backdrop-blur print:hidden">
        <div className="max-w-[1640px] mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncingSheet}
              onClick={async () => {
                setSyncingSheet(true);
                await syncHandbookToSheet();
                setSyncingSheet(false);
              }}
              className="px-3 py-1.5 font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
              {syncingSheet ? 'Đang đồng bộ Sheet...' : 'Cập nhật sổ tay'}
            </button>

            <button
              type="button"
              onClick={() => setShowThemes(true)}
              className="px-2.5 py-1.5 font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] inline-flex items-center gap-1.5"
            >
              <Palette className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
              Theme: <strong>{activeTheme.name}</strong>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Caring Penguin On/Off Switch + Daily Completion Rate */}
            {can('L', 'view') && (
              <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={penguinEnabled}
                  onChange={(e) => setPenguinEnabled(e.target.checked)}
                />
                <span className="font-semibold">Caring Penguin</span>
                <span className="font-mono text-[11px] font-bold text-[var(--oe-accent)]">
                  {penguinStats.done}/{penguinStats.total} ({penguinStats.pct}%)
                </span>
              </label>
            )}

            <button
              type="button"
              onClick={() => setShowSync(true)}
              className="text-[11px] text-[var(--oe-muted)] hover:text-[var(--oe-text)] hidden md:inline-flex items-center gap-1.5 font-mono"
              title="Mở bảng trạng thái đồng bộ đám mây"
            >
              {cloudUser && cloudAuthorized ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>
                Ocean EDU v1.4 ·{' '}
                {cloudStatus === 'saving'
                  ? 'Đang auto-save lên Cloud...'
                  : cloudStatus === 'loading'
                    ? 'Đang tải dữ liệu Cloud...'
                    : cloudStatus === 'error'
                      ? 'Lỗi upload Cloud'
                      : cloudUser && cloudAuthorized
                        ? lastCloudSyncAt
                          ? `Cloud: ${lastCloudSyncAt}`
                          : 'Cloud sẵn sàng'
                        : 'Chưa kết nối Cloud'}
              </span>
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== CORNER SPINNING TOKEN.PNG STATUS BADGE ==================== */}
      {saveStatus.state !== 'idle' && (
        <div
          className={`fixed bottom-14 right-4 z-[65] oe-surface px-3.5 py-2 shadow-xl border-2 flex items-center gap-2 text-xs font-bold print:hidden ${
            saveStatus.state === 'error'
              ? 'border-red-600 text-red-700'
              : 'border-[var(--oe-accent)]'
          }`}
        >
          {saveStatus.state === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <TokenCoinIcon spinning={saveStatus.state === 'saving'} />
          )}
          <span>
            {saveStatus.state === 'saving'
              ? 'Đang lưu lên Cloud...'
              : saveStatus.state === 'error'
                ? 'Lỗi upload Cloud — bấm Save data để thử lại'
                : `Đã lưu Cloud (${saveStatus.lastSavedAt})`}
          </span>
        </div>
      )}

      {/* ==================== REAL-TIME CLOCK A.M / P.M DIALOG ==================== */}
      {showClockModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-sm p-5 space-y-4 text-center">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[var(--oe-accent)]" />
                Đồng hồ thời gian thực
              </h3>
              <button
                type="button"
                onClick={() => setShowClockModal(false)}
                className="p-1 rounded hover:bg-[var(--oe-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-2 space-y-1.5">
              <p className="text-3xl font-extrabold font-mono tabular-nums text-[var(--oe-accent)]">
                {clock.time}{' '}
                <span className="text-base px-2 py-0.5 rounded bg-[var(--oe-accent-soft)]">
                  {clock.period}
                </span>
              </p>
              <p className="text-xs font-mono text-[var(--oe-muted)]">Định dạng 24h: {clock.time24}</p>
              <p className="text-sm font-semibold capitalize pt-1">{clock.fullDate}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowClockModal(false)}
                className="px-4 py-1.5 text-xs font-semibold oe-accent-btn"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Modals & Overlays */}
      <ThemePickerModal open={showThemes} onClose={() => setShowThemes(false)} />
      <CloudSyncModal open={showSync} onClose={() => setShowSync(false)} />
      <AdminPermissionsModal open={showAdminModal} onClose={() => setShowAdminModal(false)} />
      <CmDailyReminderModal />
      <CaringPenguin />
      <EasterEggOverlay eggs={eggs} onClearAll={clearAllEggs} onDismissError={dismissErrorBox} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; type: 'success' | 'error' | 'info' | 'warning'; message: string }[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-14 left-4 z-[60] flex flex-col gap-2 max-w-sm print:hidden">
      {toasts.map((t) => {
        const tone =
          t.type === 'success'
            ? 'bg-emerald-600 text-white'
            : t.type === 'error'
              ? 'bg-red-600 text-white'
              : t.type === 'warning'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-white';
        return (
          <div
            key={t.id}
            className={`px-3.5 py-2.5 rounded-lg shadow-lg text-xs font-medium flex items-center justify-between gap-2.5 ${tone}`}
          >
            <div className="flex items-center gap-2">
              {t.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="opacity-80 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <OceanProvider>
        <OceanShell />
      </OceanProvider>
    </AppErrorBoundary>
  );
}
