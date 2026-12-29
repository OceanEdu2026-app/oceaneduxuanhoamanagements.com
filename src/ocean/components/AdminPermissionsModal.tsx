import { useState } from 'react';
import { Plus, Shield, Trash2, Users, X } from 'lucide-react';
import { ALL_MODULES, useOcean } from '../OceanContext';
import type { AccountRole, ModuleId, PermissionAction, StaffTitle } from '../types';

interface AdminPermissionsModalProps {
  open: boolean;
  onClose: () => void;
}

const TARGET_ROLES: Exclude<AccountRole, 'Admin'>[] = ['Commenter', 'Guest', 'BSA'];

const ACTION_COLUMNS: { key: PermissionAction; label: string }[] = [
  { key: 'view', label: 'Xem mục' },
  { key: 'exportPrint', label: 'In / Xuất' },
  { key: 'viewTable', label: 'Xem bảng' },
  { key: 'editTable', label: 'Sửa bảng' },
];

export function AdminPermissionsModal({ open, onClose }: AdminPermissionsModalProps) {
  const { dataFile, currentUser, updateDataFile, notify } = useOcean();
  const [tab, setTab] = useState<'matrix' | 'accounts'>('matrix');
  const [selectedRole, setSelectedRole] = useState<Exclude<AccountRole, 'Admin'>>('Commenter');

  // New account state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('123');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AccountRole>('Commenter');
  const [staffTitle, setStaffTitle] = useState<StaffTitle>('CM');

  if (!open || currentUser?.role !== 'Admin') return null;

  const toggleFlag = (
    targetRole: Exclude<AccountRole, 'Admin'>,
    moduleId: ModuleId,
    action: PermissionAction,
  ) => {
    updateDataFile((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [targetRole]: {
          ...prev.permissions[targetRole],
          [moduleId]: {
            ...prev.permissions[targetRole][moduleId],
            [action]: !prev.permissions[targetRole][moduleId][action],
          },
        },
      },
    }));
  };

  const setAllForRole = (targetRole: Exclude<AccountRole, 'Admin'>, value: boolean) => {
    updateDataFile((prev) => {
      const nextMod = { ...prev.permissions[targetRole] };
      for (const m of ALL_MODULES) {
        nextMod[m.id] = {
          view: value,
          exportPrint: value,
          viewTable: value,
          editTable: value,
        };
      }
      return {
        ...prev,
        permissions: { ...prev.permissions, [targetRole]: nextMod },
      };
    });
    notify('info', `Đã cập nhật toàn bộ quyền cho nhóm ${targetRole}.`);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    if (!u || !displayName.trim() || !password) return;
    if (dataFile.accounts.some((a) => a.username.toLowerCase() === u)) {
      notify('error', 'Username đã tồn tại trong hệ thống.');
      return;
    }
    updateDataFile((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        {
          id: `acc_${Date.now()}`,
          username: u,
          password,
          displayName: displayName.trim(),
          role,
          staffTitle,
          active: true,
        },
      ],
    }));
    setUsername('');
    setDisplayName('');
    setPassword('123');
    notify('success', `Đã tạo tài khoản ${u} (${role}).`);
  };

  const toggleAccountActive = (accId: string) => {
    if (accId === currentUser.id) return;
    updateDataFile((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === accId ? { ...a, active: !a.active } : a)),
    }));
  };

  const deleteAccount = (accId: string) => {
    if (accId === currentUser.id) return;
    updateDataFile((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== accId),
    }));
    notify('info', 'Đã xóa tài khoản.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="oe-surface w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--oe-border)] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <Shield className="w-4 h-4 text-red-600" />
              Quản trị Phân quyền 12 mục &amp; Tài khoản (Admin)
            </h3>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              Bật/tắt chi tiết quyền Xem, In/Xuất file, Xem bảng, Sửa bảng cho Commenter, Guest và BSA
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-[var(--oe-surface-alt)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-[var(--oe-border)] flex items-center gap-6">
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === 'matrix'
                ? 'border-[var(--oe-accent)] text-[var(--oe-accent)]'
                : 'border-transparent text-[var(--oe-muted)]'
            }`}
          >
            Ma trận phân quyền 12 mục (A–L)
          </button>
          <button
            type="button"
            onClick={() => setTab('accounts')}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 ${
              tab === 'accounts'
                ? 'border-[var(--oe-accent)] text-[var(--oe-accent)]'
                : 'border-transparent text-[var(--oe-muted)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Danh sách tài khoản ({dataFile.accounts.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'matrix' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  {TARGET_ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRole(r)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        selectedRole === r
                          ? 'oe-accent-btn'
                          : 'text-[var(--oe-muted)] hover:text-[var(--oe-text)]'
                      }`}
                    >
                      Nhóm {r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAllForRole(selectedRole, true)}
                    className="px-2.5 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)]"
                  >
                    Bật tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllForRole(selectedRole, false)}
                    className="px-2.5 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)]"
                  >
                    Tắt tất cả
                  </button>
                </div>
              </div>

              <div className="border border-[var(--oe-border)] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--oe-surface-alt)] border-b border-[var(--oe-border)]">
                      <th className="py-2.5 px-4 font-semibold">Phân hệ (A – L)</th>
                      {ACTION_COLUMNS.map((col) => (
                        <th key={col.key} className="py-2.5 px-3 text-center font-semibold">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--oe-border)]">
                    {ALL_MODULES.map((m) => {
                      const flags = dataFile.permissions[selectedRole][m.id];
                      return (
                        <tr key={m.id} className="hover:bg-[var(--oe-surface-alt)]/70">
                          <td className="py-2.5 px-4 font-medium">
                            <span className="font-mono font-bold text-[var(--oe-accent)] mr-2">
                              {m.id}
                            </span>
                            {m.title}
                          </td>
                          {ACTION_COLUMNS.map((col) => (
                            <td key={col.key} className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(flags?.[col.key])}
                                onChange={() => toggleFlag(selectedRole, m.id, col.key)}
                                className="w-4 h-4 cursor-pointer accent-[var(--oe-accent)]"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'accounts' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateAccount}
                className="p-4 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] space-y-3"
              >
                <p className="text-xs font-semibold">Tạo tài khoản nhân sự mới</p>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mật khẩu"
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Họ tên hiển thị"
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as AccountRole)}
                    className="px-2.5 py-1.5 text-xs rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  >
                    <option value="Admin">Admin (Đỏ)</option>
                    <option value="Commenter">Commenter (Vàng)</option>
                    <option value="BSA">BSA (5 mục)</option>
                  </select>
                  <div className="flex gap-1.5">
                    <select
                      value={staffTitle}
                      onChange={(e) => setStaffTitle(e.target.value as StaffTitle)}
                      className="flex-1 px-2 py-1.5 text-xs rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                    >
                      {(['CM', 'EC', 'FET', 'BM', 'BAM', 'FBM', 'TTL', 'ATL', 'BSA'] as StaffTitle[]).map(
                        (t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ),
                      )}
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tạo
                    </button>
                  </div>
                </div>
              </form>

              <div className="border border-[var(--oe-border)] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[var(--oe-surface-alt)] border-b border-[var(--oe-border)]">
                      <th className="py-2.5 px-4">Username</th>
                      <th className="py-2.5 px-4">Họ tên</th>
                      <th className="py-2.5 px-4">Cấp bậc</th>
                      <th className="py-2.5 px-4">Chức vụ</th>
                      <th className="py-2.5 px-4">Trạng thái</th>
                      <th className="py-2.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--oe-border)]">
                    {dataFile.accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="py-2.5 px-4 font-mono font-semibold">{acc.username}</td>
                        <td className="py-2.5 px-4">{acc.displayName}</td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              acc.role === 'Admin'
                                ? 'bg-red-600 text-white'
                                : acc.role === 'Commenter'
                                  ? 'bg-amber-400 text-slate-950'
                                  : acc.role === 'BSA'
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-sky-600 text-white'
                            }`}
                          >
                            {acc.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">{acc.staffTitle || '—'}</td>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            disabled={acc.id === currentUser.id}
                            onClick={() => toggleAccountActive(acc.id)}
                            className={`text-xs font-semibold ${
                              acc.active ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {acc.active ? 'Đang hoạt động' : 'Đã khóa'}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {acc.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={() => deleteAccount(acc.id)}
                              className="p-1 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
