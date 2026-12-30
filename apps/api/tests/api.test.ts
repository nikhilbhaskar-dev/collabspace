import "dotenv/config";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const testUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://localhost:5432/collabspace_test";

// These tests write data, so never let them near a hosted database.
if (!["localhost", "127.0.0.1"].includes(new URL(testUrl).hostname)) {
  throw new Error("TEST_DATABASE_URL must point at a local database");
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = "test";

let server: Server;
let base = "";
let disconnect: () => Promise<void>;

before(async () => {
  const { default: app } = await import("../src/app.js");
  const { prisma } = await import("../src/config/prisma.js");
  disconnect = () => prisma.$disconnect();
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://localhost:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  server.close();
  server.closeAllConnections();
  await disconnect();
});

const PASSWORD = "test-password-1";
let counter = 0;

class Client {
  cookie = "";
  id = "";
  email = "";

  async call(method: string, path: string, body?: unknown) {
    const response = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", cookie: this.cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const cookie = response.headers.get("set-cookie");
    if (cookie) this.cookie = cookie.split(";")[0]!;
    const json = (await response.json()) as any;
    return { status: response.status, data: json.data, message: json.message };
  }
}

async function signUp(name: string) {
  const client = new Client();
  client.email = `${name}-${Date.now()}-${counter++}@example.test`;
  const result = await client.call("POST", "/auth/register", {
    name,
    email: client.email,
    password: PASSWORD,
  });
  assert.equal(result.status, 201);
  client.id = result.data.user.id;
  return client;
}

async function createWorkspace(owner: Client) {
  const result = await owner.call("POST", "/workspaces", { name: "Team" });
  assert.equal(result.status, 201);
  return `/workspaces/${result.data.workspace.id}`;
}

async function join(owner: Client, workspace: string, guest: Client, role: string) {
  const invite = await owner.call("POST", `${workspace}/invitations`, {
    email: guest.email,
    role,
  });
  assert.equal(invite.status, 201);
  assert.equal(invite.data.invitation.tokenHash, undefined);
  const accepted = await guest.call("POST", "/workspaces/invitations/accept", {
    token: invite.data.token,
  });
  assert.equal(accepted.status, 200);
}

async function createProject(owner: Client, workspace: string, name = "Website") {
  const result = await owner.call("POST", `${workspace}/projects`, { name });
  assert.equal(result.status, 201);
  return `${workspace}/projects/${result.data.project.id}`;
}

async function memberId(owner: Client, path: string, user: Client) {
  const { data } = await owner.call("GET", `${path}/members`);
  return data.members.find((m: any) => m.userId === user.id)?.id as string;
}

test("sessions: login, profile, password change and logout", async () => {
  const user = await signUp("Asha");
  const otherDevice = new Client();
  const credentials = { email: user.email, password: PASSWORD };
  assert.equal((await otherDevice.call("POST", "/auth/login", credentials)).status, 200);

  const renamed = await user.call("PATCH", "/auth/me", { name: "Asha Rao" });
  assert.equal(renamed.data.user.name, "Asha Rao");

  const wrong = { currentPassword: "nope", newPassword: "another-pass-2" };
  assert.equal((await user.call("POST", "/auth/change-password", wrong)).status, 400);
  const right = { ...wrong, currentPassword: PASSWORD };
  assert.equal((await user.call("POST", "/auth/change-password", right)).status, 200);

  assert.equal((await user.call("GET", "/auth/me")).status, 200);
  assert.equal((await otherDevice.call("GET", "/auth/me")).status, 401);
  assert.equal((await otherDevice.call("POST", "/auth/login", credentials)).status, 401);

  assert.equal((await user.call("POST", "/auth/logout")).status, 200);
  assert.equal((await user.call("GET", "/auth/me")).status, 401);
});

test("repeated failed logins are rate limited", async () => {
  const client = new Client();
  const attempt = () =>
    client.call("POST", "/auth/login", { email: "x@example.test", password: "bad" });
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
});

test("bad input gives 4xx responses, never 500", async () => {
  const owner = await signUp("Owner");
  const workspace = await createWorkspace(owner);
  const project = await createProject(owner, workspace);

  assert.equal((await owner.call("GET", "/nope")).status, 404);
  assert.equal((await owner.call("GET", "/workspaces/not-a-uuid")).status, 400);
  assert.equal((await owner.call("GET", `${project}/tasks/not-a-uuid`)).status, 400);
  assert.equal((await owner.call("GET", `${project}/tasks?status=WRONG`)).status, 400);
  const short = await owner.call("POST", "/workspaces", { name: "a" });
  assert.equal(short.status, 400);
});

test("labels can be listed, assigned and cleared", async () => {
  const owner = await signUp("Owner");
  const project = await createProject(owner, await createWorkspace(owner));
  const label = await owner.call("POST", `${project}/tasks/labels`, {
    name: "Bug",
    color: "#dc2626",
  });
  assert.equal(label.status, 201);

  const list = await owner.call("GET", `${project}/tasks/labels`);
  assert.equal(list.status, 200);
  assert.equal(list.data.labels.length, 1);

  const { data } = await owner.call("POST", `${project}/tasks`, { title: "Fix it" });
  const task = `${project}/tasks/${data.task.id}`;
  const put = (labelIds: string[]) => owner.call("PUT", `${task}/labels`, { labelIds });
  assert.equal((await put([label.data.label.id])).data.assignments.length, 1);
  assert.equal((await put([])).data.assignments.length, 0);
});

test("tasks created at the same time get distinct numbers", async () => {
  const owner = await signUp("Owner");
  const project = await createProject(owner, await createWorkspace(owner));
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      owner.call("POST", `${project}/tasks`, { title: `Task ${i}` })
    )
  );
  assert.deepEqual(results.map((r) => r.status), Array(8).fill(201));
  const numbers = results.map((r) => r.data.task.number).sort();
  assert.deepEqual(numbers, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test("history only records real changes", async () => {
  const owner = await signUp("Owner");
  const project = await createProject(owner, await createWorkspace(owner));
  const dueDate = "2027-01-15T00:00:00.000Z";
  const { data } = await owner.call("POST", `${project}/tasks`, { title: "Ship", dueDate });
  const task = `${project}/tasks/${data.task.id}`;

  await owner.call("PATCH", task, { title: "Ship", dueDate });
  await owner.call("PATCH", task, { status: "DONE" });
  await owner.call("PUT", `${task}/assignees`, { userIds: [owner.id] });
  await owner.call("PUT", `${task}/assignees`, { userIds: [] });

  const { history } = (await owner.call("GET", `${task}/history`)).data;
  assert.deepEqual(
    history.map((h: any) => h.field).reverse(),
    ["created", "status", "assignees", "assignees"]
  );
  assert.ok((await owner.call("GET", task)).data.task.completedAt);
});

test("an owner cannot reach projects of another workspace", async () => {
  const victim = await signUp("Victim");
  const colleague = await signUp("Colleague");
  const victimWorkspace = await createWorkspace(victim);
  await join(victim, victimWorkspace, colleague, "MEMBER");
  const project = await createProject(victim, victimWorkspace);
  const target = await memberId(victim, project, colleague);

  const attacker = await signUp("Attacker");
  const own = await createWorkspace(attacker);
  const smuggled = own + project.slice(victimWorkspace.length);

  assert.equal((await attacker.call("GET", project)).status, 403);
  assert.equal((await attacker.call("GET", `${smuggled}/members`)).status, 404);
  assert.equal(
    (await attacker.call("DELETE", `${smuggled}/members/${target}`)).status,
    404
  );
});

test("members join new projects, viewers stay read-only", async () => {
  const owner = await signUp("Owner");
  const member = await signUp("Member");
  const workspace = await createWorkspace(owner);
  await join(owner, workspace, member, "MEMBER");
  const project = await createProject(owner, workspace);

  assert.equal((await member.call("GET", `${workspace}/projects`)).data.projects.length, 1);
  const created = await member.call("POST", `${project}/tasks`, { title: "Mine" });
  assert.equal(created.status, 201);

  const id = await memberId(owner, workspace, member);
  const setRole = (role: string) =>
    owner.call("PATCH", `${workspace}/members/${id}/role`, { role });

  await setRole("VIEWER");
  assert.equal((await member.call("GET", project)).data.project.role, "VIEWER");
  assert.equal(
    (await member.call("POST", `${project}/tasks`, { title: "Again" })).status,
    403
  );

  await setRole("MEMBER");
  assert.equal(
    (await member.call("POST", `${project}/tasks`, { title: "Again" })).status,
    201
  );
});

test("admins cannot change other admins", async () => {
  const owner = await signUp("Owner");
  const [a, b] = [await signUp("AdminA"), await signUp("AdminB")];
  const workspace = await createWorkspace(owner);
  await join(owner, workspace, a, "ADMIN");
  await join(owner, workspace, b, "ADMIN");
  const id = await memberId(owner, workspace, b);
  const result = await a.call("PATCH", `${workspace}/members/${id}/role`, {
    role: "VIEWER",
  });
  assert.equal(result.status, 403);
});

test("leaving a workspace removes access and assignments", async () => {
  const owner = await signUp("Owner");
  const member = await signUp("Member");
  const workspace = await createWorkspace(owner);
  await join(owner, workspace, member, "MEMBER");
  const project = await createProject(owner, workspace);
  const { data } = await owner.call("POST", `${project}/tasks`, {
    title: "Shared",
    assigneeIds: [member.id],
  });
  assert.equal((await member.call("GET", "/me/tasks")).data.tasks.length, 1);

  assert.equal((await owner.call("POST", `${workspace}/leave`)).status, 403);
  assert.equal((await member.call("POST", `${workspace}/leave`)).status, 200);
  assert.equal((await member.call("GET", project)).status, 403);
  assert.equal((await member.call("GET", "/me/tasks")).data.tasks.length, 0);
  const task = await owner.call("GET", `${project}/tasks/${data.task.id}`);
  assert.equal(task.data.task.assignees.length, 0);
});

test("invitations: listing, revoking, wrong account and reuse", async () => {
  const owner = await signUp("Owner");
  const guest = await signUp("Guest");
  const stranger = await signUp("Stranger");
  const workspace = await createWorkspace(owner);
  const accept = (client: Client, token: string) =>
    client.call("POST", "/workspaces/invitations/accept", { token });

  const invite = await owner.call("POST", `${workspace}/invitations`, { email: guest.email });
  const pending = await owner.call("GET", `${workspace}/invitations`);
  assert.equal(pending.data.invitations.length, 1);
  assert.equal((await accept(stranger, invite.data.token)).status, 403);
  assert.equal((await accept(guest, invite.data.token)).status, 200);
  assert.equal((await accept(guest, invite.data.token)).status, 400);
  assert.equal((await guest.call("GET", `${workspace}/invitations`)).status, 403);

  const second = await owner.call("POST", `${workspace}/invitations`, { email: stranger.email });
  const revoked = await owner.call(
    "DELETE",
    `${workspace}/invitations/${second.data.invitation.id}`
  );
  assert.equal(revoked.status, 200);
  assert.equal((await accept(stranger, second.data.token)).status, 400);
});

test("comments: replies, ownership and deletion", async () => {
  const owner = await signUp("Owner");
  const member = await signUp("Member");
  const workspace = await createWorkspace(owner);
  await join(owner, workspace, member, "MEMBER");
  const project = await createProject(owner, workspace);
  const { data } = await owner.call("POST", `${project}/tasks`, { title: "Discuss" });
  const comments = `${project}/tasks/${data.task.id}/comments`;

  const first = await owner.call("POST", comments, { content: "Hello" });
  const id = first.data.comment.id;
  assert.equal(
    (await member.call("POST", comments, { content: "Hi", parentId: id })).status,
    201
  );
  assert.equal((await member.call("PATCH", `${comments}/${id}`, { content: "x" })).status, 403);
  const list = await owner.call("GET", comments);
  assert.equal(list.data.comments[0].replies.length, 1);
  assert.equal((await owner.call("DELETE", `${comments}/${id}`)).status, 200);
  assert.equal((await owner.call("GET", comments)).data.comments.length, 0);
});

test("overview summarises the signed-in user's work", async () => {
  const owner = await signUp("Owner");
  const project = await createProject(owner, await createWorkspace(owner));
  for (const status of ["TODO", "DONE"]) {
    await owner.call("POST", `${project}/tasks`, {
      title: `A ${status} task`,
      status,
      assigneeIds: [owner.id],
    });
  }
  const { data } = await owner.call("GET", "/me/overview");
  assert.deepEqual(data.stats, {
    workspaces: 1,
    projects: 1,
    openTasks: 1,
    completedTasks: 1,
  });
  assert.equal(data.projects[0].taskCounts.DONE, 1);
  assert.equal(data.upcoming.length, 1);
});
