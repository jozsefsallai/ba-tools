const DEFAULT_FADE_TIME = 1000;

export type ScenarioScriptCommand =
  | {
      type: "CHARA_CREATE";
      id: string;
    }
  | {
      type: "CHARA_SPRITE";
      id: string;
      expression: string;
      url: string;
    }
  | {
      type: "FADE_IN";
      time: number;
    }
  | {
      type: "FADE_OUT";
      time: number;
    }
  | {
      type: "CHARA_SET";
      id: string;
      x?: number;
      y?: number;
      scale?: number;
      darken?: boolean;
      hologram?: boolean;
    }
  | {
      type: "CHARA_FADE_IN";
      id: string;
      time: number;
    }
  | {
      type: "WAIT";
      time: number;
    }
  | {
      type: "NAME";
      name: string;
    }
  | {
      type: "AFFILIATION";
      affiliation: string;
    }
  | {
      type: "CLEAR_NAME";
    }
  | {
      type: "CLEAR_AFFILIATION";
    }
  | {
      type: "CHARA_EXPR";
      id: string;
      expression: string;
    }
  | {
      type: "CHARA_MOVE";
      id: string;
      x?: number;
      y?: number;
      time?: number;
    }
  | {
      type: "INPUT";
    }
  | {
      type: "CLEAR_MESSAGE";
    }
  | {
      type: "MESSAGE";
      message: string;
    };

export type ScenarioScriptEvent = {
  id: string;
  commands: ScenarioScriptCommand[];
};

export type ScenarioScriptParseError = {
  line: number;
  message: string;
};

export type ScenarioScriptParseResult = {
  events: ScenarioScriptEvent[];
  errors: ScenarioScriptParseError[];
};

type ParsedLine =
  | ScenarioScriptCommand
  | {
      error: string;
    };

function parseTimeArgument(raw: string | undefined): number | undefined {
  if (!raw) {
    return undefined;
  }

  const value = raw.startsWith("time:")
    ? Number.parseInt(raw.slice(5), 10)
    : Number.parseInt(raw, 10);

  return Number.isNaN(value) ? undefined : value;
}

function parseCharaSet(id: string, options: string[]): ScenarioScriptCommand {
  const command: ScenarioScriptCommand = {
    type: "CHARA_SET",
    id,
  };

  for (const part of options) {
    if (part.startsWith("x:")) {
      command.x = Number.parseFloat(part.slice(2));
    } else if (part.startsWith("y:")) {
      command.y = Number.parseFloat(part.slice(2));
    } else if (part.startsWith("scale:")) {
      command.scale = Number.parseFloat(part.slice(6));
    } else if (part.startsWith("darken:")) {
      command.darken = part === "darken:true" || part === "darken:1";
    } else if (part.startsWith("hologram:")) {
      command.hologram = part === "hologram:true" || part === "hologram:1";
    }
  }

  return command;
}

function parseCharaMove(id: string, options: string[]): ScenarioScriptCommand {
  const command: ScenarioScriptCommand = {
    type: "CHARA_MOVE",
    id,
  };

  for (const part of options) {
    if (part.startsWith("x:")) {
      command.x = Number.parseFloat(part.slice(2));
    } else if (part.startsWith("y:")) {
      command.y = Number.parseFloat(part.slice(2));
    } else if (part.startsWith("time:")) {
      command.time = Number.parseInt(part.slice(5), 10);
    }
  }

  return command;
}

