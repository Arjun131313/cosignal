import { describe, expect, it, vi } from "vitest";
import { cleanUp } from "./clean-up";

type Queue = { files: string[]; photos?: string[]; logins: { user_id: string; keep_profile: boolean }[] };
function fake(queue: Queue, fail: { store?: boolean; login?: number } = {}) {
  const rpc = vi.fn(async (name: string, args?: unknown) => ({ data: name === "clean_up_queue" ? queue : null, error: null, args }));
  const remove = vi.fn(async () => ({ error: fail.store ? { message: "store down" } : null }));
  const from = vi.fn(() => ({ remove }));
  const deleteUser = vi.fn(async () => ({ error: fail.login ? { message: "no", status: fail.login } : null }));
  const admin = { rpc, storage: { from }, auth: { admin: { deleteUser } } } as unknown as Parameters<typeof cleanUp>[0];
  return { admin, rpc, remove, from, deleteUser, called: (n: string) => rpc.mock.calls.some(([x]) => x === n) };
}
const queue: Queue = { files: ["a/1.pdf"], logins: [{ user_id: "u1", keep_profile: true }] };

describe("cleaning up after a closed account", () => {
  it("deletes files and logins, then ticks them off", async () => {
    const f = fake(queue);
    expect(await cleanUp(f.admin)).toEqual({ files: 1, logins: 1, problems: [] });
    expect(f.remove).toHaveBeenCalledWith(["a/1.pdf"]);
    expect(f.deleteUser).toHaveBeenCalledWith("u1", true);
  });

  it("deletes photos from their own store", async () => {
    const f = fake({ files: ["a/1.pdf"], photos: ["p/2.jpg"], logins: [] });
    expect((await cleanUp(f.admin)).files).toBe(2);
    expect(f.from.mock.calls).toEqual([["listing-files"], ["project-photos"]]);
    expect(f.remove).toHaveBeenLastCalledWith(["p/2.jpg"]);
  });

  it("keeps in the queue whatever failed, and still does the rest", async () => {
    const f = fake(queue, { store: true });
    expect(await cleanUp(f.admin)).toEqual({ files: 0, logins: 1, problems: ["files: store down"] });
    expect(f.called("files_deleted")).toBe(false);
    const g = fake(queue, { login: 500 });
    expect((await cleanUp(g.admin)).problems).toEqual(["login: no"]);
    expect(g.called("login_removed")).toBe(false);
  });

  it("a login that is already gone counts as done", async () => {
    const f = fake(queue, { login: 404 });
    expect((await cleanUp(f.admin)).logins).toBe(1);
  });

  it("does nothing when nothing is waiting", async () => {
    const f = fake({ files: [], logins: [] });
    expect(await cleanUp(f.admin)).toEqual({ files: 0, logins: 0, problems: [] });
    expect(f.remove).not.toHaveBeenCalled();
  });
});
