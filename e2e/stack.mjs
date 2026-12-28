// Starts everything the browser tests need on this machine: an empty database
// with all the migrations, PostgREST, a stand-in for the Supabase login, the
// built site and the assistant's logic compiled for the computer.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import http from "node:http";
import { dirname } from "node:path";

import {
  DATABASE,
  DEVICE_BINARY,
  JWT_SECRET,
  POSTGREST_PORT,
  readToken,
  signToken,
  SITE_PORT,
  SUPABASE_PORT,
} from "./local.mjs";

const host = process.env.PGHOST ?? "";
if (host && !host.startsWith("/") && !["localhost", "127.0.0.1", "::1"].includes(host)) {
  throw new Error(`The tests erase the database, so PGHOST must be local, not ${host}.`);
}

const inherit = { stdio: "inherit" };
const children = [];

function start(command, args, env) {
  const child = spawn(command, args, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  child.on("error", (error) => stop(`${command}: ${error.message}`));
  child.on("exit", () => stop(`${command} stopped.`));
  children.push(child);
}

function stop(reason) {
  if (reason) {
    console.error(reason);
  }
  children.forEach((child) => child.kill());
  process.exit(reason ? 1 : 0);
}

process.on("SIGTERM", () => stop());
process.on("SIGINT", () => stop());

function prepareDatabase() {
  const admin = ["-q", "-v", "ON_ERROR_STOP=1", "-d", "postgres", "-c"];
  execFileSync("psql", [...admin, `drop database if exists ${DATABASE} with (force)`], inherit);
  execFileSync("psql", [...admin, `create database ${DATABASE}`], inherit);
  const env = { ...process.env, PGDATABASE: DATABASE };
  execFileSync("supabase/tests/migrate.sh", { ...inherit, env });
  execFileSync(
    "psql",
    ["-q", "-v", "ON_ERROR_STOP=1", "-f", "e2e/authenticator.sql"],
    { ...inherit, env },
  );
}

function startPostgrest() {
  start(process.env.POSTGREST ?? "postgrest", [], {
    PGDATABASE: DATABASE,
    PGUSER: "e2e_authenticator",
    PGPASSWORD: "local-tests-only",
    PGRST_DB_URI: "postgresql://",
    PGRST_DB_SCHEMAS: "public",
    PGRST_DB_ANON_ROLE: "anon",
    PGRST_JWT_SECRET: JWT_SECRET,
    PGRST_SERVER_HOST: "127.0.0.1",
    PGRST_SERVER_PORT: String(POSTGREST_PORT),
    PGRST_LOG_LEVEL: "error",
  });
}

/** The two Supabase paths the site uses: /auth/v1/user and /rest/v1. */
function startSupabase() {
  http
    .createServer((request, response) => {
      response.setHeader("access-control-allow-origin", "*");
      response.setHeader(
        "access-control-allow-headers",
        "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
      );
      if (request.method === "OPTIONS") {
        response.end();
        return;
      }
      if (request.url.startsWith("/auth/v1/user")) {
        const id = readToken(request.headers.authorization?.split(" ")[1])?.sub;
        response.statusCode = id ? 200 : 401;
        response.setHeader("content-type", "application/json");
        response.end(
          JSON.stringify(
            id
              ? { id, aud: "authenticated", role: "authenticated", user_metadata: { name: "Teste" } }
              : { message: "invalid token" },
          ),
        );
        return;
      }
      const upstream = http.request(
        {
          host: "127.0.0.1",
          port: POSTGREST_PORT,
          path: request.url.replace("/rest/v1", ""),
          method: request.method,
          headers: request.headers,
        },
        (answer) => {
          response.writeHead(answer.statusCode, answer.headers);
          answer.pipe(response);
        },
      );
      upstream.on("error", () => {
        response.statusCode = 502;
        response.end();
      });
      request.pipe(upstream);
    })
    .listen(SUPABASE_PORT, "127.0.0.1");
}

function compileDevice() {
  mkdirSync(dirname(DEVICE_BINARY), { recursive: true });
  execFileSync(
    "g++",
    [
      "-std=c++20",
      "-Wall",
      // First, so that this HTTPClient.h replaces the simulated one.
      "-Ie2e/device",
      "-Iassistente/testes/logica/simulado",
      "e2e/device/device.cpp",
      "-o",
      DEVICE_BINARY,
    ],
    inherit,
  );
}

const siteEnv = {
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SUPABASE_PORT}`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: signToken({ role: "anon" }),
  SUPABASE_SERVICE_ROLE_KEY: signToken({ role: "service_role" }),
};

prepareDatabase();
compileDevice();
execFileSync("node_modules/.bin/next", ["build"], {
  ...inherit,
  env: { ...process.env, ...siteEnv },
});
startPostgrest();
startSupabase();
start("node_modules/.bin/next", ["start", "-p", String(SITE_PORT)], siteEnv);
