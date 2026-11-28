"use client";

import { useState, type FormEvent } from "react";
import { Building2, CheckCircle2, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [teamSize, setTeamSize] = useState("25-100");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      <FloatingNavbar />

      <main className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="grid gap-12 lg:grid-cols-12 items-start">
          {/* Left Column: Enterprise Value Props */}
          <div className="lg:col-span-5 space-y-6">
            <Badge variant="outline" className="border-[#2563EB]/40 bg-[#2563EB]/15 text-[#93C5FD] gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Enterprise &amp; Academic Sales
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight leading-tight">
              Deploy RepoNexus across your engineering organization
            </h1>
            <p className="text-sm leading-relaxed text-[#A1A1AA]">
              Get dedicated VPC or on-prem ingestion runners, SAML/SSO workspace isolation, custom AST rulesets, and guaranteed response SLAs.
            </p>

            <div className="space-y-4 pt-4 border-t border-[#27272A]">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/15 text-[#60A5FA]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Zero-Trust Read-Only Ingestion</h2>
                  <p className="text-xs text-[#A1A1AA]">Code is parsed deterministically without ever executing untrusted build scripts.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/15 text-[#60A5FA]">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Dedicated Workspace Quotas</h2>
                  <p className="text-xs text-[#A1A1AA]">Unlimited repositories, multi-branch snapshot retention, and audit log exports.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/15 text-[#60A5FA]">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">Direct Engineering Support</h2>
                  <p className="text-xs text-[#A1A1AA]">enterprise@reponexus.dev · Response within 1 business day.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Dark Enterprise Sales Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-[#27272A] bg-[#111115] p-6 sm:p-10 shadow-2xl">
              {submitted ? (
                <div className="py-10 text-center space-y-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h2 className="text-2xl font-semibold">Request received</h2>
                  <p className="text-sm text-[#A1A1AA] max-w-md mx-auto">
                    Thanks, <span className="text-white font-medium">{name}</span>. Our solutions engineering team will reach out to{" "}
                    <span className="font-mono text-[#60A5FA]">{email}</span> shortly.
                  </p>
                  <Button
                    variant="outline"
                    className="border-[#3F3F46] bg-transparent text-white hover:bg-white/10"
                    onClick={() => {
                      setSubmitted(false);
                      setName("");
                      setEmail("");
                      setCompany("");
                      setMessage("");
                    }}
                  >
                    Send another inquiry
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <h2 className="text-xl font-semibold">Talk to our engineering team</h2>
                    <p className="mt-1 text-xs text-[#A1A1AA]">Tell us about your repositories, compliance needs, and team size.</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="contact-name" className="text-xs font-medium text-[#D4D4D8]">Full Name</label>
                      <Input
                        id="contact-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ada Lovelace"
                        required
                        className="border-[#27272A] bg-[#09090B] text-white placeholder:text-[#71717A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="contact-email" className="text-xs font-medium text-[#D4D4D8]">Work Email</label>
                      <Input
                        id="contact-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ada@acme.dev"
                        required
                        className="border-[#27272A] bg-[#09090B] text-white placeholder:text-[#71717A]"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="contact-company" className="text-xs font-medium text-[#D4D4D8]">Organization</label>
                      <Input
                        id="contact-company"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="Acme Engineering"
                        required
                        className="border-[#27272A] bg-[#09090B] text-white placeholder:text-[#71717A]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="contact-size" className="text-xs font-medium text-[#D4D4D8]">Engineering Team Size</label>
                      <select
                        id="contact-size"
                        value={teamSize}
                        onChange={(e) => setTeamSize(e.target.value)}
                        className="h-9 w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 text-sm text-white"
                      >
                        <option value="1-25">1 – 25 engineers</option>
                        <option value="25-100">25 – 100 engineers</option>
                        <option value="100-500">100 – 500 engineers</option>
                        <option value="500+">500+ engineers</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="contact-message" className="text-xs font-medium text-[#D4D4D8]">Deployment &amp; Integration Goals</label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your repository count, self-hosted requirements, or evaluation timeline..."
                      required
                      className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <Button type="submit" size="lg" className="w-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white">
                    Request Enterprise Demo
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
