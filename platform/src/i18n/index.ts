import type { Lang } from '@/state/store';

const en = {
  brand: 'Kuthban 1', tagline: 'Residences · Muscat',
  openLine: 'It begins with sand', skipOpening: 'Skip', soundOn: 'Sound on', soundOff: 'Sound off', timeOfDay: 'Time of day', lightDay: 'Afternoon', lightSunset: 'Sunset', lightNight: 'Night',
  dragHint: 'Drag to turn · scroll to move in · point at a residence', dragHintTouch: 'Drag to turn the tower · tap a residence', startsIn: 'Walkthrough in', replay: 'Watch again', nextRes: 'Next residence', backTower: 'Back to the tower', enterResidence: 'Enter the residence', walkStart: 'Start the walkthrough',
  heroTitle: 'Kuthban 1', heroSub: 'Forty-eight residences above boutique shops, with a private gym, prayer rooms and a roof terrace.',
  explore: 'View residences', film: 'Watch the film', tourBuilding: 'Building tour', availability: 'Availability', favorites: 'Favourites', compare: 'Compare', contact: 'Enquire',
  settings: 'Display', skipIntro: 'Skip intro', whole: 'Whole building', roof: 'Roof terrace', ground: 'Ground floor', level: 'Level',
  available: 'Available', reserved: 'Reserved', sold: 'Sold', from: 'From', bedrooms: 'Bedrooms', bedroom: 'bedroom', bathrooms: 'Bathrooms', area: 'Area', view: 'View', price: 'Price', type: 'Type', floor: 'Floor', status: 'Status',
  tourApartment: 'Tour this residence', walkInside: 'Walk inside', reserve: 'Request reservation', whatsapp: 'WhatsApp', addFav: 'Save', removeFav: 'Saved', addCompare: 'Compare', inCompare: 'Comparing',
  calculator: 'Instalment plan', downPayment: 'Down payment', years: 'Term (years)', rate: 'Profit rate (yearly)', monthly: 'Monthly instalment', financed: 'Financed amount', totalCost: 'Total repaid',
  name: 'Full name', phone: 'Mobile number', email: 'Email', message: 'Message', preferred: 'Preferred contact', send: 'Send request', sent: 'Request received — our sales team will contact you shortly.', required: 'Please fill in your name and mobile number.',
  play: 'Play', pause: 'Pause', skip: 'Next', restart: 'Restart', speed: 'Speed', exitTour: 'Exit tour', exterior: 'Exterior',
  style: 'Interior style', time: 'Light', day: 'Day', sunset: 'Sunset', night: 'Night', quality: 'Graphics', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', ultra4k: '4K rendering', fps: 'Show frame rate', exploded: 'Separate floors',
  dollhouse: 'Explore', walk: 'Walk', clear: 'Clear', filters: 'Filters', all: 'All', any: 'Any', maxPrice: 'Max price', sortBy: 'Sort', close: 'Close', units: 'residences', none: 'No residences match these filters.',
  plan: 'Floor plan', maid: 'Maid room', balconies: 'Balconies', sampleNote: 'Prices and availability shown are sample data until the sales system is connected.',
  walkHint: 'Use the arrows or WASD to walk · drag to look', walkHintTouch: 'Use the joystick to walk · drag to look', loading: 'Preparing the residence', compareEmpty: 'Choose up to three residences to compare.', favEmpty: 'Save residences to see them here.',
  noFilm: 'The cinematic film will appear here once it is added.', north: 'N',
  building: 'Building', shops: 'Shops', amenity: 'Gym · Prayer', groundDesc: 'Boutique shops and the residents’ lobby', roofDesc: 'Residents’ roof garden', amenityDesc: 'Residents’ gym and prayer rooms',
  homeHint: 'Choose a floor to explore its residences', walkthrough: 'Watch the walkthrough', walkthroughTitle: 'Residence walkthrough', rooms: 'Rooms', highlights: 'Highlights',
  amenityTitle: 'Gym & prayer rooms', amenityLong: 'A whole floor for residents: a fully equipped private gym with cardio, strength and studio halls, and calm prayer rooms with ablution.',
  roofGarden: 'Roof garden', enter: 'Enter', homeHint2: 'Move over the building and choose a residence', roofLong: 'A private garden above the city for residents: shaded lounge, dining and outdoor kitchen, loungers and planting.',
  scene: 'Scene', of: 'of', exitWalk: 'Exit walk', residences: 'Residences', availableShort: 'available', sqm: 'm²', reset: 'Reset',
  hintBuilding: 'Drag to orbit · scroll to zoom · choose a floor', hintFloor: 'Select a residence for details', mapTitle: 'Plan', tourOf: 'Residence tour',
  menu: 'Menu', explodeHint: 'Floors separated', yearsShort: 'yrs', perMonth: '/ month', residence: 'Residence', bookingTitle: 'Reserve your residence', interest: 'I am interested in',
  call: 'Phone call', compareTitle: 'Compare residences', remove: 'Remove', open: 'View', notes: 'Notes', priceOnRequest: 'On request', allFloors: 'All floors', loadingStructure: 'Building the structure', loadingLighting: 'Setting the light', ready: 'Ready',
  shareWhats: 'Hello, I would like to know more about residence', minimap: 'Mini-map', styleChanged: 'Interior style', sortPrice: 'Price', sortArea: 'Area', sortFloor: 'Floor', resultCount: 'residences', touch: 'Touch'
};
type Dict = typeof en;
const ar: Dict = {
  brand: 'كثبان ١', tagline: 'شقق سكنية · مسقط',
  openLine: 'البداية… حبة رمل', skipOpening: 'تخطٍّ', soundOn: 'تشغيل الصوت', soundOff: 'إيقاف الصوت', timeOfDay: 'وقت اليوم', lightDay: 'العصر', lightSunset: 'الغروب', lightNight: 'الليل',
  dragHint: 'اسحب للتدوير · العجلة للتقريب · أشّر على أي شقة', dragHintTouch: 'اسحب لتدوير البرج · المس أي شقة', startsIn: 'تبدأ الجولة خلال', replay: 'شاهد مرة أخرى', nextRes: 'الشقة التالية', backTower: 'العودة إلى البرج', enterResidence: 'ادخل الشقة', walkStart: 'ابدأ الجولة',
  heroTitle: 'كثبان ١', heroSub: 'ثمانٍ وأربعون شقة فوق محلات راقية، مع نادٍ رياضي خاص ومصلى وسطح للسكان.',
  explore: 'استكشف الشقق', film: 'شاهد الفيلم', tourBuilding: 'جولة في المبنى', availability: 'الوحدات المتاحة', favorites: 'المفضلة', compare: 'المقارنة', contact: 'استفسار',
  settings: 'العرض', skipIntro: 'تخطي المقدمة', whole: 'المبنى كاملاً', roof: 'السطح', ground: 'الطابق الأرضي', level: 'الطابق',
  available: 'متاحة', reserved: 'محجوزة', sold: 'مباعة', from: 'ابتداءً من', bedrooms: 'غرف النوم', bedroom: 'غرفة نوم', bathrooms: 'دورات المياه', area: 'المساحة', view: 'الإطلالة', price: 'السعر', type: 'النموذج', floor: 'الطابق', status: 'الحالة',
  tourApartment: 'جولة داخل الشقة', walkInside: 'تجوّل بالداخل', reserve: 'طلب حجز', whatsapp: 'واتساب', addFav: 'حفظ', removeFav: 'محفوظة', addCompare: 'قارن', inCompare: 'ضمن المقارنة',
  calculator: 'خطة التقسيط', downPayment: 'الدفعة الأولى', years: 'المدة (سنوات)', rate: 'نسبة الربح السنوية', monthly: 'القسط الشهري', financed: 'المبلغ الممول', totalCost: 'إجمالي السداد',
  name: 'الاسم الكامل', phone: 'رقم الجوال', email: 'البريد الإلكتروني', message: 'رسالتك', preferred: 'طريقة التواصل المفضلة', send: 'إرسال الطلب', sent: 'تم استلام طلبك، وسيتواصل معك فريق المبيعات قريباً.', required: 'يرجى إدخال الاسم ورقم الجوال.',
  play: 'تشغيل', pause: 'إيقاف مؤقت', skip: 'التالي', restart: 'من البداية', speed: 'السرعة', exitTour: 'إنهاء الجولة', exterior: 'من الخارج',
  style: 'نمط التصميم', time: 'الإضاءة', day: 'نهار', sunset: 'غروب', night: 'ليل', quality: 'جودة الرسوم', low: 'منخفضة', medium: 'متوسطة', high: 'عالية', ultra: 'فائقة', ultra4k: 'دقة 4K', fps: 'إظهار معدل الإطارات', exploded: 'فصل الطوابق',
  dollhouse: 'استكشاف', walk: 'تجوّل', clear: 'مسح', filters: 'التصفية', all: 'الكل', any: 'أي عدد', maxPrice: 'أعلى سعر', sortBy: 'الترتيب', close: 'إغلاق', units: 'وحدة', none: 'لا توجد وحدات تطابق هذه الخيارات.',
  plan: 'المخطط', maid: 'غرفة خادمة', balconies: 'الشرفات', sampleNote: 'الأسعار والتوفر المعروضة بيانات تجريبية إلى حين ربط نظام المبيعات.',
  walkHint: 'استخدم الأسهم أو WASD للمشي واسحب للنظر', walkHintTouch: 'استخدم عصا التحكم للمشي واسحب للنظر', loading: 'جارٍ تجهيز المشروع', compareEmpty: 'اختر حتى ثلاث وحدات للمقارنة.', favEmpty: 'احفظ الوحدات لتظهر هنا.',
  noFilm: 'سيظهر الفيلم السينمائي هنا بعد إضافته.', north: 'ش',
  building: 'المبنى', shops: 'محلات', amenity: 'نادي · مصلى', groundDesc: 'محلات راقية وبهو السكان', roofDesc: 'حديقة سطح للسكان', amenityDesc: 'نادي رياضي ومصلى للسكان',
  homeHint: 'اختر طابقاً لاستكشاف شققه', walkthrough: 'شاهد جولة الشقة', walkthroughTitle: 'جولة داخل الشقة', rooms: 'الغرف', highlights: 'المميزات',
  amenityTitle: 'النادي والمصلى', amenityLong: 'طابق كامل للسكان: نادٍ رياضي خاص مجهّز بقاعات للكارديو والقوة واليوغا، ومصلى هادئ مع مكان للوضوء.',
  roofGarden: 'حديقة السطح', enter: 'ادخل', homeHint2: 'حرّك المؤشر على المبنى واختر شقة', roofLong: 'حديقة خاصة للسكان فوق المدينة: جلسة مظللة، طعام ومطبخ خارجي، كراسي استرخاء ومساحات خضراء.',
  scene: 'المشهد', of: 'من', exitWalk: 'إنهاء التجوّل', residences: 'الوحدات', availableShort: 'متاحة', sqm: 'م²', reset: 'إعادة',
  hintBuilding: 'اسحب للدوران · مرّر للتكبير · اختر طابقاً', hintFloor: 'اختر وحدة لعرض تفاصيلها', mapTitle: 'المخطط', tourOf: 'جولة الوحدة',
  menu: 'القائمة', explodeHint: 'الطوابق منفصلة', yearsShort: 'سنة', perMonth: '/ شهرياً', residence: 'الوحدة', bookingTitle: 'احجز وحدتك', interest: 'أرغب في الوحدة',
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
