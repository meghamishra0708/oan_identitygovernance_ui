import { describe, expect, it } from "vitest";
import { ENDPOINTS } from "./endpoints";

describe("ENDPOINTS.applications", () => {
  it("builds the enable and disable routes", () => {
    expect(ENDPOINTS.applications.enable("staff", "my app")).toBe("/applications/staff/my%20app/enable");
    expect(ENDPOINTS.applications.disable("staff", "my app")).toBe("/applications/staff/my%20app/disable");
  });
});
