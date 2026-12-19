"use client";
import { useState } from "react";
import { LogOut, ShieldCheck, User, X } from "lucide-react";

export type AuthProfile = {
  learnerId: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  mode: "supabase" | "local";
  supabaseConfigured: boolean;
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPill({
  profile,
  onGoogleLogin,
  onSignOut,
  onSwitchLocalProfile,
}: {
  profile: AuthProfile;
  onGoogleLogin: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSwitchLocalProfile: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function handleGoogle() {
    setBusy(true);
    setMsg("");
    try {
      await onGoogleLogin();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not start Google login.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      {profile.mode === "supabase" ? (
        <button
          type="button"
          className="auth-avatar-btn"
          onClick={() => setOpen(!open)}
          title={profile.email || profile.displayName}
        >
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" className="auth-avatar-img" />
          ) : (
            <User size={16} />
          )}
          <span>{profile.displayName}</span>
        </button>
      ) : (
        <button
          type="button"
          className="google-btn"
          onClick={() => {
            if (profile.supabaseConfigured) {
              void handleGoogle();
            } else {
              setOpen(!open);
            }
          }}
          disabled={busy}
        >
          <GoogleIcon />
          <span>
            {profile.supabaseConfigured
              ? "Sign in with Google"
              : profile.displayName}
          </span>
        </button>
      )}

      {open && (
        <div className="auth-popover" role="dialog" aria-label="Account and security">
          <div className="row spread">
            <strong>
              <ShieldCheck size={16} /> Learner Account
            </strong>
            <button
              type="button"
              className="icon-close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>

          {profile.mode === "supabase" ? (
            <>
              <p className="auth-sub">
                Signed in via Google ({profile.email || profile.displayName}).
                Your study streak and events are scoped to your authenticated
                Supabase account.
              </p>
              <button
                type="button"
                className="auth-signout"
                onClick={() => {
                  void onSignOut();
                  setOpen(false);
                }}
              >
                <LogOut size={15} /> Sign out
              </button>
            </>
          ) : (
            <>
              <p className="auth-sub">
                {profile.supabaseConfigured
                  ? "Sign in with Google to sync your streak and activity across devices."
                  : "Local workspace · No cross-device sync. Browser-local storage does not provide multi-user security. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable Google login."}
              </p>
              <button
                type="button"
                className="google-btn full"
                disabled={busy || !profile.supabaseConfigured}
                onClick={() => void handleGoogle()}
              >
                <GoogleIcon />
                <span>
                  {profile.supabaseConfigured
                    ? "Continue with Google"
                    : "Google Sign-In (requires Supabase env)"}
                </span>
              </button>

              <div className="auth-divider">Local demo profile</div>
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = customName.trim();
                  if (!trimmed) return;
                  onSwitchLocalProfile(trimmed);
                  setCustomName("");
                  setOpen(false);
                }}
              >
                <input
                  type="text"
                  placeholder="Switch local profile..."
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  maxLength={40}
                />
                <button type="submit" className="primary">
                  Switch
                </button>
              </form>
              {profile.learnerId !== "local-default" && (
                <button
                  type="button"
                  className="auth-signout"
                  onClick={() => {
                    onSwitchLocalProfile("Local Student");
                    setOpen(false);
                  }}
                >
                  Reset to Local Student
                </button>
              )}
            </>
          )}
          {msg && <p role="alert">{msg}</p>}
        </div>
      )}
    </div>
  );
}
