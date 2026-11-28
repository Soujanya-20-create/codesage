import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SnapshotDetailPage } from "@/routes/SnapshotDetailPage";

vi.mock("next/navigation", () => ({
  useParams: () => ({ snapshotId: "s1" }),
}));

describe("SnapshotDetailPage", () => {
  it("renders DegradedAiBanner and escapes raw script tags in AI content", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/files")) {
        return Promise.resolve(new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 20 }), { status: 200 }));
      }
      if (url.includes("/reports")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [
                {
                  id: "r1",
                  report_type: "architecture",
                  question_text: null,
                  content_markdown: "<script>alert(1)</script>Architecture ok",
                  citations_json: [],
                },
              ],
              total: 1,
              page: 1,
              page_size: 20,
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: "s1",
            commit_sha: "a".repeat(40),
            branch: "main",
            status: "completed",
            file_count: 2,
            analysis_runs: [{ id: "ar1", engine_type: "ai", status: "degraded_llm", summary_json: null }],
          }),
          { status: 200 },
        ),
      );
    });

    render(<SnapshotDetailPage />);

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.getByText(/<script>alert\(1\)<\/script>Architecture ok/)).toBeInTheDocument();
  });
});
