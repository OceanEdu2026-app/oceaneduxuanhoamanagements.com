import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Megaphone,
  Send,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { getCurrentMonthStr, getTodayStr } from '../seedOceanData';
import type { StaffBulletin, StaffProposal } from '../types';

export function ModuleDAnnouncements() {
  const { dataFile, currentUser, can, updateDataFile, addSystemLog, notify } = useOcean();

  const isAdmin = currentUser?.role === 'Admin';
  const canSubmitProposal = can('D', 'view');

  const [tab, setTab] = useState<'feed' | 'proposals'>('feed');
  const [monthFilter, setMonthFilter] = useState<string>(getCurrentMonthStr());

  // Admin bulletin composer (text + up to 4 images)
  const [bulTitle, setBulTitle] = useState('');
  const [bulContent, setBulContent] = useState('');
  const [bulImages, setBulImages] = useState<string[]>([]);
  const [bulImageUrlInput, setBulImageUrlInput] = useState('');

  // Zoomable image lightbox
  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
    zoom: number;
  } | null>(null);

  // Proposal form (auto staffCode + staffName -> Google Sheet Web App)
  const [propType, setPropType] = useState<StaffProposal['type']>('Add học viên');
  const [propContent, setPropContent] = useState('');
  const [submittingProp, setSubmittingProp] = useState(false);
  const [requestingHandbook, setRequestingHandbook] = useState(false);

  // Webhook URL editor (Admin)
  const [webhookInput, setWebhookInput] = useState(dataFile.handbookWebhookUrl || '');

  const filteredLogs = useMemo(
    () =>
      dataFile.announcements.filter((a) => !monthFilter || a.month === monthFilter),
    [dataFile.announcements, monthFilter],
  );

  const getBulletinImages = (b: StaffBulletin): string[] => {
    if (Array.isArray(b.images) && b.images.length > 0) return b.images.slice(0, 4);
    return b.imageUrl ? [b.imageUrl] : [];
  };

  const handleUploadBulletinFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = Math.max(0, 4 - bulImages.length);
    if (remaining === 0) {
      notify('warning', 'Mỗi bài thông báo chỉ đính kèm tối đa 4 hình ảnh.');
      return;
    }

    files.slice(0, remaining).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setBulImages((prev) => (prev.length < 4 ? [...prev, reader.result as string] : prev));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddImageUrl = () => {
    const u = bulImageUrlInput.trim();
    if (!u) return;
    if (bulImages.length >= 4) {
      notify('warning', 'Đã đủ tối đa 4 ảnh cho bài thông báo.');
      return;
    }
    setBulImages((prev) => [...prev, u]);
    setBulImageUrlInput('');
  };

  const handleCreateBulletin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!bulContent.trim() && !bulTitle.trim()) {
      notify('error', 'Vui lòng nhập tiêu đề hoặc nội dung thông báo.');
      return;
    }

    const item: StaffBulletin = {
      id: `bul_${Date.now()}`,
      title: bulTitle.trim() || bulContent.trim().slice(0, 90),
      content: bulContent.trim(),
      author: currentUser?.displayName || 'Admin',
      createdAt: getTodayStr(),
      imageUrl: bulImages[0],
      images: bulImages.slice(0, 4),
      pinned: true,
    };

    updateDataFile((prev) => ({
      ...prev,
      bulletins: [item, ...prev.bulletins],
    }));

    setBulTitle('');
    setBulContent('');
    setBulImages([]);
    notify('success', 'Đã đăng bài lên Bảng tin nội bộ.');
  };

  const handleDeleteBulletin = (id: string) => {
    if (!isAdmin) return;
    updateDataFile((prev) => ({
      ...prev,
      bulletins: prev.bulletins.filter((b) => b.id !== id),
    }));
    notify('info', 'Đã xóa bài thông báo.');
  };

  /** Post suggestion payload directly to Google Sheet Web App (sheet tab + col C, D, E) */
  const postToGoogleSheetTab = async (
    sheetTab: 'Add học viên' | 'Chuyển lớp' | 'Khác',
    content: string,
  ): Promise<boolean> => {
    const url = (dataFile.handbookWebhookUrl || '').trim();
    const staffCode = currentUser?.username || 'guest';
    const staffName = currentUser?.displayName || 'Nhân sự';

    const payload = {
      sheet: sheetTab,
      tabName: sheetTab,
      colC: staffCode,
      colD: staffName,
      colE: content,
      staffCode,
      staffName,
      content,
      submittedAt: new Date().toISOString(),
    };

    if (!url) {
      return false;
    }

    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitProposal) return;
    if (!propContent.trim()) {
      notify('error', 'Vui lòng nhập nội dung đề xuất.');
      return;
    }

    setSubmittingProp(true);
    const staffCode = currentUser?.username || 'guest';
    const staffName = currentUser?.displayName || 'Nhân sự';

    const newProp: StaffProposal = {
      id: `prop_${Date.now()}`,
      type: propType,
      title: `${propType} — ${staffName} (${staffCode})`,
      content: propContent.trim(),
      submittedBy: `${staffName} (${staffCode})`,
      createdAt: getTodayStr(),
      status: 'Chờ duyệt',
    };

    updateDataFile((prev) => ({
      ...prev,
      proposals: [newProp, ...prev.proposals],
    }));

    const sent = await postToGoogleSheetTab(propType, propContent.trim());
    setSubmittingProp(false);
    setPropContent('');

    if (sent) {
      notify(
        'success',
        `Đã gửi đề xuất thẳng về tab "${propType}" trên Google Sheet (C: ${staffCode} · D: ${staffName}).`,
      );
    } else {
      notify(
        'success',
        `Đã lưu đề xuất vào hệ thống (tab "${propType}"). Cấu hình URL Web App để đẩy tự động lên Google Sheet.`,
      );
    }
  };

  const handleQuickHandbookUpdate = async () => {
    setRequestingHandbook(true);
    const quickText = 'Nhân sự yêu cầu cập nhật sổ tay';
    const staffCode = currentUser?.username || 'guest';
    const staffName = currentUser?.displayName || 'Nhân sự';

    const prop: StaffProposal = {
      id: `prop_hb_${Date.now()}`,
      type: 'Khác',
      title: 'Yêu cầu cập nhật sổ tay',
      content: quickText,
      submittedBy: `${staffName} (${staffCode})`,
      createdAt: getTodayStr(),
      status: 'Chờ duyệt',
    };

    updateDataFile((prev) => ({
      ...prev,
      proposals: [prop, ...prev.proposals],
    }));

    const sent = await postToGoogleSheetTab('Khác', quickText);
    addSystemLog(
      'Hệ thống',
      'Yêu cầu cập nhật sổ tay (Tab Khác)',
      `${staffName} (${staffCode}): "${quickText}"`,
    );
    setRequestingHandbook(false);

    if (sent) {
      notify('success', 'Đã gửi yêu cầu "Nhân sự yêu cầu cập nhật sổ tay" vào tab Khác trên Google Sheet!');
    } else {
      notify('info', 'Đã ghi nhận yêu cầu "Nhân sự yêu cầu cập nhật sổ tay" vào mục Khác.');
    }
  };

  const handleProposalStatus = (id: string, status: StaffProposal['status']) => {
    if (!isAdmin) return;
    updateDataFile((prev) => ({
      ...prev,
      proposals: prev.proposals.map((p) => (p.id === id ? { ...p, status } : p)),
    }));
    notify('success', `Đã cập nhật trạng thái đề xuất: ${status}`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Tabs */}
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục D – Thông báo và Đề xuất
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Bảng tin nội bộ (tối đa 4 ảnh có phóng to/thu nhỏ) · Gửi đề xuất trực tiếp về Google Sheet theo Mã NS &amp; Họ tên
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--oe-border)] overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`px-3.5 py-1.5 font-semibold inline-flex items-center gap-1.5 ${
              tab === 'feed' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Bảng tin &amp; Nhật ký ({dataFile.bulletins.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('proposals')}
            className={`px-3.5 py-1.5 font-semibold inline-flex items-center gap-1.5 ${
              tab === 'proposals' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            Đề xuất ({dataFile.proposals.length})
          </button>
        </div>
      </div>

      {tab === 'feed' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Internal Bulletin Board (Admin posts, up to 4 images, lightbox zoom) */}
          <div className="lg:col-span-7 space-y-4">
            {isAdmin && (
              <form onSubmit={handleCreateBulletin} className="oe-surface p-4 space-y-3 text-xs">
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-[var(--oe-accent)]" />
                  Đăng bảng tin nội bộ (Admin — tối đa 4 ảnh)
                </h3>
                <input
                  value={bulTitle}
                  onChange={(e) => setBulTitle(e.target.value)}
                  placeholder="Tiêu đề thông báo..."
                  className="w-full px-3 py-2 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
                <textarea
                  rows={3}
                  value={bulContent}
                  onChange={(e) => setBulContent(e.target.value)}
                  placeholder="Nội dung chi tiết gửi toàn thể nhân sự..."
                  className="w-full p-3 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />

                {/* Attach up to 4 images (file upload + URL) */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] cursor-pointer inline-flex items-center gap-1.5 font-semibold">
                    <ImagePlus className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                    Tải ảnh ({bulImages.length}/4)
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={bulImages.length >= 4}
                      onChange={handleUploadBulletinFiles}
                      className="hidden"
                    />
                  </label>

                  <div className="flex flex-1 min-w-[200px] gap-1">
                    <input
                      value={bulImageUrlInput}
                      onChange={(e) => setBulImageUrlInput(e.target.value)}
                      placeholder="Hoặc dán URL hình ảnh..."
                      className="flex-1 px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] font-semibold hover:bg-[var(--oe-surface-alt)]"
                    >
                      Thêm URL
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-1.5 font-bold oe-accent-btn"
                  >
                    Đăng bài
                  </button>
                </div>

                {bulImages.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {bulImages.map((img, i) => (
                      <div key={i} className="relative rounded-md overflow-hidden border border-[var(--oe-border)] h-20">
                        <img src={img} alt={`Đính kèm ${i + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setBulImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-red-600 text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            )}

            {/* Bulletin Posts */}
            <div className="space-y-3">
              {dataFile.bulletins.map((b) => {
                const imgs = getBulletinImages(b);
                return (
                  <article key={b.id} className="oe-surface p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold">{b.title}</h4>
                        <p className="text-[11px] text-[var(--oe-muted)]">
                          Đăng bởi <strong>{b.author}</strong> · {b.createdAt}
                        </p>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBulletin(b.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Xóa bài"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="whitespace-pre-line leading-relaxed">{b.content}</p>

                    {imgs.length > 0 && (
                      <div
                        className={`grid gap-2 pt-1 ${
                          imgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        {imgs.map((src, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setLightbox({ images: imgs, index: idx, zoom: 1 })}
                            className="group relative rounded-lg overflow-hidden border border-[var(--oe-border)] bg-slate-100 text-left"
                          >
                            <img
                              src={src}
                              alt={`Ảnh ${idx + 1}`}
                              className="w-full max-h-60 object-cover group-hover:scale-[1.02] transition-transform"
                            />
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] inline-flex items-center gap-1 opacity-90">
                              <ZoomIn className="w-3 h-3" /> Phóng to
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          {/* Right: System Change Log */}
          <div className="lg:col-span-5 oe-surface p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--oe-border)] pb-2">
              <h3 className="font-bold text-sm">Nhật ký hệ thống tự động</h3>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
              />
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredLogs.length === 0 ? (
                <p className="text-[var(--oe-muted)] text-center py-6">
                  Chưa có nhật ký thay đổi nào trong tháng {monthFilter}.
                </p>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/60 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold text-[10px]">
                        {log.category}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--oe-muted)]">
                        {log.date} · {log.actor}
                      </span>
                    </div>
                    <p className="font-bold">{log.title}</p>
                    <p className="text-[11px] text-[var(--oe-muted)]">{log.detail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* TAB 2: PROPOSALS (DIRECT GOOGLE SHEET INTEGRATION) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
          <form onSubmit={(e) => void handleSubmitProposal(e)} className="lg:col-span-5 oe-surface p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Send className="w-4 h-4 text-[var(--oe-accent)]" />
              Gửi Đề xuất về Google Sheet
            </h3>

            {/* Auto-detected logged-in staff info */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
              <div>
                <p className="text-[10px] text-[var(--oe-muted)] uppercase">Cột C · Mã nhân sự</p>
                <p className="font-mono font-bold text-[var(--oe-accent)]">
                  {currentUser?.username || 'guest'}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[var(--oe-muted)] uppercase">Cột D · Họ tên</p>
                <p className="font-bold">{currentUser?.displayName || 'Nhân sự'}</p>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Chọn loại đề xuất (Tab Google Sheet)</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Add học viên', 'Chuyển lớp', 'Khác'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setPropType(tp)}
                    className={`py-2 px-2 rounded-md border font-semibold text-center ${
                      propType === tp
                        ? 'oe-accent-btn border-transparent'
                        : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Cột E · Nội dung đề xuất</label>
              <textarea
                rows={4}
                value={propContent}
                onChange={(e) => setPropContent(e.target.value)}
                placeholder="Nhập chi tiết tên học viên, lớp nguồn/đích, ngày áp dụng..."
                className="w-full p-2.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingProp}
              className="w-full py-2 font-bold oe-accent-btn inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {submittingProp ? 'Đang gửi về Google Sheet...' : `Gửi đề xuất (Tab: ${propType})`}
            </button>

            {isAdmin && (
              <div className="pt-3 border-t border-[var(--oe-border)] space-y-1.5">
                <label className="block font-semibold text-[11px] text-[var(--oe-muted)]">
                  URL Google Sheet Web App (Admin cấu hình)
                </label>
                <div className="flex gap-1.5">
                  <input
                    value={webhookInput}
                    onChange={(e) => setWebhookInput(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      updateDataFile((prev) => ({
                        ...prev,
                        handbookWebhookUrl: webhookInput.trim(),
                      }));
                      notify('success', 'Đã lưu URL Google Sheet Web App.');
                    }}
                    className="px-3 py-1.5 rounded border border-[var(--oe-border)] font-semibold hover:bg-[var(--oe-surface-alt)]"
                  >
                    Lưu URL
                  </button>
                </div>
              </div>
            )}
          </form>

          {/* Proposal History */}
          <div className="lg:col-span-7 oe-surface p-4 space-y-2.5">
            <h3 className="text-sm font-bold">Lịch sử đề xuất đã gửi</h3>
            {dataFile.proposals.length === 0 ? (
              <p className="text-[var(--oe-muted)] py-8 text-center">Chưa có đề xuất nào.</p>
            ) : (
              dataFile.proposals.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold text-[10px]">
                        {p.type}
                      </span>
                      <span className="font-bold">{p.submittedBy}</span>
                      <span className="text-[10px] font-mono text-[var(--oe-muted)]">
                        {p.createdAt}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.status === 'Đã duyệt'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'Từ chối'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="whitespace-pre-line">{p.content}</p>
                  {isAdmin && p.status === 'Chờ duyệt' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleProposalStatus(p.id, 'Đã duyệt')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" /> Duyệt
                      </button>
                      <button
                        type="button"
                        onClick={() => handleProposalStatus(p.id, 'Từ chối')}
                        className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Từ chối
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Prominent Red Bottom Button: Cập nhật sổ tay -> sends quick request to tab Khác */}
      <div className="oe-surface p-4 border-2 border-red-200 bg-red-50/40 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          <p className="font-bold text-red-700 flex items-center gap-1.5">
            <BookOpenCheck className="w-4 h-4" />
            Yêu cầu nhanh cập nhật Sổ tay vận hành
          </p>
          <p className="text-[11px] text-[var(--oe-muted)] mt-0.5">
            Bấm nút bên phải để gửi nhanh dòng <em>&ldquo;Nhân sự yêu cầu cập nhật sổ tay&rdquo;</em> trực tiếp vào tab <strong>Khác</strong> trên Google Sheet.
          </p>
        </div>

        <button
          type="button"
          disabled={requestingHandbook}
          onClick={() => void handleQuickHandbookUpdate()}
          className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs shadow-sm inline-flex items-center gap-2 disabled:opacity-60"
        >
          <ExternalLink className="w-4 h-4" />
          {requestingHandbook ? 'Đang gửi yêu cầu...' : 'Cập nhật sổ tay'}
        </button>
      </div>

      {/* Interactive Zoom-In / Zoom-Out Image Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="flex items-center gap-2 mb-3 bg-slate-900/90 text-white px-3 py-1.5 rounded-lg border border-slate-700 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev ? { ...prev, zoom: Math.max(0.5, Number((prev.zoom - 0.25).toFixed(2))) } : null,
                )
              }
              className="p-1 hover:bg-slate-700 rounded"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="font-mono font-bold w-12 text-center">
              {Math.round(lightbox.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev ? { ...prev, zoom: Math.min(3, Number((prev.zoom + 0.25).toFixed(2))) } : null,
                )
              }
              className="p-1 hover:bg-slate-700 rounded"
              title="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {lightbox.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? {
                            ...prev,
                            index: (prev.index - 1 + prev.images.length) % prev.images.length,
                            zoom: 1,
                          }
                        : null,
                    )
                  }
                  className="p-1 hover:bg-slate-700 rounded ml-2"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-[11px]">
                  {lightbox.index + 1}/{lightbox.images.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev ? { ...prev, index: (prev.index + 1) % prev.images.length, zoom: 1 } : null,
                    )
                  }
                  className="p-1 hover:bg-slate-700 rounded"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="ml-2 p-1 hover:bg-red-600 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="max-w-[92vw] max-h-[80vh] overflow-auto rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightbox.images[lightbox.index]}
              alt="Xem ảnh phóng to"
              style={{
                transform: `scale(${lightbox.zoom})`,
                transformOrigin: 'center center',
              }}
              className="max-h-[76vh] rounded-lg transition-transform duration-150"
            />
          </div>
        </div>
      )}
    </div>
  );
}
