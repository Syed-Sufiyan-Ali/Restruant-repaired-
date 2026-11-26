"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Mail, MailOpen, Phone } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { Pagination } from "@/components/admin/common/Pagination";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { EmptyState } from "@/components/admin/common/EmptyState";
import { Drawer } from "@/components/admin/common/Drawer";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import {
  fetchContactMessages,
  markContactRead,
  type ContactMessageItem,
} from "@/lib/admin/messages-api";
import { formatDateTime } from "@/lib/admin/utils";

export default function MessagesPage() {
  return (
    <ToasterProvider>
      <MessagesPageInner />
    </ToasterProvider>
  );
}

function MessagesPageInner() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactMessageItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchContactMessages(page);
    setLoading(false);
    if (res.success) {
      setMessages(res.data.messages ?? []);
      setTotalPages(res.data.totalPages || 1);
    } else {
      setError(res.message);
    }
  }, [page]);

  useEffect(() => {
    let active = true;
    fetchContactMessages(page).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) {
        setMessages(res.data.messages ?? []);
        setTotalPages(res.data.totalPages || 1);
      } else {
        setError(res.message);
      }
    });
    return () => {
      active = false;
    };
  }, [page]);

  async function handleOpen(msg: ContactMessageItem) {
    setSelected(msg);
    if (!msg.isRead) {
      const res = await markContactRead(msg.id);
      if (res.success) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m))
        );
        setSelected({ ...msg, isRead: true });
      } else {
        toast(res.message, "error");
      }
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Contact Messages"
        description="Inbox for inquiries submitted from the website contact form."
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : messages.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No messages yet"
            description="Messages sent by customers from the Contact Us form will appear here."
          />
        ) : (
          <>
            <div className="divide-y divide-[var(--admin-border)]">
              {messages.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleOpen(m)}
                  className="flex w-full items-start justify-between gap-4 py-3.5 text-left transition-colors hover:bg-[var(--admin-surface-hover)] px-2 rounded-lg"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--admin-surface-2)]">
                      {m.isRead ? (
                        <MailOpen className="h-4 w-4 text-[var(--admin-text-faint)]" />
                      ) : (
                        <Mail className="h-4 w-4 text-[var(--admin-ember)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-[var(--admin-text)]">
                          {m.subject}
                        </span>
                        {!m.isRead && (
                          <span className="rounded-full bg-[var(--admin-ember-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--admin-ember)]">
                            New
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--admin-text-muted)]">
                        {m.name} · {m.email}
                      </p>
                      <p className="mt-1 truncate text-xs text-[var(--admin-text-faint)]">
                        {m.message}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-[var(--admin-text-faint)]">
                    {formatDateTime(m.createdAt)}
                  </span>
                </button>
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </div>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject ?? "Message"}
        description={selected ? `From ${selected.name} · ${formatDateTime(selected.createdAt)}` : undefined}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-text-muted)]">Sender</span>
                <span className="font-medium text-[var(--admin-text)]">{selected.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-text-muted)]">Email</span>
                <a
                  href={`mailto:${selected.email}`}
                  className="text-[var(--admin-ember)] hover:underline"
                >
                  {selected.email}
                </a>
              </div>
              {selected.phone && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--admin-text-muted)]">Phone</span>
                  <a
                    href={`tel:${selected.phone}`}
                    className="inline-flex items-center gap-1 text-[var(--admin-ember)] hover:underline"
                  >
                    <Phone className="h-3 w-3" /> {selected.phone}
                  </a>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-text-muted)]">Status</span>
                <span className="inline-flex items-center gap-1 text-[var(--admin-basil)]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Read
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--admin-text)]">
                {selected.message}
              </p>
            </div>
          </div>
        )}
      </Drawer>
    </motion.div>
  );
}
