import type {
  BeforeAgentStartEventResult,
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
} from "@earendil-works/pi-coding-agent";
import imagePaste, { type ImagePasteConfig } from "../src/index.ts";

/**
 * A fake pi API for tests. It stands in for pi at the extension's public seam:
 * it captures the registrations the extension makes (event handlers, message
 * and entry renderers) and the calls it makes back (custom messages sent,
 * entries appended, notifications), and it drives the handlers the way pi
 * drives them (session start, terminal paste, input, before-agent-start).
 *
 * Tests assert on what pi and the model would receive through this harness,
 * never on the extension's internal state.
 */

export interface SentMessage {
  message: {
    customType: string;
    content: string;
    display?: boolean;
    details?: unknown;
  };
  options?: { triggerTurn?: boolean; deliverAs?: "steer" | "followUp" | "nextTurn" };
}

export interface AppendedEntry {
  customType: string;
  data?: unknown;
}

export interface Notification {
  message: string;
  type?: "info" | "warning" | "error";
}

type Handler = (event: never, ctx: ExtensionContext) => unknown;
type TerminalInputHandler = (data: string) => { consume?: boolean; data?: string } | undefined;

const PASTE_START = "\x1b[200~";
const PASTE_END = "\x1b[201~";

export interface FakePiOptions {
  /** Working directory handed to the extension, as pi hands its own. */
  cwd: string;
  /** Extension configuration. The custom editor defaults to off in tests. */
  config?: ImagePasteConfig;
  /** Whether the agent is idle when a handler runs. Defaults to idle. */
  idle?: boolean;
}

export function createFakePi(options: FakePiOptions) {
  const handlers = new Map<string, Handler[]>();
  const messageRenderers = new Map<string, unknown>();
  const entryRenderers = new Map<string, unknown>();
  const sentMessages: SentMessage[] = [];
  const appendedEntries: AppendedEntry[] = [];
  const notifications: Notification[] = [];
  const widgets = new Map<string, unknown>();
  let terminalInputHandler: TerminalInputHandler | undefined;
  let editorFactory: unknown;
  let idle = options.idle ?? true;

  const api = {
    on(event: string, handler: Handler) {
      const registered = handlers.get(event) ?? [];
      registered.push(handler);
      handlers.set(event, registered);
    },
    registerMessageRenderer(customType: string, renderer: unknown) {
      messageRenderers.set(customType, renderer);
    },
    // Pi's entry renderer registration, captured for the transcript-only
    // preview work. The installed pi types do not name it yet, so the fake
    // accepts it beyond the typed ExtensionAPI surface.
    registerEntryRenderer(customType: string, renderer: unknown) {
      entryRenderers.set(customType, renderer);
    },
    sendMessage(message: SentMessage["message"], opts?: SentMessage["options"]) {
      sentMessages.push({ message, options: opts });
    },
    appendEntry(customType: string, data?: unknown) {
      appendedEntries.push({ customType, data });
    },
  };

  const config: ImagePasteConfig = {
    ...options.config,
    customEditor: { enabled: false, ...options.config?.customEditor },
  };
  imagePaste(api as unknown as ExtensionAPI, config);

  const context = {
    hasUI: true,
    cwd: options.cwd,
    isIdle: () => idle,
    signal: undefined,
    abort: () => {},
    hasPendingMessages: () => false,
    shutdown: () => {},
    getContextUsage: () => undefined,
    compact: () => {},
    getSystemPrompt: () => "",
    model: undefined,
    modelRegistry: {},
    sessionManager: { getEntries: () => [] },
    ui: {
      notify: (message: string, type?: Notification["type"]) => {
        notifications.push({ message, type });
      },
      onTerminalInput: (handler: TerminalInputHandler) => {
        terminalInputHandler = handler;
        return () => {
          if (terminalInputHandler === handler) terminalInputHandler = undefined;
        };
      },
      setWidget: (key: string, content: unknown) => {
        widgets.set(key, content);
      },
      setEditorComponent: (factory: unknown) => {
        editorFactory = factory;
      },
      getEditorComponent: () => editorFactory,
      setEditorText: () => {},
      getEditorText: () => "",
      pasteToEditor: () => {},
      setStatus: () => {},
      setWorkingMessage: () => {},
      setWorkingVisible: () => {},
      setTitle: () => {},
    },
  } as unknown as ExtensionContext;

  async function drive(eventType: string, event: unknown): Promise<unknown> {
    const registered = handlers.get(eventType) ?? [];
    if (registered.length === 0) {
      throw new Error(`fake pi: no handler registered for "${eventType}"`);
    }
    let result: unknown;
    for (const handler of registered) {
      const value = await (handler as (e: unknown, ctx: ExtensionContext) => unknown)(
        event,
        context,
      );
      if (value !== undefined) result = value;
    }
    return result;
  }

  return {
    context,
    messageRenderers,
    entryRenderers,
    sentMessages,
    appendedEntries,
    notifications,
    widgets,

    setIdle(next: boolean) {
      idle = next;
    },

    /** Fire session_start the way pi does after loading the extension. */
    async startSession() {
      await drive("session_start", { type: "session_start", reason: "startup" });
    },

    /**
     * Paste text into the terminal the way a terminal bracketed paste
     * arrives. Returns what pi would pass on after the handler runs, which
     * is where a pasted image path has already become a placeholder.
     */
    paste(text: string) {
      if (!terminalInputHandler) {
        throw new Error(
          "fake pi: no terminal input handler captured; the extension must be started with the custom editor disabled",
        );
      }
      return terminalInputHandler(`${PASTE_START}${text}${PASTE_END}`);
    },

    /** Submit input the way pi fires the input event for a person. */
    async input(
      text: string,
      inputOptions: { source?: InputEvent["source"]; images?: InputEvent["images"] } = {},
    ): Promise<InputEventResult | undefined> {
      return (await drive("input", {
        type: "input",
        text,
        source: inputOptions.source ?? "interactive",
        images: inputOptions.images,
      })) as InputEventResult | undefined;
    },

    /** Fire before_agent_start the way pi does before the agent loop runs. */
    async beforeAgentStart(prompt: string): Promise<BeforeAgentStartEventResult | undefined> {
      return (await drive("before_agent_start", {
        type: "before_agent_start",
        prompt,
        systemPrompt: "",
        systemPromptOptions: {},
      })) as BeforeAgentStartEventResult | undefined;
    },
  };
}

export type FakePi = ReturnType<typeof createFakePi>;
