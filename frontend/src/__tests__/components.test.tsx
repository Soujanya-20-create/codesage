import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DegradedAiBanner } from "@/components/DegradedAiBanner";
import { Skeleton } from "@/components/ui/skeleton";
import { OAuthButtons } from "@/components/OAuthButtons";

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

  it("starts OAuth on the API host so a sleeping service can wake", () => {
    render(<OAuthButtons />);
    expect(screen.getByRole("link", { name: "Continue with Google" })).toHaveAttribute(
      "href", "http://localhost:8000/api/v1/auth/oauth/google/login",
    );
    expect(screen.getByRole("link", { name: "Continue with GitHub" })).toHaveAttribute(
      "href", "http://localhost:8000/api/v1/auth/oauth/github/login",
    );
  });
});
