import type {
  ChatTarget,
  Conversation,
  GenerationParameters,
} from "@/lib/types/chat";
import { comboToTarget, mockCombos } from "./combo-data";

import { defaultParameters } from "@/lib/generation";
export { defaultParameters } from "@/lib/generation";
export const defaultTargetId = "mock/sonnet";

export function createEmptyConversation(
  id: string,
  timestamp: string,
  targetId = defaultTargetId,
  parameters: GenerationParameters = defaultParameters,
): Conversation {
  return {
    id,
    title: "چت جدید",
    createdAt: timestamp,
    updatedAt: timestamp,
    pinned: false,
    archived: false,
    messages: [],
    targetId,
    parameters: { ...parameters },
    draft: "",
    attachments: [],
  };
}

export const mockTargets: ChatTarget[] = [
  {
    id: defaultTargetId,
    name: "Sonnet Demo",
    kind: "model",
    provider: "Anthropic",
    status: "available",
    favorite: true,
    description: "نمونهٔ نمایشی برای نوشتن و ایده‌پردازی",
    capabilities: ["متن", "کد"],
  },
  {
    id: "mock/gpt",
    name: "GPT Demo",
    kind: "model",
    provider: "OpenAI",
    status: "available",
    favorite: true,
    description: "نمونهٔ نمایشی برای کارهای روزمره",
    capabilities: ["متن", "کد"],
  },
  {
    id: "mock/gemini",
    name: "Gemini Demo",
    kind: "model",
    provider: "Google",
    status: "available",
    description: "نمونهٔ نمایشی برای تحلیل متن",
    capabilities: ["متن"],
  },
  {
    id: "mock/offline",
    name: "Offline Demo",
    kind: "model",
    provider: "Local",
    status: "unavailable",
    description: "نمونهٔ مدل خارج از دسترس",
    capabilities: [],
  },
  {
    id: "mock/community",
    name: "Community model",
    kind: "model",
    provider: "Unknown",
    status: "unknown",
    description: "اطلاعات و قابلیت‌های این نمونه نامشخص است",
    capabilities: [],
  },
  ...mockCombos.map(comboToTarget),
];

export const promptStarters = [
  {
    id: "write",
    title: "یک ایده را پرورش بده",
    description: "برای شروع یک پروژه، ایده پیدا کنیم",
    prompt: "برای یک پروژهٔ شخصی خلاقانه سه ایده پیشنهاد بده.",
  },
  {
    id: "code",
    title: "با هم کد بنویسیم",
    description: "یک مسئله را قدم‌به‌قدم حل کنیم",
    prompt: "یک نمونه کد TypeScript برای یک تابع جمع بنویس و توضیح بده.",
  },
  {
    id: "plan",
    title: "یک برنامهٔ روشن بساز",
    description: "کارهای پیچیده را به قدم‌های کوچک تبدیل کنیم",
    prompt: "برای یادگیری یک مهارت جدید، یک برنامهٔ ساده بنویس.",
  },
];

export function createInitialConversations(): Conversation[] {
  return [
    createEmptyConversation("initial", "2026-01-01T12:00:00Z"),
    {
      id: "sample-code",
      title: "اولین قدم با TypeScript",
      createdAt: "2026-01-01T12:00:00Z",
      updatedAt: "2026-01-01T12:00:01Z",
      pinned: false,
      archived: false,
      targetId: "mock/gpt",
      parameters: { ...defaultParameters },
      draft: "",
      attachments: [],
      sample: true,
      messages: [
        {
          id: "sample-user",
          role: "user",
          content: "یک تابع سادهٔ TypeScript نشانم بده.",
          createdAt: "2026-01-01T12:00:00Z",
          status: "complete",
        },
        {
          id: "sample-assistant",
          role: "assistant",
          content:
            "این یک **پاسخ نمونه** برای بررسی نمایش کد است.\n\n```typescript\nfunction add(a: number, b: number): number {\n  return a + b;\n}\n\nconsole.log(add(2, 3));\n```\n\nاین تابع دو عدد می‌گیرد و مجموع آن‌ها را برمی‌گرداند.",
          createdAt: "2026-01-01T12:00:01Z",
          status: "complete",
          targetId: "mock/gpt",
        },
      ],
    },
  ];
}

export function createMockReply(prompt: string, target: ChatTarget): string {
  const safeName = target.name
    .replace(/[\\`*_{}\[\]()#+.!|<>~-]/g, "\\$&")
    .replace(/[\r\n]/g, " ");
  const intro = `این یک **پاسخ آزمایشی** از ${safeName} است؛ هیچ درخواستی به OmniRoute ارسال نشده است.`;
  if (/code|typescript|کد|برنامه‌نویسی/i.test(prompt)) {
    return `${intro}\n\n### یک مثال کوچک\n\n\`\`\`typescript\nfunction add(a: number, b: number): number {\n  return a + b;\n}\n\nconsole.log(add(2, 3)); // 5\n\`\`\`\n\n- ورودی‌ها از نوع \`number\` هستند.\n- خروجی، مجموع دو عدد است.\n- می‌توانی کد را با دکمهٔ «کپی کد» برداری.\n\n> این توضیح برای بررسی Markdown و نمایش کد در نسخهٔ Mock آماده شده است.`;
  }
  return `${intro}\n\n### از یک قدم کوچک شروع کنیم\n\nبرای کار روی درخواستت، این مسیر نمونه را در نظر بگیر:\n\n1. **هدف را روشن کن.** نتیجه‌ای که می‌خواهی به دست بیاوری در یک جمله بنویس.\n2. **کار را کوچک کن.** آن را به چند قدم قابل انجام تقسیم کن.\n3. **اولین نسخه را امتحان کن.** نتیجه را بررسی کن و قدم بعد را انتخاب کن.\n\n| قدم | خروجی پیشنهادی |\n| --- | --- |\n| تعریف مسئله | یک هدف روشن |\n| اجرای آزمایشی | یک نمونهٔ کوچک |\n| بازبینی | تصمیم برای قدم بعد |\n\nاین متن از پیش آماده شده است و تحلیل واقعی پیام شما نیست.`;
}
