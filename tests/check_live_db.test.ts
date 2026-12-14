import { describe, expect, it } from "vitest";
import { bootVerdict, where } from "../ml/disruption-model/check_live_db";

describe("check_live_db", () => {
  it("prints the host and database only", () => {
    expect(where("postgresql://user:secret@db.example.com:5432/travnr?sslmode=require")).toBe("db.example.com/travnr");
  });
  it("says whether start-up would go ahead", () => {
    expect(bootVerdict(true, true, 50)).toMatch(/^GO AHEAD: migration history/);
    expect(bootVerdict(false, false, 0)).toMatch(/^GO AHEAD: empty/);
    expect(bootVerdict(false, false, 12)).toMatch(/^REFUSE/);
    expect(bootVerdict(false, true, 0)).toMatch(/^REFUSE/);
  });
});
