# مستند جامع پیاده‌سازی فعلی OmniDesk

**تاریخ بررسی: ۲۰۲۶-۱۲-۱۰ — نسخهٔ پروژه: `0.1.0` — وضعیت: پیش‌نمایش محلی با محدودهٔ مشخص**

این سند وضعیت کد موجود در Working Tree را تا پایان بررسی M7 توضیح می‌دهد؛ تغییرات ثبت‌نشده در Git نیز بخشی از این وضعیت هستند. قابلیت‌های طراحی‌شده برای آینده، قابلیت‌های موجود در کد و قابلیت‌هایی که اجرای آن‌ها آزموده شده، یکسان فرض نشده‌اند. گزارش‌های M0 تا M6 و بستهٔ `architecture-audit` سوابق تاریخی‌اند؛ برای نتیجهٔ بررسی نهایی به [گزارش M7](phase-1-architecture/m7-report.md) مراجعه کنید.

در تهیهٔ این سند کد برنامه تغییر نکرده، آزمون مدل زنده اجرا نشده و محتوای فایل‌های محیطی، تنظیمات خصوصی و کلیدها خوانده یا درج نشده است. ارجاع‌های زیر به فایل‌های پیاده‌سازی هستند؛ اعداد موجودی مدل‌ها و وضعیت زندهٔ سرویس، ثابت یا تضمین‌شده نیستند.

ابزار codebase-memory برای این پروژه index موجود گزارش نکرد؛ بنابراین تطبیق ساختار و قراردادها با خواندن مستقیم سورس و گزارش‌های دارای شواهد انجام شد.

## فهرست

