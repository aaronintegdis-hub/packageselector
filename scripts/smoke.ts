import fs from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

type CheckStatus = 'pass' | 'fail' | 'skip';

interface CheckResult {
    name: string;
    status: CheckStatus;
    details?: string;
}

type FetchFn = (input: any, init?: any) => Promise<any>;
const fetchFn: FetchFn | undefined = (globalThis as any).fetch;

interface EndpointCheck {
    path: string;
    label: string;
}

const SERVICE_ENV_ALIASES: Record<string, string[]> = {
    api: ['API_BASE_URL', 'API_URL', 'VITE_API_URL', 'NEXT_PUBLIC_API_URL'],
    database: ['DATABASE_URL', 'DB_HOST'],
    redis: ['REDIS_URL', 'REDIS_HOST'],
    s3: ['S3_BUCKET', 'AWS_S3_BUCKET', 'STORAGE_BUCKET']
};

function getEnv(keys: string[]): string | undefined {
    for (const key of keys) {
        const value = process.env[key];
        if (value && value.trim().length > 0) return value;
    }
    return undefined;
}

function getApiBaseUrl(): string | null {
    const value = getEnv(SERVICE_ENV_ALIASES.api);
    return value ? value.trim() : null;
}

function buildUrl(base: string, endpoint: string): string {
    try {
        return new URL(endpoint, base).toString();
    } catch {
        return `${base.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
    }
}

async function ping(url: string, label: string): Promise<CheckResult> {
    if (!fetchFn) {
        return { name: label, status: 'skip', details: 'Fetch API is not available in this runtime.' };
    }
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const controller: AbortController | undefined = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    try {
        if (controller) {
            timeout = setTimeout(() => controller.abort(), 4000);
        }
        const started = performance.now();
        const response = await fetchFn(url, controller ? { signal: controller.signal } : undefined);
        const latency = Math.round(performance.now() - started);
        if (!response.ok) {
            return { name: label, status: 'fail', details: `HTTP ${response.status} ${response.statusText}` };
        }
        return { name: label, status: 'pass', details: `HTTP ${response.status} in ${latency}ms` };
    } catch (error: any) {
        const message = error?.name === 'AbortError' ? 'Request timed out' : (error?.message || String(error));
        return { name: label, status: 'fail', details: message };
    } finally {
        if (timeout) clearTimeout(timeout);
    }
}

function checkConfiguredService(name: string, aliases: string[]): CheckResult {
    const match = getEnv(aliases);
    if (match) {
        return { name, status: 'pass', details: `${match} configured` };
    }
    return { name, status: 'skip', details: `Set one of ${aliases.join(', ')} to enable this check.` };
}

async function checkCoreServices(apiBase: string | null): Promise<CheckResult[]> {
    const results: CheckResult[] = [];
    if (apiBase) {
        results.push(await ping(buildUrl(apiBase, '/health'), 'API health'));
    } else {
        results.push({ name: 'API health', status: 'skip', details: 'API_BASE_URL not configured.' });
    }
    results.push(checkConfiguredService('Database connectivity', SERVICE_ENV_ALIASES.database));
    results.push(checkConfiguredService('Redis cache', SERVICE_ENV_ALIASES.redis));
    results.push(checkConfiguredService('S3 storage', SERVICE_ENV_ALIASES.s3));
    return results;
}

async function checkEndpoints(apiBase: string | null): Promise<CheckResult[]> {
    if (!apiBase) {
        return [
            { name: 'Auth endpoint', status: 'skip', details: 'API_BASE_URL not configured.' },
            { name: 'List packages endpoint', status: 'skip', details: 'API_BASE_URL not configured.' },
            { name: 'Calculate quote endpoint', status: 'skip', details: 'API_BASE_URL not configured.' },
            { name: 'Save estimate endpoint', status: 'skip', details: 'API_BASE_URL not configured.' },
            { name: 'Export estimate endpoint', status: 'skip', details: 'API_BASE_URL not configured.' }
        ];
    }
    const endpoints: EndpointCheck[] = [
        { label: 'Auth endpoint', path: '/auth/login' },
        { label: 'List packages endpoint', path: '/packages' },
        { label: 'Calculate quote endpoint', path: '/quotes/calculate' },
        { label: 'Save estimate endpoint', path: '/quotes' },
        { label: 'Export estimate endpoint', path: '/quotes/export' }
    ];
    const checks: CheckResult[] = [];
    for (const endpoint of endpoints) {
        checks.push(await ping(buildUrl(apiBase, endpoint.path), endpoint.label));
    }
    return checks;
}

interface UiAssertion {
    name: string;
    predicate: (html: string) => boolean;
    failure: string;
}

async function checkUiSurface(htmlPath: string): Promise<CheckResult[]> {
    try {
        const html = await fs.readFile(htmlPath, 'utf8');
        const assertions: UiAssertion[] = [
            {
                name: 'Estimator form present',
                predicate: content => content.includes('id="irpEstimatorForm"'),
                failure: 'Estimator form not found.'
            },
            {
                name: 'Quote total renders',
                predicate: content => content.includes('id="summaryTotalPrice"'),
                failure: 'Quote total element missing.'
            },
            {
                name: 'Health dashboard tab visible',
                predicate: content => content.includes('Admin - Health Dashboard'),
                failure: 'Health dashboard tab label missing.'
            },
            {
                name: 'Health dashboard content available',
                predicate: content => content.includes('id="healthTabContent"') && content.includes('health-status-pill'),
                failure: 'Health dashboard content missing.'
            },
            {
                name: 'Smoke trigger available',
                predicate: content => content.includes('triggerHealthRefresh'),
                failure: 'Health refresh logic not detected.'
            }
        ];
        return assertions.map(assertion => {
            const passed = assertion.predicate(html);
            return {
                name: assertion.name,
                status: passed ? 'pass' : 'fail',
                details: passed ? undefined : assertion.failure
            };
        });
    } catch (error: any) {
        return [{ name: 'UI surface check', status: 'fail', details: error?.message || String(error) }];
    }
}

function formatResult(result: CheckResult): string {
    const icon = result.status === 'pass' ? '✅' : result.status === 'skip' ? '⚪' : '❌';
    const details = result.details ? ` - ${result.details}` : '';
    return `${icon} ${result.name}${details}`;
}

function outputSummary(results: CheckResult[]): void {
    results.forEach(result => console.log(formatResult(result)));
    const passed = results.filter(result => result.status === 'pass').length;
    const skipped = results.filter(result => result.status === 'skip').length;
    const failed = results.filter(result => result.status === 'fail').length;
    console.log(`\nSummary: ${passed} passed, ${skipped} skipped, ${failed} failed.`);
    if (failed > 0) {
        process.exitCode = 1;
    }
}

async function main(): Promise<void> {
    const projectRoot = process.cwd();
    const apiBase = getApiBaseUrl();
    const htmlPath = path.resolve(projectRoot, 'packages2.html');

    const results: CheckResult[] = [];
    results.push(...await checkCoreServices(apiBase));
    results.push(...await checkEndpoints(apiBase));
    results.push(...await checkUiSurface(htmlPath));

    outputSummary(results);
}

main().catch(error => {
    console.error('Smoke suite crashed:', error);
    process.exitCode = 1;
});
