"use client";

import { SignInButton, useAuth, useClerk } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { ScenePlate } from "@/app/maintenance/[locale]/_components/scene-plate";

export function AdminAccess() {
  const t = useTranslations();

  const { isLoaded, isSignedIn } = useAuth();

  const { signOut } = useClerk();

  const wasSignedOutRef = useRef(false);

  // Only the server can tell whether the account is an admin's, so ask for the
  // page again after signing in. Whoever still ends up here isn't one.
  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      wasSignedOutRef.current = true;
      return;
    }

    if (wasSignedOutRef.current) {
      window.location.reload();
    }
  }, [
    isLoaded,
    isSignedIn,
  ]);

  function handleSignOut() {
    signOut({
      redirectUrl: window.location.href,
    });
  }

  if (!isLoaded) {
    return (
      <ScenePlate disabled>{t("common.maintenance.adminSignIn")}</ScenePlate>
    );
  }

  if (isSignedIn) {
    return (
      <div className="relative">
        <ScenePlate onClick={handleSignOut}>
          {t("common.maintenance.signOut")}
        </ScenePlate>

        <p className="absolute top-full right-0 pt-20 pr-16 text-[length:--spacing(34)] whitespace-nowrap">
          {t("common.maintenance.notAdmin")}
        </p>
      </div>
    );
  }

  return (
    <SignInButton mode="modal" oauthFlow="popup">
      <ScenePlate>{t("common.maintenance.adminSignIn")}</ScenePlate>
    </SignInButton>
  );
}