1. [محصول و وضعیت قابلیت‌ها](#product)
2. [فناوری و ساختار](#structure)
3. [راه‌اندازی و استفاده](#setup)
4. [صفحات برنامه](#pages)
5. [چت و مدیریت گفتگو](#chat)
6. [اتصال و مدیریت OmniRoute](#omniroute)
7. [Agent و ابزارهای مدل](#agent)
8. [تغییر فایل و اجرای ایزوله](#effects)
9. [تسک، کنترل و بازیابی](#tasks)
10. [افزونهٔ IDE](#ide)
11. [ذخیره‌سازی و دیتابیس](#storage)
12. [API و جریان داده](#api)
13. [امنیت و مرزهای اعتماد](#security)
14. [رابط، زبان و دسترس‌پذیری](#ui)
15. [شواهد بررسی و موارد باقی‌مانده](#evidence)

<a id="product"></a>

## 1. محصول و وضعیت قابلیت‌ها

OmniDesk یک وب‌اپ شخصی برای گفتگو با مدل‌های OmniRoute، مشاهده و مدیریت بخش‌های مشخصی از درگاه، و کار با یک پروژهٔ محلی از طریق Local Agent است. وب‌اپ و Agent در محدودهٔ فعلی روی یک کامپیوتر و با یک کاربر سیستم‌عامل اجرا می‌شوند. افزونهٔ IDE نیز به همان Agent متصل می‌شود.

| بخش | پیاده‌سازی فعلی | مرز قابلیت |
| --- | --- | --- |
| چت عمومی | پاسخ متنی استریم، مدل و کامبو، تاریخچه و پرامپت | بدون اجرای ابزار، آپلود واقعی یا محتوای چندرسانه‌ای |
| اتصال OmniRoute | تنظیم، آزمون و ذخیره از داخل برنامه | کلید ذخیره‌شده به مرورگر بازگردانده نمی‌شود |
| مدیریت درگاه | موجودی، گزارش‌ها و ویرایش‌های محدود با تأیید | مدیریت کامل حساب‌ها و تنظیمات پیشرفته پیاده نشده |
| پروژهٔ محلی | ثبت یک ریشه در CLI، درخت، خواندن و جستجو | ساخت و تعویض Workspace در UI وجود ندارد |
| Agent مدل‌محور | حلقهٔ ابزار محدود و رضایت برای ارسال context | فقط مدل مستقل با قابلیت ابزار تأییدشده |
| تغییر فایل | پیشنهاد و بررسی create/modify/delete تک‌فایلی | اعمال پیش‌فرض خاموش؛ نیازمند تأیید محلی |
| اجرای تست و ساخت | سه پروفایل ثابت روی کپی پالایش‌شده در Docker | بدون shell آزاد، نصب وابستگی یا اتصال شبکه |
| Web و IDE | تسک و Runtime مشترک، مشاهده و انتقال کنترل | چرخهٔ کامل همهٔ اثرها در یک نشست واقعی مشترک آزموده نشده |
| بازیابی | ادامهٔ صریح بعضی تسک‌های خواندنی از checkpoint | بازیابی عمومی تسک‌های دارای تغییر فایل یا فرمان وجود ندارد |
| توزیع | ساخت VSIX خصوصی و بررسی محدود Cursor | انتشار عمومی، نصب‌کننده و پشتیبانی کامل چندسکویی موجود نیست |

منابع: [صفحات Agent](../features/agent)، [Runtime](../packages/local-agent/runtime.ts)، [ماتریس محدودهٔ M7](phase-1-architecture/m7-release-matrix.md).

<a id="structure"></a>

## 2. فناوری و ساختار

نسخه‌های اعلام‌شده در [package.json](../package.json): Next.js `16.5.1` با App Router، React `19.3.1`، TypeScript `6.0.3`، Tailwind CSS `4.3.5`، Lucide و فونت محلی Vazirmatn. چت از `react-markdown`، GFM و برجسته‌سازی کد استفاده می‌کند. تست مرورگر با Playwright و بررسی دسترس‌پذیری با axe انجام می‌شود.

دایرکتوری `src/` وجود ندارد. بخش‌های اصلی در ریشه قرار دارند:

```text
app/                       صفحات، layout و Route Handlerهای Next
components/                اجزای مشترک و پوستهٔ برنامه
features/                  چت، کاتالوگ، مدیریت، تنظیمات و Agent
lib/adapters/              قرارداد ارتباط UI با سرویس‌ها و ذخیرهٔ محلی
lib/server/                دسترسی سروری به درگاه، تنظیمات و Agent
lib/integration/           تبدیل قراردادها و پردازش پروتکل چت
lib/types/                 مدل‌های دادهٔ رابط و adapterها
lib/i18n/                  زبان و ترجمه
packages/                  موتور، Runtime، کلاینت‌ها، پروتکل و افزونه
scripts/                   ابزارهای ساخت، بسته‌بندی و بررسی
tests/                     fixtureها، قراردادها، مرورگر و Agent
docs/                      راهنماها، گزارش مراحل و تصمیم‌های معماری
```

شش پکیج داخلی از طریق npm workspaces وجود دارند:

| پکیج | مسئولیت |
| --- | --- |
| [agent-protocol](../packages/agent-protocol) | نوع و اعتبارسنجی command، event، snapshot، پیشنهاد، اجرا و recovery |
| [agent-engine](../packages/agent-engine) | حلقهٔ مستقل مدل و ابزار با ورودی/خروجی مشخص؛ بدون وابستگی به Next یا VS Code |
| [omniroute-client](../packages/omniroute-client) | transport و SSE مدل، کشف target، بررسی tool calling؛ بخش‌های Node برای پروفایل خصوصی |
| [agent-client](../packages/agent-client) | کشف Runtime، transport امضاشده و چرخش اعتبارنامهٔ کلاینت بومی |
| [local-agent](../packages/local-agent) | CLI، pairing، فایل، مدل، تسک، SQLite، اعمال پیشنهاد، اجرا و بازیابی |
| [ide-extension](../packages/ide-extension) | اتصال محیط توسعه به Runtime مشترک، context ذخیره‌شده و بررسی تصمیم‌ها |

```mermaid
flowchart TB
  UI[مرورگر: رابط و دادهٔ محلی گفتگو] --> BFF[Next: Route Handlers / BFF]
  BFF --> OR[OmniRoute مستقل]
  BFF --> LA[Local Agent مستقل روی loopback]
  IDE[IDE Webview] --> HOST[Extension Host]
  HOST --> LA
  LA --> ENGINE[Agent Engine]
  ENGINE --> OR
  LA --> WS[یک Workspace ثبت‌شده]
  LA --> DB[SQLite و state خصوصی]
  LA --> DOCKER[Docker اختیاری: کپی محدود پروژه]
```

مرورگر مستقیماً به پورت Runtime متصل نمی‌شود. افزونه برای کار با Agent از قبل پیکربندی‌شده به Next نیاز ندارد. OmniRoute یک سرویس جداست و سورس یا دیتابیس داخلی آن بخشی از OmniDesk محسوب نمی‌شود.

<a id="setup"></a>

## 3. راه‌اندازی و استفاده

### وب‌اپ

برای اجرای کل مجموعه از Node `>=26.5.1 <27` استفاده می‌شود؛ این محدودیت را Runtime بومی اعمال می‌کند. ساخت Agent به کامپایلر `cc` نیاز دارد. Runtime سیستم‌عامل macOS یا Linux را می‌پذیرد؛ شواهد اجرای فعلی مربوط به macOS است.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3011
```

صفحهٔ `/` به `/chat` هدایت می‌شود. در `/settings/connection` نام اتصال، نشانی ریشهٔ درگاه و کلید گفتگو را وارد کنید؛ در صورت نیاز مدیریت را فعال و کلید جداگانهٔ آن را وارد کنید. «آزمون اتصال» و سپس ذخیره را انجام دهید. برای راه‌اندازی معمول، ساخت فایل env ضروری نیست.

اجرای production به‌صورت دستی:

```sh
npm run build
npm run start -- --hostname 127.0.0.1 --port 3011
```

این فرمان‌ها راهنمای اپراتورند؛ این سند آن‌ها را در این نوبت اجرا نکرده است. پورت و hostname برنامه باید با origin تعیین‌شده برای Agent یا پیکربندی برنامه مطابقت داشته باشد.

### Local Agent

```sh
npm run build:agent
npm run agent -- --workspace "/path/to/existing/project" --origin "http://127.0.0.1:3011"
```

مسیر مثال را با یک پوشهٔ موجود جایگزین کنید. در ترمینال `REGISTER` را برای ثبت ریشه وارد کنید. سپس در `/projects` کد یک‌بارمصرف را وارد و درخواست را با `APPROVE` در ترمینال تأیید کنید. کد پنج دقیقه اعتبار دارد. ثبت Workspace به‌تنهایی مجوز اعمال تغییر فایل یا اجرای فرمان نمی‌دهد.

برای کار مدل‌محور، اتصال مشترک Agent را از صفحهٔ پروژه فعال و پذیرش پروفایل را در ترمینال تأیید کنید؛ مدل مستقل را انتخاب و بررسی tool calling را با رضایت به مصرف سهمیه اجرا کنید. سپس برای هر تسک، ارسال context پروژه را صریحاً اجازه دهید. آزمون قابلیت ابزار حداکثر دو درخواست کوچک مدل دارد و فایل پروژه ارسال نمی‌کند.

متغیر `OMNIDESK_AGENT_HOME` محل state خصوصی را تعیین می‌کند و باید در Next، Agent و IDE هماهنگ باشد. پیش‌فرض `~/.omnidesk-agent` است؛ state نباید داخل Workspace باشد یا Workspace را درون خود داشته باشد.

دستورهای موجود ترمینال Agent:

| دستور | رفتار |
| --- | --- |
| `PAIR` | تولید کد تازه و بی‌اعتبارکردن challenge قبلی |
| `APPROVE` / `DENY` | پاسخ به تأیید محلیِ در حال انتظار |
| `REVOKE` | لغو دسترسی کلاینت‌ها و قطع کار متعلق به آن‌ها |
| `CLEAR_EDITORS` | پاک‌کردن guardهای ویرایشگر پس از ذخیره و بستن دستی همهٔ بافرهای مرتبط |
| `RECONCILE <task-id>` | ثبت بررسی اپراتور دربارهٔ نتیجهٔ نامعلوم؛ بدون تکرار اثر یا rollback |
| `Ctrl+C` | توقف Runtime و پاک‌سازی منابع تحت مالکیت آن |

منابع: [CLI](../packages/local-agent/cli.ts)، [سرور Runtime](../packages/local-agent/server.ts)، [راهنمای Local Agent](local-agent.md).

<a id="pages"></a>

## 4. صفحات برنامه

| مسیر | امکانات فعلی |
| --- | --- |
| `/chat` | گفتگو، انتخاب target، استریم، توقف، ویرایش و ارسال مجدد، جزئیات و پارامترها |
| `/chats` | جستجو، تغییر نام، سنجاق، آرشیو، بازگردانی و حذف گفتگو |
| `/prompts` | ساخت، ویرایش، حذف، جستجو، دسته‌بندی، کپی و استفاده از قالب |
| `/gateway` | نمای کلی اتصال و موجودی در حالت فعال مربوطه |
| `/gateway/providers` | اتصال‌های provider، جستجو، جزئیات و تغییر تنظیمات محدود اتصال موجود |
| `/gateway/models` | فهرست مدل، فیلتر، علاقه‌مندی، مقایسه، جزئیات و تغییر alias در حالت واقعی |
| `/gateway/combos` | فهرست و جزئیات کامبو؛ CRUD واقعی محدود یا Prototype محلی در Mock |
| `/analytics` | خلاصه و نمودار مصرف؛ دادهٔ تجمیعی واقعی یا مجموعهٔ نمونهٔ صریح |
| `/logs` | فیلتر و صفحه‌بندی درخواست‌ها، جزئیات امن، نمایش صریح payload و trace واقعی در صورت وجود |
| `/settings` | نام محیط، زبان، target پیش‌فرض و پارامترهای اولیهٔ گفتگو |
| `/settings/appearance` | تم تاریک، اندازهٔ متن و کاهش حرکت |
| `/settings/capabilities` | نمایش برچسب قابلیت‌ها و کنترل ضمیمهٔ نمایشی |
| `/settings/connection` | دریافت وضعیت امن تنظیمات، ویرایش، آزمون، ذخیره و لغو |
| `/projects` | pairing، مرور و جستجوی پروژه، انتخاب مدل و ایجاد/کشف تسک مشترک |
| `/agent/[taskId]` | snapshot و رویدادها، کنترل، خروجی، پیشنهاد فایل/فرمان و recovery |

منبع مسیرها: [App Router](../app/(workspace)) و [ناوبری](../lib/navigation.ts). مسیرهای نامعتبر صفحهٔ 404 دارند.

<a id="chat"></a>

## 5. چت و مدیریت گفتگو

### ارسال و استریم

فهرست انتخاب مدل از `GET /v1/models` در OmniRoute و از طریق BFF خوانده می‌شود. شناسهٔ invocation دقیق حفظ می‌شود؛ رکورد `owned_by: combo` به‌عنوان کامبو نمایش داده می‌شود. وجود یک مدل در فهرست به معنی تأیید tool calling یا پشتیبانی همهٔ پارامترها نیست.

ارسال معمول شامل تاریخچهٔ متنی همان گفتگو، system prompt اختیاری، `temperature` و `max_tokens` است. سرور بدنهٔ جدید با فیلدهای مجاز می‌سازد و پیش از inference، target را با فهرست تازه بررسی می‌کند. اطلاعات UI، شناسه‌های محلی، ضمیمهٔ نمایشی و گفتگوهای دیگر ارسال نمی‌شوند. متن پاسخ‌های failed/stopped وارد context ارسال‌های بعدی نمی‌شود.

OmniRoute پاسخ OpenAI-compatible SSE می‌دهد؛ parser شکست UTF-8 و خط، keepalive و `[DONE]` را مدیریت می‌کند. BFF خروجی را به رویدادهای کوچک `text`، `done` و `error` تبدیل می‌کند. پاسخ ناقص، MIME نامعتبر یا خطای میان استریم به‌صورت خطا ثبت می‌شود؛ پاسخ ساختگی جایگزین خطای واقعی نمی‌شود.

| محدودیت چت عمومی | مقدار فعلی |
| --- | --- |
| بدنهٔ درخواست | ۵۱۲ KiB |
| تعداد پیام تاریخچه | حداکثر ۲۰۰ |
| متن هر پیام | حداکثر ۶۴٬۰۰۰ کاراکتر |
| مجموع متن تاریخچه | حداکثر ۲۵۰٬۰۰۰ کاراکتر |
| زمان درخواست | ۱۲۰ ثانیه شامل آماده‌سازی |
| خروجی متن | حداکثر ۶۴٬۰۰۰ کاراکتر |
| Temperature | از ۰ تا ۲ |
| Max tokens | عدد صحیح از ۶۴ تا ۸۱۹۲ |
| System prompt | حداکثر ۴۰۰۰ کاراکتر |

توقف و تغییر گفتگو، لغو را تا fetch بالادست منتقل می‌کنند؛ متن دریافت‌شده حفظ می‌شود. توقف قطعی پردازش یا هزینه در همهٔ providerها تضمین نمی‌شود. Reload درخواست inference را خودکار تکرار نمی‌کند. Retry و Regenerate کنش صریح کاربرند.

### تاریخچه و ابزارهای رابط

گفتگوها در مرورگر نگهداری می‌شوند: پیش‌نویس مستقل، target و پارامترهای هر گفتگو، عنوان سفارشی، سنجاق، آرشیو و حذف. ویرایش پیام کاربر شاخهٔ بعد از آن را جایگزین می‌کند. Retry/Regenerate برای آخرین پاسخ است. استفاده از قالب پرامپت، یک پیش‌نویس تازه و ارسال‌نشده می‌سازد و پیش‌نویس قبلی را حفظ می‌کند.

Markdown/GFM، جدول، نمایش و کپی کد، برجسته‌سازی و کپی پیام پیاده شده است. ضمیمه در Prototype فقط metadata با کنترل تعداد/اندازه است؛ محتوای فایل خوانده یا آپلود نمی‌شود. چت عمومی ابزار Agent را اجرا نمی‌کند؛ فراخوانی ابزار برگشتی در این مسیر پشتیبانی نمی‌شود.

در Mock، پاسخ‌ها از متن نمونه‌اند و تغییر پارامترها آن متن را به inference واقعی تبدیل نمی‌کند. دادهٔ گفتگوی Mock و واقعی جداست. ذخیره با debounce حدود ۳۰۰ میلی‌ثانیه و flush هنگام page hide انجام می‌شود؛ استریم قطع‌شده با reload به stopped تبدیل می‌شود. خطای storage به‌صورت قابل مشاهده و با حالت موقت حافظه مدیریت می‌شود. همگام‌سازی هم‌زمان تب‌ها و حساب ابری وجود ندارد.

منابع: [ChatProvider](../features/chat/chat-provider.tsx)، [ذخیرهٔ گفتگو](../features/chat/use-workspace-storage.ts)، [رندر پیام](../features/chat/message-content.tsx)، [BFF چت](../app/api/chat/route.ts)، [اعتبارسنجی سرور](../lib/server/omniroute.ts)، [پارامترها](../lib/generation.ts).

<a id="omniroute"></a>

## 6. اتصال و مدیریت OmniRoute

### تنظیم اتصال داخل برنامه

فرم اتصال نشانی HTTP(S) ریشه را می‌گیرد؛ پسوند `/v1` قابل نرمال‌سازی است. URL دارای username/password، query یا fragment پذیرفته نمی‌شود. chat و management جدا آزموده می‌شوند؛ آزمون نه ذخیره می‌کند و نه مجوز جدیدی به کلید می‌دهد.

تنظیم ذخیره‌شده بر bootstrap محیطی مقدم است و بدون restart اعمال می‌شود. پاسخ GET فقط نام، نشانی، revision، mode و وجود یا نبود کلیدها را برمی‌گرداند. فیلد رمز پس از ذخیره خالی است؛ خالی‌گذاشتن آن برای همان مقصد کلید قبلی را نگه می‌دارد. تغییر مقصد به کلید تازه نیاز دارد و کلید قبلی را همراه نمی‌برد. فرم قدیمی با revision ناسازگار رد می‌شود.

پیش از پذیرش پروفایل مشترک Agent، فایل خصوصی `.omnidesk/connection.json` منبع تنظیم ذخیره‌شده است. پس از adoption، فایل به pointer نسخهٔ ۲ تبدیل و پروفایل canonical در state Agent نگهداری می‌شود. Agent نویسندهٔ اصلی آن است. خواندن تنظیم برای چت با Agent خاموش ممکن است؛ ذخیرهٔ تنظیم adopted به Agent فعال، session جفت‌شده و تأیید ترمینال نیاز دارد. پذیرش پروفایل مرحله‌ای است و commit ناموفق نیازمند ادامهٔ صریح همان عملیات است.

منابع: [ذخیرهٔ اتصال](../lib/server/connection-settings.ts)، [Route اتصال](../app/api/connection/route.ts)، [پروفایل مشترک BFF](../lib/server/agent/profile.ts)، [پروفایل بومی](../packages/omniroute-client/node/profile.ts).

### موجودی، مدل‌ها و کامبوها

Provider connectionها با صفحه‌بندی از درگاه خوانده و فقط اطلاعات لازم مانند ID، نام اختیاری، active، priority و test status نمایش داده می‌شوند. اطلاعات حساب و credentialها جزو projection عمومی نیستند. مدل‌ها شناسهٔ اصلی، alias و metadata موجود را حفظ می‌کنند. کاتالوگ دارای جستجو، جزئیات، علاقه‌مندی و مقایسه است؛ مدل‌های قابل مقایسه ۲ تا ۴ مورد هستند. مقدار نامعلوم با دادهٔ نمونه پر نمی‌شود.

شناسهٔ دیتابیسی کامبو از invocation name آن جداست. stepهای مدل، ارجاع کامبو، wildcard یا ناشناخته صریح نمایش داده می‌شوند؛ ترتیب اعضا، مدرک اجرای fallback نیست. شروع چت فقط با target عمومیِ دقیق و موجود انجام می‌شود.

ویرایش‌های واقعی موجود:

- ساخت، ویرایش و حذف کامبو؛ ساخت ساده با ۱ تا ۲۰ مدل مجاز و متمایز، ترتیب و strategyهای `priority` و `round-robin`.
- تغییر alias مدل با بررسی مقدار قبلی.
- تغییر نام، active و priority اتصال provider موجود.

فرم ابتدا review نشان می‌دهد و حذف به تایپ نام دقیق نیاز دارد. سرور فیلدها، مدل‌ها و revision فعلی را دوباره بررسی می‌کند. کنترل revision یک بررسی پیش از نوشتن است؛ تضمین تراکنش CAS اتمیک در OmniRoute نیست. عملیات مبهم خودکار retry نمی‌شود. ساخت حساب، OAuth، کلید provider و ویرایش کامل تنظیمات پیشرفته پیاده نشده است.

### Analytics، Logs و Trace

گزارش واقعی از aggregate درگاه، بازهٔ `1d/7d/30d` یا تاریخ UTC اعتبارسنجی‌شده استفاده می‌کند؛ آمار از یک صفحهٔ logs تخمین زده نمی‌شود. پوشش retention نامعلوم است و breakdown مدل محدودیت بالادست دارد. فیلترهای پشتیبانی‌نشدهٔ summary به‌صورت نتیجهٔ واقعی نمایش داده نمی‌شوند.

Logs از offset/limit و فیلتر status/model/provider/correlation استفاده می‌کند. ردیف‌های transient از projection تاریخچه کنار گذاشته می‌شوند؛ تعداد کل یا پوشش کامل جعل نمی‌شود. فیلتر زمانی در endpoint فعلی logs در دسترس نیست. ID رکورد با request ID یکی فرض نمی‌شود و token نامعلوم، صفر تلقی نمی‌شود.

payload متنی فقط پس از انتخاب صریح reveal دریافت می‌شود، با حذف credentialهای شناخته‌شده؛ هنگام بازکردن مجدد مخفی است. raw header، دادهٔ حساب، محتوای ابزار/رسانه و خطای خام ارائه نمی‌شود. trace نیازمند ID واقعی invocation کامبو است؛ از اعضا حدس زده نمی‌شود. نبود یا انقضای trace با فهرست تصمیم خالی فرق دارد.

حالت Mock کاتالوگ، Prototype کامبو، پیش‌نمایش آموزشی routing و مجموعهٔ گزارش نمونهٔ مجزا دارد. هیچ‌کدام مدرک اجرای واقعی درگاه نیست. mode چت و management در سرور تعیین می‌شود؛ خطای درگاه سبب fallback خودکار به Mock نمی‌شود.

منابع: [سرویس مدیریت](../lib/server/management.ts)، [عملیات نوشتن](../lib/server/management-actions.ts)، [mapping](../lib/integration/management-mapping.ts)، [رابط مدیریت واقعی](../features/management)، [نوع قراردادها](../lib/types/management.ts)، [راهنمای مدیریت](live-management.md).

<a id="agent"></a>

## 7. Agent و ابزارهای مدل

`Inspect project structure` یک بررسی قطعی و بدون inference است. `Ask your project` از موتور مشترک مدل/ابزار استفاده می‌کند. هر دو تسک و رویداد پایدار دارند، ولی اجرای ابزار مدل فقط در مسیر دوم است.

مدل باید مستقل، متعلق به پروفایل فعلی و دارای شواهد tool calling برای نسخهٔ قرارداد فعلی باشد. combos در Agent مسدودند؛ قابل‌استفاده‌بودن آن‌ها در چت عمومی این محدودیت را عوض نمی‌کند. مدل مستقلِ غایب از فهرست عمومی، فقط از مسیر انتخاب صریح اپراتور، بررسی موجودی مدیریتی و تأیید ترمینال قابل پذیرش است. probe موفق نسخه‌های قبل تضمین فعلی همهٔ providerها نیست.

| ابزار | عملکرد | شرط دسترسی |
| --- | --- | --- |
| `workspace_list` | فهرست مسیر مجاز با سقف خروجی | تسک مدل‌محور تأییدشده |
| `workspace_read` | خواندن بخش متن با مسیر، خطوط و SHA-256 | سیاست فایل و context |
| `workspace_search` | جستجوی literal محدود | سیاست فایل و context |
| `workspace_propose` | ثبت پیشنهاد تغییر تصویر کامل یک فایل | opt-in پیشنهاد تغییر |
| `command_propose` | ثبت پیشنهاد پروفایل تست/ساخت ثابت | opt-in پیشنهاد فرمان |

دو ابزار آخر فقط پیشنهاد می‌سازند. اعمال فایل و شروع کانتینر مرحلهٔ دیگری با تصمیم کاربر و ترمینال‌اند. مدل ابزار shell، Git، browser، نصب پکیج یا فراخوانی executable دلخواه ندارد.

موتور فراخوانی‌ها را اعتبارسنجی و سریالی اجرا می‌کند. متن repository و نتیجهٔ ابزار untrusted است و مجوز ایجاد نمی‌کند. خروجی مدل در صفحهٔ Agent متن escape‌شده است؛ رندر Markdown چت عمومی به آن تعمیم داده نشده. رویدادها نام و وضعیت ابزار و متن پاسخ را نمایش می‌دهند، نه reasoning خصوصی یا transcript خام provider.

### سقف‌ها و context

| مورد | مقدار فعلی |
| --- | --- |
| Context پیش‌فرض پروفایل | ۲۴٬۰۰۰ کاراکتر serialized؛ تخمین token نیست |
| خروجی درخواستی هر turn | ۱۰۲۴ token در پروفایل پیش‌فرض |
| حلقهٔ مدل | حداکثر ۶ turn و ۱۲ ابزار؛ حداکثر ۴ ابزار در هر turn |
| زمان تسک مدل | ۱۲۰ ثانیه |
| قطعهٔ خواندن | حداکثر ۲۰۰ خط و ۸۰۰۰ کاراکتر |
| فهرست ابزار directory | حداکثر ۱۰۰ entry با علامت truncation |
| فایل قابل خواندن | متن UTF-8 بدون NUL تا ۲۵۶ KiB |
| درخت/inspection | حداکثر ۵۰۰ entry و عمق ۸؛ خطای صریح در عبور از سقف |
| جستجو | query تا ۱۲۰ کاراکتر، ۱۰۰ فایل کاندید، ۲۰ نتیجه و excerpt محدود |

Context شامل سؤال، دستور ثابت موتور، نتایج مجاز و در صورت انتخاب، ارجاع ذخیره‌شدهٔ IDE است. هر قطعه provenance دارد: مسیر نسبی، خطوط، hash و truncation. خلاصه‌سازی پنهان، embedding، RAG برداری، ایندکس معنایی پروژه و حافظهٔ بلندمدت مدل پیاده نشده‌اند. شواهد مدل با تغییر revision پروفایل بی‌اعتبار می‌شوند؛ تسک قبل از round بعدی پروفایل را دوباره بررسی می‌کند.

منابع: [حلقهٔ موتور](../packages/agent-engine/loop.ts)، [context](../packages/agent-engine/context.ts)، [ابزارها](../packages/local-agent/model/tools.ts)، [انتخاب و probe مدل](../packages/local-agent/model/gateway.ts)، [probe client](../packages/omniroute-client/capabilities.ts)، [سیاست فایل](../packages/local-agent/workspace/files.ts).

<a id="effects"></a>

## 8. تغییر فایل و اجرای ایزوله

### پیشنهاد و اعمال فایل — M4

اعمال فایل با گزینهٔ زیر در زمان اجرای Agent فعال می‌شود:

```sh
npm run agent -- --workspace "/path/to/existing/project" --origin "http://127.0.0.1:3011" --file-changes reviewed
```

مسیر کار: opt-in پیشنهاد → پایان تسک مدل → مشاهدهٔ before/after و diff → تصمیم controller فعلی برای digest مشخص → تأیید در ترمینال → بازبینی سیاست، فایل و اختیار → اعمال یک فایل → ثبت نتیجه. پیشنهاد قدیمی یا replay تصمیم نباید اثر را دوباره اجرا کند.

پیشنهاد شامل ID، مسیر، عملیات، تصویر قبل/بعد، hashها، digest، revision کنترل و پروفایل، زمان انقضا و وضعیت است. حداکثر هشت پیشنهاد تک‌فایلی و تصویر UTF-8 تا ۳۲ KiB پشتیبانی می‌شود. parent باید وجود داشته باشد. hidden/ignored/sensitive/instruction file، باینری، BOM و symlink/hardlink پذیرفته نمی‌شود. حذف تأیید صریح جداگانه دارد.

dirty report یا گزارش IDE قدیمی‌تر از ۳۰ ثانیه اعمال را می‌بندد. guardهای ثبت‌شده با disconnect ناپدید نمی‌شوند. جایگزینی معمول mode bits را نگه می‌دارد، ولی ACL/xattr/inode حفظ نمی‌شود. چند فایل، transaction اتمیک سراسری، mkdir و rollback خودکار وجود ندارد. بین آخرین بررسی preimage و rename در POSIX یک race با نویسندهٔ خارجی باقی است؛ حفاظت ادعای ایزوله‌سازی از فرایند مخرب همان کاربر نیست.

منابع: [ChangeService](../packages/local-agent/changes/service.ts)، [writer](../packages/local-agent/changes/writer.ts)، [writer بومی](../packages/local-agent/native/writer.c)، [guard ویرایشگر](../packages/local-agent/changes/editors.ts)، [قرارداد پیشنهاد و diff](../packages/agent-protocol/changes.ts).

### پیشنهاد و اجرای فرمان — M5

Executor بدون تنظیم native Docker executable، Unix socket محلی و ID کامل image موجود خاموش است. مدل یا مرورگر این تنظیم‌ها را تعیین نمی‌کند؛ image به‌صورت خودکار pull/build نمی‌شود. راه‌اندازی دقیق در [راهنمای Agent](local-agent.md) آمده است.

| پروفایل | فرمان ثابت داخل کانتینر |
| --- | --- |
| `node-test` | `/usr/local/bin/node --test` |
| `npm-test` | `/usr/local/bin/npm run test` |
| `npm-build` | `/usr/local/bin/npm run build` |

کاربر تصویر، digest کپی، تعداد فایل حذف‌شده از snapshot و محدودیت‌ها را بررسی می‌کند؛ پس از تصمیم client، تأیید ترمینال نیز لازم است. کپی پروژه پالایش و از ریشهٔ زنده جداست. وابستگی‌ها، فایل‌های حساس، hidden و خروجی‌های ساخت کنار گذاشته می‌شوند. اجرای npm scripts کد پروژه را **داخل کانتینر** اجرا می‌کند؛ محدودبودن نام پروفایل به معنی بی‌اثر بودن script نیست.

تنظیم اجرای فعلی: بدون شبکه، بدون mount ریشهٔ واقعی، کاربر غیر root، rootfs فقط‌خواندنی، بدون capability، کپی در tmpfs با noexec، یک CPU، ۲۵۶ MiB حافظه، ۶۴ PID، ۶۰ ثانیه و ۳۲٬۷۶۸ کاراکتر خروجی. snapshot حداکثر ۱۲۸ فایل، ۳۲ KiB برای هر فایل و یک MiB منبع دارد.

خروجی متن غیرقابل‌اعتماد است. تغییر منبع جمع‌آوری‌شده فقط به پیشنهاد تازهٔ M4 تبدیل می‌شود؛ مستقیم به پروژه اعمال نمی‌شود. لغو، کانتینر تحت مالکیت را پاک می‌کند؛ نتیجهٔ نامعلوم interrupted می‌ماند. کپی کامل checkout، نصب dependency و ساخت تضمین‌شدهٔ پروژه‌های معمول Next با وابستگی‌های حذف‌شده وجود ندارد.

منابع: [قرارداد اجرا](../packages/agent-protocol/execution.ts)، [ExecutionService](../packages/local-agent/execution/service.ts)، [DockerExecutor](../packages/local-agent/execution/container.ts)، [snapshot](../packages/local-agent/execution/snapshot.ts).

<a id="tasks"></a>

## 9. تسک، کنترل و بازیابی

تسک شناسهٔ مشترک، Workspace، owner، mode، status، revision و ترتیب event دارد. وضعیت‌های تسک شامل queued، running، completed، failed، cancelled و interrupted است. پیشنهاد فایل و اجرای فرمان lifecycle مستقل دارند و موفقیت تسک مدل به‌معنی اعمال پیشنهاد نیست.

Web و IDE آخرین ۵۰ تسک ریشه را کشف می‌کنند. attach/reload فقط snapshot و eventهای ذخیره‌شده را می‌خواند و inference را شروع نمی‌کند. eventها با sequence قابل replay هستند. command ID و receipt برای تشخیص تکرار command استفاده می‌شود؛ این سازوکار تضمین تکرارنشدن هر درخواست به provider در همهٔ crashها نیست.

هر تسک یک controller دارد. takeover صریح با `expectedControlRevision` انجام می‌شود؛ تصمیم client قدیمی پس از تغییر کنترل رد می‌شود. lease کنترل ۶۰ ثانیه است و رابط فعالِ مالک هر ۲۰ ثانیه تمدید می‌کند. بسته‌شدن پنل، قطع ارتباط یا throttling مرورگر می‌تواند lease را منقضی و کار فعال را متوقف کند.

### Recovery محدود — M6

ادامه فقط برای تسک read خالصِ cancelled/interrupted با checkpoint پشتیبانی‌شده ممکن است. فعال‌بودن قابلیت پیشنهاد فایل/فرمان آن را effectful می‌کند و ادامه پشتیبانی نمی‌شود؛ حتی اگر هنوز اثری اجرا نشده باشد. inspect، failed، completed و تسک فاقد checkpoint نیز قابل resume نیستند.

ادامه یک attempt تازه با رضایت دوباره است؛ transcript یا stream provider را از نقطهٔ بایت قبلی ادامه نمی‌دهد. source hash، ریشهٔ ثبت‌شده و پروفایل بررسی می‌شوند. بودجهٔ کل زنجیره مشترک است: حداکثر سه attempt، شش درخواست مدل، دوازده ابزار و ۶۴٬۰۰۰ کاراکتر خروجی. checkpoint انتخابی و محدود است و ممکن است omission/truncation داشته باشد.

Restart تسک queued/running، اجرای running و اعمال applying را interrupted می‌کند؛ هیچ اثر مبهمی خودکار replay نمی‌شود. `RECONCILE` ثبت بررسی اپراتور است و موفقیت اثر، rollback یا قابلیت resume عمومی ایجاد نمی‌کند. نشست BFF در حافظه است؛ restart Next به pairing دوباره نیاز دارد.

منابع: [Runtime](../packages/local-agent/runtime.ts)، [RecoveryService](../packages/local-agent/recovery/service.ts)، [lease](../packages/local-agent/recovery/leases.ts)، [قرارداد recovery](../packages/agent-protocol/recovery.ts)، [Task UI](../features/agent/task-page.tsx)، [پنل recovery](../features/agent/recovery-panel.tsx).

<a id="ide"></a>

## 10. افزونهٔ IDE

افزونه برای یک Workspace محلی trusted با ریشهٔ canonical مطابق Runtime ساخته شده است. remote/SSH/WSL/container، virtual و همهٔ پنجره‌های multi-root رد می‌شوند. manifest از API پایدار VS Code با محدودهٔ `^1.95.0` استفاده می‌کند؛ این محدوده به‌تنهایی مدرک آزمون همهٔ میزبان‌ها نیست.

```sh
npm run package:ide
```

بستهٔ خصوصی تولیدشده `packages/ide-extension/dist/omnidesk-local-agent-0.1.0.vsix` است. فرمان‌های ثبت‌شده: `OmniDesk: Open Local Agent`، `OmniDesk: Attach Saved Selection` و `OmniDesk: Disconnect Local Agent`. نصب خودکار یا Marketplace وجود ندارد.

قابلیت‌های پیاده‌شده شامل pairing مستقل، نگهداری اعتبارنامه در SecretStorage، inspection، انتخاب مدل تأییدشده، اتصال به تسک اخیر، takeover، تمدید lease، review تغییر و اجرای فرمان و درخواست recovery است. انتخاب context از range ذخیره‌شده است: UI حداکثر یک انتخاب و پروتکل تا پنج reference را می‌پذیرد. فایل dirty/untitled/خارج از ریشه پذیرفته نمی‌شود؛ Runtime بایت ذخیره‌شده و hash را دوباره بررسی می‌کند.

Webview فقط projection نمایشی می‌گیرد و actionهای مجاز می‌فرستد؛ path، URL، token، model ID، shell و بایت نوشته‌شونده از پیام arbitrary آن پذیرفته نمی‌شود. CSP شبکه و script دلخواه را می‌بندد و متن با `textContent` نمایش داده می‌شود. اثر فایل و Docker در Runtime انجام می‌شود؛ افزونه terminal آزاد یا موتور دوم ندارد.

در M7، نصب VSIX و activation در پروفایل موقت **Cursor 3.33.23** با API `1.147.0` و Node داخلی `24.22.1` مشاهده شد؛ SecretStorage، task replay/takeover، dirty context و تسک inspection نیز بررسی شدند. password/approval/diff UI دستی کامل، مسیر مشترک تمام اثرها و محصول VS Code جداگانه هنوز آزموده نشده‌اند. شرح‌های «untested» در README تاریخی افزونه باید همراه این گزارش جدید خوانده شوند.

منابع: [manifest](../packages/ide-extension/package.json)، [Extension Host](../packages/ide-extension/extension.ts)، [bridge](../packages/ide-extension/bridge.ts)، [محدودیت location](../packages/ide-extension/location.ts)، [context](../packages/ide-extension/workspace-context.ts)، [پنل](../packages/ide-extension/panel.ts)، [host smoke](../scripts/ide-host-smoke.mjs).

<a id="storage"></a>

## 11. ذخیره‌سازی و دیتابیس

### مرورگر و تنظیم اتصال

| محل | داده |
| --- | --- |
| `omnidesk.workspace.v1` در localStorage | workspace گفتگو و پرامپت‌های Mock |
| `omnidesk.gateway-workspace.v1` | گفتگو و پرامپت‌های حالت واقعی |
| `omnidesk.preferences.v1` | ترجیحات رابط و پیش‌فرض گفتگو |
| `omnidesk.model-favorites.v1` | علاقه‌مندی مدل |
| `omnidesk.combo-prototypes.v1` | کامبوی Prototype محلی |
| cookie زبان | زبان غیرمحرمانه برای جهت بارگذاری بعدی |
| `.omnidesk/connection.json` | تنظیم اتصال سروری یا pointer پروفایل مشترک |
| `gateway-profile.json` در state Agent | پروفایل canonical پذیرفته‌شده، شامل credential خصوصی |

مرورگر با version و اعتبارسنجی داده می‌خواند؛ JSON خراب یا quota failure حالت موقت و پیام قابل مشاهده دارد. پاک‌کردن site data گفتگوهای همان مرورگر را حذف می‌کند. دیتابیس ابری برای حساب، گفتگو یا همگام‌سازی وجود ندارد. متادیتای نمونهٔ observability state دائمی یا دادهٔ SQLite Agent نیست.

### SQLite Agent

Agent از `node:sqlite` و `DatabaseSync` با foreign keys و WAL استفاده می‌کند. فایل `runtime.sqlite` در state خصوصی، schema فعلی نسخهٔ **۶** دارد. migrationها در سازندهٔ Store و با `PRAGMA user_version` اجرا می‌شوند؛ ORM یا پوشهٔ migration مستقل وجود ندارد. نسخهٔ جدیدترِ ناشناخته رد می‌شود.

| جدول | ستون‌ها/نقش اصلی |
| --- | --- |
| `meta` | `key`, `value`؛ شناسه و هویت ریشه، metadata و شواهد مدل |
| `grants` | `client`, hashهای access/refresh، زمان انقضا، استفاده و revocation |
| `spent` | hash refresh مصرف‌شده و ارتباط با client برای تشخیص reuse |
| `tasks` | `id`, `workspace`, `owner`, `status`, `revision`, `count`, `mode`, `details`, `control_revision`, `lease_expires` |
| `events` | کلید مرکب `(task,seq)` و JSON رویداد؛ مرتبط با tasks |
| `commands` | `id`, `actor`, `digest`, `receipt` برای deduplication |
| `proposals` | `id`, ارتباط task، digest یکتا، JSON پیشنهاد و status |
| `change_journal` | ارتباط proposal، state و receipt اعمال |
| `editor_guards` | actor، زمان گزارش و مسیرهای dirty |
| `executions` | ارتباط task، digest، JSON داده و snapshot، status و container |
| `task_budgets` | root attempt و شمارنده‌های attempts/requests/tools/output |
| `task_recovery` | task، root budget، attempt، parent، checkpoint، revision و consumed |
| `reconciliations` | task و زمان ثبت بررسی اپراتور |

تاریخچهٔ schema: پایهٔ grant/task/event/command؛ v2 mode/details؛ v3 control revision؛ v4 پیشنهاد/journal/guard؛ v5 execution؛ v6 lease/budget/checkpoint/reconciliation. تعریف دقیق SQL مرجع نهایی است؛ برخی ارتباطات مانند parent رشته‌اند و foreign key ندارند.

state می‌تواند prompt، پاسخ، snapshot، تصویر قبل/بعد فایل و excerpt checkpoint را نگه دارد. SQLite جای امن رمزگذاری‌شده برای همهٔ محتوای پروژه نیست؛ credential اصلی در پروفایل است و grantها hash می‌شوند. retention/pruning، encryption at rest و ابزار backup/restore خودکار پیاده نشده‌اند. پیش از downgrade یا حذف state، توقف Runtime و پشتیبان خصوصی لازم است؛ حذف پروفایل adopted می‌تواند pointer اتصال را بشکند.

منابع: [local workspace](../lib/adapters/local-workspace.ts)، [preferences](../lib/adapters/local-preferences.ts)، [Store و SQL کامل](../packages/local-agent/storage/sqlite.ts)، [profile](../packages/omniroute-client/node/profile.ts).

<a id="api"></a>

## 12. API و جریان داده

### API وب

| Method / مسیر | ورودی/خروجی اصلی |
| --- | --- |
| GET `/api/chat/models` | targetهای عمومی مدل و کامبو |
| POST `/api/chat` | `{model,messages,parameters}` → SSE نرمال‌شده |
| GET `/api/connection` | projection امن تنظیمات؛ بدون مقدار کلید |
| POST `/api/connection` | candidate محدود و revision → ذخیرهٔ تنظیم |
| POST `/api/connection?test=1` | candidate → نتایج مستقل `{chat,management}`؛ بدون ذخیره |
| GET `/api/management/catalog` | موجودی projection‌شده |
| GET `/api/management/analytics` | بازه/تاریخ معتبر → aggregate |
| GET `/api/management/logs` | query صفحه و فیلتر → پنجرهٔ رکوردها |
| GET `/api/management/logs/:id/payload` | متن مجاز و پالایش‌شدهٔ رکورد |
| GET `/api/management/trace/:id` | trace ثبت‌شده برای invocation واقعی |
| POST `/api/management/actions` | union عملیات محدود مدیریتی و review fields |

این مسیرها guard محلی Host/Origin دارند؛ ورود حساب چندکاربره وجود ندارد. نوع دقیق ورودی/خروجی در [قراردادهای chat](../lib/types/chat.ts)، [management](../lib/types/management.ts)، [adapter مدیریت](../lib/adapters/management.ts) و Route Handlerها تعریف شده است. این API یک proxy آزاد برای URL یا header دلخواه نیست.

### API Agent در BFF

همهٔ مسیرهای جدول زیر زیر `/api/agent/v1` هستند. `GET /session` cookie و CSRF bootstrap می‌کند. pairing نیز session و CSRF می‌خواهد؛ مسیرهای دیگر grant جفت‌شده لازم دارند. POSTها به Origin دقیق و header `X-OmniDesk-Csrf` نیاز دارند.

| مسیر | قرارداد اصلی |
| --- | --- |
| GET `/session` | `{connected,available,csrf}`؛ available فقط وجود discovery است |
| POST `/pairing/redeem` | `{code}` → اتصال پس از تأیید ترمینال |
| POST `/disconnect` | پاک‌کردن session grant و درخواست revoke |
| GET `/workspaces` | ریشهٔ ثبت‌شده با شناسه و نام امن |
| GET `/tree`, `/file`, `/search` | `workspaceId` و path/query نسبی → متن/entry/result محدود |
| GET `/tasks` | `workspaceId` → آخرین ۵۰ تسک |
| GET `/tasks/:id` | `TaskSnapshot` |
| GET `/tasks/:id/events` | `afterSeq` اختیاری → SSE با event `agent` و sequence |
| POST `/commands` | envelope نسخه‌دار برای start/cancel/acquire-control/renew-control/resume |
| GET `/gateway` | metadata امن پروفایل و وضعیت مدل‌های بررسی‌شده |
| POST `/gateway/adopt` | `{revision}`؛ بدون key یا URL در بدنه |
| POST `/gateway/probe` | `{modelId,revision,consent:true,operatorSelected?}` |
| GET `/changes` | `taskId` → پیشنهادها و `applyEnabled` |
| POST `/changes/decide` | `{proposalId,digest,expectedControlRevision,decision,confirmDelete}` |
| GET `/executor` | پیکربندی امن و قابلیت executor |
| GET `/executions` | `taskId` → پیشنهاد/نتیجهٔ اجرای ایزوله |
| POST `/executions/decide` | `{executionId,digest,expectedControlRevision,decision}` |
| GET `/recovery` | `taskId` → قابلیت ادامه، دلیل، revision و بودجه |

ساختار command شامل `protocol`، `commandId`، `workspaceId` و `body` است. خواندن مدل با `task.start`/`mode:read`، `modelId`، `profileRevision`، `prompt` و `allowWorkspaceContext:true` شروع می‌شود؛ دسترسی پیشنهادها و contextRefs اختیاری و اعتبارسنجی‌شده‌اند. تعریف کامل و دقیق در [agent-protocol](../packages/agent-protocol/index.ts) است.

خطای Agent به‌شکل `{error:{code}}` و status متناسب برمی‌گردد؛ خطاهای رایج شامل invalid_request، unauthorized، forbidden، conflict، busy، limit_exceeded و unavailable است. SSE شامل رویدادهای وضعیت، delta پاسخ، شروع/پایان ابزار، تغییر کنترل، proposal، execution، checkpoint و resumed است. متن خطای provider، stack یا secret بخشی از قرارداد عمومی نیست.

### Native Runtime

Runtime روی پورت ephemeral در IPv4 loopback گوش می‌کند؛ discovery و channel key در state خصوصی‌اند. Native API عمدتاً زیر `/v1` است؛ `/health` فقط اطلاعات identity/protocol می‌دهد. درخواست native به HMAC و مسیرهای محافظت‌شده به grant نیاز دارد. مسیرهای native-only برای bind ریشه، refresh/revoke، profile و editor-state وجود دارند؛ BFF همهٔ آن‌ها را به مرورگر باز نمی‌کند. مرورگر endpoint برای انتخاب Runtime URL، ارسال root مطلق یا گزارش آزاد dirty state ندارد.

سه جریان اصلی:

1. چت: Browser → `/api/chat` → اعتبارسنجی و target check → OmniRoute → SSE امن → Browser.
2. تسک: Browser → session/CSRF BFF یا IDE → native transport → Runtime → Engine → ابزار محدود/OmniRoute → event و SQLite → client.
3. اثر: proposal پایدار → تصمیم controller → تأیید محلی → بازبینی شرایط → writer یا executor → receipt/artifact؛ بدون شروع خودکار دوبارهٔ مدل.

منابع: [Routeهای API](../app/api)، [handler Agent](../lib/server/agent/handler.ts)، [session](../lib/server/agent/session.ts)، [transport بومی](../packages/agent-client/transport.ts)، [سرور Runtime](../packages/local-agent/server.ts).

<a id="security"></a>

## 13. امنیت و مرزهای اعتماد

احراز هویت وب‌اپ، حساب ابری نیست. سرویس برای استفادهٔ محلی طراحی شده و Host/Origin را کنترل می‌کند. BFF Agent cookie با `HttpOnly` و `SameSite=Strict`، CSRF و session حافظه‌ای دارد. pairing موفق cookie و CSRF را می‌چرخاند. browser runtime access/refresh bearer، channel key و root مطلق دریافت نمی‌کند.

Access grant حدود ۱۵ دقیقه معتبر است؛ refresh چرخشی سقف مطلق ۸ ساعت و idle حدود ۳۰ دقیقه دارد. reuse refresh خانواده را revoke می‌کند. CLI برای pairing و عملیات حساس تأیید جداگانه دارد. مجوز controller، proposal mode، file apply و executor از یکدیگر جدا هستند.

کانال HMAC روی **HTTP محلی** است؛ TLS نیست. امضا method/path/authorization/body digest و timestamp/nonce درخواست را پوشش می‌دهد. proof پاسخ، peer و status را تأیید می‌کند؛ امضای مستقل کامل body یا SSE نیست. کاربر سیستم‌عامل، kernel، daemon/image و میزبان افزونه بخشی از مرز اعتمادند.

دسترسی فایل descriptor-relative و با `openat`/`O_NOFOLLOW` است؛ هویت ریشه و نوع فایل بررسی و traversal، symlink و hardlink رد می‌شوند. `.env*`، credential storeها، `.git`، state خصوصی و خروجی‌های ساخت از مسیرهای ممنوع‌اند. `.gitignore` فقط زیرمجموعهٔ سادهٔ root را پشتیبانی می‌کند؛ nested/negation و semantics کامل Git وجود ندارد. redaction الگوها و کلیدهای شناخته‌شده best effort است؛ هر فایل مجاز ممکن است متن حساس دیگری داشته باشد.

تنظیم اتصال و پروفایل فایل خصوصی با mode `0600`، state با `0700` و credential IDE در SecretStorage است. این‌ها encryption at rest یا محافظت در برابر بدافزار همان کاربر نیستند. عمومی‌کردن BFF بدون لایهٔ حساب و authorization واقعی در محدودهٔ فعلی نیست.

منابع: [guard وب](../lib/server/omniroute.ts)، [session BFF](../lib/server/agent/session.ts)، [grantها](../packages/local-agent/auth/grants.ts)، [reader بومی](../packages/local-agent/native/reader.c)، [سیاست فایل](../packages/local-agent/workspace/files.ts)، [امنیت اثرها](../packages/local-agent/security/effects.ts).

### تشخیص خطاهای متداول

| نشانه | بررسی مرتبط با پیاده‌سازی |
| --- | --- |
| خطای ۴۰۳ | ممکن است guard محلی Host/Origin درخواست را رد کرده باشد یا درگاه مجوز کافی به کلید مدیریت نداده باشد؛ موفقیت مدل‌لیست به معنی مجوز مدیریت نیست |
| `not_configured` | mode، فایل تنظیم، pointer پروفایل یا credential معتبر نیست؛ تنظیم ذخیره‌شدهٔ خراب به‌صورت خاموش با env جایگزین نمی‌شود |
| `model_unverified` | مدل برای revision و قرارداد جاری تأیید نشده یا مدرک قبلی با تغییر پروفایل بی‌اعتبار شده |
| `conflict` | revision فرم/کنترل، preimage فایل یا وضعیت منبع تغییر کرده؛ آخرین وضعیت باید دوباره خوانده شود |
| نبود اتصال پس از restart وب | grantهای BFF در حافظه بوده‌اند و pairing دوباره لازم است |
| بسته‌شدن apply با وجود فایل سالم | فعال‌بودن apply، controller/lease، انقضا، preimage و guard قدیمی/dirty IDE مستقل بررسی می‌شوند |
| شکست build کانتینری | snapshot محدود است و dependencyها حذف شده‌اند؛ وجود profile build تضمین اجرای همهٔ پروژه‌ها نیست |

<a id="ui"></a>

## 14. رابط، زبان و دسترس‌پذیری

فارسی RTL و انگلیسی LTR با ذخیرهٔ ترجیح و cookie زبان پیاده شده‌اند. جهت سند، ناوبری، بسیاری از labelها، پیام‌ها و قالب عدد/تاریخ تغییر می‌کند؛ متن گفتگو، نام اپراتور و model ID ترجمه نمی‌شود. ترجمهٔ ناموجود به متن مبدأ برمی‌گردد؛ پوشش کامل تک‌تک رشته‌ها تضمین نشده است.

تم فعلی تاریک است. متن استاندارد/بزرگ، reduced motion، sidebar جمع‌شونده، drawer موبایل، tooltip ناوبری، skip link، modal با Escape و مدیریت focus، حالت loading/error/empty، کپی با feedback و layout واکنش‌گرا وجود دارند. مدل/کامبو/provider واقعی از کارت‌ها، badgeها و details مشترک بهره می‌برند.

ترجیحات دارای draft مشترک، Save/Cancel و reset با تأیید هستند؛ reset ابتدا draft را عوض می‌کند. پیش‌فرض‌های ذخیره‌شده به گفتگوهای تازه کپی می‌شوند و تاریخچهٔ گفتگوهای موجود را تغییر نمی‌دهند. تغییر اتصال مستقل از draft ترجیحات است. تنظیم نمایش capability، مجوز واقعی مدل یا Agent ایجاد نمی‌کند.

منابع: [i18n](../lib/i18n/index.tsx)، [PreferencesProvider](../features/settings/preferences-provider.tsx)، [صفحات تنظیمات](../features/settings/preferences-page.tsx)، [AppShell](../components/layout/app-shell.tsx)، [راهنمای زبان و اتصال](settings-and-language.md).

<a id="evidence"></a>

## 15. شواهد بررسی و موارد باقی‌مانده

این بخش **نتایج ثبت‌شدهٔ M7** را نقل می‌کند؛ مستندسازی فعلی اجرای دوبارهٔ آن‌ها نیست. در M7 lint، typecheck، ساخت Web/Agent/VSIX، چهار بررسی قرارداد، ۶۲ تست Agent شامل Docker با image موجود، سه تست خالص IDE و smoke میزبان موقت Cursor ثبت شده‌اند. Browser evidence: چت gateway ۱۸، management ۱۶، settings شش، Agent دوازده و UI عمومی ۵۹ مورد با شواهد موفق؛ یک skip عمدی در UI عمومی باقی است. برخی موارد پس از اصلاح و اجرای مجدد هدفمند پاس شده‌اند، نه در یک اجرای کامل بدون شکست.

دو تأیید آخرِ mobile help و English settings با اجازهٔ جداگانه اجرا و موفق شدند. خطای مشاهده‌شدهٔ حل‌نشده در gate ثبت نشده است؛ این نتیجه، آزمون همهٔ قابلیت‌ها یا تکمیل همهٔ الزامات اولیه نیست. جزئیات retry، نسخه‌ها و حدود دقیق در [گزارش M7](phase-1-architecture/m7-report.md) و [فهرست artifact](phase-1-architecture/m7-artifacts.md) است.

| مورد باقی‌مانده | وضعیت واقعی |
| --- | --- |
| ابزار Git status/branch/diff | پیاده نشده؛ `.git` از خواندن عمومی کنار گذاشته می‌شود |
| ساخت/ثبت/تعویض Workspace در UI | پیاده نشده؛ ثبت یک پوشهٔ موجود با CLI |
| انتخاب چند root | پیاده نشده؛ IDE multi-root را رد می‌کند |
| بازیابی تسک اثرگذار | پشتیبانی نمی‌شود؛ فقط ادامهٔ read خالص با checkpoint |
| تغییر چندفایلی اتمیک و rollback | پیاده نشده |
| shell آزاد، PTY و terminal تعاملی Agent | پیاده نشده؛ فقط executor ثابت اختیاری |
| نصب وابستگی و build عمومی هر پروژه | پیاده نشده؛ محدودیت snapshot و اجرای بدون شبکه |
| Agent Markdown، RAG و حافظهٔ معنایی | پیاده نشده |
| فایل/صوت/تصویر واقعی در چت | پیاده نشده؛ ضمیمهٔ Mock فقط metadata |
| cloud account، تیم، sync و relay | پیاده نشده |
| retention/pruning و encryption at rest | پیاده نشده |
| چرخهٔ کامل Web+IDE با همهٔ اثرها در یک نشست واقعی | هنوز مدرک پذیرش ندارد |
| VS Code واقعی، Linux و Windows | VS Code/Linux آزموده نشده؛ Windows Runtime پشتیبانی نمی‌شود |
| انتشار، signing، installer و auto-update | آماده/منتشر نشده؛ VSIX خصوصی است |
| مجوز عمومی، SBOM و noticeهای کامل transitive | تکمیل نشده |

برای جزئیات عملی به [راهنمای Local Agent](local-agent.md)، [اتصال و زبان](settings-and-language.md) و [ماتریس محدوده](phase-1-architecture/m7-release-matrix.md) مراجعه کنید. این سند قابلیت آینده را تعهد پیاده‌سازی یا اجازهٔ انتشار تلقی نمی‌کند.
