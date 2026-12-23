import type { Lang } from '@/state/store';

const en = {
  brand: 'Kuthban 1', tagline: 'Residences · Muscat', walkShared: 'Take a walk through', showBuilding: 'The building, floor by floor', sendWhats: 'Send on WhatsApp', almostText: 'Your request is written. Send it to the sales team on WhatsApp and they will take it from there.', almost: 'One step left', beds2: '2 bedrooms', beds1: '1 bedroom', sending: 'Sending', sendFail: 'The request did not go through. Try again, or write to us on WhatsApp.', browse: 'Choose a residence', fromPrice: 'From', perSqm: 'Price per m²', optional: 'optional', anyResidence: 'Not decided yet', seeInside: 'Go inside', onFloors: 'See it on level', endTitleShared: 'Part of every home here', endTitle: 'Your place is here',
  openLine: 'It begins with sand', skipOpening: 'Skip', soundOn: 'Sound on', soundOff: 'Sound off', timeOfDay: 'Time of day', lightDay: 'Afternoon', lightSunset: 'Sunset', lightNight: 'Night',
  dragHint: 'Drag to turn the tower, scroll to move closer, point at a residence', dragHintTouch: 'Drag to turn the tower, tap a residence', startsIn: 'Walkthrough in', replay: 'See the rooms again', nextRes: 'Next residence', backTower: 'Back to the tower', enterResidence: 'Go inside', walkStart: 'Walk through the rooms',
  heroTitle: 'Homes risen from the sand', heroSub: 'Kuthban 1 is a residential tower in Muscat: 48 homes above boutique shops, with a private gym, prayer rooms and a roof garden.',
  explore: 'Choose a residence', film: 'Watch the film', tourBuilding: 'Building tour', availability: 'Availability', favorites: 'Favourites', compare: 'Compare', contact: 'Enquire',
  settings: 'Display', skipIntro: 'Skip intro', whole: 'Whole building', roof: 'Roof terrace', ground: 'Ground floor', level: 'Level',
  available: 'Available', reserved: 'Reserved', sold: 'Sold', from: 'From', bedrooms: 'Bedrooms', bedroom: 'bedroom', bathrooms: 'Bathrooms', area: 'Area', view: 'View', price: 'Price', type: 'Type', floor: 'Floor', status: 'Status',
  tourApartment: 'Tour this residence', walkInside: 'Walk inside', reserve: 'Reserve', whatsapp: 'WhatsApp', addFav: 'Save', removeFav: 'Saved', addCompare: 'Compare', inCompare: 'Comparing',
  calculator: 'Instalment plan', downPayment: 'Down payment', years: 'Term (years)', rate: 'Profit rate (yearly)', monthly: 'Monthly instalment', financed: 'Financed amount', totalCost: 'Total repaid',
  name: 'Full name', phone: 'Mobile number', email: 'Email', message: 'Message', preferred: 'Preferred contact', send: 'Send request', sent: 'We have your request. The sales team will contact you shortly.', required: 'Please fill in your name and mobile number.',
  play: 'Play', pause: 'Pause', skip: 'Next', restart: 'Restart', speed: 'Speed', exitTour: 'Exit tour', exterior: 'Exterior',
  style: 'Interior style', time: 'Light', day: 'Day', sunset: 'Sunset', night: 'Night', quality: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', ultra4k: '4K rendering', fps: 'Show frame rate', exploded: 'Separate floors',
  dollhouse: 'Explore', walk: 'Walk', clear: 'Clear', filters: 'Filters', all: 'All', any: 'Any', maxPrice: 'Max price', sortBy: 'Sort', close: 'Close', units: 'residences', none: 'No residences match these filters.',
  plan: 'Floor plan', maid: 'Maid room', balconies: 'Balconies', sampleNote: 'Prices and availability shown are sample data until the sales system is connected.',
  walkHint: 'Use the arrows or WASD to walk · drag to look', walkHintTouch: 'Use the joystick to walk · drag to look', loading: 'Preparing the residence', compareEmpty: 'Add up to three residences to see them side by side.', favEmpty: 'Save a residence and it will wait for you here.',
  noFilm: 'The cinematic film will appear here once it is added.', north: 'N',
  building: 'Building', shops: 'Shops', amenity: 'Gym · Prayer', groundDesc: 'Boutique shops and the residents’ lobby', roofDesc: 'A garden above the city, shared by the residents', amenityDesc: 'A private gym and prayer rooms for the residents',
  homeHint: 'Choose a floor to explore its residences', walkthrough: 'Watch the walkthrough', walkthroughTitle: 'Residence walkthrough', rooms: 'Rooms', highlights: 'Highlights',
  amenityTitle: 'Gym and prayer rooms', amenityLong: 'A whole floor for residents: a fully equipped private gym with cardio, strength and studio halls, and calm prayer rooms with ablution.',
  roofGarden: 'Roof garden', enter: 'Enter', homeHint2: 'Move over the building and choose a residence', roofLong: 'A private garden above the city for residents: shaded lounge, dining and outdoor kitchen, loungers and planting.',
  scene: 'Scene', of: 'of', exitWalk: 'Exit walk', residences: 'Residences', availableShort: 'available', sqm: 'm²', reset: 'Reset',
  hintBuilding: 'Drag to orbit · scroll to zoom · choose a floor', hintFloor: 'Select a residence for details', mapTitle: 'Plan', tourOf: 'Residence tour',
  menu: 'Menu', explodeHint: 'Floors separated', yearsShort: 'yrs', perMonth: '/ month', residence: 'Residence', bookingTitle: 'Reserve a residence', interest: 'Residence',
  call: 'Phone call', compareTitle: 'Compare residences', remove: 'Remove', open: 'View', notes: 'Notes', priceOnRequest: 'On request', allFloors: 'All floors', loadingStructure: 'Building the structure', loadingLighting: 'Setting the light', ready: 'Ready',
  shareWhats: 'Hello, I would like to know more about residence', minimap: 'Mini-map', styleChanged: 'Interior style', sortPrice: 'Price', sortArea: 'Area', sortFloor: 'Floor', resultCount: 'residences', touch: 'Touch'
};
type Dict = typeof en;
const ar: Dict = {
  brand: 'كثبان ١', tagline: 'شقق سكنية · مسقط', walkShared: 'تجوّل في المكان', showBuilding: 'المبنى طابقاً طابقاً', sendWhats: 'أرسل على واتساب', almostText: 'طلبك جاهز. أرسله إلى فريق المبيعات على واتساب وسيتابعون معك.', almost: 'بقيت خطوة واحدة', beds2: 'غرفتا نوم', beds1: 'غرفة نوم', sending: 'جارٍ الإرسال', sendFail: 'لم يصل الطلب. حاول مرة أخرى أو راسلنا على واتساب.', browse: 'اختر شقة', fromPrice: 'تبدأ من', perSqm: 'سعر المتر', optional: 'اختياري', anyResidence: 'لم أقرر بعد', seeInside: 'شاهدها من الداخل', onFloors: 'شاهدها في الطابق', endTitleShared: 'جزء من كل بيت هنا', endTitle: 'مكانك هنا',
  openLine: 'البداية… حبة رمل', skipOpening: 'تخطٍّ', soundOn: 'تشغيل الصوت', soundOff: 'إيقاف الصوت', timeOfDay: 'وقت اليوم', lightDay: 'العصر', lightSunset: 'الغروب', lightNight: 'الليل',
  dragHint: 'اسحب لتدوير البرج، وحرّك العجلة للاقتراب، وأشر إلى أي شقة', dragHintTouch: 'اسحب لتدوير البرج، والمس أي شقة', startsIn: 'تبدأ الجولة خلال', replay: 'شاهد الغرف مرة أخرى', nextRes: 'الشقة التالية', backTower: 'العودة إلى البرج', enterResidence: 'ادخل الشقة', walkStart: 'تجوّل في الغرف',
  heroTitle: 'بيوتٌ نهضت من الرمل', heroSub: 'كثبان ١ برج سكني في مسقط: ٤٨ شقة فوق محلات راقية، مع نادٍ رياضي خاص ومصلى وحديقة على السطح.',
  explore: 'اختر شقتك', film: 'شاهد الفيلم', tourBuilding: 'جولة في المبنى', availability: 'الوحدات المتاحة', favorites: 'المفضلة', compare: 'المقارنة', contact: 'استفسر',
  settings: 'العرض', skipIntro: 'تخطي المقدمة', whole: 'المبنى كاملاً', roof: 'السطح', ground: 'الطابق الأرضي', level: 'الطابق',
  available: 'متاحة', reserved: 'محجوزة', sold: 'مباعة', from: 'ابتداءً من', bedrooms: 'غرف النوم', bedroom: 'غرفة نوم', bathrooms: 'دورات المياه', area: 'المساحة', view: 'الإطلالة', price: 'السعر', type: 'النموذج', floor: 'الطابق', status: 'الحالة',
  tourApartment: 'جولة داخل الشقة', walkInside: 'تجوّل بالداخل', reserve: 'احجز', whatsapp: 'واتساب', addFav: 'حفظ', removeFav: 'محفوظة', addCompare: 'قارن', inCompare: 'ضمن المقارنة',
  calculator: 'خطة التقسيط', downPayment: 'الدفعة الأولى', years: 'المدة (سنوات)', rate: 'نسبة الربح السنوية', monthly: 'القسط الشهري', financed: 'المبلغ الممول', totalCost: 'إجمالي السداد',
  name: 'الاسم الكامل', phone: 'رقم الجوال', email: 'البريد الإلكتروني', message: 'رسالتك', preferred: 'طريقة التواصل المفضلة', send: 'إرسال الطلب', sent: 'وصلنا طلبك، وسيتواصل معك فريق المبيعات قريباً.', required: 'يرجى إدخال الاسم ورقم الجوال.',
  play: 'تشغيل', pause: 'إيقاف مؤقت', skip: 'التالي', restart: 'من البداية', speed: 'السرعة', exitTour: 'إنهاء الجولة', exterior: 'من الخارج',
  style: 'نمط التصميم', time: 'الإضاءة', day: 'نهار', sunset: 'غروب', night: 'ليل', quality: 'جودة الرسوم', low: 'منخفضة', medium: 'متوسطة', high: 'عالية', ultra: 'فائقة', ultra4k: 'دقة 4K', fps: 'إظهار معدل الإطارات', exploded: 'فصل الطوابق',
  dollhouse: 'استكشاف', walk: 'تجوّل', clear: 'مسح', filters: 'التصفية', all: 'الكل', any: 'أي عدد', maxPrice: 'أعلى سعر', sortBy: 'الترتيب', close: 'إغلاق', units: 'وحدة', none: 'لا توجد وحدات تطابق هذه الخيارات.',
  plan: 'المخطط', maid: 'غرفة خادمة', balconies: 'الشرفات', sampleNote: 'الأسعار والتوفر المعروضة بيانات تجريبية إلى حين ربط نظام المبيعات.',
  walkHint: 'استخدم الأسهم أو WASD للمشي واسحب للنظر', walkHintTouch: 'استخدم عصا التحكم للمشي واسحب للنظر', loading: 'جارٍ تجهيز الشقة', compareEmpty: 'أضف حتى ثلاث شقق لتراها جنباً إلى جنب.', favEmpty: 'احفظ أي شقة وستجدها هنا.',
  noFilm: 'سيظهر الفيلم السينمائي هنا بعد إضافته.', north: 'ش',
  building: 'المبنى', shops: 'محلات', amenity: 'نادي · مصلى', groundDesc: 'محلات راقية وبهو السكان', roofDesc: 'حديقة فوق المدينة لجميع السكان', amenityDesc: 'نادٍ رياضي خاص ومصلى للسكان',
  homeHint: 'اختر طابقاً لاستكشاف شققه', walkthrough: 'شاهد جولة الشقة', walkthroughTitle: 'جولة داخل الشقة', rooms: 'الغرف', highlights: 'المميزات',
  amenityTitle: 'النادي والمصلى', amenityLong: 'طابق كامل للسكان: نادٍ رياضي خاص مجهّز بقاعات للكارديو والقوة واليوغا، ومصلى هادئ مع مكان للوضوء.',
  roofGarden: 'حديقة السطح', enter: 'ادخل', homeHint2: 'حرّك المؤشر على المبنى واختر شقة', roofLong: 'حديقة خاصة للسكان فوق المدينة: جلسة مظللة، طعام ومطبخ خارجي، كراسي استرخاء ومساحات خضراء.',
  scene: 'المشهد', of: 'من', exitWalk: 'إنهاء التجوّل', residences: 'الوحدات', availableShort: 'متاحة', sqm: 'م²', reset: 'إعادة',
  hintBuilding: 'اسحب للدوران · مرّر للتكبير · اختر طابقاً', hintFloor: 'اختر وحدة لعرض تفاصيلها', mapTitle: 'المخطط', tourOf: 'جولة الوحدة',
  menu: 'القائمة', explodeHint: 'الطوابق منفصلة', yearsShort: 'سنة', perMonth: '/ شهرياً', residence: 'الوحدة', bookingTitle: 'احجز شقتك', interest: 'الشقة',
  call: 'اتصال هاتفي', compareTitle: 'مقارنة الوحدات', remove: 'إزالة', open: 'عرض', notes: 'ملاحظات', priceOnRequest: 'عند الطلب', allFloors: 'كل الطوابق', loadingStructure: 'جارٍ بناء الهيكل', loadingLighting: 'جارٍ ضبط الإضاءة', ready: 'جاهز',
  shareWhats: 'مرحباً، أرغب في معرفة المزيد عن الوحدة', minimap: 'الخريطة المصغرة', styleChanged: 'نمط التصميم', sortPrice: 'السعر', sortArea: 'المساحة', sortFloor: 'الطابق', resultCount: 'وحدة', touch: 'لمس'
};
const dicts: Record<Lang, Dict> = { en, ar };
export const t = (lang: Lang, k: keyof Dict) => dicts[lang][k] ?? en[k];
export type TKey = keyof Dict;

