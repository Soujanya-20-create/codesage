"use client";

import { useState } from "react";
import { BarChart3, Mic, MicOff } from "lucide-react";
import { BorderBeam } from "border-beam";
import { Liquid } from "liquid-gooey";
import { MetalBadge, MetalFx } from "metal-fx";
import { ThinkingOrb } from "thinking-orbs";
import { VoiceBeam, useMicrophone } from "voice-glow";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface WorkspaceChartItem {
  id: string;
  name: string;
  repository_count: number;
  completed_snapshots: number;
  high_risk_files: number;
}

type MetricKey = "repository_count" | "completed_snapshots" | "high_risk_files";

export function WorkspaceChartCard({
  workspaces,
  statsMap,
}: {
  workspaces: { id: string; name: string }[];
  statsMap: Record<
    string,
    { repository_count: number; completed_snapshots: number; high_risk_files: number }
  >;
}) {
  const [metric, setMetric] = useState<MetricKey>("completed_snapshots");
  const [gooOpen, setGooOpen] = useState(true);
  const mic = useMicrophone();

  const items: WorkspaceChartItem[] = workspaces.slice(0, 6).map((w) => {
    const st = statsMap[w.id];
    return {
      id: w.id,
      name: w.name,
      repository_count: st?.repository_count ?? 0,
      completed_snapshots: st?.completed_snapshots ?? 0,
      high_risk_files: st?.high_risk_files ?? 0,
    };
  });

  const maxVal = Math.max(1, ...items.map((item) => item[metric]));

  return (
    <BorderBeam size="md" colorVariant="ocean" strength={0.7}>
      <Card className="overflow-hidden border-border bg-[var(--surface)]">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <ThinkingOrb state={metric === "high_risk_files" ? "solving" : "searching"} size={20} />
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base flex items-center gap-1.5">
                  <BarChart3 className="h-4 w-4 text-[var(--primary)]" />
                  Workspace Telemetry Chart
                </CardTitle>
                <MetalBadge>Live</MetalBadge>
              </div>
              <CardDescription className="text-xs">
                Real-time distribution across connected workspaces
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Liquid blur={5} contrast={16} fill="#2563EB">
              <Liquid.Item x={0} y={0} transition="bouncy">
                <button
                  type="button"
                  onClick={() => setGooOpen((o) => !o)}
                  className="rounded-full bg-[#2563EB] px-3 py-1 text-[11px] font-medium text-white shadow-sm"
                >
                  {gooOpen ? "Metrics" : "Expand"}
                </button>
              </Liquid.Item>
              {gooOpen && (
                <>
                  <Liquid.Item x={0} y={0} transition="bouncy">
                    <button
                      type="button"
                      onClick={() => setMetric("completed_snapshots")}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        metric === "completed_snapshots"
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-zinc-900 text-zinc-200"
                      }`}
                    >
                      Snapshots
                    </button>
                  </Liquid.Item>
                  <Liquid.Item x={0} y={0} transition="bouncy">
                    <button
                      type="button"
                      onClick={() => setMetric("repository_count")}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        metric === "repository_count"
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-zinc-900 text-zinc-200"
                      }`}
                    >
                      Repos
                    </button>
                  </Liquid.Item>
                  <Liquid.Item x={0} y={0} transition="bouncy">
                    <button
                      type="button"
                      onClick={() => setMetric("high_risk_files")}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        metric === "high_risk_files"
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-zinc-900 text-zinc-200"
                      }`}
                    >
                      High Risk
                    </button>
                  </Liquid.Item>
                </>
              )}
            </Liquid>

            <MetalFx preset="chromatic" strength={0.8}>
              <button
                type="button"
                onClick={mic.state === "live" ? mic.stop : mic.start}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]"
                aria-label={mic.state === "live" ? "Stop voice monitor" : "Start voice monitor"}
              >
                {mic.state === "live" ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                {mic.state === "live" ? "Mute" : "Voice"}
              </button>
            </MetalFx>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <VoiceBeam
            stream={mic.stream}
            level={0.22}
            colorVariant="ocean"
            strength={0.55}
            active={true}
          >
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
              {items.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Create a workspace to visualize repository and snapshot telemetry.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end h-44 pt-4">
                  {items.map((item) => {
                    const value = item[metric];
                    const heightPct = Math.max(14, Math.round((value / maxVal) * 100));
                    return (
                      <div key={item.id} className="flex flex-col items-center gap-2 h-full justify-end">
                        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {value}
                        </span>
                        <div className="w-full max-w-[44px] flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-lg transition-all duration-500 ${
                              metric === "high_risk_files"
                                ? "bg-amber-500/85"
                                : "bg-[#2563EB]"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="w-full truncate text-center text-[11px] text-[var(--text-secondary)]">
                          {item.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </VoiceBeam>
        </CardContent>
      </Card>
    </BorderBeam>
  );
}

export default WorkspaceChartCard;
