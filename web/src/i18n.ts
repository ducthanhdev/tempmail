export type Lang = 'vi' | 'en' | 'ru';

export interface TermsSection {
  heading: string;
  items: string[];
}

export interface Translation {
  langName: string;
  live: string;
  connecting: string;
  rulesButton: string;
  sendTest: string;
  sending: string;
  heroTitle: string;
  heroSubtitle: string;
  yourEmailLabel: string;
  generating: string;
  ttlPrefix: string;
  copy: string;
  copied: string;
  randomize: string;
  custom: string;
  customPlaceholder: string;
  apply: string;
  cancel: string;
  recent: string;
  disclaimerStrip: string;
  disclaimerLink: string;
  inbox: string;
  messageSingular: string;
  messagePlural: string;
  searchPlaceholder: string;
  refresh: string;
  emptyTitle: string;
  emptyFilteredTitle: string;
  emptyFilteredHint: string;
  emptyDevHint: string;
  emptyProdHint: (addr: string) => string;
  selectTitle: string;
  selectHint: string;
  htmlTab: string;
  textTab: string;
  from: string;
  deleteTitle: string;
  noPreview: string;
  emptyBody: string;
  footerRights: string;
  footerTerms: string;
  footerDisclaimer: string;
  errorCreateInbox: string;
  errorSendTest: string;
  termsModalTitle: string;
  termsUpdated: string;
  termsIntro: string;
  termsClose: string;
  termsAcknowledge: string;
  termsSections: TermsSection[];
}

