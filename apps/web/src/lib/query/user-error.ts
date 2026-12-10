import { errorText } from "@jimmy/i18n/user-error";

export { errorCode } from "@jimmy/core";
export {
  authErrorText,
  credentialIssueText,
  errorText,
  voiceAccountErrorText,
} from "@jimmy/i18n/user-error";

export function errorDetails(error: unknown, fallback?: string) {
  return { message: errorText(error, fallback) };
}

export type ErrorDetails = ReturnType<typeof errorDetails>;
