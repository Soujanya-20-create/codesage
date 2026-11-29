"use client";

import { useState, type FormEvent } from "react";
import { ArrowUp, MessageSquare, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  mode?: "ai" | "workspace-guide";
}

const QUICK_PROMPTS = [
  "Summarize my workspaces and repositories",
  "Which files have the highest maintenance risk?",
  "How do I analyze a repository?",
  "What can I do in RepoNexus?",
];

export function WorkspaceAssistant({ embedded = false }: { embedded?: boolean }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    try {
      const res = await api.post<{ reply: string; mode?: "ai" | "workspace-guide" }>("/workspaces/chat", {
        message: trimmed,
        history: nextMessages.slice(-6),
      });
      setMessages((prev) => [...prev, { role: "assistant", content: res.reply, mode: res.mode }]);
    } catch (err) {
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: err instanceof ApiError ? err.message : "Nexus AI could not connect. Please try again.",
      }]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const conversation = (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto flex h-full max-w-lg flex-col justify-center py-8">
            <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-white shadow-lg shadow-blue-500/20"><Sparkles className="h-5 w-5" /></span>
            <h2 className="text-xl font-semibold tracking-tight">What would you like to explore?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Ask about your workspaces, repositories, analysis activity, and risk findings. Nexus AI can guide you around the app.</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {QUICK_PROMPTS.map((prompt) => <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-xs leading-5 transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-elevated)]">{prompt}</button>)}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 whitespace-pre-wrap ${message.role === "user" ? "rounded-br-md bg-[var(--primary)] text-white" : "rounded-bl-md border border-[var(--border)] bg-[var(--surface-elevated)]"}`}>
              {message.content}
              {message.mode === "workspace-guide" && <p className="mt-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-secondary)]">Workspace guide · Live model response unavailable for this request.</p>}
            </div>
          </div>
        ))}
        {sending && <p className="text-xs text-[var(--text-secondary)]">Nexus AI is checking your workspace…</p>}
      </div>
      <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 sm:px-6">
        <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2 focus-within:border-[var(--primary)]">
          <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(input); } }} placeholder="Ask Nexus AI about your workspace…" aria-label="Message Nexus AI" rows={2} maxLength={2000} className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-[var(--text-secondary)]" />
          <Button type="submit" size="icon" disabled={sending || !input.trim()} aria-label="Send message" className="h-9 w-9 shrink-0 rounded-lg"><ArrowUp className="h-4 w-4" /></Button>
        </form>
        <p className="mt-2 text-[11px] text-[var(--text-secondary)]">Nexus AI uses your RepoNexus data to answer questions. Check analysis findings before acting on them.</p>
      </div>
    </div>
  );

  if (embedded) return <section aria-label="Nexus AI conversation" className="flex h-[min(70vh,700px)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">{conversation}</section>;

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <section role="dialog" aria-label="Nexus AI quick chat" className="flex h-[min(70vh,540px)] w-[min(calc(100vw-2.5rem),390px)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--contrast-bg)] px-4 py-3 text-white">
            <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-blue-300" /><span className="text-sm font-semibold">Nexus AI</span></div>
            <div className="flex items-center gap-1"><Link href="/app/nexus-ai" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-xs text-blue-200 hover:bg-white/10">Open full view</Link><button type="button" aria-label="Close chat" onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
          </div>
          {conversation}
        </section>
      ) : <Button size="lg" onClick={() => setOpen(true)} className="h-12 rounded-full px-4 shadow-xl" aria-label="Open Nexus AI quick chat"><MessageSquare className="h-4 w-4" /><span className="text-xs font-semibold">Ask Nexus AI</span></Button>}
    </div>
  );
}

export default WorkspaceAssistant;
