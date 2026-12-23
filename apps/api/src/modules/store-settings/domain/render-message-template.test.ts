import { describe, expect, it } from "bun:test";
import { renderMessageTemplate } from "./render-message-template";

describe("renderMessageTemplate", () => {
  it("substitutes every known placeholder", () => {
    const result = renderMessageTemplate("Hi {{customer_name}}, order {{order_number}} is confirmed.", {
      customer_name: "Nusrat",
      order_number: "QE-2026-000001",
    });
    expect(result).toBe("Hi Nusrat, order QE-2026-000001 is confirmed.");
  });

  it("renders a placeholder with no supplied value as an empty string", () => {
    const result = renderMessageTemplate("Track: {{tracking_url}}", {});
    expect(result).toBe("Track: ");
  });

  it("leaves text with no placeholders untouched", () => {
    expect(renderMessageTemplate("Plain text, no variables.", { unused: "x" })).toBe("Plain text, no variables.");
  });

  it("substitutes the same placeholder every time it repeats", () => {
    const result = renderMessageTemplate("{{order_number}} / {{order_number}}", { order_number: "QE-1" });
    expect(result).toBe("QE-1 / QE-1");
  });
});
