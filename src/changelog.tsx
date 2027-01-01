import type { ReactNode } from "react";

import hifumiRacingLobbyAfter from "@/assets/images/changelog/hifumi-racing-lobby-after.webp";
import hifumiRacingLobbyBefore from "@/assets/images/changelog/hifumi-racing-lobby-before.webp";

import { BeforeAfter } from "@/components/common/before-after";
import { Link } from "@/i18n/navigation";

export const CHANGELOG_SCOPES = {
  website: "Website",
  backend: "Backend",
  homePage: "Home Page",
  plana: "Plana",
  userCorner: "Accounts",
  authentication: "Authentication",
  bondCalculator: "Bond Calculator",
  timelineVisualizer: "Timeline Visualizer",
  formationDisplay: "Formation Display",
  inventoryManagement: "Inventory Management",
  inventoryScanner: "Inventory Scanner",
  railroadPuzzleSolver: "Railroad Puzzle Solver",
  gachaRateStats: "Gacha Rate Stats",
  scenarioImageGenerator: "Scenario Image Generator",
  globalBanners: "Global Banners",
  titleGenerator: "Title Generator",
  raidSoreCalc: "Raid Score Calculator",
  studentExpCalculator: "Student EXP Calculator",
  pvp: "PVP Tracker",
  games: "Games",
  content: "Content",
  docs: "Documentation",
  mcp: "MCP Server",
  birthdays: "Student Birthdays",
  roster: "My Roster",
  recruitment: "Recruitment Tracker",
  roadmap: "Global Roadmap",
  students: "Students",
  missions: "Missions",
  memorialLobby: "Recollection Lobby",
  api: "API",
  cafeVisits: "Cafe Visit Tracker",
  cafeStudio: "Cafe Studio",
} as const;

