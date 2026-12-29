export {};

const commands = new Map([
  [
    "check",
    {
      description:
        "List what JP and Global updates changed since the last sync",
      run: () => import("./check-updates"),
    },
  ],
  [
    "update",
    {
      description: "Run every sync an update needs",
      run: () => import("./update-all"),
    },
  ],
  [
    "new-students",
    {
      description: "List the JP students the database doesn't have yet",
      run: () => import("./list-new-students"),
    },
  ],
  [
    "images",
    {
      description: "Extract image assets and upload them to the CDN",
      run: () => import("./sync-image-assets"),
    },
  ],
  [
    "audio",
    {
      description: "Extract voice lines and BGM and upload them to the CDN",
      run: () => import("./sync-audio-assets"),
    },
  ],
  [
    "bond-stories",
    {
      description: "Sync the students' relationship stories",
      run: () => import("./sync-bond-stories"),
    },
  ],
  [
    "furniture",
    {
      description: "Sync the cafe furniture students interact with",
      run: () => import("./sync-furniture"),
    },
  ],
  [
    "cafe",
    {
      description: "Extract the cafe planner's 3D models and upload them",
      run: () => import("./sync-cafe"),
    },
  ],
  [
    "student-models",
    {
      description:
        "Extract the students' 3D models and animations and upload them",
      run: () => import("./sync-student-models"),
    },
  ],
  [
    "items",
    {
      description: "Sync all items, equipment and currencies",
      run: () => import("./sync-game-items"),
    },
  ],
  [
    "engrave",
    {
      description:
        "Sync Engrave (Mindscape Bloom): its steps and the students' bonuses",
      run: () => import("./sync-engrave"),
    },
  ],
  [
    "missions",
    {
      description: "Sync the main story missions and their drops",
      run: () => import("./sync-missions"),
    },
  ],
  [
    "skills",
    {
      description: "Sync the students' skills",
      run: () => import("./sync-student-skills"),
    },
  ],
  [
    "stories",
    {
      description: "Sync the stories",
      run: () => import("./sync-stories"),
    },
  ],
  [
    "upcoming",
    {
      description: "Sync the upcoming content for roadmap suggestions",
      run: () => import("./sync-upcoming-content"),
    },
  ],
]);

const name: string | undefined = process.argv[2];
const command = commands.get(name ?? "");

if (!command) {
  const help = name === undefined || name === "--help" || name === "-h";

  const width = Math.max(
    ...[
      ...commands.keys(),
    ].map((key) => key.length),
  );

  const usage = [
    "Usage: pnpm game-data <command> [options]",
    "",
    ...[
      ...commands,
    ].map(([key, { description }]) => `  ${key.padEnd(width)}  ${description}`),
  ].join("\n");

  if (help) {
    console.log(usage);
  } else {
    console.error(`Unknown command: ${name}\n\n${usage}`);
  }

  process.exit(help ? 0 : 1);
}

process.argv.splice(2, 1);

await command.run();
