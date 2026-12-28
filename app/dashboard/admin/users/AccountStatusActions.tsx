"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AccountStatusActionsProps = {
  userId: string;
  accountStatus: "ACTIVE" | "SUSPENDED";
};

export default function AccountStatusActions({
  userId,
  accountStatus,
}: AccountStatusActionsProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const action = accountStatus === "ACTIVE" ? "SUSPEND" : "REACTIVATE";
  const actionLabel = action === "SUSPEND" ? "Suspend" : "Reactivate";

  async function updateAccount() {
    const confirmation =
      action === "SUSPEND"
        ? "Suspend this account? They will lose access, and their active listings will be hidden."
        : "Reactivate this account and restore listings hidden by its last suspension?";
    if (!window.confirm(confirmation)) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not update this account.");
        return;
      }

      setReason("");
      router.refresh();
    } catch (requestError) {
      console.error("Admin account status request failed:", requestError);
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full sm:max-w-xs">
      <label
        htmlFor={`account-reason-${userId}`}
        className="sr-only"
      >
        {action === "SUSPEND"
          ? "Reason for suspending this account"
          : "Reason for reactivating this account"}
      </label>
      <textarea
        id={`account-reason-${userId}`}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={500}
        rows={2}
        placeholder={`Reason to ${action.toLowerCase()}…`}
        className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
      />
      <button
        type="button"
        onClick={updateAccount}
        disabled={busy || reason.trim().length < 8}
        className={`mt-2 rounded-lg px-3 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
          action === "SUSPEND"
            ? "bg-rose-700 hover:bg-rose-800"
            : "bg-emerald-700 hover:bg-emerald-800"
        }`}
      >
        {busy ? "Saving…" : `${actionLabel} account`}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
