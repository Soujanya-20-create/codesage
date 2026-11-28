import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DegradedAiBanner } from "@/components/DegradedAiBanner";
import { Skeleton } from "@/components/ui/skeleton";

describe("UI & Accessibility components", () => {
  it("renders DegradedAiBanner with polite aria-live", () => {
    render(<DegradedAiBanner />);
    const banner = screen.getByRole("status");
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(banner).toHaveTextContent(/Static analysis/i);
  });

  it("renders Skeleton", () => {
    const { container } = render(<Skeleton className="h-4 w-10" />);
    expect(container.firstChild).toHaveClass("animate-pulse");
  });
});
