import util from "node:util";

if (!(util as any).isObject) {
  (util as any).isObject = (arg: any) =>
    arg !== null && typeof arg === "object";
}

if (!(util as any).isFunction) {
  (util as any).isFunction = (arg: any) =>
    typeof arg === "function";
}

import {
  GlobalKeyboardListener,
  IGlobalKeyEvent,
} from "node-global-key-listener";

import { keyboard, Key } from "@nut-tree-fork/nut-js";

keyboard.config.autoDelayMs = 0;

const listener = new GlobalKeyboardListener();

const SNIP_TRIGGER = "nvme>";

let rollingBuffer = "";
let commandBuffer = "";
let tracking = false;
let isReplacing = false;

interface Snippets {
  [key: string]: string;
}

const snippets: Snippets = {
  email: "name@gmail.com",
  test: "got to test",
};

function resetState() {
  tracking = false;
  commandBuffer = "";
}

async function replaceText(
  original: string,
  replacement: string
) {
  isReplacing = true;

  try {
    // delete typed text
    for (let i = 0; i < original.length + 1; i++) {
      // +1 for SPACE
      await keyboard.type(Key.Backspace);
    }

    // type replacement
    await keyboard.type(replacement);
  } catch (err) {
    console.error(err);
  } finally {
    isReplacing = false;
  }
}

listener.addListener(async (e: IGlobalKeyEvent, down) => {
  if (isReplacing) return;

  if (e.state !== "DOWN") return;

  if (!e.name) return;

  // -----------------------------
  // ABORT KEYS
  // -----------------------------
  const abortKeys = [
    "LEFT",
    "RIGHT",
    "UP",
    "DOWN",
    "TAB",
    "ESCAPE",
    "ENTER",
    "RETURN",
  ];

  if (abortKeys.includes(e.name)) {
    resetState();
    rollingBuffer = "";
    return;
  }

  // -----------------------------
  // BACKSPACE
  // -----------------------------
  if (e.name === "BACKSPACE") {
    if (tracking) {
      if (commandBuffer.length > 0) {
        commandBuffer = commandBuffer.slice(0, -1);
      } else {
        resetState();
      }
    }

    rollingBuffer = rollingBuffer.slice(0, -1);

    return;
  }

  // -----------------------------
  // SPACE = EXECUTE
  // -----------------------------
  if (e.name === "SPACE") {
    if (tracking) {
      const key = commandBuffer.trim().toLowerCase();

      const snippet = snippets[key];

      if (snippet) {
        await replaceText(
          `${SNIP_TRIGGER}${commandBuffer}`,
          snippet
        );
      }

      resetState();
    }

    rollingBuffer += " ";
    return;
  }

  // -----------------------------
  // CHARACTER NORMALIZATION
  // -----------------------------
  let char = "";

  if (e.name === "DOT") {
    if (down["LEFT SHIFT"] || down["RIGHT SHIFT"]) {
      char = ">";
    } else {
      char = ".";
    }
  } else if (e.name.length === 1) {
    char = e.name.toLowerCase();
  }

  if (!char) return;

  // -----------------------------
  // TRACKING MODE
  // -----------------------------
  if (tracking) {
    commandBuffer += char;
    return;
  }

  // -----------------------------
  // NORMAL BUFFER MODE
  // -----------------------------
  rollingBuffer += char;

  // keep memory small
  if (rollingBuffer.length > 30) {
    rollingBuffer = rollingBuffer.slice(-30);
  }

  // trigger detection
  if (rollingBuffer.endsWith(SNIP_TRIGGER)) {
    tracking = true;
    commandBuffer = "";
    console.log("Trigger detected");
  }
});

console.log("Listening globally...");