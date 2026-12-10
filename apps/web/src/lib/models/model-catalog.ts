import type { ModelCatalogEntry, ModelCredential } from "@jimmy/contracts";
import type { ConnectedModelChoice } from "@jimmy/core";
import { connectedModelChoices } from "@jimmy/core";
import { localizeModelEntry } from "@jimmy/i18n/model-provider";

export { modelOptionKey, parseModelOptionKey } from "@jimmy/core";

/** The models the connected credentials can run, as one list for a picker. */
export function connectedModelOptions(
  credentials: ModelCredential[],
  catalog: ModelCatalogEntry[],
): ConnectedModelChoice[] {
  return connectedModelChoices(credentials, catalog.map(localizeModelEntry));
}
