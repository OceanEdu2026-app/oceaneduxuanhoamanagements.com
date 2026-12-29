import { useMemo, useState } from 'react';
import { LayoutList, Pencil, Plus, Search, Table2, Users2, X } from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { ResponsiveTableFrame } from '../components/ResponsiveTableFrame';
import type { StaffProfile, StaffTitle } from '../types';

const STAFF_TITLES: StaffTitle[] = ['CM', 'EC', 'FET', 'BM', 'BAM', 'FBM', 'TTL', 'ATL', 'BSA'];

function titleBadgeColor(title: StaffTitle): string {
  switch (title) {
    case 'BM':
    case 'FBM':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'BAM':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'CM':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'FET':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'EC':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'TTL':
    case 'ATL':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'BSA':
      return 'bg-teal-100 text-teal-800 border-teal-200';
  }
}

export function ModuleJStaff() {
  const { dataFile, can, updateDataFile, addSystemLog, notify } = useOcean();
  const canEdit = can('J', 'editTable');

  const [roleFilter, setRoleFilter] = useState<'ALL' | StaffTitle>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'list'>('table');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingStaff, setEditingStaff] = useState<StaffProfile | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataFile.staff.filter((s) => {
      if (roleFilter !== 'ALL' && s.title !== roleFilter) return false;
      if (
        q &&
        !`${s.staffCode} ${s.fullName} ${s.title} ${s.phone} ${s.email} ${s.note}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [dataFile.staff, roleFilter, search]);

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    STAFF_TITLES.forEach((t) => {
      counts[t] = dataFile.staff.filter((s) => s.title === t).length;
    });
    return counts;
  }, [dataFile.staff]);

  const openAddModal = () => {
    setIsNew(true);
    setEditingStaff({
      id: `sf_${Date.now()}`,
      staffCode: `OE-NS${String(dataFile.staff.length + 1).padStart(2, '0')}`,
      fullName: '',
      title: 'CM',
      phone: '',
      email: '',
      branch: 'Ocean EDU XH',
      status: 'Active',
      note: '',
    });
  };

  const openEditModal = (staff: StaffProfile) => {
    setIsNew(false);
    setEditingStaff({ ...staff });
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editingStaff.fullName.trim()) {
      notify('warning', 'Vui lòng nhập họ tên nhân sự.');
      return;
    }

    updateDataFile((prev) => ({
      ...prev,
      staff: isNew
        ? [...prev.staff, editingStaff]
        : prev.staff.map((s) => (s.id === editingStaff.id ? editingStaff : s)),
    }));

    addSystemLog(
      'Hệ thống',
      `${isNew ? 'Thêm' : 'Cập nhật'} nhân sự ${editingStaff.fullName} (${editingStaff.title})`,
      `Mã NS: ${editingStaff.staffCode} — Trạng thái: ${editingStaff.status}. Dữ liệu tự động đồng bộ sang các bộ lọc lớp học, lịch dạy và chấm công.`,
    );
    notify(
      'success',
      `Đã lưu hồ sơ ${editingStaff.fullName} (${editingStaff.title}) và đồng bộ toàn hệ thống.`,
    );
    setEditingStaff(null);
  };

  const exportColumns = [
    { key: 'staffCode', label: 'Mã NS' },
    { key: 'fullName', label: 'Họ và tên' },
    { key: 'title', label: 'Chức danh' },
    { key: 'phone', label: 'Điện thoại' },
    { key: 'email', label: 'Email' },
    { key: 'branch', label: 'Chi nhánh' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'note', label: 'Ghi chú' },
  ];

  const exportRows = useMemo(
    () =>
      filteredStaff.map((s) => ({
        id: s.id,
        cells: {
          staffCode: s.staffCode,
          fullName: s.fullName,
          title: s.title,
          phone: s.phone,
          email: s.email,
          branch: s.branch,
          status: s.status === 'Active' ? 'Đang làm việc' : 'Tạm nghỉ',
          note: s.note,
        },
      })),
    [filteredStaff],
  );

  return (
    <div className="space-y-4">
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Users2 className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục J – Quản lý nhân sự
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Hồ sơ 9 nhóm chức danh (CM, EC, FET, BM, BAM, FBM, TTL, ATL, BSA) — tự động đồng bộ trực tiếp sang toàn bộ bộ lọc ở các phân hệ khác
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-3.5 py-1.5 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm nhân sự
            </button>
          )}
          <ExportBar
            moduleId="J"
            title="DANH SÁCH NHÂN SỰ OCEAN EDU"
            filenameBase="ocean-nhan-su"
            columns={exportColumns}
            rows={exportRows}
            selectedRowIds={selectedIds}
          />
        </div>
      </div>

      {/* Role filter strip */}
      <div className="oe-surface p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRoleFilter('ALL')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
              roleFilter === 'ALL'
                ? 'oe-accent-btn border-transparent'
                : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
            }`}
          >
            Tất cả ({dataFile.staff.length})
          </button>
          {STAFF_TITLES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setRoleFilter(t)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
                roleFilter === t
                  ? 'oe-accent-btn border-transparent'
                  : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
              }`}
            >
              {t} ({roleCounts[t] || 0})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, mã NS, SĐT, email..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] w-52"
            />
          </div>
          <div className="inline-flex rounded-md border border-[var(--oe-border)] overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 ${
                viewMode === 'table' ? 'oe-accent-btn' : 'bg-[var(--oe-surface)]'
              }`}
              title="Dạng bảng"
            >
              <Table2 className="w-3.5 h-3.5" /> Bảng
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 ${
                viewMode === 'list' ? 'oe-accent-btn' : 'bg-[var(--oe-surface)]'
              }`}
              title="Dạng danh sách theo chức vụ"
            >
              <LayoutList className="w-3.5 h-3.5" /> Danh sách
            </button>
          </div>
        </div>
      </div>

      {can('J', 'viewTable') ? (
        viewMode === 'table' ? (
          <ResponsiveTableFrame title="Bảng hồ sơ nhân sự">
            <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                <th className="p-2.5 w-9 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredStaff.length > 0 && selectedIds.length === filteredStaff.length
                    }
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filteredStaff.map((s) => s.id) : [])
                    }
                  />
                </th>
                <th className="p-2.5">Mã NS</th>
                <th className="p-2.5">Họ và tên</th>
                <th className="p-2.5">Chức danh</th>
                <th className="p-2.5">Liên hệ</th>
                <th className="p-2.5">Chi nhánh</th>
                <th className="p-2.5">Trạng thái</th>
                <th className="p-2.5">Ghi chú</th>
                <th className="p-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oe-border)]">
              {filteredStaff.map((st) => (
                <tr key={st.id} className="hover:bg-[var(--oe-surface-alt)]/50">
                  <td className="p-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(st.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(st.id)
                            ? prev.filter((id) => id !== st.id)
                            : [...prev, st.id],
                        )
                      }
                    />
                  </td>
                  <td className="p-2.5 font-mono font-semibold">{st.staffCode}</td>
                  <td className="p-2.5 font-bold">{st.fullName}</td>
                  <td className="p-2.5">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold rounded border ${titleBadgeColor(st.title)}`}
                    >
                      {st.title}
                    </span>
                  </td>
                  <td className="p-2.5">
                    <p className="font-mono text-[11px]">{st.phone}</p>
                    <p className="text-[11px] text-[var(--oe-muted)]">{st.email}</p>
                  </td>
                  <td className="p-2.5">{st.branch}</td>
                  <td className="p-2.5">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded ${
                        st.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {st.status === 'Active' ? 'Đang làm việc' : 'Tạm nghỉ'}
                    </span>
                  </td>
                  <td className="p-2.5 text-[var(--oe-muted)]">{st.note}</td>
                  <td className="p-2.5 text-right">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => openEditModal(st)}
                        className="px-2.5 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        Sửa
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--oe-muted)]">Chỉ xem</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </ResponsiveTableFrame>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredStaff.map((st) => (
              <div key={st.id} className="oe-surface p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded border mb-1 ${titleBadgeColor(st.title)}`}
                    >
                      {st.title}
                    </span>
                    <h4 className="text-sm font-bold">{st.fullName}</h4>
                    <p className="font-mono text-[11px] text-[var(--oe-muted)]">{st.staffCode}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEditModal(st)}
                      className="px-2 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> Sửa
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-[var(--oe-muted)] space-y-0.5 border-t border-[var(--oe-border)] pt-2">
                  <p>SĐT: <span className="font-mono text-[var(--oe-text)]">{st.phone || '—'}</span></p>
                  <p>Email: {st.email || '—'}</p>
                  <p>Chi nhánh: {st.branch}</p>
                  {st.note && <p className="italic">Ghi chú: {st.note}</p>}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục J.
        </div>
      )}

      {/* Edit/Add Staff Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveStaff} className="oe-surface w-full max-w-lg p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold">
                {isNew ? 'Thêm nhân sự mới' : `Chỉnh sửa hồ sơ: ${editingStaff.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 rounded hover:bg-[var(--oe-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Mã nhân sự</label>
                <input
                  value={editingStaff.staffCode}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, staffCode: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Chức danh (9 vai trò)</label>
                <select
                  value={editingStaff.title}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, title: e.target.value as StaffTitle })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                >
                  {STAFF_TITLES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Họ và tên</label>
                <input
                  required
                  value={editingStaff.fullName}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, fullName: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Số điện thoại</label>
                <input
                  value={editingStaff.phone}
                  onChange={(e) => setEditingStaff({ ...editingStaff, phone: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email</label>
                <input
                  value={editingStaff.email}
                  onChange={(e) => setEditingStaff({ ...editingStaff, email: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Chi nhánh</label>
                <input
                  value={editingStaff.branch}
                  onChange={(e) => setEditingStaff({ ...editingStaff, branch: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Trạng thái</label>
                <select
                  value={editingStaff.status}
                  onChange={(e) =>
                    setEditingStaff({
                      ...editingStaff,
                      status: e.target.value as 'Active' | 'Inactive',
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                >
                  <option value="Active">Đang làm việc (Active)</option>
                  <option value="Inactive">Tạm nghỉ (Inactive)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Ghi chú phụ trách</label>
                <input
                  value={editingStaff.note}
                  onChange={(e) => setEditingStaff({ ...editingStaff, note: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button type="submit" className="px-4 py-1.5 font-semibold oe-accent-btn">
                Lưu &amp; Đồng bộ
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
