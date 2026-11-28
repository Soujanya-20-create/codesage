import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ThemeProvider, useTheme } from "@/lib/theme";

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>theme:{theme}</button>;
}

describe("ThemeProvider", () => {
  it("defaults to light (60-30-10) and toggles to dark", () => {
    window.localStorage.clear();
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    const btn = screen.getByRole("button");
    expect(btn).toHaveTextContent("theme:light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(btn);
    expect(btn).toHaveTextContent("theme:dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
