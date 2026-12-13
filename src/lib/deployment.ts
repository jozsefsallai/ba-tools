export type DeploymentEnvironment = "production" | "preview" | "development";

export function deploymentEnvironment(): DeploymentEnvironment | undefined {
  const vercel = process.env.VERCEL_ENV;

  if (vercel) {
    return vercel as DeploymentEnvironment;
  }

  const railway = process.env.RAILWAY_ENVIRONMENT_NAME;

  if (railway) {
    return railway === "production" ? "production" : "preview";
  }

  return undefined;
}

export function deploymentCommitSha(): string | undefined {
  return (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.RAILWAY_GIT_COMMIT_SHA ||
    undefined
  );
}
