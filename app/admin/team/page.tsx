"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import { useAdminAuth } from "@/lib/admin/hooks";
import {
  adminAddStaffMemberByEmail,
  adminFetchStaffMembers,
  adminRemoveStaffMember,
  adminUpdateStaffRole,
  type StaffMember,
} from "@/lib/firebase/admin-service";
import { formatDate } from "@/lib/admin/utils";

type RoleOption = StaffMember["role"];

export default function TeamPage() {
  return (
    <ToasterProvider>
      <TeamPageInner />
    </ToasterProvider>
  );
}

function TeamPageInner() {
  const { toast } = useToast();
  const { user } = useAdminAuth();

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleOption>("MANAGER");
  const [adding, setAdding] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminFetchStaffMembers();
    setLoading(false);
    if (res.success) setStaff(res.data);
    else setError(res.message);
  }, []);

  useEffect(() => {
    let active = true;
    adminFetchStaffMembers().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setStaff(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, []);

  if (user?.role !== "SUPER_ADMIN") {
    return (
      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8 text-center">
        <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-[var(--admin-ember)]" />
        <h1 className="text-base font-bold text-[var(--admin-text)]">
          Super Admin Access Required
        </h1>
        <p className="mt-1 text-xs text-[var(--admin-text-muted)]">
          Only Super Admins can manage staff roles and admin access permissions.
        </p>
      </div>
    );
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setAdding(true);
    const res = await adminAddStaffMemberByEmail(inviteEmail, inviteRole);
    setAdding(false);
    if (!res.success) {
      toast(res.message, "error");
      return;
    }
    toast(`${res.data.email} granted ${res.data.role.replace("_", " ")} access.`, "success");
    setInviteEmail("");
    setInviteRole("MANAGER");
    void load();
  }

  async function handleRoleChange(member: StaffMember, nextRole: RoleOption) {
    if (member.role === nextRole) return;
    setBusyUid(member.uid);
    const res = await adminUpdateStaffRole(member.uid, member.email, nextRole);
    setBusyUid(null);
    if (!res.success) {
      toast(res.message, "error");
      return;
    }
    setStaff((prev) =>
      prev.map((m) => (m.uid === member.uid ? { ...m, role: nextRole } : m))
    );
    toast(`Updated role for ${member.email}.`, "success");
  }

  async function handleRemove(member: StaffMember) {
    if (member.uid === user?.id) {
      toast("You cannot remove your own admin access.", "error");
      return;
    }
    setBusyUid(member.uid);
    const res = await adminRemoveStaffMember(member.uid, member.email);
    setBusyUid(null);
    if (!res.success) {
      toast(res.message, "error");
      return;
    }
    setStaff((prev) => prev.filter((m) => m.uid !== member.uid));
    toast(`Revoked admin access for ${member.email}.`, "success");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Staff & Roles"
        description="Manage admin panel access, assign Manager / Admin / Super Admin roles, and revoke access."
      />

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5"
      >
        <div className="mb-3 flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-[var(--admin-ember)]" />
          <h2 className="text-sm font-semibold text-[var(--admin-text)]">
            Add or Promote Staff Member
          </h2>
        </div>
        <p className="mb-4 text-xs text-[var(--admin-text-muted)]">
          The staff member must first create an account and verify their email on the storefront.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="staff@example.com"
            className="h-10 flex-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3.5 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as RoleOption)}
            aria-label="Staff role"
            className="h-10 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
          >
            <option value="MANAGER">Manager (POS, Orders, Reservations, Reviews)</option>
            <option value="ADMIN">Admin (+ Menu, Customers, Analytics)</option>
            <option value="SUPER_ADMIN">Super Admin (Full Access + Settings &amp; Team)</option>
          </select>
          <button
            type="submit"
            disabled={adding}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--admin-ember)] px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {adding ? "Granting…" : "Grant Access"}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : staff.length === 0 ? (
          <div className="py-8 text-center">
            <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-[var(--admin-text-faint)]" />
            <p className="text-sm font-medium text-[var(--admin-text)]">No staff records yet</p>
            <p className="mt-1 text-xs text-[var(--admin-text-muted)]">
              Owner accounts always keep Super Admin access. Add managers or admins above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--admin-border)] text-xs text-[var(--admin-text-muted)]">
                  <th className="pb-3 pr-4 font-medium">Staff Member</th>
                  <th className="pb-3 pr-4 font-medium">Role</th>
                  <th className="pb-3 pr-4 font-medium">Added</th>
                  <th className="pb-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {staff.map((member) => {
                  const isSelf = member.uid === user?.id;
                  const locked = member.isProtectedOwner || isSelf;
                  return (
                    <tr key={member.uid} className="hover:bg-[var(--admin-surface-2)]/60">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[var(--admin-text)]">{member.name}</p>
                        <p className="text-xs text-[var(--admin-text-muted)]">
                          {member.email}
                          {member.isProtectedOwner && (
                            <span className="ml-2 rounded-md bg-[var(--admin-ember-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--admin-ember)]">
                              Owner
                            </span>
                          )}
                          {isSelf && !member.isProtectedOwner && (
                            <span className="ml-2 rounded-md bg-[var(--admin-surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--admin-text-muted)]">
                              You
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={member.role}
                          disabled={locked || busyUid === member.uid}
                          onChange={(e) =>
                            void handleRoleChange(member, e.target.value as RoleOption)
                          }
                          aria-label={`Role for ${member.email}`}
                          className="h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 text-xs font-semibold text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none disabled:opacity-60"
                        >
                          <option value="MANAGER">Manager</option>
                          <option value="ADMIN">Admin</option>
                          <option value="SUPER_ADMIN">Super Admin</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--admin-text-muted)]">
                        {formatDate(member.createdAt)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          disabled={locked || busyUid === member.uid}
                          onClick={() => void handleRemove(member)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--admin-crust)] transition hover:bg-[var(--admin-crust-soft)] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
