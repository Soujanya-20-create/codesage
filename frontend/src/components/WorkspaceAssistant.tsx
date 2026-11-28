"use client";

import { useState, type FormEvent } from "react";
import { MessageSquare, Send, Sparkles, X } from "lucide-react";
import { ThinkingOrb } from "thinking-orbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  model?: string;
}

const QUICK_PROMPTS = [
  "Summarize all my workspaces & repos",
  "Which files have the highest maintenance risk?",
  "What workflows can I run from here?",
];

export function WorkspaceAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm RepoNexus AI powered by Gemini. Ask me about any of your workspaces, connected repositories, snapshots, or risk hotspots.",
    },
  ]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    try {
      const res = await api.post<{ reply: string; model?: string }>("/workspaces/chat", {
        message: trimmed,
        history: nextMessages.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.reply, model: res.model },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof ApiError
              ? err.message
              : "Could not reach RepoNexus AI right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label="RepoNexus AI Assistant"
          className="flex h-[480px] w-[350px] sm:w-[390px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--contrast-bg)] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <ThinkingOrb state={sending ? "solving" : "searching"} size={20} />
              <div>
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  RepoNexus AI <Sparkles className="h-3 w-3 text-[#60A5FA]" />
                </p>
                <p className="text-[10px] text-[#A1A1AA]">
                  Full repos &amp; workflows · Gemini
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[#A1A1AA] hover:text-white hover:bg-white/10"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-[#2563EB] text-white"
                      : "border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)]"
                  }`}
                >
                  {m.content}
                </div>
                {m.model && (
                  <span className="mt-0.5 px-1 font-mono text-[9px] text-[var(--text-secondary)]">
                    {m.model}
                  </span>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <ThinkingOrb state="weaving" size={20} />
                <span>Analyzing workspaces &amp; repositories...</span>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] px-3 py-2 space-y-2 bg-[var(--surface)]">
            <div className="flex flex-wrap gap-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--primary)]/50 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about any repo or workflow..."
                className="h-8 text-xs"
              />
              <Button type="submit" size="icon" className="h-8 w-8 shrink-0" disabled={sending} aria-label="Send message">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <Button
          size="lg"
          onClick={() => setOpen(true)}
          className="h-12 rounded-full px-4 shadow-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white gap-2"
          aria-label="Open RepoNexus AI Chat"
        >
          <MessageSquare className="h-4 w-4" />
          <span className="text-xs font-semibold">Ask Gemini AI</span>
        </Button>
      )}
    </div>
  );
}

export default WorkspaceAssistant;
