"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddAccountsStep } from "@/app/[locale]/user/game-accounts/_components/add-accounts-step";
import { ConnectStep } from "@/app/[locale]/user/game-accounts/_components/connect-step";
import {
  type MigrationStep,
  MigrationSteps,
} from "@/app/[locale]/user/game-accounts/_components/migration-steps";
import { EmptyState } from "@/components/common/empty-state";
import { MessageBox } from "@/components/common/message-box";
import { BreadcrumbScope } from "@/components/providers/breadcrumbs-provider";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Link } from "@/i18n/navigation";
import { useQueryWithStatus } from "@/lib/convex";
import {
  type Connections,
  withSuggestions,
} from "@/lib/game-accounts/connections";
import type { GameAccountOverview } from "@/lib/game-accounts/groups";
import { suggestNewAccounts } from "@/lib/game-accounts/suggest";
import { api } from "~convex/api";

const MANAGE_HREF = "/user/game-accounts";

type StepsProps = {
  live: GameAccountOverview;
  fallbackName: string;
};

function Steps({ live, fallbackName }: StepsProps) {
  const t = useTranslations();

  const [step, setStep] = useState<MigrationStep>(() =>
    live.accounts.length === 0 ||
    suggestNewAccounts(live, fallbackName).length > 0
      ? "accounts"
      : "connect",
  );

  const [suggested, setSuggested] = useState(() => withSuggestions(live, {}));
  const [chosen, setChosen] = useState<Connections>({});

  const [adding, setAdding] = useState<string[]>([]);

  // The first step isn't focused when the page opens, only when it's changed to
  const [stepChanged, setStepChanged] = useState(false);

  // Holds still what's on the page while it's saved and the next one opens
  const [saving, setSaving] = useState<GameAccountOverview | null>(null);

  const overview = saving ?? live;
  const currentStep = overview.accounts.length === 0 ? "accounts" : step;

  if (overview.legacyRecords.length === 0) {
    return (
      <EmptyState
        title={t("common.gameAccounts.migrate.doneTitle")}
        description={t("common.gameAccounts.migrate.doneDescription")}
        action={
          <Button asChild>
            <Link href={MANAGE_HREF}>{t("common.gameAccounts.manage")}</Link>
          </Button>
        }
      />
    );
  }

  function goTo(next: MigrationStep) {
    if (next === "connect") {
      setSuggested(withSuggestions(live, chosen));
    }

    setStep(next);
    setStepChanged(true);
  }

  return (
    <div className="flex flex-col gap-6">
      <MigrationSteps
        current={currentStep}
        canConnect={overview.accounts.length > 0 && adding.length === 0}
        disabled={saving !== null}
        onChange={goTo}
      />

      {currentStep === "accounts" ? (
        <AddAccountsStep
          overview={overview}
          fallbackName={fallbackName}
          adding={adding}
          focusHeading={stepChanged}
          onAddingChange={setAdding}
          onContinue={() => goTo("connect")}
        />
      ) : (
        <ConnectStep
          overview={overview}
          connections={{
            ...suggested,
            ...chosen,
          }}
          connectedByHand={Object.keys(chosen).length > 0}
          saving={saving !== null}
          focusHeading={stepChanged}
          onChange={(changes) =>
            setChosen((current) => ({
              ...current,
              ...changes,
            }))
          }
          onSavingChange={(isSaving) => setSaving(isSaving ? live : null)}
          onBack={() => goTo("accounts")}
        />
      )}
    </div>
  );
}

export function Migration() {
  const t = useTranslations();

  const query = useQueryWithStatus(api.gameAccounts.getOverview, {});

  const user = useCurrentUser();

  function content() {
    if (query.status === "error") {
      return (
        <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
          {t("common.gameAccounts.loadFailed")}
        </MessageBox>
      );
    }

    if (query.status === "pending" || !user) {
      return <MessageBox>{t("common.loading")}</MessageBox>;
    }

    return (
      <Steps
        live={query.data}
        fallbackName={user.name || t("common.gameAccounts.migrate.defaultName")}
      />
    );
  }

  return (
    <BreadcrumbScope
      items={[
        {
          label: t("common.gameAccounts.title"),
          href: MANAGE_HREF,
        },
        {
          label: t("common.gameAccounts.migrate.breadcrumb"),
        },
      ]}
    >
      <div className="flex flex-col gap-5">
        <div className="flex max-w-[70ch] flex-col gap-2">
          <h1 className="text-xl font-bold">
            {t("common.gameAccounts.migrate.title")}
          </h1>

          <p className="text-muted-foreground">
            {t("common.gameAccounts.migrate.description")}
          </p>
        </div>

        {content()}
      </div>
    </BreadcrumbScope>
  );
}
