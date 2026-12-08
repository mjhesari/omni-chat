"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createChatAdapter } from "@/lib/adapters";
import { AdapterError } from "@/lib/adapters/errors";
import { prototypeWorkspace } from "@/lib/adapters/prototype";
import { createEmptyConversation } from "@/lib/conversation";
import type {
  Attachment,
  ChatMessage,
  ChatTarget,
  Conversation,
  GenerationParameters,
  MockScenario,
} from "@/lib/types/chat";
import type { PromptTemplate } from "@/lib/types/prompt";
import { useWorkspaceStorage } from "./use-workspace-storage";
import { useModelFavorites } from "./use-model-favorites";
import { useComboWorkspace } from "@/features/combos/use-combo-workspace";
import { comboToTarget } from "@/lib/combo-utils";
import type { ComboDraft, ComboSaveResult } from "@/lib/types/combo";
import { usePreferences } from "@/features/settings/preferences-provider";
import { validGenerationParameters } from "@/lib/generation";

function useChatState(
  mode: "mock" | "gateway",
  managementMode: "mock" | "gateway",
) {
  const chatAdapter = useMemo(() => createChatAdapter(mode), [mode]);
  const favorites = useModelFavorites();
  const comboWorkspace = useComboWorkspace();
  const { preferences, ready: preferencesReady } = usePreferences();
  const [baseTargets, setTargets] = useState<ChatTarget[]>([]);
  const targets =
    mode === "gateway"
      ? baseTargets
      : [
          ...baseTargets.filter((item) => item.kind === "model"),
          ...(mode === "mock" ? comboWorkspace.combos.map(comboToTarget) : []),
        ];
  const [catalogStatus, setCatalogStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const preferredTarget = targets.find(
    (item) =>
      item.id === preferences.defaultTargetId && item.status === "available",
  );
  const initialDefaults = useMemo(
    () => ({
      targetId:
        preferredTarget?.id ??
        (mode === "gateway"
          ? (baseTargets[0]?.id ?? "")
          : prototypeWorkspace.defaultTargetId),
      parameters: preferences.generation,
    }),
    [preferredTarget?.id, preferences.generation, baseTargets, mode],
  );
  const {
    conversations,
    setConversations,
    activeId,
    setActiveId,
    prompts,
    setPrompts,
    storageReady,
    storageBlocked,
    storageError,
    retryStorage,
  } = useWorkspaceStorage(
    initialDefaults,
    preferencesReady &&
      catalogStatus !== "loading" &&
      comboWorkspace.combosReady,
    mode,
  );
  const [scenario, setScenario] = useState<MockScenario>("normal");
  const [catalogError, setCatalogError] = useState("");
  const running = useRef<{
    controller: AbortController;
    conversationId: string;
    messageId: string;
  } | null>(null);
  const active = conversations.find(
    (conversation) => conversation.id === activeId,
  )!;
  const target = targets.find((item) => item.id === active.targetId);
  const streaming = active.messages.some(
    (message) => message.status === "streaming",
  );

  useEffect(() => {
    const controller = new AbortController();
    chatAdapter
      .listTargets(controller.signal)
      .then((result) => {
        setTargets(result);
        setCatalogError("");
        setCatalogStatus("ready");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCatalogStatus("error");
          setCatalogError(
            error instanceof AdapterError
              ? error.message
              : "دریافت فهرست مدل‌ها ناموفق بود.",
          );
        }
      });
    return () => controller.abort();
  }, [catalogAttempt, chatAdapter]);

  useEffect(
    () => () => {
      running.current?.controller.abort();
    },
    [],
  );

  function updateConversation(
    id: string,
    update: (conversation: Conversation) => Conversation,
  ) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id
          ? { ...update(conversation), updatedAt: new Date().toISOString() }
          : conversation,
      ),
    );
  }

  function updateActive(update: Partial<Conversation>) {
    updateConversation(activeId, (conversation) => ({
      ...conversation,
      ...update,
    }));
  }

  function stop() {
    const request = running.current;
    if (!request) return;
    running.current = null;
    request.controller.abort();
    updateConversation(request.conversationId, (conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) =>
        message.id === request.messageId
          ? { ...message, status: "stopped" }
          : message,
      ),
    }));
  }

  async function generate(history: ChatMessage[], conversationId: string) {
    if (
      running.current ||
      !storageReady ||
      !target ||
      target.status !== "available" ||
      catalogStatus !== "ready" ||
      !comboWorkspace.combosReady
    )
      return;
    const controller = new AbortController();
    const messageId = crypto.randomUUID();
    const request = { controller, conversationId, messageId };
    running.current = request;
    const assistant: ChatMessage = {
      id: messageId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      status: "streaming",
      targetId: target.id,
      source: mode,
    };
    updateConversation(conversationId, (conversation) => ({
      ...conversation,
      messages: [...history, assistant],
    }));
    const requestScenario = scenario;
    setScenario("normal");
    try {
      for await (const chunk of chatAdapter.streamResponse(
        {
          target,
          messages: history,
          parameters: active.parameters,
        },
        controller.signal,
        { scenario: requestScenario },
      )) {
        if (running.current !== request) return;
        updateConversation(conversationId, (conversation) => ({
          ...conversation,
          messages: conversation.messages.map((message) =>
            message.id === messageId
              ? { ...message, content: message.content + chunk }
              : message,
          ),
        }));
      }
      if (running.current !== request) return;
      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: conversation.messages.map((message) =>
          message.id === messageId
            ? { ...message, status: "complete" }
            : message,
        ),
      }));
    } catch (error) {
      if (controller.signal.aborted || running.current !== request) return;
      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        messages: conversation.messages.map((message) =>
          message.id === messageId
            ? {
                ...message,
                status: "error",
                error:
                  error instanceof AdapterError ||
                  (mode === "mock" && error instanceof Error)
                    ? error.message
                    : "تولید پاسخ ناموفق بود.",
              }
            : message,
        ),
      }));
    } finally {
      if (running.current === request) running.current = null;
    }
  }

  function send() {
    const content = active.draft.trim();
    if (
      !content ||
      !storageReady ||
      running.current ||
      !target ||
      target.status !== "available" ||
      catalogStatus !== "ready" ||
      !comboWorkspace.combosReady
    )
      return;
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      attachments: active.attachments,
      status: "complete",
      createdAt: new Date().toISOString(),
    };
    const history = [...active.messages, message];
    updateActive({
      draft: "",
      attachments: [],
      title:
        active.messages.length === 0 && !active.titleEdited
          ? content.slice(0, 38)
          : active.title,
    });
    void generate(history, activeId);
  }

  function regenerate(messageId: string) {
    if (running.current) return;
    const index = active.messages.findIndex(
      (message) => message.id === messageId && message.role === "assistant",
    );
    if (index < 1 || index !== active.messages.length - 1) return;
    // Retry/regenerate only the latest assistant turn, preserving prior history.
    void generate(active.messages.slice(0, index), activeId);
  }

  function editMessage(messageId: string, content: string) {
    if (
      !content.trim() ||
      running.current ||
      !target ||
      target.status !== "available"
    )
      return;
    const index = active.messages.findIndex(
      (message) => message.id === messageId && message.role === "user",
    );
    if (index < 0) return;
    const history = [
      ...active.messages.slice(0, index),
      { ...active.messages[index], content: content.trim() },
    ];
    if (index === 0 && !active.titleEdited)
      updateActive({ title: content.trim().slice(0, 38) });
    void generate(history, activeId);
  }

  function newConversation() {
    if (!storageReady || !preferencesReady) return;
    stop();
    const empty = conversations.find(
      (conversation) =>
        !conversation.archived &&
        !conversation.titleEdited &&
        conversation.messages.length === 0 &&
        conversation.targetId === initialDefaults.targetId &&
        JSON.stringify(conversation.parameters) ===
          JSON.stringify(initialDefaults.parameters) &&
        !conversation.draft &&
        conversation.attachments.length === 0,
    );
    if (empty) {
      setActiveId(empty.id);
      return;
    }
    const id = crypto.randomUUID();
    setConversations((current) => [
      createEmptyConversation(
        id,
        new Date().toISOString(),
        initialDefaults.targetId,
        initialDefaults.parameters,
      ),
      ...current,
    ]);
    setActiveId(id);
  }

  function deactivateConversation(id: string, remove: boolean) {
    if (running.current?.conversationId === id) stop();
    const remaining = conversations.filter(
      (conversation) => conversation.id !== id,
    );
    const replacement =
      remaining.find((conversation) => !conversation.archived) ??
      createEmptyConversation(
        crypto.randomUUID(),
        new Date().toISOString(),
        initialDefaults.targetId,
        initialDefaults.parameters,
      );
    setConversations((current) => {
      const updated = remove
        ? current.filter((conversation) => conversation.id !== id)
        : current.map((conversation) =>
            conversation.id === id
              ? {
                  ...conversation,
                  archived: true,
                  updatedAt: new Date().toISOString(),
                }
              : conversation,
          );
      return updated.some((conversation) => conversation.id === replacement.id)
        ? updated
        : [replacement, ...updated];
    });
    if (activeId === id) setActiveId(replacement.id);
  }

  function savePrompt(
    value: Pick<
      PromptTemplate,
      "title" | "description" | "content" | "category"
    >,
    id?: string,
  ) {
    if (
      !value.title.trim() ||
      value.title.trim().length > 80 ||
      !value.content.trim() ||
      value.content.length > 12000 ||
      value.description.length > 200
    )
      return;
    const saved: PromptTemplate = {
      ...value,
      title: value.title.trim(),
      description: value.description.trim(),
      content: value.content,
      id: id ?? crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    };
    setPrompts((current) =>
      id
        ? current.map((prompt) => (prompt.id === id ? saved : prompt))
        : [saved, ...current],
    );
  }

  function startFromPrompt(content: string) {
    if (!storageReady || !preferencesReady) return;
    stop();
    const id = crypto.randomUUID();
    const conversation = {
      ...createEmptyConversation(
        id,
        new Date().toISOString(),
        initialDefaults.targetId,
        initialDefaults.parameters,
      ),
      draft: content,
    };
    setConversations((current) => [conversation, ...current]);
    setActiveId(id);
  }

  function startWithTarget(targetId: string): boolean {
    if (
      (mode !== "mock" && managementMode !== "gateway") ||
      catalogStatus !== "ready" ||
      !storageReady ||
      !comboWorkspace.combosReady ||
      running.current ||
      !targets.some(
        (item) => item.id === targetId && item.status === "available",
      )
    )
      return false;
    const id = crypto.randomUUID();
    setConversations((current) => [
      createEmptyConversation(
        id,
        new Date().toISOString(),
        targetId,
        initialDefaults.parameters,
      ),
      ...current,
    ]);
    setActiveId(id);
    return true;
  }

  return {
    mode,
    managementMode,
    catalogError,
    conversations,
    active,
    targets: targets.map((item) =>
      item.kind === "model"
        ? { ...item, favorite: favorites.favoriteIds.includes(item.id) }
        : item,
    ),
    ...favorites,
    ...comboWorkspace,
    saveCombo: (draft: ComboDraft, id?: string): ComboSaveResult =>
      running.current
        ? {
            ok: false,
            errors: { form: "ابتدا پاسخ در حال تولید را متوقف کنید." },
          }
        : comboWorkspace.saveCombo(draft, id),
    target,
    streaming,
    catalogStatus,
    scenario,
    prompts,
    storageReady,
    storageBlocked,
    storageError,
    retryStorage,
    setScenario,
    send,
    stop,
    regenerate,
    editMessage,
    newConversation,
    savePrompt,
    startFromPrompt,
    startWithTarget,
    deletePrompt: (id: string) =>
      setPrompts((current) => current.filter((prompt) => prompt.id !== id)),
    renameConversation: (id: string, title: string) => {
      if (title.trim() && title.trim().length <= 80)
        updateConversation(id, (conversation) => ({
          ...conversation,
          title: title.trim(),
          titleEdited: true,
        }));
    },
    togglePin: (id: string) =>
      updateConversation(id, (conversation) => ({
        ...conversation,
        pinned: !conversation.pinned,
      })),
    archiveConversation: (id: string) => deactivateConversation(id, false),
    deleteConversation: (id: string) => deactivateConversation(id, true),
    restoreConversation: (id: string) =>
      updateConversation(id, (conversation) => ({
        ...conversation,
        archived: false,
      })),
    retryCatalog: () => {
      setCatalogStatus("loading");
      setCatalogAttempt((attempt) => attempt + 1);
    },
    selectConversation: (id: string) => {
      if (
        conversations.some(
          (conversation) => conversation.id === id && !conversation.archived,
        )
      ) {
        stop();
        setActiveId(id);
      }
    },
    selectTarget: (id: string) => {
      if (
        storageReady &&
        !running.current &&
        targets.some((item) => item.id === id && item.status === "available")
      )
        updateActive({ targetId: id });
    },
    setDraft: (draft: string) => {
      if (storageReady) updateActive({ draft });
    },
    setAttachments: (attachments: Attachment[]) => {
      if (storageReady) updateActive({ attachments });
    },
    setParameters: (parameters: GenerationParameters) => {
      if (
        storageReady &&
        !running.current &&
        validGenerationParameters(parameters)
      )
        updateActive({ parameters });
    },
  };
}

const ChatContext = createContext<ReturnType<typeof useChatState> | null>(null);

export function ChatProvider({
  children,
  mode = "mock",
  managementMode = "mock",
}: {
  children: ReactNode;
  mode?: "mock" | "gateway";
  managementMode?: "mock" | "gateway";
}) {
  const chat = useChatState(mode, managementMode);
  return <ChatContext.Provider value={chat}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error("Chat components must be inside ChatProvider.");
  return chat;
}
