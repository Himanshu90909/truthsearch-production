import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSession, getSession, listSessions } from "./db";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

describe("research session ownership (memory fallback)", () => {
  it("requires the matching high-entropy capability to read anonymous sessions", async () => {
    const token = randomBytes(48).toString("base64url");
    const id = await createSession("An anonymous research question", undefined, hash(token));

    expect(await getSession(id)).toBeUndefined();
    expect(await getSession(id, null, hash(randomBytes(48).toString("base64url")))).toBeUndefined();
    expect((await getSession(id, null, hash(token)))?.session.id).toBe(id);
  });

  it("never lists anonymous sessions as authenticated history or leaks across users", async () => {
    const anonymousId = await createSession("Private anonymous session", undefined, hash(randomBytes(48).toString("base64url")));
    const ownerSession = await createSession("Owner private session", 987654321);

    expect(await listSessions(987654321)).toEqual(expect.arrayContaining([expect.objectContaining({ id: ownerSession })]));
    expect((await listSessions(987654322)).some((session) => session.id === ownerSession)).toBe(false);
    expect((await listSessions(987654321)).some((session) => session.id === anonymousId)).toBe(false);
    expect(await getSession(ownerSession, 987654322)).toBeUndefined();
    expect((await getSession(ownerSession, 987654321))?.session.id).toBe(ownerSession);
  });
});
