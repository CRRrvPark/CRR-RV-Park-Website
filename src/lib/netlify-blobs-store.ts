/**
 * Open a site-wide Netlify Blobs store using the automatic function
 * environment. A manual site id plus personal access token overrides
 * NETLIFY_BLOBS_CONTEXT and writes fail when that credential is missing,
 * invalid, or not a blobs credential.
 */

import { getStore, type Store } from '@netlify/blobs';

export type SiteBlobsStoreOptions = {
  name: string;
  consistency: 'strong';
};

export type GetSiteStore = (options: SiteBlobsStoreOptions) => Store;

export interface DeployHint {
  deployContext?: string | null;
  deployId?: string | null;
  host?: string | null;
}

const PRODUCTION_HOSTS = new Set(['crookedriverranchrv.com', 'www.crookedriverranchrv.com']);

export function siteBlobsStoreOptions(name: string): SiteBlobsStoreOptions {
  return { name, consistency: 'strong' };
}

export function openSiteBlobsStore(
  name: string,
  getStoreFn: GetSiteStore = getStore as GetSiteStore,
): Store | null {
  try {
    return getStoreFn(siteBlobsStoreOptions(name));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    console.error('[blobs] store unavailable', name, message);
    return null;
  }
}

function bakedContext(): string | undefined {
  try {
    const value = (import.meta.env as { CONTEXT?: string } | undefined)?.CONTEXT;
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  } catch {
    return undefined;
  }
}

function runtimeEnv(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  const value = process.env[name];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function productionHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return PRODUCTION_HOSTS.has(host.toLowerCase().replace(/\.$/, ''));
}

/**
 * production vs preview. Prefer the Netlify request deploy context, then
 * runtime/build CONTEXT. When those are missing, use the production store
 * only on crookedriverranchrv.com.
 */
export function resolveDeployMode(hint: DeployHint = {}): 'production' | 'preview' {
  const raw = (
    hint.deployContext ||
    runtimeEnv('CONTEXT') ||
    runtimeEnv('DEPLOY_CONTEXT') ||
    runtimeEnv('NETLIFY_CONTEXT') ||
    bakedContext() ||
    ''
  ).trim();

  if (raw === 'production') return 'production';
  if (raw === 'deploy-preview' || raw === 'branch-deploy' || raw === 'dev' || raw === 'preview-server') {
    return 'preview';
  }
  return productionHost(hint.host) ? 'production' : 'preview';
}

export function netlifyDeployHint(locals: unknown, request?: Request): DeployHint {
  const context = (locals as {
    netlify?: { context?: { deploy?: { context?: string; id?: string } } };
  })?.netlify?.context;
  let host: string | null = null;
  if (request) {
    try {
      host = new URL(request.url).hostname;
    } catch {
      host = null;
    }
  }
  return {
    deployContext: context?.deploy?.context ?? null,
    deployId: context?.deploy?.id ?? null,
    host,
  };
}