export const CHANGELOG: ChangelogItemData[] = [
  {
    date: "January 1, 2027",
    features: [],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Fixed some students not interacting with certain furniture with joint interaction.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description: "Fixed halos of Ayane, Shizuko, and Shizuko (Swimsuit).",
      },
    ],
  },
  {
    date: "December 31, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Exports to Justin's Planner now always use the Tank form of Hoshino (Armed) and the grown-up form of Shun (Swimsuit).",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Importing from Justin's Planner no longer leaves out Hoshino (Armed) if you have her Tank form there.",
      },
    ],
  },
  {
    date: "December 30, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.plana,
        description: "Added cheek pinching to Plana.",
      },
      {
        scope: CHANGELOG_SCOPES.plana,
        description:
          "Added static fallback for when Plana fails to load or crashes.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.plana,
        description: "Optimized loading and destroying the Plana renderer.",
      },
    ],
    fixes: [],
  },
  {
    date: "December 28, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description: (
          <>
            You can now place up to 7 students in{" "}
            <Link href="/cafe-studio">Cafe Studio</Link>. They walk around, and
            use their interactive furniture if it's in the room, together when
            the game has a scene for it. Click a student who isn't busy to give
            them a headpat, or drag them to put them somewhere else.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Like in the game, you can turn off a piece of furniture's interaction, and students will leave it alone.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Added a first person view with music, for walking around your cafe among the students. With noclip, you can also fly through everything.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Students are saved with the layout. You can also pick them when sharing one, and everyone with the link sees them.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description:
          "You can now see a cafe's visitors and invited students in one of your Cafe Studio layouts.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "The Cafe Planner is now called Cafe Studio. Links to your layouts still work.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Removing all furniture from a layout now asks for confirmation first.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "The colors and shadows of the room are now closer to the game's.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description:
          "Furniture can no longer go through windows and other wall pieces, and neither can wall pieces that meet in the corner. Layouts where they already do stay as they are until you move something.",
      },
    ],
  },
  {
    date: "December 27, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.cafeStudio,
        description: (
          <>
            Added the <Link href="/cafe-studio">Cafe Planner</Link>. Furnish
            your cafe in 3D with every piece of furniture in the game, starting
            from an empty room or one of the game's presets. You can also pick
            the interactive furniture you want, and have as many copies of it as
            you like placed for you. Layouts are saved on your device and in
            your account, and can be shared with a link.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description: (
          <>
            The tools now share your game accounts. Add an account once on the
            new{" "}
            <Link href="/user/game-accounts" className="underline">
              Game Accounts
            </Link>{" "}
            page, and your roster, recruitment tracker, cafe tracker, PVP logs
            and gift inventory all belong to it. Changing its name, server or
            friend code changes it everywhere. Drag the accounts to put them in
            the order you want. A button at the top of every page takes you
            there.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description: (
          <>
            If you already have data in these tools, you can{" "}
            <Link href="/user/game-accounts/migrate" className="underline">
              sort it into game accounts
            </Link>
            . First add your accounts, then drag each roster, tracker, PVP log
            and gift inventory to the account it belongs to. Until then,
            everything keeps working as it did.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.api,
        description: (
          <>
            The API and the MCP server can manage your game accounts. See the{" "}
            <a href="/developers/changelog" className="underline">
              API changelog
            </a>{" "}
            for what changes for your code.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Student pages now have a Mindscape Bloom section, the new upgrade on the Japanese server. It lists every step with its stat bonuses and materials, and adds up any range of steps you pick. The English step names are our own until it comes to Global.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "The EX skills of Haruna, Shiroko, Misaki and Chise go up to level 6, which takes the last step of Mindscape Bloom.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The counter search can now leave out teams with students you don't own. Pick one of your game accounts under the excluded students, and only teams made of students from its roster show up. Your choice is remembered in your browser.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description:
          "Secret Tech Sheets will automatically get converted to Secret Tech Notes when exporting to Justin's Planner.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description:
          "New rosters, trackers, PVP logs and gift inventories need a game account. Each account can have one of each, and any number of PVP logs.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Simulated Aptitude Test is now called Virtual Aptitude Test, its official name.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description:
          "Fixed Secret Tech Sheets missing from the inventory scanner.",
      },
    ],
  },
  {
    date: "December 26, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "You can now fill in your roster from screenshots or a screen recording. Open the new Roster Scanner with the Scan Students button in the roster editor, then add screenshots of your students' pages in the game, add a recording of yourself going through them, or share the game's window and have them read as you go. Before saving, it shows every student at a glance, what differs from your roster, and who in your roster wasn't scanned. It should support every language of the game.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "The roster editor has a new Assistants tab. It shows your assistants for every game mode in one place, so you can assign, change or remove them without looking for each student in your roster.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "The roster editor has a new look. Your students are now a grid of portraits, and picking one opens everything about them in a panel on the right. Turn on Show builds to see everyone's skills and equipment at once. Reordering has its own mode with everyone as small icons, so moving a student far is a lot easier. Your profile has its own tab, and you can undo removing a student or discard your changes.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Exporting a roster to Justin's Planner no longer replaces everything you have there. It only updates your students' current levels, skills and equipment, and keeps your targets, materials and other students. If your version of the planner doesn't support partial imports, you can update a file you exported from it instead. Importing and exporting also have their own tab in the roster editor.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Public roster pages also have a new look. The students you can borrow are at the top, grouped by game mode, and the full roster is in a grid of portraits below. Anyone can now copy the link to a roster, not just its owner.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "The tool will only suggest students from the same formation as targets.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Fixed the filters on public roster pages: the star filter can be cleared again, and entering 0 no longer hides students. The page also tells you when no students match.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          'Searching a public roster now finds students like the rest of the site does, so "Nagisa Swimsuit" finds Nagisa (Swimsuit).',
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Rosters without a name now show their friend code instead of a blank title.",
      },
    ],
  },
  {
    date: "December 25, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "Improved the security of signing in to the MCP server. Your AI assistant may ask you to connect again once.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Recollection lobbies now show a blurred preview of the lobby before they're loaded, instead of the student's portrait.",
      },
    ],
    fixes: [],
  },
  {
    date: "December 24, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Added a Feedback button, which is accessible from every page. You can use it to report issues, suggest ideas, or just to say thanks.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description:
          "Added a custom date range to the periods in the statistics.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description:
          "You can now record a cycle with just the keyboard: type to search for a student, press Enter to pick them, Tab to move to the next slot, and Delete to clear one.",
      },
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description:
          "The statistics stay on the page while another period is loading.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description:
          "Fixed the list of most frequent visitors jumping when you pin or unpin a student in it.",
      },
    ],
  },
  {
    date: "December 23, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added a MomoCall category to the Voice Lines section of student pages, hidden behind a spoiler warning.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "December 22, 2026",
    features: [],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Fixed pick-ups not being correctly identified in some cases.",
      },
    ],
  },
  {
    date: "December 21, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.cafeVisits,
        description: (
          <>
            Added the <Link href="/cafe-visit-tracker">Cafe Visit Tracker</Link>
            , where you can log which students visit your cafes, the invites you
            use, and the interactive furniture you place. You can import visits
            from screenshots, keep separate accounts, and see statistics such as
            your most frequent visitors, how their visits change over time and
            whether their furniture brings them in more often. You need to be
            signed in to use it.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.api,
        description:
          "Added the Cafe Visit Tracker and the list of interactive furniture to the API and the MCP.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Links to a filtered student list are now much shorter, especially with skill effect filters. Older links still work.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Fixed removing a skill effect from a filter sometimes leaving a target behind that the remaining effects can't have, which hid every student.",
      },
    ],
  },
  {
    date: "December 19, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added a Voice Lines section to student pages. You can switch between the JP and KR voices, and for Seia and Seia (Swimsuit), between the JP and Global versions.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description: "Add a button to toggle the student sprites.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description: "Added navigation tabs to student pages.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.birthdays,
        description: "Revamped birthdays page.",
      },
    ],
    fixes: [],
  },
  {
    date: "December 18, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added arbitrary save slots.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added save naming and details about a saved progress.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added cloud saves.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description: (
          <>
            Added a{" "}
            <Link href="/recollection-lobbies">Recollection Lobbies</Link> page,
            where you can browse and watch every student's recollection lobby in
            one place.
          </>
        ),
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          'PVP Seasons have been renamed as PVP Logs to avoid confusion regarding actual in-game seasons and game accounts. The API paths and MCP tool names continue to use "season" when referring to a PVP log.',
      },
    ],
    fixes: [],
  },
  {
    date: "December 17, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          "When finishing a board, you get an option to reset it (no preset) or go to the next round (with preset) (@Toppeerz).",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added an option to wrap long notes, so they don't push the cards next to them away. You can find it in the Appearance tab, as well as your user prefererences.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          "When changing a board, attempting to leave the page will ask you to confirm if you want to do that (@Toppeerz).",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          "Fixed incorrect ghost item behavior when swapping between item types using keyboard shortcuts (@Toppeerz).",
      },
    ],
  },
  {
    date: "December 16, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added statistics to seasons: win rates and how they change over time, your attack and defense teams, the teams and students you do best and worst against, student usage (yours, your opponents' and everyone's) and your history with each opponent. For opponents who only show their first Striker and Specials, the Hidden teams tab has the teams that could be behind them and what beats those, from your battles or everyone's. Open the statistics with the Statistics button of a season.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added voice lines to recollection lobbies. Clicking the lobby plays them one after another, with their text in the game's text bubbles. You can turn this off in the top right corner of the lobby.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added a voice language selector (JP Voice and KR Voice) to recollection lobbies.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          'Added a "Full scenario" animation to recollection lobbies, which plays the whole lobby with all of its voice lines.',
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Videos of recollection lobbies can now have audio and speech bubbles, each in the language you pick.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Videos of recollection lobbies can now be rendered in the background while you use other pages of the site.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Slightly revamped top layout of PVP season view.",
      },
    ],
    fixes: [],
  },
  {
    date: "December 15, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description: "Added background music to recollection lobbies.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added a volume slider and a mute button to recollection lobbies.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added the Global versions of Seia's and Seia (Swimsuit)'s recollection lobbies, which are animated to their Global voice lines. You can switch between the JP and Global versions in the top left corner of the lobby.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added the teen versions of Ako's and Izumi (Swimsuit)'s recollection lobbies.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "December 14, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          'In the PVP counter search tool, special slots can now be marked as "Amy", giving you more flexibility when searching non-specific counters.',
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Fix a bug where match dates would be displayed incorrectly for some users.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Fix a bug where recruitment session dates would be displayed incorrectly for some users.",
      },
    ],
    changes: [],
  },
  {
    date: "December 13, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "When bulk importing formations from text, if the formation text contains ambiguous students with multiple modes, such as Hoshino (Armed) and Shun (Swimsuit), you will be asked to specify which one you meant.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Students with multiple modes, such as Hoshino (Armed) and Shun (Swimsuit), now have a mode toggle in the item settings popover.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.railroadPuzzleSolver,
        description: "Optimized algorithm of the railroad puzzle solver.",
      },
    ],
  },
  {
    date: "December 12, 2026",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Fixed anchoring of ghost block after rotation.",
      },
    ],
    changes: [],
  },
  {
    date: "December 10, 2026",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: "Redesigned the home page.",
      },
    ],
  },
  {
    date: "December 9, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Added a button to copy the summary of a recruitment session as an image.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added filters for student skill effects in the student list. These filters are also available in the API and MCP.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "Added search_story tool, allowing agents to query questions from in-game stories.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Fixed a used rebate ticket counter increment bug.",
      },
    ],
    changes: [],
  },
  {
    date: "December 8, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Sessions can now be filled in from screenshots of the recruitment results. The pulls, 3★ students and pick-ups (with the charge they came at) are read from them in your browser, and can be reviewed and corrected before they're applied. Screenshots of the same recruitment are only counted once.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Multiple recommended presets can be displayed.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added Undo/Redo support.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added keyboard shortcuts.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          "Improved simulation algorithm, replacing the Monte Carlo simulation approach with exact probability calculations. This should improve the simulation's speed significantly.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Revamped UI and UX of the Inventory Management tool.",
      },
    ],
  },
  {
    date: "December 6, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.scenarioImageGenerator,
        description: "Added fonts Noto Sans TC Medium (TW) and RSU Bold (TH).",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Recollection lobby animations can now be switched in the recollection lobby viewer.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Added ability to download a video of a recollection lobby animation.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Moved location of lobby selector for students with multiple recollection lobbies.",
      },
    ],
    fixes: [],
  },
  {
    date: "December 1, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description: "Added ability to save scanned gifts to a gift inventory.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added button to scan gifts from your in-game Items list into your gift inventory.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description:
          "Added option to supply an existing Justin's Planner export to the inventory scanner's exporter (for Justin's Planner forks that don't support partial imports).",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "November 30, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description:
          "Added ability to scan your inventory by screensharing your game window (desktop only).",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "November 28, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added various other alternative sprites to the sprite gallery of student pages.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added missing skill card variants for Kisaki (Swimsuit) and Ibuki (Swimsuit).",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Improved skill card variant extraction.",
      },
    ],
    fixes: [],
  },
  {
    date: "November 26, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryScanner,
        description: (
          <>
            Added the <Link href="/inventory-scanner">Inventory Scanner</Link>,
            which reads your item and equipment counts from screenshots or
            screen recordings of the in-game lists and exports them to
            Justin&apos;s Planner. It covers Activity Reports, Enhancement
            Stones, weapon parts, equipment blueprints and choice boxes,
            Blu-rays, tech notes, artifacts, workbooks and gifts. Items you
            don&apos;t have are counted as zero when the screenshots overlap.
            Everything is read in your browser, and nothing is uploaded.
          </>
        ),
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "November 24, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "The EXP shown under the progress bar can now be edited with the pencil button next to it. Enter the EXP you have towards the next rank (the number most other sites show) instead of working out the total EXP yourself.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          'Added a "+" button next to Current EXP that adds EXP to it.',
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "AI assistants can now see your bond progress, including your current rank, the EXP left until the next rank and your target, and where your planned gifts will get you. They can also suggest ways to gain the missing EXP. This also applies to Plana and the API.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "AI assistants can now add EXP to a student's bond, or set it as a rank and the EXP within that rank. With an assistant that can read images, you can send a screenshot of a student's bond progress to update it.",
      },
      {
        scope: CHANGELOG_SCOPES.api,
        description: "Added the bond EXP table to the API and the MCP.",
      },
      {
        scope: CHANGELOG_SCOPES.api,
        description:
          "Added the Raid Score Calculator and the Student EXP Calculator to the API and the MCP. Plana can use them too.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed the calculator using the start of the rank instead of the saved EXP when selecting a student whose bond EXP was saved earlier.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed being able to add the same student to a gift inventory more than once in some cases.",
      },
    ],
    changes: [],
  },
  {
    date: "November 20, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Sessions now have a Free Pulls field for free recruitment campaigns (e.g. the free 100/200 pulls around fest banners). Free pulls count toward the charge and rebate milestones, but aren't counted as paid pulls and are used before rebate tickets.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added Relationship Story section to student pages, the API, and the MCP. This section lists which relationship story is unlocked at which bond level and which ones unlock the recollection lobby or the bond gear of a student.",
      },
      {
        scope: CHANGELOG_SCOPES.missions,
        description: (
          <>
            Added a <Link href="/missions">Missions</Link> page listing every
            campaign mission and its drops. Each mission shows its map and the
            fewest turns it can be cleared in, step by step, along with the
            fastest route that picks up the Pyroxene box in hard missions and
            one that also earns every star.
          </>
        ),
      },
    ],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed gift data for students Hifumi (Racing), Azusa (Racing), and Rana.",
      },
    ],
  },
  {
    date: "November 15, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description:
          "Lobbies are now rendered in linear color space, making them more accurate to how they work in-game. Glows and lighting effects no longer wash out bright areas, which is most noticeable in Seia's lobby.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Season 12 can only be selected by JP accounts now. Previous non-JP accounts that created a PVP account in Season 12 have been migrated to use Season 11.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Added notice about charge system showing as worse when no rebate tickets were used (i.e. from free 200 pulls).",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description: (
          <>
            Fixed the shaft of light in Hifumi (Racing)'s lobby being too wide
            and having hard edges. It now has the same shape and soft edges as
            the in-game lobby.
            <BeforeAfter
              before={hifumiRacingLobbyBefore}
              after={hifumiRacingLobbyAfter}
              alt="Hifumi (Racing)'s recollection lobby"
            />
          </>
        ),
      },
    ],
  },
  {
    date: "November 14, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Added ability to reorder and archive recruitment accounts. An archived account keeps its sessions and can be restored at any time.",
      },
    ],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Teams that only differ in the order of their special students are now treated as the same team, so they no longer show up twice in an opponent's used teams or get saved as duplicates.",
      },
    ],
  },
  {
    date: "November 12, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Made it easier to figure out at how many charges you got a pick-up using a calculator based on numbers you have access to after the fact.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Add Season 12.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Revamped UI of the Recruitment Tracker tool.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Various logic and clarity improvements.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Sessions now show the odds of doing at least as well in the old Recruitment Points (spark) system with the same number of paid pulls, compared with the charge system, with the method explained. Account analytics compare what all sessions together give on average in each system.",
      },
    ],
    fixes: [],
  },
  {
    date: "November 7, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Recruitment Accounts can now be created on all regions except CN.",
      },
    ],
    fixes: [],
  },
  {
    date: "November 6, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.api,
        description: "Added search filters for the Global Roadmap route.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description: "Added search filters for the Global Roadmap tool.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "The MCP will now understand colors as attack/defense types, e.g. 'red' for Explosive.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "Added better documentation about available fields to the MCP tools.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.api,
        description:
          "Attributes that have defaults in user preferences will now respect those defaults when not provided.",
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "Attributes that have defaults in user preferences will now respect those defaults when not provided.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.api,
        description: "Fixed some error handling edge cases.",
      },
    ],
  },
  {
    date: "November 4, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to specify formations in a timeline. These formations will populate the Quick Student Add menu, will appear on public pages, and can be downloaded with the timeline image. Existing formations from the Formation Display tool can also be used. If a formation is created from scratch, it can be saved as a formation in the Formation Display tool as well.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to select multiple items by dragging and performing actions on them, such as rearranging, deletion, duplication, copying and pasting, etc.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added undo/redo with keyboard shortcuts.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to specify a raid (Total Assault, Grand Assault, Joint Firing Drill, Final Restriction Release, Allied Operation) for a timeline or timeline group. You can specify details such as defense type, terrain, and difficulty. Raid details will appear on public timelines/groups.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added filters for raid and raid details.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Untitled timelines can now autofill from raid details.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added highlight toggle for student cards.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Improved the appearance of item cards in the timeline editor.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Improved UX for rearranging timeline items.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Made the action button section of the timeline editor less cluttered.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Improved UI and UX of timeline and timeline group list.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Improved UX for adding timelines to a timeline group.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description: "Fixed the alignment of the star count inside stars.",
      },
    ],
  },
  {
    date: "November 2, 2026",
    features: [],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "ONCE AGAIN fixed a bug where the text to visual timeline would randomly add Swimsuit Irohas everywhere.",
      },
    ],
  },
  {
    date: "November 1, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.students,
        description: "Added Skills section to student pages.",
      },
      {
        scope: CHANGELOG_SCOPES.api,
        description: (
          <>
            Added a public API for the site. Check out the{" "}
            <a href="/developers">API documentation</a> for all the things you
            can do with it.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.mcp,
        description:
          "Completely revamped the MCP server of the site. Please note that the new MCP server requires authenication via OAuth.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "October 31, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Opponent presets can now be searched by student representative as well.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Add raid boss Nightmare Train.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description: "Add support for Simulated Aptitude Test formations.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Improved mobile optimization across the entire site.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.railroadPuzzleSolver,
        description: "Fix linebreak display bug in tile tooltips.",
      },
    ],
  },
  {
    date: "October 27, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "Added Students page and individual student pages. The Students page allows you to search, filter, and sort students based on various criteria. It also allows hot-linking your search configuration. The students page offers basic details about the student, as well as a sprite gallery and a recollection lobby viewer.",
      },
      {
        scope: CHANGELOG_SCOPES.memorialLobby,
        description: "(UPDATE) Added screenshot and fullscreen functionality.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Marked Railroad Puzzle Solver as HOT tool.",
      },
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "(UPDATE) Clicking on the Students link in the breadcrumbs of an individual student page will restore the original filters, sort options, and scroll position.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.students,
        description:
          "(UPDATE) Navigating from an individual student page to the list of students will restore the original scroll position.",
      },
    ],
  },
  {
    date: "October 23, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Removed View Agenda button from bulk screenshot import.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Improved detection of battle type and result in the screenshot importer.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a bug where the text to visual timeline would randomly add Swimsuit Irohas everywhere.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Student picker will now work when searching for a student variant with dot in the name (e.g. S.Nagisa).",
      },
    ],
  },
  {
    date: "October 19, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.roadmap,
        description: "Added Grand Assault tickets.",
      },
    ],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Fixed user menu items not being accessible on mobile devices.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Fixed mobile navigation menu not closing after navigating to a different page.",
      },
    ],
  },
  {
    date: "October 17, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.roadmap,
        description: "Added Global Roadmap resource.",
      },
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description:
          "Users can now add a passkey to their account via User Menu > Manage Account > Security.",
      },
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description:
          "Users can add two-step verification using an authenticator app to their account via User Menu > Manage Account > Security.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description: "Session duration increased from 7 days to 30 days.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Fixed text being unreadable in certain opponent preset options when using light theme.",
      },
    ],
  },
  {
    date: "October 16, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added a button that lets you import a defense team from a combat report in the PVP Counter Search tool.",
      },
      {
        scope: CHANGELOG_SCOPES.scenarioImageGenerator,
        description: (
          <>
            Added support for ruby texts. The format is{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs text-foreground">
              [ruby=Akira]Miria[/ruby]
            </code>
            , where Akira is the ruby text and Miria is the text above which it
            appears.
          </>
        ),
      },
    ],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.scenarioImageGenerator,
        description: "Fixed font weight issues in name and affiliation.",
      },
    ],
  },
  {
    date: "October 15, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added ability to merge opponent presets.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added ability to view anonymous opponents.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added ability to anonymize opponent presets.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Updated certain styles and UIs.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Improved detection of 0 damage counts in the screenshot importer.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Bulk screenshot importer will no longer match opponents by name AND student rep. Only the name matters.",
      },
    ],
  },
  {
    date: "October 10, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Updated OG images.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The order of special students no longer matter in counter team searches.",
      },
    ],
    fixes: [],
  },
  {
    date: "October 9, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added Most Effective Teams to PVP tools.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Consolidated all PVP tools into one page.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Fixed opponents not getting selected in bulk screenshot import.",
      },
    ],
  },
  {
    date: "October 8, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added Assisted mode to bulk screenshot import. This allows you to review and adjust each match before saving.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Improved reliability of the PVP screenshot data extraction engine.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Revamped UI of the formation editor in various places.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Improved appearance of counter search team input.",
      },
    ],
    fixes: [],
  },
  {
    date: "October 7, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added bulk screenshot import feature.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "PVP screenshots are processed mostly on-device now and they should be a lot more reliable.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Updated student icon of Hoshino (Armed) / Dealer.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The PVP screenshot extraction engine can now properly differentiate the Dealer and Tank forms of Hoshino (Armed).",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Fixed counter search aggregation job not completing.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Fixed a pagination bug in the PVP counter search feature.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "(UPDATE) Fixed native modules not loading.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "(UPDATE) Fixed a bug where Eimi was wrongly identified as Niko by the screenshot processing service.",
      },
    ],
  },
  {
    date: "October 4, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Improved reliability of the screenshot extraction tool.",
      },
    ],
    fixes: [],
  },
  {
    date: "October 3, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Besides specific students, it is now possible to specify student ranges and any tank in a particular striker slot.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The counter search will now also display similar defenses, which use different students with the same range or different tanks in the same slots.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          'The formation type filter in the "Teams Used by opponent" view will now persist on-device.',
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added number of encounters to individual teams used by opponents.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Changed colors and UIs of the counter search page.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a timeline item serialization bug regarding multiple targets.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Toasts on the PVP editor have been moved to the top right corner of the screen to prevent them from covering the save button.",
      },
    ],
  },
  {
    date: "October 2, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Public PVP counter search results now show video links from shared matches when available.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "When recording a match, there is now a toggle which lets you pick the last used date or today's date. This setting persists on-device.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to search for opponents in the opponent presets page.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Opponent preset page now supports pagination.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The opponent presets page and the opponent picker in the match editor will now sort opponents in the order of when they were last encountered.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Moved the save button of the match editor to the bottom right corner of the page.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Per-day PVP counts will no longer require loading all matches for that day to be accurate.",
      },
    ],
  },
  {
    date: "October 1, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added a button to search for counters directly from opponent formations, formation presets, and recorded matches.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added a button to share a counter search setup (season and defense formation). Other filters remain the same.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added a formation type filter for opponent formations.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added notice about how to change the default behavior of including matches in statistics.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to jump to a particular date in the agenda view.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "When creating matches, the last selected date will be used by default. This makes it easier to backfill older matches. The setting is saved on-device and does not sync across devices.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Fixed layout issues on smaller screen resoultions.",
      },
    ],
  },
  {
    date: "September 30, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added keyboard shortcut support to PVP macth importer.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "September 28, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added PVP Counter Search tool.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Recorded matches can now be used in PVP statistics for the PVP Counter Search tool. Previously added matches will be unaffected. This setting can be controlled at a match-level and the default state of the setting can be configured in your user account preferences.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added default visibility settings to user preferences.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added recommended preset notice.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added ability to reorder PVP seasons.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to archive PVP seasons. The season, as well as its recorded matches, will not be deleted and can be restored at any time. Matches from archived seasons may still be included in PVP statistics.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Seasons now require specifying the in-game season number. When opening an existing PVP season, you will be prompted to specify the season number if it is not already set.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Updated appearance/layout of tutorial.",
      },
    ],
    fixes: [],
  },
  {
    date: "September 27, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to specify multiple targets for a student item. This is useful for students like Swimsuit Ibuki.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "September 26, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to add teams to opponent presets without creating a PVP match record.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added Battle History page for opponents.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to save an opponent preset directly from the match editor.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "When saving a formation preset through the match editor, you can now specify the type of the formation. The default value of this option will be automatically inferred from the type of the match and whether the team belongs to you or the opponent.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added a toggle to hide days without matches from the agenda view. This can be toggled in the PVP season view as well as your user preferences.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Opponent teams will no longer display duplicates.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          'Empty text objects will be displayed as "(No Text)" to allow editing and removal.',
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "The options popover will now automatically open and the field will be focused automatically when you add a text item.",
      },
    ],
    fixes: [],
  },
  {
    date: "September 25, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Improved starter skill queueing. Initial selections and deselections should work just like in the game now.",
      },
    ],
    fixes: [],
  },
  {
    date: "September 20, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Default student level when adding students is now configurable in Preferences.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Locale switching is now route-based.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added improved 404 page.",
      },
    ],
    fixes: [],
  },
  {
    date: "September 9, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Added ability to have recruitment sessions with both permanent and limited pulls.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Updated layout of the recruitment account page.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Removed rate history graph in account analytics.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Changed colors in account analytics graphs to better represent different outcomes.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Fixed a tooltip display bug in the PU Charge Distribution graph.",
      },
    ],
  },
  {
    date: "September 6, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added per-season formation presets. These allow you to reuse attack or defense formations when recording PVP matches.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added per-season opponent presets. These allow you to identify opponents more easily when recording PVP matches. They also allow you to see the historical teams of a particular opponent. Selecting an opponent preset will automatically fill their last used team into the match editor.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Added ability to extract data about a PVP match from a screenshot using a multimodal LLM. Please note that this feature currently ONLY supports English and Japanese languages.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "The season overview page now displays an agenda-like interface for the last 7 days. Each day will display the last 3 matches by default, with an option to load the remaining matches. You may also paginate between days.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Recording a new PVP session will now autofill your formation with your last used formation.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          'By default, the match editor will not give you the option to specify the level and star/UE level of the students in the formations. An "Advanced Mode" toggle has been added to the match editor to allow you to specify these details.',
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Improved tab navigation in the match formation editor.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "Only strikers or specials can be selected in their respective slots.",
      },
      {
        scope: CHANGELOG_SCOPES.pvp,
        description:
          "It is no longer possible to select a student if they were already selected in another slot.",
      },
    ],
  },
  {
    date: "September 5, 2026",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description: "Students will now be lv.90 and 3* by default.",
      },
    ],
  },
  {
    date: "September 2, 2026",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          'Item widths in the "Dive into OCEAN!" preset are now always larger than their heights.',
      },
    ],
  },
  {
    date: "August 31, 2026",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Fixed a bug where deleting a recruitment session would result in a White Screen of Death error.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Fixed a bug where starter skill numerical labels would not render if the starter skills are in strictly ascending order.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "Sessions older than the ones already created cannot be added anymore. All sessions must be defined in chronological order. A notice has been added to indicate this.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Improved error messages.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Improved UI of the session list page on large displays.",
      },
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description:
          "JP is the only selectable game server for recruitment accounts, as the Recruitment Charge system is not available on other game servers yet. Existing accounts on other game servers will not be affected, but the server can only be changed to JP for the time being.",
      },
    ],
  },
  {
    date: "August 27, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description: "Added emblems for Hod Indoor raid.",
      },
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description:
          "Added Odyssey Maritime School as a selectable school emblem category.",
      },
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description:
          "Added the following clubs as selectable group emblem categories: Nicomedia's Troop, Publishing Department, FOX Squad, Diving Club.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          'Added inventory management preset for "Dive into OCEAN!" (Odyssey) event.',
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "August 23, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.recruitment,
        description: "Added Recruitment Tracker tool.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "August 10, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Added ability to specify custom text around formation rows.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "August 5, 2026",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Friend codes in the roster tool are now checked for validity. Existing rosters that use invalid friend codes will no longer be accessible until the roster is corrected.",
      },
      {
        scope: CHANGELOG_SCOPES.gachaRateStats,
        description: "Improved appearance of the tool on mobile devices.",
      },
    ],
  },
  {
    date: "August 4, 2026",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.raidSoreCalc,
        description: "Fixed duration of 4:30 raids being interpreted as 4:50.",
      },
      {
        scope: CHANGELOG_SCOPES.raidSoreCalc,
        description: "Added Goz to the list of raids.",
      },
    ],
    changes: [],
  },
  {
    date: "August 2, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to specify a background color for exporting timelines as PNG.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added options for PNG export background color on public-facing timeline pages, which will override the preferences specified by the timeline's creator.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added a user preference for auto-populating gifts in single-target gift inventories. When enabled, changing the total count for a specific gift will automatically set that amount as the number of gifts of that kind that you want to give to the target student. Gift inventories with multiple bond targets are unaffected by this change.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Added sorting by Name, Relationship Rank, and Level in the Quick Reorder Students modal of the Roster editor.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed \"Student's Preferences\" sorting option not being available when selecting a student on the sidebar while no gift inventory is selected or when you're logged out.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          'The "Done" button of the Quick Reorder Students modal will now be disabled if no changes were made to the order of students in the roster.',
      },
    ],
  },
  {
    date: "July 25, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.studentExpCalculator,
        description:
          "Added a Student EXP Calculator to see how many students you can level up with your owned Activity Reports.",
      },
    ],
    changes: [],
    fixes: [],
  },
  {
    date: "June 13, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Added the ability to import/export rosters to/from Justin's Planner.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Added the ability to search for students by name in the roster editor.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description: "Added quick reorder students to the roster editor.",
      },
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Added dirty state tracking and save confirmation dialog to the roster editor.",
      },
    ],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Improved stability of the dirty state tracker.",
      },
    ],
  },
  {
    date: "June 10, 2026",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description:
          "Fixed a bug where UE levels couldn't be unset properly in the roster editor.",
      },
    ],
    changes: [],
  },
  {
    date: "June 7, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.roster,
        description: (
          <>
            Added{" "}
            <Link href="/rosters" className="font-semibold underline">
              My Roster
            </Link>{" "}
            tool. You can use this tool to create and manage your rosters which
            you can share publicly. This tool requires an account.
          </>
        ),
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Fixed a bug on Firefox where certain items in student cards did not render.",
      },
    ],
    changes: [],
  },
  {
    date: "June 6, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.plana,
        description:
          "Added chat persistence to Plana AI with multiple saved conversations, message regeneration variants, and infinite scroll history.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added ability to specify number of gifts to give to a specific bond target.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description: "Updated UI of Relationship Rank Calculator tool.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Optimized database queries for Relationship Rank Calculator tool to improve page load time.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "It is now possible to select the same student as a target (i.e. self-target). This is useful for students such as Neru (School), Mika (Swimsuit), Aris (Armed), etc. who need to be activated first.",
      },
    ],
  },
  {
    date: "June 4, 2026",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.raidSoreCalc,
        description: "Added Drumbarka to the list of 4:30 minute raids.",
      },
    ],
  },
  {
    date: "May 31, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added ability to import text timelines.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Added formation type support (Normal / Final Restriction Release) with automatic fallback for older saved formations.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Added starter skill ordering with draggable controls and numeric badges on student cards.",
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description:
          "Donation box now shows recent Buy Me a Coffee supporters and donation amounts.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Starter highlighting now turns blue when the starter order goes past the starter skill threshold for the active formation type.",
      },
    ],
    fixes: [],
  },
  {
    date: "May 6, 2026",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Star/UE level can now be selected using a dedicated input instead of dropdowns.",
      },
    ],
    fixes: [],
  },
  {
    date: "May 4, 2026",
    features: [],
    changes: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed a logic error when checking if a gift target already exists.",
      },
      {
        scope: CHANGELOG_SCOPES.raidSoreCalc,
        description: "Added HP score for 3 minute Lunatic raids.",
      },
    ],
  },
  {
    date: "April 29, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.birthdays,
        description: "Added Student Birthdays page.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added top loader for page transitions.",
      },
    ],
  },
  {
    date: "April 8, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description: "Added ability to have multiple formation rows.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Completely changed the overall flow and UX of the formation display tool.",
      },
    ],
    fixes: [],
  },
  {
    date: "April 6, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to import timelines from a generated image. Note: this feature will only work with timelines that have been exported after the update.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Completely changed the overall flow and UX of the timeline visualizer tool.",
      },
    ],
    fixes: [],
  },
  {
    date: "April 4, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added pagination and search functionality to own timelines and groups.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Added pagination and search functionality to own formations.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Changed website layout.",
      },
    ],
    fixes: [],
  },
  {
    date: "March 22, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.mcp,
        description: "Added MCP server.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "March 15, 2026",
    features: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added Japanese locale option.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added ability to install the site as a PWA.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Fixed font rendering and text alignment issues.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a bug where whitespace-only trigger, notes, or text will break the image generation on Firefox.",
      },
    ],
    changes: [],
  },
  {
    date: "February 4, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: "Added Student of the Day section to home page.",
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: "Added reset info section to home page.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "January 21, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added Chemical attack type and Composite defense type.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "December 28, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description: "Added Final Restriction Release titles.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a bug where the student picker and the target student picker would overflow when there were too many different students.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description: "Added Urban Shiro & Kuro boss titles.",
      },
    ],
  },
  {
    date: "December 15, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.plana,
        description: "Adjusted certain interactions with Plana.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed premium bouquets not being marked as gifts every student loves.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Updated primary font.",
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: "Minor layout changes.",
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: (
          <>
            Removed{" "}
            <span className="text-yellow-400 font-nexon-football-gothic uppercase text-xs italic px-1 rounded-full">
              Hot
            </span>{" "}
            badge from Inventory Management tool.
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: (
          <>
            Removed{" "}
            <span className="text-red-400 font-nexon-football-gothic uppercase text-xs italic px-1 rounded-full">
              New
            </span>{" "}
            badge from Title Generator tool.
          </>
        ),
      },
    ],
  },
  {
    date: "December 8, 2025",
    features: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.backend,
        description: "Upgraded backend to use Next.js 16.",
      },
      {
        scope: CHANGELOG_SCOPES.backend,
        description: "Upgraded Prisma ORM to version 7.",
      },
      {
        scope: CHANGELOG_SCOPES.globalBanners,
        description: "Highlighted fest banners.",
      },
    ],
    fixes: [],
  },
  {
    date: "November 22, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description: "Added ability to parse raw echelon data.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to embed echelon data anywhere in the description.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "November 16, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added button to quickly load the next round in a preset.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added permalinks to inventory management presets.",
      },
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Added permalinks to inventory management save slots.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description:
          "The save slot data now will also include the selected preset and round.",
      },
    ],
  },
  {
    date: "November 14, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.raidSoreCalc,
        description: "Added Raid Score Calculator tool.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed headpat, gift, and lesson EXP breakdown not taking into account already selected gifts.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.inventoryManagement,
        description: "Updated name of the swimsuit Hyakkaryouran event preset.",
      },
      {
        scope: CHANGELOG_SCOPES.backend,
        description: "Changed database provider and connection strategy.",
      },
    ],
  },
  {
    date: "November 8, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description: "Added ability to change the width of generated titles.",
      },
    ],
    fixes: [],
    changes: [],
  },
  {
    date: "November 7, 2025",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.globalBanners,
        description: "Fixed appearance of banners with multiple rate-ups.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.globalBanners,
        description: "Updated styles of banner items.",
      },
      {
        scope: CHANGELOG_SCOPES.globalBanners,
        description: "Current banners are now highlighted.",
      },
    ],
  },
  {
    date: "November 3, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.titleGenerator,
        description: (
          <>
            <strong>New Tool:</strong> Title Generator. You can use this tool to
            generate rendered relationship rank, talent level, boss, group, and
            basic titles.{" "}
            <Link href="/title-generator" className="font-semibold underline">
              Check it out!
            </Link>
          </>
        ),
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.pvp,
        description: "Added ability to move formation items up and down.",
      },
    ],
  },
  {
    date: "October 26, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "If you're logged in, the site will prompt you to save your changes if you try to leave the page with unsaved changes.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "If you're logged in, the site will prompt you to save your changes if you try to leave the page with unsaved changes.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "The site will now prompt you to save your changes if you try to leave the page with unsaved changes.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Gift choice boxes will now be saved in your gift inventory.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed a bug where the gift breakdown would also count gifts that weren't enabled for a specific student.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Fixed trigger autofocus not working correctly.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.docs,
        description:
          "Updated documentation for the following tools: Relationship Rank Calculator, Formation Display, Timeline Visualizer, Scenario Image Generator.",
      },
    ],
  },
  {
    date: "October 25, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Added link to Terms of Service and Privacy Policy in footer.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed a bug where gift counts won't update after selecting an inventory when opening the bond calculator from a different page.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description: "Fixed gift breakdown also counting disabled gifts.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.authentication,
        description:
          "Authentication will now seamlessly happen on the page via modals. This prevents data loss when logging in after you've made changes in a tool, as it no longer requires a redirect.",
      },
    ],
  },
  {
    date: "October 24, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description: (
          <div className="flex flex-col gap-1">
            <div>
              Added gift inventory (BETA). You can now save your gift inventory
              in the cloud and use it to create bond targets, eliminating the
              need to always set up your gifts and bond progress from scratch.
            </div>

            <div className="text-xs text-muted-foreground">
              <strong>Note:</strong> This feature is only available for users
              with an account.
            </div>
          </div>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added ability to sort gifts based on the selected student's preferences.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description: "Fixed layout issues on small screens.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Fixed the site name breaking the header layout on small screens.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Enabled gifts now have a green border and a faint green background, making it easier to identify them.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Gift description popups will now have a faint yellow or purple background depending on the gift's rarity.",
      },
    ],
  },
  {
    date: "October 23, 2025",
    features: [],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.content,
        description: (
          <>
            <p>Added students:</p>

            <ul className="list-disc list-inside text-sm">
              <li>Rabu</li>
              <li>Reisa (Magical)</li>
              <li>Suzumi (Magical)</li>
            </ul>
          </>
        ),
      },
      {
        scope: CHANGELOG_SCOPES.content,
        description: (
          <>
            <p>Added upcoming banners:</p>

            <ul className="list-disc list-inside text-sm">
              <li>Hina (Swimsuit), Iori (Swimsuit), Mimori (Swimsuit)</li>
              <li>Reisa (Magical), Suzumi (Magical)</li>
            </ul>
          </>
        ),
      },
    ],
  },
  {
    date: "October 18, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added target bond rank and remaining EXP calculator + breakdown.",
      },
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Added ability to specify current and target bond EXP values.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description: "Updated Relationship Rank Calculator UI layout.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Improved changelog UI on mobile devices.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Added Spine Runtime License Agreement to Credits page.",
      },
    ],
  },
  {
    date: "October 17, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "YouTube and BiliBili links will now autoembed videos on places where Markdown formatting is supported.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Added tips and a link to a Markdown cheat sheet on places where Markdown formatting is supported.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added an edit button to own timelines and timeline groups in the publicly shareable page view.",
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Moved location of the cloud save button.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          'Renamed "Add Below" button to "Add Here" and made it so it shows up in-between items.',
      },
    ],
  },
  {
    date: "October 12, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.games,
        description: (
          <>
            Added{" "}
            <Link
              href="/games/flappy-peroro"
              className="font-semibold underline"
            >
              Flappy Peroro
            </Link>{" "}
            game.
          </>
        ),
      },
    ],
    fixes: [],
    changes: [
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Better navigation menu categories.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description: "Updated navigation menu UX for mobile devices.",
      },
    ],
  },
  {
    date: "October 9, 2025",
    features: [],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.bondCalculator,
        description:
          "Fixed a bug where gift choice boxes would always give 60 exp even if a craftable gift with 80 exp exists, or if the student doensn't have any loved gifts.",
      },
    ],
    changes: [],
  },
  {
    date: "October 5, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added ability to set notes for a student item in a timeline.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "Added ability to set a description to a timeline.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added a toggle for displaying the creator of the timeline in the shareable view.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Added timeline visualizer groups, which can include multiple timelines.",
      },
      {
        scope: CHANGELOG_SCOPES.website,
        description:
          "Added changelog page and the latest changelog entry on the homepage.",
      },
    ],
    fixes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a bug where saved preferences would override a saved timeline's settings on load.",
      },
      {
        scope: CHANGELOG_SCOPES.formationDisplay,
        description:
          "Fixed a bug where saved preferences would override a saved formation's settings on load.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Fixed a bug where the trigger autofocus feature would focus when changing certain parameters in a timeline item.",
      },
    ],
    changes: [
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description: "The text item now supports multi-line text.",
      },
      {
        scope: CHANGELOG_SCOPES.timelineVisualizer,
        description:
          "Shareable timeline links now use the /timelines/ path instead of /timeline-visualizer/.",
      },
      {
        scope: CHANGELOG_SCOPES.userCorner,
        description: (
          <div>
            The timelines page will now display a list of timeline groups
            instead of individual timelines. To see all timelines, you can click
            on the <strong>All Timelines</strong> option.
          </div>
        ),
      },
    ],
  },
  {
    date: "October 4, 2025",
    features: [
      {
        scope: CHANGELOG_SCOPES.homePage,
        description:
          "Added quick links to various tools and resources on the home page.",
      },
      {
        scope: CHANGELOG_SCOPES.homePage,
        description: "Added donation box.",
      },
    ],
    fixes: [],
    changes: [],
  },
];

type ChangelogScope = (typeof CHANGELOG_SCOPES)[keyof typeof CHANGELOG_SCOPES];

export type Change = {
  scope?: ChangelogScope;
  description: ReactNode;
};

export type ChangelogItemData = {
  date: string;
  features: Change[];
  fixes: Change[];
  changes: Change[];
};
