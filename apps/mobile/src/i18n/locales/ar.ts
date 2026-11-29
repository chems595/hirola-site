import type { Messages } from './fr';

/** Arabe (RTL). Les formes plurielles supplémentaires (zero/two/few/many) sont ajoutées à part. */
const ar: Messages & { home: Messages['home'] & Record<string, string> } = {
  app: { name: 'Projet Football' },
  tabs: { matches: 'المباريات', competitions: 'البطولات', favorites: 'المفضلة', search: 'بحث', settings: 'الإعدادات' },
  common: { retry: 'إعادة المحاولة', notAvailable: 'غير متوفر', seeAll: 'عرض الكل', source: 'المصدر: {{source}}', updatedAgo: 'آخر تحديث {{time}}', close: 'إغلاق', share: 'مشاركة', follow: 'متابعة', following: 'متابَع', back: 'رجوع', vs: 'ضد', today: 'اليوم', tomorrow: 'غداً', yesterday: 'أمس' },
  home: {
    filterAll: 'الكل', filterLive: 'مباشر', filterUpcoming: 'القادمة', filterFinished: 'المنتهية', favoritesOnly: 'مفضلتي',
    noMatchesTitle: 'لا توجد مباريات في هذا اليوم', noMatchesBody: 'جرّب تاريخاً آخر أو أزل عوامل التصفية.',
    noFilterResultTitle: 'لا توجد مباريات مطابقة', noFilterResultBody: 'غيّر عوامل التصفية لعرض المزيد.',
    liveCount_one: '{{count}} مباشر', liveCount_other: '{{count}} مباشر', matchCount_one: 'مباراة واحدة', matchCount_other: '{{count}} مباراة',
    liveCount_zero: 'لا مباريات مباشرة', liveCount_two: 'مباراتان مباشرتان', liveCount_few: '{{count}} مباريات مباشرة', liveCount_many: '{{count}} مباراة مباشرة',
    matchCount_zero: 'لا مباريات', matchCount_two: 'مباراتان', matchCount_few: '{{count}} مباريات', matchCount_many: '{{count}} مباراة',
    pickDate: 'اختر تاريخاً', filterPlaceholder: 'تصفية حسب الفريق أو البطولة', collapse: 'طي', expand: 'توسيع',
  },
  status: { tbd: 'الموعد لم يُحدد', halftime: 'الاستراحة', etBreak: 'استراحة', penalties: 'ركلات الترجيح', suspended: 'متوقفة', ft: 'انتهت', aet: 'بعد التمديد', pen: 'بعد الترجيح', postponed: 'مؤجلة', cancelled: 'ملغاة', abandoned: 'أوقفت نهائياً', awarded: 'قرار إداري', walkover: 'انسحاب', unknown: 'حالة غير معروفة', live: 'جارية' },
  banner: { demo: 'بيانات تجريبية — نتائج وهمية', offline: 'غير متصل — عرض البيانات المحفوظة', delayed: 'التحديثات متأخرة', stale: 'قد تكون البيانات قديمة', providerDown: 'مصدر البيانات غير متاح — قد تتأخر النتائج', reconnecting: 'جارٍ إعادة الاتصال بالبث المباشر…' },
  errors: {
    offlineTitle: 'لا يوجد اتصال', offlineBody: 'تحقق من اتصالك بالإنترنت. البيانات التي اطلعت عليها ما زالت متاحة.',
    backendTitle: 'تعذر الوصول إلى الخادم', backendBody: 'خوادمنا لا تستجيب حالياً. حاول مرة أخرى بعد قليل.',
    providerTitle: 'مصدر البيانات غير متاح', providerBody: 'مزود البيانات لا يستجيب. قد تكون المعلومات المعروضة متأخرة.',
    notFoundTitle: 'غير موجود', notFoundBody: 'هذا المحتوى غير موجود أو لم يعد متاحاً.',
    serverTitle: 'خطأ غير متوقع', serverBody: 'حدث خطأ من جهتنا وتم تسجيله.',
    rateLimitedTitle: 'طلبات كثيرة', rateLimitedBody: 'انتظر بضع ثوانٍ ثم حاول مجدداً.',
  },
  match: {
    tabSummary: 'الملخص', tabStats: 'الإحصائيات', tabLineups: 'التشكيلات', tabStandings: 'الترتيب', tabH2H: 'المواجهات',
    kickoff: 'انطلاق المباراة', venue: 'الملعب', referee: 'الحكم', round: 'الجولة', halftimeScore: 'الشوط الأول {{home}}–{{away}}', penaltiesScore: 'الترجيح {{home}}–{{away}}',
    noEventsYet: 'لا أحداث حتى الآن.', noEventsCoverage: 'أحداث المباراة غير متوفرة لهذه البطولة.',
    ownGoal: 'هدف عكسي', penaltyGoal: 'ركلة جزاء', missedPenalty: 'ركلة جزاء ضائعة', yellowCard: 'بطاقة صفراء', redCard: 'بطاقة حمراء', secondYellow: 'إنذار ثانٍ',
    substitution: 'تبديل', var: 'الفار', varGoalCancelled: 'إلغاء هدف بعد الفار', varPenaltyAwarded: 'احتساب ركلة جزاء بعد الفار', varPenaltyCancelled: 'إلغاء ركلة جزاء بعد الفار', varOther: 'قرار الفار',
    assist: 'صناعة: {{name}}', goalCancelled: 'ملغى', shootout: 'ركلات الترجيح', kickScored: 'سجّل', kickMissed: 'أضاع', halfTime: 'الاستراحة', fullTime: 'نهاية المباراة',
    noStats: 'الإحصائيات غير متوفرة لهذه المباراة.', noStatsYet: 'ستظهر الإحصائيات بعد انطلاق المباراة.',
    lineupsNotYet: 'لم تُنشر التشكيلات الرسمية بعد.', lineupsNotCovered: 'التشكيلات غير متوفرة لهذه البطولة.',
    formation: 'الخطة', coach: 'المدرب', starters: 'الأساسيون', substitutes: 'البدلاء', noGrid: 'المصدر لا يوفر مراكز اللاعبين على الملعب.', captain: 'القائد',
    noStandings: 'لا يوجد ترتيب لهذه البطولة.', h2hEmpty: 'لا توجد مواجهات سابقة معروفة.', h2hSummary: '{{home}} فوز · {{draws}} تعادل · {{away}} فوز',
    shareText: '{{home}} {{score}} {{away}} — {{competition}}', events: 'الأحداث', information: 'معلومات', in: 'دخول', out: 'خروج',
  },
  stats: {
    possession: 'الاستحواذ', expected_goals: 'الأهداف المتوقعة (xG)', total_shots: 'التسديدات', shots_on_target: 'على المرمى', shots_off_target: 'خارج المرمى', blocked_shots: 'تسديدات مصدودة',
    shots_inside_box: 'داخل المنطقة', shots_outside_box: 'خارج المنطقة', big_chances: 'فرص محققة', corners: 'الركنيات', fouls: 'الأخطاء', offsides: 'التسلل', yellow_cards: 'البطاقات الصفراء',
    red_cards: 'البطاقات الحمراء', goalkeeper_saves: 'تصديات الحارس', total_passes: 'التمريرات', accurate_passes: 'تمريرات صحيحة', pass_accuracy: 'دقة التمرير', duels_won: 'الالتحامات الناجحة', tackles: 'العرقلات', interceptions: 'قطع الكرات', goals_prevented: 'أهداف منعها الحارس',
  },
  competition: {
    tabStandings: 'الترتيب', tabMatches: 'المباريات', tabScorers: 'الهدافون', colTeam: 'الفريق', colPlayed: 'لعب', colWon: 'ف', colDrawn: 'ت', colLost: 'خ', colDiff: '+/-', colPoints: 'نقاط', colForm: 'الأداء',
    goals: 'أهداف', assists: 'صناعة', recent: 'آخر النتائج', upcoming: 'القادمة', noScorers: 'قائمة الهدافين غير متوفرة.', season: 'موسم {{season}}', group: 'المجموعة {{name}}', allCompetitions: 'كل البطولات', women: 'سيدات',
  },
  team: {
    tabMatches: 'المباريات', tabSquad: 'التشكيلة', tabTransfers: 'الانتقالات', tabInfo: 'معلومات', founded: 'التأسيس', stadium: 'الملعب', capacity: 'السعة', coach: 'المدرب', country: 'البلد', competitions: 'البطولات',
    noTransfers: 'لا توجد انتقالات مؤكدة.', feeUndisclosed: 'المبلغ غير معلن', transferIn: 'قادم', transferOut: 'راحل', transferConfirmedOnly: 'انتقالات رسمية فقط. لا تُعرض الشائعات هنا أبداً.',
    transferKind: { permanent: 'انتقال', loan: 'إعارة', loan_return: 'عودة من إعارة', free: 'انتقال حر', end_of_contract: 'نهاية العقد', unknown: 'نوع غير محدد' },
  },
  positions: { G: 'حارس مرمى', D: 'مدافع', M: 'لاعب وسط', F: 'مهاجم', groupG: 'حراس المرمى', groupD: 'المدافعون', groupM: 'لاعبو الوسط', groupF: 'المهاجمون' },
  player: {
    age: '{{age}} سنة', birthDate: 'تاريخ الميلاد', height: 'الطول', heightValue: '{{cm}} سم', foot: 'القدم المفضلة', footLeft: 'اليسرى', footRight: 'اليمنى', footBoth: 'كلتاهما', nationality: 'الجنسية', position: 'المركز', number: 'الرقم', club: 'النادي',
    seasonStats: 'إحصائيات الموسم', apps: 'مباريات', starts: 'أساسي', minutes: 'دقائق', goals: 'أهداف', assists: 'صناعة', cards: 'بطاقات', career: 'المسيرة', present: 'الآن', loan: 'إعارة',
    marketValue: 'القيمة السوقية', marketValueUnavailable: 'غير متوفرة: لم يتم بعد دمج أي مصدر مرخّص للقيم السوقية.', marketValueEstimate: 'تقدير بتاريخ {{date}} · {{source}} — ليست قيمة انتقال ولا راتباً.',
  },
  favorites: { emptyTitle: 'تابع ما يهمك', emptyBody: 'اضغط على النجمة في فريق أو بطولة أو مباراة لتجدها هنا.', teams: 'الفرق', competitions: 'البطولات', matches: 'مباريات متابَعة', players: 'اللاعبون', todayForYou: 'اليوم من أجلك', nothingToday: 'لا يلعب أي من مفضلاتك اليوم.', added: 'أضيف إلى المفضلة', removed: 'أزيل من المفضلة' },
  search: { placeholder: 'فرق، بطولات، لاعبون', hint: 'اكتب حرفين على الأقل.', noResults: 'لا نتائج لـ «{{q}}»', teams: 'الفرق', competitions: 'البطولات', players: 'اللاعبون' },
  settings: {
    appearance: 'المظهر', theme: 'السمة', themeSystem: 'النظام', themeDark: 'داكن', themeLight: 'فاتح', language: 'اللغة', languageSystem: 'لغة الجهاز', timezone: 'المنطقة الزمنية', timezoneDevice: 'منطقة الجهاز ({{tz}})',
    compact: 'عرض مضغوط', dataSaver: 'توفير البيانات', dataSaverHint: 'يوقف الاتصال المباشر الدائم ويقلل التحديثات.',
    notifications: 'الإشعارات', notificationsEnable: 'تفعيل الإشعارات', notificationsHint: 'فقط للفرق والبطولات والمباريات التي تتابعها.', notificationsDenied: 'الإشعارات محظورة في إعدادات النظام.', notificationsUnsupported: 'الإشعارات غير متاحة على هذه المنصة.',
    quietHours: 'ساعات الهدوء (23:00–07:00)', privacy: 'الخصوصية', privacyHint: 'تبقى المفضلة والإعدادات على جهازك. لا حساب، لا إعلانات، لا أدوات تتبع.',
    deleteServerData: 'حذف بياناتي من الخادم', deleteServerDataHint: 'يمحو معرّف الإشعارات واشتراكاتك من خوادمنا.', deleteDone: 'تم حذف بيانات الخادم.', deleteNothing: 'لا توجد بيانات على الخادم.', clearLocal: 'مسح البيانات المحلية',
    about: 'حول التطبيق', version: 'الإصدار', environment: 'بيئة البيانات', envDemo: 'تجريبية (وهمية)', envLive: 'حقيقية', dataSources: 'مصادر البيانات', dataSourcesBody: 'تأتي البيانات الرياضية من مزودين معروفين؛ وتحتفظ كل معلومة بمصدرها ووقتها.', legal: 'معلومات قانونية',
  },
  notifCategories: { kickoff: 'انطلاق المباراة', goal: 'الأهداف', goal_cancelled: 'الأهداف الملغاة', penalty: 'ركلات الجزاء', red_card: 'البطاقات الحمراء', halftime: 'الاستراحة', full_time: 'نهاية المباراة', lineups: 'التشكيلات', transfer: 'الانتقالات المؤكدة' },
  form: { W: 'ف', D: 'ت', L: 'خ' },
  a11y: { favoriteAdd: 'إضافة إلى المفضلة', favoriteRemove: 'إزالة من المفضلة', previousDay: 'اليوم السابق', nextDay: 'اليوم التالي', matchRow: '{{home}} ضد {{away}}، {{status}}', score: '{{home}} مقابل {{away}}' },
};
export default ar;
