import type { PromptCategory, PromptTemplate } from "@/lib/types/prompt";

export const promptCategories: Record<PromptCategory, string> = {
  writing: "نوشتن",
  coding: "برنامه‌نویسی",
  planning: "برنامه‌ریزی",
  general: "عمومی",
};

export function createInitialPrompts(): PromptTemplate[] {
  return [
    {
      id: "sample-prompt-write",
      title: "از ایده تا اولین پیش‌نویس",
      description: "ساختن یک متن روشن با لحن دلخواه",
      category: "writing",
      content:
        "کمکم کن برای موضوع زیر یک پیش‌نویس بنویسم. ابتدا دربارهٔ مخاطب، هدف و لحن مناسب از من سؤال کن.\n\nموضوع: ",
      updatedAt: "2026-01-01T12:00:00Z",
      sample: true,
    },
    {
      id: "sample-prompt-code",
      title: "بازبینی کد، قدم‌به‌قدم",
      description: "پیدا کردن اشکال‌ها و پیشنهاد بهبود",
      category: "coding",
      content:
        "کدی که می‌فرستم را بررسی کن. ابتدا رفتار فعلی را توضیح بده، سپس اشکال‌های احتمالی و راه بهبود را با مثال نشان بده.\n\nکد: ",
      updatedAt: "2026-01-01T12:00:00Z",
      sample: true,
    },
    {
      id: "sample-prompt-plan",
      title: "یک هدف، چند قدم کوچک",
      description: "تبدیل یک هدف به برنامه‌ای قابل انجام",
      category: "planning",
      content:
        "برای رسیدن به هدف زیر یک برنامهٔ عملی بنویس. آن را به قدم‌های کوچک تقسیم کن و برای هر قدم یک خروجی قابل بررسی مشخص کن.\n\nهدف: ",
      updatedAt: "2026-01-01T12:00:00Z",
      sample: true,
    },
  ];
}
