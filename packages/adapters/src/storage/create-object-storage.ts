import type { ObjectStorage } from "@jimmy/adapter-kit";
import {
  objectStorageConfigFromEnv,
  S3ObjectStorage,
} from "../providers/object-storage/s3/s3-object-storage.js";

/**
 * The object storage this deployment is configured for, or undefined when
 * `OBJECT_STORAGE_BUCKET` is unset. `OBJECT_STORAGE_PROTOCOL` defaults to `s3`, which covers every
 * S3-compatible service.
 */
export function createObjectStorage(
  env: NodeJS.ProcessEnv = process.env,
): ObjectStorage | undefined {
  const protocol = env.OBJECT_STORAGE_PROTOCOL?.trim().toLowerCase() || "s3";
  if (protocol !== "s3") throw new Error('OBJECT_STORAGE_PROTOCOL must be "s3"');
  const config = objectStorageConfigFromEnv(env);
  return config && new S3ObjectStorage(config);
}