export const TRANSLATIONS: Record<Lang, Translation> = {
  vi: {
    langName: 'VI',
    live: 'Trực tuyến',
    connecting: 'Đang kết nối',
    rulesButton: 'Nội quy & Điều khoản',
    sendTest: 'Gửi mail test',
    sending: 'Đang gửi...',
    heroTitle: 'Email tạm thời tức thì',
    heroSubtitle: 'Nhận mã OTP và thư xác nhận nhanh chóng, an toàn, không cần đăng ký tài khoản.',
    yourEmailLabel: 'Địa chỉ email tạm của bạn',
    generating: 'Đang tạo địa chỉ...',
    ttlPrefix: 'Tự hủy sau',
    copy: 'Sao chép',
    copied: 'Đã chép!',
    randomize: 'Đổi ngẫu nhiên',
    custom: 'Tự đặt tên',
    customPlaceholder: 'ten-tuy-chon',
    apply: 'Áp dụng',
    cancel: 'Hủy',
    recent: 'Gần đây:',
    disclaimerStrip:
      'Chỉ dùng cho mục đích hợp pháp. Thư sẽ tự xóa và chúng tôi không chịu trách nhiệm cho bất kỳ vấn đề phát sinh nào.',
    disclaimerLink: 'Xem Nội quy & Miễn trừ trách nhiệm',
    inbox: 'Hộp thư đến',
    messageSingular: 'thư',
    messagePlural: 'thư',
    searchPlaceholder: 'Tìm theo người gửi hoặc tiêu đề...',
    refresh: 'Làm mới',
    emptyTitle: 'Đang chờ email đến...',
    emptyFilteredTitle: 'Không tìm thấy thư phù hợp',
    emptyFilteredHint: 'Thử xóa từ khóa tìm kiếm.',
    emptyDevHint: 'Bấm "Gửi mail test" ở thanh trên hoặc gửi qua SMTP nội bộ.',
    emptyProdHint: (addr) => `Mọi thư gửi tới ${addr} sẽ tự động hiển thị tại đây ngay lập tức.`,
    selectTitle: 'Chọn một email để đọc',
    selectHint: 'Nội dung HTML được cách ly an toàn và tự động chặn ảnh theo dõi (tracking pixel).',
    htmlTab: 'HTML',
    textTab: 'Văn bản',
    from: 'Từ',
    deleteTitle: 'Xóa thư',
    noPreview: 'Không có bản xem trước',
    emptyBody: 'Nội dung trống',
    footerRights: '© 2026 min-tempmail. Dịch vụ email tạm thời.',
    footerTerms: 'Nội quy sử dụng',
    footerDisclaimer: 'Miễn trừ trách nhiệm',
    errorCreateInbox: 'Không thể tạo hộp thư mới',
    errorSendTest: 'Gửi email test thất bại',
    termsModalTitle: 'Nội quy, Điều khoản Dịch vụ & Miễn trừ Trách nhiệm',
    termsUpdated: 'Cập nhật lần cuối: 12/2026',
    termsIntro:
      'Bằng việc truy cập và sử dụng dịch vụ này, bạn xác nhận đã đọc, hiểu rõ và đồng ý toàn bộ các nội quy và điều khoản miễn trừ trách nhiệm dưới đây.',
    termsClose: 'Đóng',
    termsAcknowledge: 'Tôi đã hiểu và đồng ý',
    termsSections: [
      {
        heading: '1. Tính chất tạm thời & Tự động xóa dữ liệu',
        items: [
          'Tất cả địa chỉ email và thư nhận được chỉ mang tính chất tạm thời và sẽ bị xóa vĩnh viễn sau khi hết thời gian hiệu lực (TTL) mà không thể khôi phục.',
          'Không sử dụng dịch vụ cho tài khoản ngân hàng, ví điện tử, giấy tờ pháp lý, tài khoản công việc hoặc bất kỳ dữ liệu quan trọng lâu dài nào.',
          'Hộp thư hoạt động không cần mật khẩu: bất kỳ ai biết hoặc đoán trúng tên hộp thư tùy chỉnh đều có thể xem thư bên trong.',
        ],
      },
      {
        heading: '2. Nội quy sử dụng (Các hành vi bị nghiêm cấm)',
        items: [
          'Nghiêm cấm sử dụng dịch vụ để spam, lừa đảo, giả mạo danh tính, phát tán mã độc, tấn công mạng hoặc vi phạm pháp luật hiện hành.',
          'Nghiêm cấm lạm dụng API, tạo hộp thư hàng loạt bằng công cụ tự động gây quá tải hệ thống.',
          'Chúng tôi có quyền chặn IP, xóa hộp thư hoặc ngừng cung cấp dịch vụ bất cứ lúc nào mà không cần báo trước nếu phát hiện hành vi vi phạm.',
        ],
      },
      {
        heading: '3. Miễn trừ trách nhiệm toàn diện (Không chịu trách nhiệm)',
        items: [
          'Dịch vụ được cung cấp "NGUYÊN TRẠNG" (AS-IS) và "THEO KHẢ NĂNG HIỆN CÓ" (AS-AVAILABLE), không kèm theo bất kỳ cam kết bảo đảm nào về tính liên tục, tốc độ hay độ chính xác.',
          'Chúng tôi KHÔNG CHỊU TRÁCH NHIỆM cho bất kỳ thiệt hại trực tiếp, gián tiếp, ngẫu nhiên hay hệ quả nào phát sinh từ việc sử dụng hoặc không thể sử dụng dịch vụ.',
          'Chúng tôi không chịu trách nhiệm đối với: việc mất mát/thất lạc email hoặc mã OTP, gián đoạn máy chủ, bị khóa hoặc hạn chế tài khoản trên nền tảng bên thứ ba, lộ thông tin do người dùng tự đặt tên hộp thư dễ đoán, hoặc nội dung email từ người gửi bên ngoài.',
          'Người dùng hoàn toàn tự chịu trách nhiệm trước pháp luật đối với mọi hành vi sử dụng dịch vụ của mình.',
        ],
      },
    ],
  },
  en: {
    langName: 'EN',
    live: 'Live',
    connecting: 'Connecting',
    rulesButton: 'Terms & Rules',
    sendTest: 'Send Test',
    sending: 'Sending...',
    heroTitle: 'Instant Temporary Email',
    heroSubtitle: 'Receive OTP codes and verification emails in real time — no sign-up required.',
    yourEmailLabel: 'Your temporary email address',
    generating: 'Generating address...',
    ttlPrefix: 'Expires in',
    copy: 'Copy Email',
    copied: 'Copied!',
    randomize: 'Randomize',
    custom: 'Custom',
    customPlaceholder: 'custom-name',
    apply: 'Apply',
    cancel: 'Cancel',
    recent: 'Recent:',
    disclaimerStrip:
      'For lawful use only. Messages auto-delete and we assume no liability for any issues arising from use.',
    disclaimerLink: 'Read Rules & Disclaimer',
    inbox: 'Inbox',
    messageSingular: 'message',
    messagePlural: 'messages',
    searchPlaceholder: 'Filter by sender or subject...',
    refresh: 'Refresh',
    emptyTitle: 'Waiting for incoming mail...',
    emptyFilteredTitle: 'No matching emails',
    emptyFilteredHint: 'Try clearing your search filter.',
    emptyDevHint: 'Click "Send Test" above or deliver via local SMTP.',
    emptyProdHint: (addr) => `Emails sent to ${addr} will appear here automatically.`,
    selectTitle: 'Select a message to read',
    selectHint: 'HTML emails render inside a sandboxed frame with external tracking pixels blocked.',
    htmlTab: 'HTML',
    textTab: 'Plain text',
    from: 'From',
    deleteTitle: 'Delete message',
    noPreview: 'No preview',
    emptyBody: 'Empty body',
    footerRights: '© 2026 min-tempmail. Disposable email service.',
    footerTerms: 'Terms & Rules',
    footerDisclaimer: 'Liability Disclaimer',
    errorCreateInbox: 'Failed to create inbox',
    errorSendTest: 'Failed to send test email',
    termsModalTitle: 'Terms of Service, Rules & Liability Disclaimer',
    termsUpdated: 'Last updated: Dec 2026',
    termsIntro:
      'By accessing or using this service, you confirm that you have read, understood, and agreed to all rules, terms, and liability disclaimers below.',
    termsClose: 'Close',
    termsAcknowledge: 'I understand & agree',
    termsSections: [
      {
        heading: '1. Temporary Nature & Auto-Deletion',
        items: [
          'All email addresses and received messages are strictly temporary and permanently deleted once the TTL expires, with no recovery possible.',
          'Do not use this service for banking, financial accounts, legal records, work accounts, or any sensitive/long-term data.',
          'Inboxes have no password: anyone who knows or guesses a custom inbox name can read the messages inside it.',
        ],
      },
      {
        heading: '2. Acceptable Use Rules (Prohibited Conduct)',
        items: [
          'You may not use this service for spam, fraud, phishing, impersonation, malware distribution, cyberattacks, or any unlawful activity.',
          'Automated abuse, mass inbox creation, or excessive API traffic that degrades the service is strictly prohibited.',
          'We reserve the right to block IPs, delete inboxes, or suspend access at any time without prior notice if abuse or violations are detected.',
        ],
      },
      {
        heading: '3. Full Liability Disclaimer (No Responsibility Assumed)',
        items: [
          'This service is provided strictly "AS IS" and "AS AVAILABLE", without warranties of any kind regarding uptime, delivery speed, security, or availability.',
          'We bear ZERO LIABILITY for any direct, indirect, incidental, consequential, or punitive damages resulting from your use of or inability to use this service.',
          'We are not responsible for missed or lost emails/OTP codes, server downtime, third-party account bans or restrictions, exposure caused by guessable custom inbox names, or any third-party email content.',
          'You are solely responsible for ensuring your use complies with all applicable local and international laws.',
        ],
      },
    ],
  },
  ru: {
    langName: 'RU',
    live: 'Онлайн',
    connecting: 'Подключение',
    rulesButton: 'Правила и условия',
    sendTest: 'Тест письмо',
    sending: 'Отправка...',
    heroTitle: 'Временная почта мгновенно',
    heroSubtitle: 'Получайте OTP-коды и письма подтверждения в реальном времени без регистрации.',
    yourEmailLabel: 'Ваш временный адрес почты',
    generating: 'Создание адреса...',
    ttlPrefix: 'Удалится через',
    copy: 'Копировать',
    copied: 'Скопировано!',
    randomize: 'Случайный',
    custom: 'Своё имя',
    customPlaceholder: 'svoe-imya',
    apply: 'Применить',
    cancel: 'Отмена',
    recent: 'Недавние:',
    disclaimerStrip:
      'Только для законного использования. Письма удаляются автоматически; мы не несём ответственности за любые последствия.',
    disclaimerLink: 'Правила и отказ от ответственности',
    inbox: 'Входящие',
    messageSingular: 'письмо',
    messagePlural: 'писем',
    searchPlaceholder: 'Поиск по отправителю или теме...',
    refresh: 'Обновить',
    emptyTitle: 'Ожидание входящих писем...',
    emptyFilteredTitle: 'Подходящие письма не найдены',
    emptyFilteredHint: 'Попробуйте очистить фильтр поиска.',
    emptyDevHint: 'Нажмите «Тест письмо» выше или отправьте через локальный SMTP.',
    emptyProdHint: (addr) => `Все письма на адрес ${addr} появятся здесь автоматически.`,
    selectTitle: 'Выберите письмо для чтения',
    selectHint: 'HTML-письма открываются в изолированном iframe с блокировкой трекинг-пикселей.',
    htmlTab: 'HTML',
    textTab: 'Текст',
    from: 'От',
    deleteTitle: 'Удалить письмо',
    noPreview: 'Нет предпросмотра',
    emptyBody: 'Пустое сообщение',
    footerRights: '© 2026 min-tempmail. Сервис временной почты.',
    footerTerms: 'Правила использования',
    footerDisclaimer: 'Отказ от ответственности',
    errorCreateInbox: 'Не удалось создать ящик',
    errorSendTest: 'Не удалось отправить тестовое письмо',
    termsModalTitle: 'Правила сервиса, условия и отказ от ответственности',
    termsUpdated: 'Обновлено: дек. 2026',
    termsIntro:
      'Используя данный сервис, вы подтверждаете, что прочитали, поняли и полностью принимаете указанные ниже правила и условия отказа от ответственности.',
    termsClose: 'Закрыть',
    termsAcknowledge: 'Я понял и согласен',
    termsSections: [
      {
        heading: '1. Временный характер и автоудаление данных',
        items: [
          'Все адреса и полученные письма являются строго временными и безвозвратно удаляются по истечении срока действия (TTL).',
          'Не используйте сервис для банковских, финансовых, юридических, рабочих или любых важных долгосрочных аккаунтов.',
          'Почтовые ящики не защищены паролем: любой, кто знает или угадает выбранное имя, сможет прочитать входящие письма.',
        ],
      },
      {
        heading: '2. Правила использования (запрещённые действия)',
        items: [
          'Запрещено использовать сервис для спама, мошенничества, фишинга, выдачи себя за другое лицо, распространения вредоносного ПО или иных незаконных действий.',
          'Запрещено автоматизированное злоупотребление API и массовое создание ящиков, создающее нагрузку на сервер.',
          'Мы вправе заблокировать IP, удалить ящики или прекратить доступ в любое время без предварительного уведомления при нарушении правил.',
        ],
      },
      {
        heading: '3. Полный отказ от ответственности',
        items: [
          'Сервис предоставляется «КАК ЕСТЬ» (AS IS) и «ПО МЕРЕ ДОСТУПНОСТИ» (AS AVAILABLE) без каких-либо гарантий бесперебойной работы, скорости доставки или сохранности.',
          'Мы НЕ НЕСЁМ НИКАКОЙ ОТВЕТСТВЕННОСТИ за любые прямые, косвенные, случайные или сопутствующие убытки, связанные с использованием или невозможностью использования сервиса.',
          'Мы не отвечаем за потерю писем или OTP-кодов, простои сервера, блокировку аккаунтов сторонними сервисами, утечку данных из-за простых имён ящиков или содержание писем от отправителей.',
          'Пользователь самостоятельно несёт полную юридическую ответственность за все свои действия при работе с сервисом.',
        ],
      },
    ],
  },
};

export function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('min_tempmail_lang');
    if (saved === 'vi' || saved === 'en' || saved === 'ru') return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('vi')) return 'vi';
  if (nav.startsWith('ru')) return 'ru';
  return 'vi';
}
