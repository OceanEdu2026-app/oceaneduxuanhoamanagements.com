import { useEffect, useState } from 'react';
import { Cloud, CloudOff, Eye, EyeOff, Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import { useOcean } from '../OceanContext';

export function LoginView() {
  const {
    loginWithCredentials,
    loginAsGuest,
    getRememberedCredentials,
    cloudUser,
    cloudAuthorized,
    cloudStatus,
    cloudError,
    connectGoogleCloud,
  } = useOcean();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const saved = getRememberedCredentials();
    if (saved.remember) {
      setUsername(saved.username);
      setPassword(saved.password);
      setRemember(true);
    }
  }, [getRememberedCredentials]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const ok = loginWithCredentials(username, password, remember);
    if (!ok) {
      setError('Sai tên đăng nhập hoặc mật khẩu, hoặc tài khoản đã bị khóa.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-8">
      <div className="w-full max-w-4xl oe-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Brand & Role Info Panel */}
        <div className="lg:col-span-6 p-8 border-b lg:border-b-0 lg:border-r border-[var(--oe-border)] flex flex-col justify-between bg-[var(--oe-surface-alt)]">
          <div>
            <p className="text-xs font-semibold text-[var(--oe-accent)]">
              Phiên bản 1.4 · Lưu trữ &amp; Đồng bộ Đám mây (Cloud)
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-2 tracking-tight">
              Ocean EDU — Student management list (Unofficial)
            </h1>
            <p className="text-sm text-[var(--oe-muted)] mt-3 leading-relaxed">
              Hệ thống quản lý vận hành 12 phân mục (A–L): lớp học, lịch dạy, chuyên cần, giáo trình
              &amp; doanh số sách, kỳ thi, công giáo viên, nhân sự, chăm sóc và nhận xét học viên.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 pt-6 border-t border-[var(--oe-border)]">
            <p className="text-xs font-semibold text-[var(--oe-muted)]">
              4 Cấp bậc tài khoản &amp; Phân quyền
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)]">
                <span className="inline-block px-2 py-0.5 text-[11px] font-bold rounded bg-red-600 text-white">
                  Admin
                </span>
                <p className="text-[var(--oe-muted)] mt-1">
                  Toàn quyền quản trị, ma trận 12 mục &amp; Save data gốc.
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)]">
                <span className="inline-block px-2 py-0.5 text-[11px] font-bold rounded bg-amber-400 text-slate-950">
                  Commenter
                </span>
                <p className="text-[var(--oe-muted)] mt-1">
                  Xem dữ liệu, chấm chuyên cần, gửi đề xuất &amp; nhận xét.
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)]">
                <span className="inline-block px-2 py-0.5 text-[11px] font-bold rounded bg-sky-600 text-white">
                  Guest
                </span>
                <p className="text-[var(--oe-muted)] mt-1">
                  Đăng nhập không mật khẩu, mặc định chỉ xem.
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)]">
                <span className="inline-block px-2 py-0.5 text-[11px] font-bold rounded bg-teal-700 text-white">
                  BSA
                </span>
                <p className="text-[var(--oe-muted)] mt-1">
                  Mở 5 phân mục A, F, J, K, L ở chế độ xem.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Login Form */}
        <div className="lg:col-span-6 p-8 flex flex-col justify-center">
          {/* Cloud Sync Quick Connect */}
          <div
            className={`mb-5 p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              cloudUser && cloudAuthorized
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : cloudError
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-[var(--oe-surface-alt)] border-[var(--oe-border)]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {cloudUser && cloudAuthorized ? (
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {cloudUser && cloudAuthorized
                    ? cloudStatus === 'loading'
                      ? 'Đang tải dữ liệu từ Cloud...'
                      : `Đã kết nối Cloud: ${cloudUser.email}`
                    : cloudError
                      ? cloudError
                      : 'Chưa kết nối dữ liệu Đám mây (Google Cloud)'}
                </p>
              </div>
            </div>
            {(!cloudUser || !cloudAuthorized) && (
              <button
                type="button"
                onClick={() => void connectGoogleCloud()}
                className="px-2.5 py-1 text-[11px] font-bold rounded bg-sky-600 text-white hover:bg-sky-700 shrink-0"
              >
                Kết nối Cloud
              </button>
            )}
          </div>

          <div className="mb-5">
            <h2 className="text-lg font-bold">Đăng nhập hệ thống</h2>
            <p className="text-xs text-[var(--oe-muted)] mt-1">
              Nhập tài khoản nhân sự hoặc vào nhanh bằng chế độ Guest.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Tên đăng nhập (Username)</label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--oe-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập username nhân sự (VD: 25040392)"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] focus:outline-none focus:border-[var(--oe-accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Mật khẩu</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--oe-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] focus:outline-none focus:border-[var(--oe-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)] hover:text-[var(--oe-text)]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Ghi nhớ username &amp; mật khẩu trên thiết bị</span>
              </label>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold oe-accent-btn inline-flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Đăng nhập tài khoản
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--oe-border)]" />
            <span className="text-[11px] text-[var(--oe-muted)]">hoặc</span>
            <div className="h-px flex-1 bg-[var(--oe-border)]" />
          </div>

          <button
            type="button"
            onClick={loginAsGuest}
            className="w-full py-2 px-4 text-xs font-semibold rounded-lg border border-sky-600 text-sky-700 bg-sky-50 hover:bg-sky-100 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Vào nhanh chế độ Guest (Không cần mật khẩu)
          </button>

          <div className="mt-5 pt-4 border-t border-[var(--oe-border)] text-[11px] text-[var(--oe-muted)]">
            Tài khoản nhân sự mới do <strong>Admin</strong> cấp trực tiếp trong mục{' '}
            <strong>Phân quyền &amp; Quản lý tài khoản</strong>.
          </div>
        </div>
      </div>
    </div>
  );
}
