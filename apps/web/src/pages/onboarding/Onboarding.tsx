import { useLingui } from "@lingui/react/macro";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PageLoading } from "../../components/PageLoading";
import { linkedPlanSearch } from "../../lib/billing/plan-selection";
import { rpc } from "../../lib/query/rpc";
import { errorText } from "../../lib/query/user-error";
import { FirstBotRetry } from "./first-bot";

/** Creates the first bot and opens it. Models are connected later, in Settings. */
export function OnboardingPage() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { search } = useLocation();
  const currentSearch = useRef(search);
  useLayoutEffect(() => {
    currentSearch.current = search;
  }, [search]);
  const [error, setError] = useState<string | null>(null);
  const createStartedRef = useRef(false);

  async function createFirstBot() {
    if (createStartedRef.current) return;
    createStartedRef.current = true;
    setError(null);
    try {
      // The server creates and greets Chief only in a Space that never held a chat; otherwise
      // the app shows the Space as it is.
      const { botId } = await rpc.onboarding.firstBot();
      navigate({
        pathname: botId ? `/app/${botId}` : "/app",
        search: linkedPlanSearch(currentSearch.current),
      });
    } catch (err) {
      createStartedRef.current = false;
      setError(errorText(err, t`Could not create your bot`));
    }
  }

  useEffect(() => {
    void createFirstBot();
  }, []);

  if (!error) return <PageLoading />;

  return (
    <div className="min-h-full bg-background px-6 py-12" data-jimmy-surface="onboarding">
      <div className="mx-auto w-full max-w-[560px]">
        <FirstBotRetry error={error} onRetry={() => void createFirstBot()} />
      </div>
    </div>
  );
}
