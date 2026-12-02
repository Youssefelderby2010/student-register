import React, { useState } from 'react';
import { Lock } from 'lucide-react';

interface PasscodeLoginModalProps {
  onLogin: (passcode: string) => Promise<void>;
}

export const PasscodeLoginModal: React.FC<PasscodeLoginModalProps> = ({ onLogin }) => {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError('يرجى إدخال رمز الدخول.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await onLogin(passcode.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'رمز الدخول غير صحيح.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">تسجيل الدخول إلى السجل</h1>
            <p className="text-xs text-slate-500">
              هذا السجل محمي برمز دخول مضبوط على خادم Cloudflare.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="access-passcode" className="block text-sm font-semibold text-slate-800">
              رمز الدخول
            </label>
            <input
              id="access-passcode"
              type="password"
              autoFocus
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="أدخل رمز الدخول..."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 min-h-[44px]"
          >
            {loading ? 'جاري التحقق...' : 'دخول إلى السجل'}
          </button>
        </form>
      </div>
    </div>
  );
};