const ROOM_AR: Record<string, string> = {
  'Living & dining': 'المعيشة والطعام', 'Roof lounge': 'جلسة السطح', 'Cardio hall': 'قاعة الكارديو', 'Strength hall': 'قاعة القوة', 'Prayer room': 'المصلى', 'Roof dining': 'طعام السطح', 'Roof garden': 'حديقة السطح', Gym: 'النادي الرياضي', Kitchen: 'المطبخ', Bedroom: 'غرفة النوم', 'Bedroom 1': 'غرفة النوم ١', 'Bedroom 2': 'غرفة النوم ٢', Bathroom: 'الحمام', 'Bathroom 1': 'الحمام ١', 'Bathroom 2': 'الحمام ٢',
  'Guest WC': 'دورة مياه الضيوف', Toilet: 'دورة المياه', 'Maid room': 'غرفة الخادمة', Balcony: 'الشرفة', Hall: 'الممر', Entrance: 'المدخل', 'Entrance hall': 'ممر المدخل', 'Bedroom passage': 'ممر غرفة النوم',
  Corridor: 'الممر المشترك', 'Corridor & lifts': 'الممر والمصاعد', 'Entrance lobby': 'بهو المدخل', 'North stair': 'الدرج الشمالي', 'South stair': 'الدرج الجنوبي', 'Shared roof terrace': 'السطح المشترك',
  'Service passage': 'ممر الخدمات', 'Garbage room': 'غرفة النفايات', 'Male WC': 'دورة مياه الرجال', 'Female / accessible WC': 'دورة مياه النساء وذوي الإعاقة', Outside: 'خارج المبنى'
};
export const roomName = (lang: Lang, n: string) => (lang === 'ar' ? ROOM_AR[n] ?? n.replace(/^Shop (\d+)/, 'محل $1') : n);
export const flatName = (lang: Lang, n: string) => (lang === 'ar' ? n.replace(/Flat 0?(\d+)/, (_m, d) => 'شقة ' + new Intl.NumberFormat('ar-SA').format(+d)) : n);
export const viewName = (lang: Lang, v: string) => lang === 'ar' ? ({ 'south-east': 'جنوب شرقية', east: 'شرقية', 'north-east': 'شمال شرقية', 'north-west': 'شمال غربية', west: 'غربية', 'south-west': 'جنوب غربية' } as Record<string, string>)[v] ?? v : v.replace('-', ' ');
export const num = (lang: Lang, n: number, d = 0) => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
export const money = (lang: Lang, n: number, cur = 'SAR') => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n);
export const levelLabel = (lang: Lang, lv: number, roof: number) => lv < 0 ? t(lang, 'whole') : lv === 0 ? t(lang, 'ground') : lv === roof ? t(lang, 'roof') : `${t(lang, 'level')} ${num(lang, lv)}`;

