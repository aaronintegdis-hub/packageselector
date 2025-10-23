#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const LOG_PREFIX = '[deploy:staging]';
const HOOK_PAYLOAD_VERSION = '1';

const log = (...args) => console.log(LOG_PREFIX, ...args);
const logWarn = (...args) => console.warn(LOG_PREFIX, ...args);
const logError = (...args) => console.error(LOG_PREFIX, ...args);

const candidateEnvFiles = (() => {
  const explicit = process.env.STAGING_ENV_FILE ? [process.env.STAGING_ENV_FILE] : [];
  return [
    ...explicit,
    '.env.staging.local',
    '.env.staging',
    'env/.env.staging.local',
    'env/.env.staging'
  ];
})();

function parseEnvFile(filePath) {
  const absPath = resolve(process.cwd(), filePath);
  if (!existsSync(absPath)) return {};
  log(`Loading environment overrides from ${filePath}`);
  const fileContents = readFileSync(absPath, 'utf8');
  return fileContents.split(/\r?\n/).reduce((acc, line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return acc;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) return acc;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    acc[key] = value;
    return acc;
  }, {});
}

function loadEnvironment() {
  const hydrated = { ...process.env };
  for (const file of candidateEnvFiles) {
    if (!file) continue;
    const parsed = parseEnvFile(file);
    Object.assign(hydrated, parsed);
  }
  return hydrated;
}

function readGitData(args) {
  try {
    const result = spawnSync('git', args, { encoding: 'utf8' });
    if (result.status !== 0) return undefined;
    return result.stdout.trim();
  } catch (error) {
    logWarn(`Unable to read git data with args ${args.join(' ')}: ${error.message}`);
    return undefined;
  }
}

function resolveBranch(env) {
  return env.STAGING_GIT_BRANCH || env.GITHUB_REF_NAME || readGitData(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown';
}

function resolveCommit(env) {
  return env.STAGING_COMMIT_SHA || env.GITHUB_SHA || readGitData(['rev-parse', 'HEAD']);
}

async function triggerDeployHook({ name, url, method = 'POST', payload, headers = {} }) {
  if (!url) {
    log(`Skipping ${name} deploy: hook URL not configured.`);
    return { name, skipped: true };
  }
  log(`Triggering ${name} deploy hook at ${url}`);
  const requestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    body: JSON.stringify(payload)
  };
  const response = await fetch(url, requestInit);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${name} deploy hook responded with ${response.status}: ${text}`);
  }
  log(`${name} hook accepted request (${response.status}).`);
  return { name, skipped: false, status: response.status, body: text };
}

async function fetchRenderDeployStatus({ apiKey, serviceId }) {
  if (!apiKey || !serviceId) return undefined;
  const url = `https://api.render.com/v1/services/${serviceId}/deploys?limit=1`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    }
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Render deploy status: ${response.status} ${response.statusText}`);
  }
  const json = await response.json();
  const latest = Array.isArray(json) && json.length > 0 ? json[0] : undefined;
  if (latest) {
    log(`Latest Render deploy ${latest.id} is ${latest.status} (started at ${latest.createdAt}).`);
  } else {
    log('Render returned no deploy history for the service yet.');
  }
  return latest;
}

async function main() {
  const env = loadEnvironment();
  const branch = resolveBranch(env);
  const commit = resolveCommit(env);
  const payload = {
    version: HOOK_PAYLOAD_VERSION,
    branch,
    commit,
    repository: env.GITHUB_REPOSITORY || env.STAGING_REPOSITORY || null,
    triggeredAt: new Date().toISOString(),
    actor: env.GITHUB_ACTOR || env.STAGING_ACTOR || null,
    notes: env.STAGING_NOTES || null
  };

  const hooks = [
    {
      name: 'Vercel web preview',
      url: env.VERCEL_DEPLOY_HOOK_URL,
      method: env.VERCEL_DEPLOY_HOOK_METHOD || 'POST'
    },
    {
      name: 'Render API service',
      url: env.RENDER_DEPLOY_HOOK_URL,
      method: env.RENDER_DEPLOY_HOOK_METHOD || 'POST'
    },
    {
      name: 'Render migrations',
      url: env.RENDER_MIGRATIONS_DEPLOY_HOOK_URL,
      method: env.RENDER_MIGRATIONS_DEPLOY_HOOK_METHOD || 'POST'
    }
  ];

  let failures = 0;
  for (const hook of hooks) {
    try {
      await triggerDeployHook({ ...hook, payload });
    } catch (error) {
      failures += 1;
      logError(`Failed to trigger ${hook.name}: ${error.message}`);
    }
  }

  if (env.RENDER_API_KEY && env.RENDER_SERVICE_ID) {
    try {
      await fetchRenderDeployStatus({ apiKey: env.RENDER_API_KEY, serviceId: env.RENDER_SERVICE_ID });
    } catch (error) {
      logWarn(`Unable to fetch Render deploy status: ${error.message}`);
    }
  } else {
    log('Render API key or service ID not provided; skipping deploy status check.');
  }

  if (failures > 0) {
    throw new Error(`${failures} deploy hook${failures === 1 ? '' : 's'} failed.`);
  }

  log('Staging deployment orchestration finished successfully.');
}

main().catch(error => {
  logError(error.message || error);
  process.exit(1);
});
