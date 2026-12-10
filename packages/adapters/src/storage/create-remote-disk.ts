import type { RemoteDiskProvider } from "@jimmy/adapter-kit";

/**
 * The remote computer home disk backend configured for this deployment. This build ships none, so
 * only an unset or `none` `REMOTE_DISK_PROVIDER` is accepted.
 */
export function createRemoteDiskProvider(
  env: NodeJS.ProcessEnv = process.env,
): RemoteDiskProvider | undefined {
  const provider = env.REMOTE_DISK_PROVIDER?.trim().toLowerCase() || "none";
  if (provider === "none") return undefined;
  throw new Error('REMOTE_DISK_PROVIDER must be "none"');
}
