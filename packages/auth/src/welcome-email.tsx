/** @jsxRuntime automatic */
import type { TransactionalEmail } from "@jimmy/adapter-kit";
import { Text } from "react-email";
import { emailText, greeting, message } from "./email.js";
import { emailCopy } from "./email-copy/deployment-copy.js";

export function welcomeEmail(
  user: { email: string; name: string },
  unsubscribeUrl: string,
  locale = "en",
): Promise<TransactionalEmail> {
  const say = emailText(locale);
  const copy = emailCopy("welcome", locale);
  return message(
    user.email,
    locale,
    copy("subject"),
    <>
      <Text>{greeting(say, user.name)}</Text>
      <Text>{copy("intro")}</Text>
      <Text>{copy("closing")}</Text>
      <Text>{copy("signature")}</Text>
    </>,
    unsubscribeUrl,
  );
}
