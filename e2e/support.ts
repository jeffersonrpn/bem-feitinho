import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createInterface } from "node:readline";

import { expect, test as base, type Page } from "@playwright/test";

import {
  DATABASE,
  DEVICE_BINARY,
  signToken,
  SITE_PORT,
  SITE_URL,
} from "./local.mjs";

export { expect };

/** Runs SQL as the database owner. Only for ids and values made by the tests. */
function sql(command: string) {
  execFileSync(
    "psql",
    ["-q", "-v", "ON_ERROR_STOP=1", "-d", DATABASE, "-c", command],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
}

type DeviceProject = { id: string; nome: string; segundos: number };

/** A person with an account and a paired device. */
export class Account {
  readonly id = randomUUID();
  private readonly deviceToken = randomUUID();

  constructor() {
    const hash = createHash("sha256").update(this.deviceToken).digest("hex");
    sql(`
      insert into auth.users (id) values ('${this.id}');
      insert into public.assistant_devices (user_id, token_hash)
      values ('${this.id}', '${hash}');
    `);
  }

  /** The cookie that the Supabase client stores after the login. */
  get cookie() {
    const session = {
      access_token: signToken({ role: "authenticated", sub: this.id }),
      refresh_token: "unused",
      token_type: "bearer",
      expires_in: 900_000_000,
      expires_at: 4_102_444_800,
      user: { id: this.id },
    };
    return {
      name: "sb-127-auth-token",
      value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      url: SITE_URL,
    };
  }

  /** Calls the device endpoints directly: GET without a body, POST with one. */
  async device(path: string, body?: object) {
    const response = await fetch(`${SITE_URL}/api/dispositivo/${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${this.deviceToken}` },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }

  async deviceProjects(): Promise<DeviceProject[]> {
    return (await this.device("projetos")).body.projetos;
  }

  async createProject(name: string) {
    const id = randomUUID();
    await this.device("projetos", { id, nome: name });
    return id;
  }

  async addPart(seconds: number, projectId?: string) {
    const id = randomUUID();
    await this.device("sessoes", { id, segundos: seconds, projeto: projectId });
    return id;
  }

  deleteProjects() {
    sql(`delete from public.projects where user_id = '${this.id}'`);
  }
}

export type AssistantState = {
  ok: boolean;
  paired: boolean;
  current: string;
  total: number;
  /** Seconds not sent yet. */
  queued: number;
  pending: boolean;
  projects: { id: string; name: string; seconds: number }[];
  /** Requests made by the last command, such as "POST /path 201". */
  requests: string[];
};

/** The real logic of the assistant, compiled from the assistente folder. */
export class Assistant {
  private readonly process: ChildProcess;
  private readonly lines: AsyncIterator<string>;

  constructor() {
    this.process = spawn(DEVICE_BINARY, {
      stdio: ["pipe", "pipe", "inherit"],
      env: { ...process.env, SITE_PORT: String(SITE_PORT) },
    });
    this.lines = createInterface({ input: this.process.stdout! })[
      Symbol.asyncIterator
    ]();
  }

  /** Sends a command from device.cpp and waits until nothing is left to send. */
  async run(command: string): Promise<AssistantState> {
    this.process.stdin!.write(`${command}\n`);
    const { value, done } = await this.lines.next();
    if (done) {
      throw new Error(`The assistant stopped at "${command}".`);
    }
    return JSON.parse(value);
  }

  /** Times a part and stores it. */
  async timePart(seconds: number) {
    await this.run(`work ${seconds}`);
    return this.run("store");
  }

  stop() {
    this.process.kill();
  }
}

export const test = base.extend<{
  account: Account;
  assistant: Assistant;
}>({
  account: async ({}, provide) => {
    await provide(new Account());
  },
  assistant: async ({}, provide) => {
    const assistant = new Assistant();
    await provide(assistant);
    assistant.stop();
  },
  // The page is signed in, and an error in it fails the test.
  page: async ({ page, account }, provide) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.context().addCookies([account.cookie]);
    await provide(page);
    if (errors.length > 0) {
      throw errors[0];
    }
  },
});

export function button(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name, exact: true });
}

/** Clicks a button inside the open dialog and waits for the dialog to close. */
export async function confirm(page: Page, name: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name, exact: true }).click();
  await dialog.waitFor({ state: "detached" });
}

/** Opens the row of a part, such as "10 min". */
export async function openPart(page: Page, duration: string) {
  await page
    .getByRole("button", { name: new RegExp(`^Parte de ${duration},`) })
    .click();
}

/**
 * Closes the notice, which ends the time to undo and really deletes. The site
 * only answers after deleting. It does not wait for the end of the answer,
 * because the browser of the CI does not always report it.
 */
export async function closeNotice(page: Page) {
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await button(page, "Fechar aviso").click();
  expect((await saved).ok()).toBe(true);
}

/** Changes the name on the page of the project. */
export async function rename(page: Page, name: string) {
  await page.getByLabel("Nome do projeto").fill(name);
  await page.getByLabel("Nome do projeto").press("Enter");
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
