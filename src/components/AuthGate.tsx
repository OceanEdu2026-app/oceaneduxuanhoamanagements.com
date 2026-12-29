import { BookOpenCheck, LogOut, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { accessState, firebaseUser, authError, signInWithGoogle, signOutUser } = useWorkspace();

  if (accessState === 'loading' || accessState === 'resolving_role') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-10 h-10 mx-auto rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-900">
            {accessState === 'loading'
              ? 'Connecting to ClassLedger...'
              : 'Verifying staff workspace permissions...'}
          </p>
          <p className="text-xs text-slate-500 mt-1">Checking authentication and assigned role</p>
        </div>
      </div>
    );
  }

  if (accessState === 'signed_out') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="border-b border-slate-200 bg-white px-8 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ClassLedger
          </span>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Multi-Staff Academic Workspace
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="lg:col-span-7 p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-indigo-600 mb-2">
                  Desktop School Administration Suite
                </p>
                <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight leading-snug">
                  Grades, attendance, and guardian outreach in one clear ledger.
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed mt-4">
                  Built for teachers, school counselors, and office administrators to maintain
                  accurate percentage and A–F gradebooks, record daily roll call, track automated
                  student risk alerts, and generate print-ready report cards.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Admin</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Full roster control, staff invites, alert thresholds, CSV import.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Teacher</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Inline gradebook editing, daily attendance, report cards, contact logs.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Staff</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Guardian directory, communication logs, daily attendance, read-only grades.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-8 lg:p-10 bg-slate-50/60 flex flex-col justify-center">
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-slate-900">Sign in to Workspace</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Use your verified Google account to access your school&apos;s cloud records.
                </p>
              </div>

              {authError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 rounded-lg transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Continue with Google
              </button>

              <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                Workspace administrators sign in automatically. Colleagues invited by email receive
                their assigned role upon first sign-in.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (accessState === 'uninvited' || accessState === 'disabled') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 text-amber-700 mb-3">
            {accessState === 'disabled' ? (
              <ShieldAlert className="w-5 h-5 shrink-0 text-red-700" />
            ) : (
              <Users className="w-5 h-5 shrink-0 text-amber-700" />
            )}
            <h1 className="text-lg font-semibold text-slate-900">
              {accessState === 'disabled'
                ? 'Workspace Access Disabled'
                : 'Staff Invitation Required'}
            </h1>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            {accessState === 'disabled'
              ? 'Your staff account is currently deactivated in ClassLedger. Contact your school administrator to restore access.'
              : 'Your Google account is signed in, but it has not been added to the school workspace yet. Ask an administrator to invite your email under Staff & Settings.'}
          </p>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 mb-6">
            <span className="text-slate-500">Signed in as </span>
            <span className="font-mono font-medium text-slate-900">{firebaseUser?.email}</span>
          </div>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign Out and Switch Account
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
