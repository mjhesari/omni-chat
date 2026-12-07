"use client";

import { useEffect, useRef, useState } from "react";
import type { GenerationParameters } from "@/lib/types/chat";
import { createInitialConversations } from "@/lib/adapters/mock/chat-data";
import { createInitialPrompts } from "@/lib/adapters/mock/prompt-data";
import {
  readLocalWorkspace,
  saveLocalWorkspace,
  type WorkspaceSnapshot,
} from "@/lib/adapters/local-workspace";

export function useWorkspaceStorage(
  initialDefaults: { targetId: string; parameters: GenerationParameters },
  defaultsReady: boolean,
) {
  const [conversations, setConversations] = useState(
    createInitialConversations,
  );
  const [prompts, setPrompts] = useState(createInitialPrompts);
  const [activeId, setActiveId] = useState("initial");
  const [storageReady, setStorageReady] = useState(false);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [storageError, setStorageError] = useState("");
  const initialized = useRef(false);

  useEffect(() => {
    if (!defaultsReady || initialized.current) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      initialized.current = true;
      try {
        const saved = readLocalWorkspace();
        if (saved) {
          setConversations(saved.conversations);
          setPrompts(saved.prompts);
          setActiveId(saved.activeId);
        } else {
          setConversations(
            createInitialConversations().map((conversation) =>
              conversation.id === "initial"
                ? {
                    ...conversation,
                    targetId: initialDefaults.targetId,
                    parameters: { ...initialDefaults.parameters },
                  }
                : conversation,
            ),
          );
        }
      } catch {
        setStorageBlocked(true);
        setStorageError(
          "خواندن اطلاعات این مرورگر ممکن نشد. تغییرات این نشست موقت‌اند؛ دادهٔ قبلی بازنویسی نمی‌شود.",
        );
      }
      setStorageReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [defaultsReady, initialDefaults]);

  useEffect(() => {
    if (!storageReady || storageBlocked) return;
    const snapshot: WorkspaceSnapshot = {
      version: 1,
      conversations,
      activeId,
      prompts,
    };
    function save() {
      try {
        saveLocalWorkspace(snapshot);
        setStorageError("");
      } catch {
        setStorageError(
          "ذخیره در این مرورگر ناموفق بود. تغییرات فعلاً در همین نشست باقی می‌مانند.",
        );
      }
    }
    const timer = setTimeout(save, 300);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [storageReady, storageBlocked, conversations, activeId, prompts]);

  function retryStorage() {
    if (storageBlocked) return;
    try {
      saveLocalWorkspace({ version: 1, conversations, activeId, prompts });
      setStorageError("");
    } catch {
      setStorageError(
        "ذخیره هنوز ممکن نیست. فضای مرورگر یا مجوز ذخیره‌سازی را بررسی کنید.",
      );
    }
  }

  return {
    conversations,
    setConversations,
    prompts,
    setPrompts,
    activeId,
    setActiveId,
    storageReady,
    storageBlocked,
    storageError,
    retryStorage,
  };
}