const AR_COUNT: Record<string, [string, string, string]> = { bed: ['غرفة نوم', 'غرفتا نوم', 'غرف نوم'], bath: ['دورة مياه', 'دورتا مياه', 'دورات مياه'], balcony: ['شرفة', 'شرفتان', 'شرفات'] };
const EN_COUNT: Record<string, [string, string]> = { bed: ['bedroom', 'bedrooms'], bath: ['bathroom', 'bathrooms'], balcony: ['balcony', 'balconies'] };
/** "2 bedrooms", with the Arabic singular, dual and plural */
export const count = (lang: Lang, what: 'bed' | 'bath' | 'balcony', n: number) => (lang === 'ar' ? (n <= 2 ? AR_COUNT[what][n - 1] : `${num(lang, n)} ${AR_COUNT[what][2]}`) : `${n} ${EN_COUNT[what][n > 1 ? 1 : 0]}`);
/** a residence in a few words: bedrooms, bathrooms, area, balconies */
export const facts = (lang: Lang, q: { bedrooms: number; bathrooms: number; area: number; balconies: number; maid: boolean }) => [count(lang, 'bed', q.bedrooms) + (q.maid ? (lang === 'ar' ? ' وغرفة خادمة' : ' and a maid’s room') : ''), count(lang, 'bath', q.bathrooms), `${num(lang, q.area, 1)} ${t(lang, 'sqm')}`, count(lang, 'balcony', q.balconies)];