function parseLine(line: string): ParsedLine {
  const parts = line.split(" ");
  const rawCommand = parts[0];

  switch (rawCommand) {
    case "CHARA_CREATE": {
      const id = parts[1];

      if (!id) {
        return {
          error: "CHARA_CREATE command requires an ID.",
        };
      }

      return {
        type: "CHARA_CREATE",
        id,
      };
    }

    case "CHARA_SPRITE": {
      const id = parts[1];
      const expression = parts[2];
      const url = parts.slice(3).join(" ");

      if (!id || !expression || !url) {
        return {
          error:
            "CHARA_SPRITE command requires an ID, an expression, and a URL.",
        };
      }

      return {
        type: "CHARA_SPRITE",
        id,
        expression,
        url,
      };
    }

    case "FADE_IN":
    case "FADE_OUT":
      return {
        type: rawCommand,
        time: parseTimeArgument(parts[1]) ?? DEFAULT_FADE_TIME,
      };

    case "CHARA_SET": {
      const id = parts[1];

      if (!id) {
        return {
          error: "CHARA_SET command requires an ID.",
        };
      }

      return parseCharaSet(id, parts.slice(2));
    }

    case "CHARA_FADE_IN": {
      const id = parts[1];

      if (!id) {
        return {
          error: "CHARA_FADE_IN command requires an ID.",
        };
      }

      return {
        type: "CHARA_FADE_IN",
        id,
        time: parseTimeArgument(parts[2]) ?? DEFAULT_FADE_TIME,
      };
    }

    case "WAIT": {
      const time = Number.parseInt(parts[1], 10);

      if (Number.isNaN(time)) {
        return {
          error: "WAIT command requires a valid time in milliseconds.",
        };
      }

      return {
        type: "WAIT",
        time,
      };
    }

    case "NAME": {
      const name = parts.slice(1).join(" ");

      if (!name) {
        return {
          error: "NAME command requires a name.",
        };
      }

      return {
        type: "NAME",
        name,
      };
    }

    case "AFFILIATION": {
      const affiliation = parts.slice(1).join(" ");

      if (!affiliation) {
        return {
          error: "AFFILIATION command requires an affiliation.",
        };
      }

      return {
        type: "AFFILIATION",
        affiliation,
      };
    }

    case "CHARA_EXPR": {
      const id = parts[1];
      const expression = parts.slice(2).join(" ");

      if (!id || !expression) {
        return {
          error: "CHARA_EXPR command requires an ID and an expression.",
        };
      }

      return {
        type: "CHARA_EXPR",
        id,
        expression,
      };
    }

    case "CHARA_MOVE": {
      const id = parts[1];

      if (!id) {
        return {
          error: "CHARA_MOVE command requires an ID.",
        };
      }

      return parseCharaMove(id, parts.slice(2));
    }

    case "CLEAR_NAME":
    case "CLEAR_AFFILIATION":
    case "INPUT":
    case "CLEAR_MESSAGE":
      return {
        type: rawCommand,
      };

    // Any line that isn't a command is dialogue.
    default:
      return {
        type: "MESSAGE",
        message: line,
      };
  }
}

// A script is a list of events: each starts with a `#<id>` line and runs
// until the next one or an empty line.
export function parseScenarioScript(script: string): ScenarioScriptParseResult {
  const events: ScenarioScriptEvent[] = [];
  const errors: ScenarioScriptParseError[] = [];

  let current: ScenarioScriptEvent | null = null;

  const lines = script.split("\n");

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const lineNumber = lineIndex + 1;
    const trimmedLine = lines[lineIndex].trim();

    if (!trimmedLine) {
      if (current) {
        events.push(current);
        current = null;
      }

      continue;
    }

    if (trimmedLine.startsWith("#")) {
      if (current) {
        events.push(current);
      }

      current = {
        id: trimmedLine.slice(1).trim(),
        commands: [],
      };

      continue;
    }

    if (!current) {
      errors.push({
        line: lineNumber,
        message: "No event to attach command to. Start one with #<id>.",
      });

      continue;
    }

    const parsed = parseLine(trimmedLine);

    if ("error" in parsed) {
      errors.push({
        line: lineNumber,
        message: parsed.error,
      });
    } else {
      current.commands.push(parsed);
    }
  }

  if (current) {
    events.push(current);
  }

  return {
    events,
    errors,
  };
}
