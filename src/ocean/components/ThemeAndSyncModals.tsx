import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { OCEAN_THEMES, type ThemeEra } from '../themes';

/** Crisp golden Token.png coin icon with optional 3D spin animation */
export function TokenCoinIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={`w-5 h-5 shrink-0 ${spinning ? 'animate-token-spin' : ''}`}
      aria-label="Token.png"
    >
      <defs>
        <radialGradient id="oeTokenGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="url(#oeTokenGrad)" stroke="#78350f" strokeWidth="1.5" />
      <circle
        cx="16"
        cy="16"
        r="10.5"
        fill="none"
        stroke="#fef3c7"
        strokeWidth="1"
        strokeDasharray="2 1.5"
      />
      <text
        x="16"
        y="20.5"
        textAnchor="middle"
        fill="#78350f"
        fontSize="12"
        fontWeight="800"
        fontFamily="monospace"
      >
        O
      </text>
    </svg>
  );
}

const ERAS: ThemeEra[] = ['Aesthetic 2000s', 'Diversity 2010s', 'Post-modernized 2020s'];

export function ThemePickerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeTheme, setThemeId } = useOcean();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="oe-surface w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--oe-border)] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--oe-accent)]" />
              Cài đặt 22 Giao diện Ocean EDU (Themes)
            </h3>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              Aesthetic 2000s (7) · Diversity 2010s (4) · Post-modernized 2020s (11) — tự động áp
              dụng viền, bo góc, bóng đổ, hiệu ứng nền &amp; font tiếng Việt
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-semibold rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {ERAS.map((era) => {
            const list = OCEAN_THEMES.filter((t) => t.era === era);
            return (
              <div key={era}>
                <h4 className="text-xs font-bold text-[var(--oe-muted)] mb-3">
                  {era} ({list.length} themes)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {list.map((theme) => {
                    const selected = activeTheme.id === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setThemeId(theme.id)}
                        style={{
                          backgroundColor: theme.surface,
                          borderColor: selected ? theme.accent : theme.border,
                          color: theme.text,
                          borderRadius: theme.radius,
                          boxShadow: theme.shadow,
                        }}
                        className={`p-3 text-left border-2 transition-transform hover:-translate-y-0.5 ${
                          selected ? 'ring-2 ring-offset-1 ring-[var(--oe-accent)]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{theme.name}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <p
                          className="text-[10px] mt-1 line-clamp-2 leading-snug"
                          style={{ color: theme.muted }}
                        >
                          {theme.description}
                        </p>
                        <div className="mt-2.5 flex items-center gap-1.5">
                          <span
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: theme.bg }}
                            title="Nền"
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: theme.accent }}
                            title="Điểm nhấn"
                          />
                          <span
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: theme.text }}
                            title="Chữ"
                          />
                          <span
                            className="ml-auto text-[10px] font-mono"
                            style={{ color: theme.muted }}
                          >
                            {theme.isDark ? 'Dark' : 'Light'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CloudSyncModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const {
    dataFile,
    classesFile,
    remarksFile,
    currentUser,
    cloudUser,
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
    triggerAdminSaveData,
    addCloudMember,
    removeCloudMember,
    resetDemoWorkspace,
  } = useOcean();

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'admin'>('member');
  const [addingMember, setAddingMember] = useState(false);

  if (!open) return null;

  const totalStudents = classesFile.classes.reduce((acc, c) => acc + c.students.length, 0);
  const totalBookProfiles = Object.keys(dataFile.bookRecords).length;
  const isConnected = Boolean(cloudUser && cloudAuthorized);
  const isBusy = cloudStatus === 'loading' || cloudStatus === 'saving';

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setAddingMember(true);
    const ok = await addCloudMember(newEmail, newName, newRole);
    setAddingMember(false);
    if (ok) {
      setNewEmail('');
      setNewName('');
      setNewRole('member');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="oe-surface w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--oe-border)] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[var(--oe-accent)]" />
              Lưu trữ &amp; Đồng bộ Đám mây (Cloud v1.4)
            </h3>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              Toàn bộ dữ liệu lớp, học viên, nhận xét, chuyên cần và đơn sách được tự động lưu và
              tải trực tiếp trên cơ sở dữ liệu đám mây
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-semibold rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" /> Đóng
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* Cloud Connection Status */}
          <div
            className={`p-3.5 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
              isConnected
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isConnected ? (
                <Cloud className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-bold truncate">
                  {isConnected
                    ? `Đã kết nối Google Cloud: ${cloudUser?.email}`
                    : cloudUser
                      ? `Tài khoản ${cloudUser.email} chưa được cấp quyền Cloud`
                      : 'Chưa kết nối tài khoản Google Cloud'}
                </p>
                <p className="text-[11px] opacity-85 mt-0.5">
                  {isConnected
                    ? `Auto-save đang bật · ${
                        lastCloudSyncAt ? `Đồng bộ gần nhất lúc ${lastCloudSyncAt}` : 'Sẵn sàng đồng bộ'
                      }${hasPendingCloudChanges ? ' · Có thay đổi chờ tải lên' : ''}`
                    : 'Đăng nhập Google để tự động tải dữ liệu mới nhất từ đám mây và bật Auto-save.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!cloudUser ? (
                <button
                  type="button"
                  onClick={() => void connectGoogleCloud()}
                  className="px-3 py-1.5 font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Kết nối Google Cloud
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void disconnectGoogleCloud()}
                  className="px-2.5 py-1.5 font-medium rounded-md border border-red-300 bg-white text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                >
                  <CloudOff className="w-3.5 h-3.5" /> Ngắt Google
                </button>
              )}
            </div>
          </div>

          {/* Cloud Upload / Sync Error Banner */}
          {cloudError && (
            <div className="p-3.5 rounded-lg border border-red-300 bg-red-50 text-red-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <p className="font-bold">Sự cố đồng bộ dữ liệu đám mây</p>
                <p className="text-[11px] leading-relaxed">{cloudError}</p>
              </div>
            </div>
          )}

          {/* Cloud Collections Overview */}
          <div className="divide-y divide-[var(--oe-border)] border border-[var(--oe-border)] rounded-lg overflow-hidden">
            {[
              {
                name: 'Lớp học & Hồ sơ Học viên (Auto-save theo từng lớp)',
                desc: `${classesFile.classes.length} lớp học, ${totalStudents} học viên đang học, ${classesFile.stoppedStudents.length} HV dừng học (7d), ${classesFile.archivedStudents.length} HV lưu trữ`,
                ts: classesFile.updatedAt,
              },
              {
                name: 'Chuyên cần & Nhận xét buổi học (Auto-save theo lớp)',
                desc: `${Object.keys(remarksFile.attendance).length} lượt điểm danh & ${Object.keys(remarksFile.remarks).length} nhận xét chi tiết`,
                ts: remarksFile.updatedAt,
              },
              {
                name: 'Đơn sách, Kỳ thi, Nhân sự, Chăm sóc & Phân quyền',
                desc: `${totalBookProfiles} hồ sơ giáo trình/đơn sách, ${dataFile.exams.length} đợt thi, ${dataFile.staff.length} nhân sự, ${dataFile.accounts.length} tài khoản`,
                ts: dataFile.updatedAt,
              },
            ].map((item) => (
              <div
                key={item.name}
                className="p-3.5 flex items-center justify-between gap-4 bg-[var(--oe-surface)]"
              >
                <div>
                  <p className="font-bold text-[var(--oe-accent)]">{item.name}</p>
                  <p className="text-[var(--oe-muted)] mt-0.5">{item.desc}</p>
                </div>
                <div className="text-right font-mono text-[11px] text-[var(--oe-muted)] shrink-0">
                  <p>Cập nhật</p>
                  <p className="text-[var(--oe-text)]">
                    {new Date(item.ts).toLocaleString('vi-VN')}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Primary Cloud Sync Actions (No JSON buttons) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {(currentUser?.role === 'Admin' || currentUser?.role === 'Commenter') && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void triggerAdminSaveData()}
                  className="px-3.5 py-2 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {cloudStatus === 'saving' ? 'Đang tải lên Cloud...' : 'Save data lên Cloud'}
                </button>
              )}

              <button
                type="button"
                disabled={!isConnected || isBusy}
                onClick={() => void reloadFromCloud()}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'loading' ? 'animate-spin' : ''}`} />
                Tải lại từ Cloud
              </button>
            </div>

            {currentUser?.role === 'Admin' && (
              <button
                type="button"
                onClick={resetDemoWorkspace}
                className="px-3 py-2 text-xs font-medium text-red-600 border border-red-200 hover:bg-red-50 rounded-lg inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Khôi phục dữ liệu mặc định
              </button>
            )}
          </div>

          {/* Cloud Admin: Manage Authorized Staff Google Emails */}
          {isCloudAdmin && (
            <div className="pt-3 border-t border-[var(--oe-border)] space-y-3">
              <div>
                <h4 className="font-bold text-xs">
                  Danh sách Gmail nhân sự được phép đồng bộ Cloud ({cloudMembers.length})
                </h4>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Thêm Gmail của nhân sự trung tâm để họ có thể tự động tải và lưu dữ liệu chung trên
                  đám mây từ máy khác.
                </p>
              </div>

              <form onSubmit={(e) => void handleAddMember(e)} className="flex flex-wrap gap-2">
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Email Google nhân sự (VD: cm@gmail.com)"
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                />
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Tên hiển thị"
                  className="w-36 px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as 'member' | 'admin')}
                  className="px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                >
                  <option value="member">Member (Sync)</option>
                  <option value="admin">Cloud Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="px-3 py-1.5 font-semibold oe-accent-btn inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Cấp quyền
                </button>
              </form>

              {cloudMembers.length > 0 && (
                <div className="divide-y divide-[var(--oe-border)] border border-[var(--oe-border)] rounded-lg overflow-hidden">
                  {cloudMembers.map((m) => (
                    <div
                      key={m.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 bg-[var(--oe-surface)]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">
                          {m.displayName}{' '}
                          <span className="font-mono font-normal text-[var(--oe-muted)]">
                            ({m.email})
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                            m.role === 'admin'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-sky-100 text-sky-700'
                          }`}
                        >
                          {m.role === 'admin' ? 'Cloud Admin' : 'Member'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeCloudMember(m.id)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                          title="Gỡ quyền Cloud"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
