/* Florette shop: three languages (KZ / RU / EN) for the customer screens.
   Static text uses data-i18n (text) and data-i18n-ph (placeholder) attributes; scripts call t(key). */
"use strict";

const I18N = {
    en: {
        "nav.catalog": "Catalog", "nav.cart": "Cart", "nav.account": "My account", "nav.track": "Track order", "nav.back": "Back to system",
        "city": "Almaty",
        "hero.title": "Bouquets, made fresh in Almaty",
        "hero.sub": "Choose a bouquet, set the delivery time and approve a photo before the courier leaves.",
        "catalog.title": "Our flower collection",
        "filter.search": "Search: rose, tulip, peony...", "filter.anyPrice": "Any price",
        "filter.p1": "Up to 15,000 ₸", "filter.p2": "15,000–30,000 ₸", "filter.p3": "Over 30,000 ₸",
        "filter.anyFlower": "All flowers", "filter.color": "Color:", "filter.reset": "Reset",
        "sort.recommended": "Recommended", "sort.cheap": "Cheapest first", "sort.expensive": "Most expensive first",
        "filter.found": "{n} bouquets", "filter.none": "No bouquets match. Try other filters.",
        "fl.rose": "Roses", "fl.tulip": "Tulips", "fl.peony": "Peonies", "fl.hydrangea": "Hydrangea", "fl.eustoma": "Eustoma",
        "fl.gypsophila": "Gypsophila", "fl.chrysanthemum": "Chrysanthemums", "fl.alstroemeria": "Alstroemeria",
        "col.red": "Red", "col.pink": "Pink", "col.white": "White", "col.purple": "Lilac", "col.orange": "Peach",
        "col.yellow": "Yellow", "col.blue": "Blue",
        "product.stems": "{n} stems", "product.add": "Add to cart", "product.added": "Added to cart",
        "cart.title": "Shopping cart", "cart.total": "Total", "cart.empty": "Your cart is empty. Pick a bouquet from the catalog.",
        "co.title": "Checkout", "co.address": "Delivery address", "co.addressPh": "Street, house, apartment",
        "co.slot": "Delivery date and time", "co.promo": "Promo code (optional)", "co.promoPh": "For example BACK10-0012",
        "co.place": "Place order", "co.login": "Please log in before placing an order.", "co.empty": "Your cart is empty.",
        "co.done": "Order created: {ids}",
        "pay.title": "Test payment", "pay.note": "Payment is simulated. No real money will be charged.",
        "pay.order": "Order", "pay.btn": "Pay (test mode)", "pay.done": "Payment completed.",
        "acc.title": "My account", "acc.login": "Login", "acc.register": "Register", "acc.phone": "Phone number",
        "acc.password": "Password", "acc.passwordPh": "Your password", "acc.name": "Full name", "acc.namePh": "Your name",
        "acc.newPassPh": "At least 8 characters", "acc.create": "Create account", "acc.welcome": "Welcome back,",
        "acc.phoneLabel": "Phone:", "acc.signed": "You are signed in. Your orders are at the bottom of the page.",
        "acc.viewOrders": "View my orders", "acc.logout": "Logout", "acc.staff": "Staff or manager? Log in here", "acc.staffWrong": "Wrong staff username or password.", "acc.loggedOut": "You have logged out.", "acc.expired": "Your session has ended. Please log in again.",
        "promo.text": "<b>We missed you!</b> Your personal code {code} gives {pct}% off one order until {date}.",
        "promo.use": "Use at checkout",
        "tr.title": "Track your order", "tr.ph": "Order ID, for example FL-0001", "tr.btn": "Track",
        "tr.number": "Your order number: {id}", "tr.delivery": "Delivery time", "tr.address": "Address",
        "tr.auto": "Updates automatically",
        "tr.waitPhoto": "The florist is making your bouquet. Its photo will appear here.",
        "tr.check": "Check the photo of your bouquet",
        "tr.checkHint": "The courier leaves only after you approve it. If something is wrong, ask us to remake it.",
        "tr.approve": "Approve photo", "tr.redo": "Ask to remake", "tr.redoPh": "What should we change? For example: more white roses",
        "tr.send": "Send request", "tr.cancel": "Cancel",
        "tr.approved": "You approved the photo. The courier will take the bouquet soon.",
        "tr.redoSent": "Request sent. The florist will remake the bouquet and send a new photo.",
        "tr.yourNote": "Your request:", "tr.login": "Log in to your account to approve the photo.",
        "tr.openPhoto": "Open the photo", "tr.photoOk": "Photo approved",
        "st.New": "New", "st.Paid": "Paid", "st.Being made": "Being made", "st.Photo approved": "Photo approved",
        "st.Picked up": "With courier", "st.Delivered": "Delivered",
        "sd.New": "Order received", "sd.Paid": "Payment received", "sd.Being made": "Florist is making the bouquet",
        "sd.Photo approved": "Bouquet photo approved", "sd.Picked up": "Courier is on the way", "sd.Delivered": "Bouquet delivered",
        "ord.title": "My orders", "ord.view": "Track order", "ord.none": "No orders yet.",
        "ord.needPhoto": "The photo is waiting for your approval",
        "chat.hello": "Hi! I am the Florette assistant.\nTell me what you are looking for: a budget, a flower or an occasion.\nFor example: \u201croses up to 20 000\u201d or \u201cfor mom's birthday\u201d.",
        "chat.s1": "Roses up to 20 000 ₸", "chat.s2": "Tulips", "chat.s3": "Cheap bouquet", "chat.s4": "For March 8",
        "chat.err": "Sorry, I could not answer.",
        "err.generic": "Something went wrong. Please try again.", "err.network": "No connection to the server. Check the internet and try again.",
        "chat.title": "Florette assistant", "chat.sub": "I can pick a bouquet by budget, color or occasion",
        "chat.ph": "For example: roses up to 20 000", "chat.send": "Send",
        "footer": "Florette · Turksib market, Suyunbay Ave. 251/7, Almaty"
    },
    ru: {
        "nav.catalog": "Каталог", "nav.cart": "Корзина", "nav.account": "Мой кабинет", "nav.track": "Отследить заказ", "nav.back": "В систему",
        "city": "Алматы",
        "hero.title": "Свежие букеты в Алматы",
        "hero.sub": "Выберите букет и время доставки. Перед выездом курьера вы увидите фото букета и одобрите его.",
        "catalog.title": "Наша коллекция",
        "filter.search": "Поиск: роза, тюльпан, пион...", "filter.anyPrice": "Любая цена",
        "filter.p1": "До 15 000 ₸", "filter.p2": "15 000–30 000 ₸", "filter.p3": "Дороже 30 000 ₸",
        "filter.anyFlower": "Все цветы", "filter.color": "Цвет:", "filter.reset": "Сбросить",
        "sort.recommended": "Рекомендуем", "sort.cheap": "Сначала дешевле", "sort.expensive": "Сначала дороже",
        "filter.found": "Найдено букетов: {n}", "filter.none": "Ничего не найдено. Попробуйте другие фильтры.",
        "fl.rose": "Розы", "fl.tulip": "Тюльпаны", "fl.peony": "Пионы", "fl.hydrangea": "Гортензия", "fl.eustoma": "Эустома",
        "fl.gypsophila": "Гипсофила", "fl.chrysanthemum": "Хризантемы", "fl.alstroemeria": "Альстромерия",
        "col.red": "Красный", "col.pink": "Розовый", "col.white": "Белый", "col.purple": "Сиреневый", "col.orange": "Персиковый",
        "col.yellow": "Жёлтый", "col.blue": "Голубой",
        "product.stems": "{n} шт.", "product.add": "В корзину", "product.added": "Добавлено в корзину",
        "cart.title": "Корзина", "cart.total": "Итого", "cart.empty": "Корзина пуста. Выберите букет в каталоге.",
        "co.title": "Оформление заказа", "co.address": "Адрес доставки", "co.addressPh": "Улица, дом, квартира",
        "co.slot": "Дата и время доставки", "co.promo": "Промокод (необязательно)", "co.promoPh": "Например BACK10-0012",
        "co.place": "Оформить заказ", "co.login": "Войдите в кабинет, чтобы оформить заказ.", "co.empty": "Корзина пуста.",
        "co.done": "Заказ создан: {ids}",
        "pay.title": "Тестовая оплата", "pay.note": "Оплата тестовая, настоящие деньги не списываются.",
        "pay.order": "Заказ", "pay.btn": "Оплатить (тест)", "pay.done": "Оплата прошла.",
        "acc.title": "Мой кабинет", "acc.login": "Вход", "acc.register": "Регистрация", "acc.phone": "Номер телефона",
        "acc.password": "Пароль", "acc.passwordPh": "Ваш пароль", "acc.name": "Имя и фамилия", "acc.namePh": "Ваше имя",
        "acc.newPassPh": "Минимум 8 символов", "acc.create": "Создать аккаунт", "acc.welcome": "С возвращением,",
        "acc.phoneLabel": "Телефон:", "acc.signed": "Вы вошли. Ваши заказы внизу страницы.",
        "acc.viewOrders": "Мои заказы", "acc.logout": "Выйти", "acc.staff": "Вход для сотрудников", "acc.staffWrong": "Неверный логин или пароль сотрудника.", "acc.loggedOut": "Вы вышли из кабинета.", "acc.expired": "Сессия закончилась. Войдите ещё раз.",
        "promo.text": "<b>Мы скучали!</b> Ваш личный промокод {code} даёт скидку {pct}% на один заказ до {date}.",
        "promo.use": "Применить",
        "tr.title": "Отследить заказ", "tr.ph": "Номер заказа, например FL-0001", "tr.btn": "Найти",
        "tr.number": "Номер вашего заказа: {id}", "tr.delivery": "Время доставки", "tr.address": "Адрес",
        "tr.auto": "Обновляется автоматически",
        "tr.waitPhoto": "Флорист собирает ваш букет. Фото появится здесь.",
        "tr.check": "Проверьте фото вашего букета",
        "tr.checkHint": "Курьер выедет только после вашего одобрения. Если что-то не так, попросите переделать.",
        "tr.approve": "Одобрить фото", "tr.redo": "Попросить переделать", "tr.redoPh": "Что изменить? Например: больше белых роз",
        "tr.send": "Отправить", "tr.cancel": "Отмена",
        "tr.approved": "Вы одобрили фото. Скоро курьер заберёт букет.",
        "tr.redoSent": "Запрос отправлен. Флорист переделает букет и пришлёт новое фото.",
        "tr.yourNote": "Ваш запрос:", "tr.login": "Войдите в кабинет, чтобы одобрить фото.",
        "tr.openPhoto": "Открыть фото", "tr.photoOk": "Фото одобрено",
        "st.New": "Новый", "st.Paid": "Оплачен", "st.Being made": "Собирается", "st.Photo approved": "Фото одобрено",
        "st.Picked up": "У курьера", "st.Delivered": "Доставлен",
        "sd.New": "Заказ принят", "sd.Paid": "Оплата получена", "sd.Being made": "Флорист собирает букет",
        "sd.Photo approved": "Фото букета одобрено", "sd.Picked up": "Курьер в пути", "sd.Delivered": "Букет доставлен",
        "ord.title": "Мои заказы", "ord.view": "Отследить", "ord.none": "Заказов пока нет.",
        "ord.needPhoto": "Фото ждёт вашего одобрения",
        "chat.hello": "Сәлем! Я помощник Florette.\nНапишите, что ищете: бюджет, цветок или повод.\nНапример: «розы до 20 000» или «маме на день рождения».",
        "chat.s1": "Розы до 20 000 ₸", "chat.s2": "Тюльпаны", "chat.s3": "Недорогой букет", "chat.s4": "На 8 марта",
        "chat.err": "Не удалось ответить.",
        "err.generic": "Что-то пошло не так. Попробуйте ещё раз.", "err.network": "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.",
        "chat.title": "Помощник Florette", "chat.sub": "Подберу букет по бюджету, цвету или поводу",
        "chat.ph": "Например: розы до 20 000", "chat.send": "Отправить",
        "footer": "Florette · рынок Турксиб, пр. Суюнбая 251/7, Алматы"
    },
    kk: {
        "nav.catalog": "Каталог", "nav.cart": "Себет", "nav.account": "Жеке кабинет", "nav.track": "Тапсырысты қадағалау", "nav.back": "Жүйеге",
        "city": "Алматы",
        "hero.title": "Алматыдағы жаңа гүл шоқтары",
        "hero.sub": "Гүл шоғы мен жеткізу уақытын таңдаңыз. Курьер шықпас бұрын шоқтың фотосын көріп, мақұлдайсыз.",
        "catalog.title": "Біздің гүлдер",
        "filter.search": "Іздеу: раушан, қызғалдақ, пион...", "filter.anyPrice": "Кез келген баға",
        "filter.p1": "15 000 ₸ дейін", "filter.p2": "15 000–30 000 ₸", "filter.p3": "30 000 ₸-ден жоғары",
        "filter.anyFlower": "Барлық гүлдер", "filter.color": "Түсі:", "filter.reset": "Тазалау",
        "sort.recommended": "Ұсынамыз", "sort.cheap": "Алдымен арзаны", "sort.expensive": "Алдымен қымбаты",
        "filter.found": "Табылды: {n}", "filter.none": "Ештеңе табылмады. Басқа сүзгілерді таңдаңыз.",
        "fl.rose": "Раушан", "fl.tulip": "Қызғалдақ", "fl.peony": "Пион", "fl.hydrangea": "Гортензия", "fl.eustoma": "Эустома",
        "fl.gypsophila": "Гипсофила", "fl.chrysanthemum": "Хризантема", "fl.alstroemeria": "Альстромерия",
        "col.red": "Қызыл", "col.pink": "Қызғылт", "col.white": "Ақ", "col.purple": "Күлгін", "col.orange": "Шабдалы",
        "col.yellow": "Сары", "col.blue": "Көгілдір",
        "product.stems": "{n} дана", "product.add": "Себетке", "product.added": "Себетке қосылды",
        "cart.title": "Себет", "cart.total": "Барлығы", "cart.empty": "Себет бос. Каталогтан гүл шоғын таңдаңыз.",
        "co.title": "Тапсырысты рәсімдеу", "co.address": "Жеткізу мекенжайы", "co.addressPh": "Көше, үй, пәтер",
        "co.slot": "Жеткізу күні мен уақыты", "co.promo": "Промокод (міндетті емес)", "co.promoPh": "Мысалы BACK10-0012",
        "co.place": "Тапсырыс беру", "co.login": "Тапсырыс беру үшін кабинетке кіріңіз.", "co.empty": "Себет бос.",
        "co.done": "Тапсырыс жасалды: {ids}",
        "pay.title": "Сынақ төлем", "pay.note": "Төлем сынақ режимінде, нақты ақша алынбайды.",
        "pay.order": "Тапсырыс", "pay.btn": "Төлеу (сынақ)", "pay.done": "Төлем өтті.",
        "acc.title": "Жеке кабинет", "acc.login": "Кіру", "acc.register": "Тіркелу", "acc.phone": "Телефон нөмірі",
        "acc.password": "Құпиясөз", "acc.passwordPh": "Құпиясөзіңіз", "acc.name": "Аты-жөніңіз", "acc.namePh": "Атыңыз",
        "acc.newPassPh": "Кемінде 8 таңба", "acc.create": "Тіркелу", "acc.welcome": "Қайта оралуыңызбен,",
        "acc.phoneLabel": "Телефон:", "acc.signed": "Сіз кірдіңіз. Тапсырыстарыңыз беттің төменгі жағында.",
        "acc.viewOrders": "Менің тапсырыстарым", "acc.logout": "Шығу", "acc.staff": "Қызметкерлерге кіру", "acc.staffWrong": "Қызметкердің логині немесе құпиясөзі қате.", "acc.loggedOut": "Сіз кабинеттен шықтыңыз.", "acc.expired": "Сессия аяқталды. Қайта кіріңіз.",
        "promo.text": "<b>Сізді сағындық!</b> Жеке промокодыңыз {code} бір тапсырысқа {date} дейін {pct}% жеңілдік береді.",
        "promo.use": "Қолдану",
        "tr.title": "Тапсырысты қадағалау", "tr.ph": "Тапсырыс нөмірі, мысалы FL-0001", "tr.btn": "Табу",
        "tr.number": "Тапсырыс нөміріңіз: {id}", "tr.delivery": "Жеткізу уақыты", "tr.address": "Мекенжай",
        "tr.auto": "Өзі жаңарып отырады",
        "tr.waitPhoto": "Флорист гүл шоғыңызды жинап жатыр. Фотосы осында шығады.",
        "tr.check": "Гүл шоғыңыздың фотосын тексеріңіз",
        "tr.checkHint": "Курьер сіз мақұлдағаннан кейін ғана шығады. Бірдеңе ұнамаса, қайта жасауды сұраңыз.",
        "tr.approve": "Фотоны мақұлдау", "tr.redo": "Қайта жасауды сұрау", "tr.redoPh": "Нені өзгерту керек? Мысалы: ақ раушанды көбейту",
        "tr.send": "Жіберу", "tr.cancel": "Болдырмау",
        "tr.approved": "Сіз фотоны мақұлдадыңыз. Курьер жақында гүл шоғын алып кетеді.",
        "tr.redoSent": "Сұрау жіберілді. Флорист шоқты қайта жасап, жаңа фото жібереді.",
        "tr.yourNote": "Сіздің сұрауыңыз:", "tr.login": "Фотоны мақұлдау үшін кабинетке кіріңіз.",
        "tr.openPhoto": "Фотоны ашу", "tr.photoOk": "Фото мақұлданды",
        "st.New": "Жаңа", "st.Paid": "Төленді", "st.Being made": "Жиналуда", "st.Photo approved": "Фото мақұлданды",
        "st.Picked up": "Курьерде", "st.Delivered": "Жеткізілді",
        "sd.New": "Тапсырыс қабылданды", "sd.Paid": "Төлем алынды", "sd.Being made": "Флорист гүл шоғын жинап жатыр",
        "sd.Photo approved": "Шоқтың фотосы мақұлданды", "sd.Picked up": "Курьер жолда", "sd.Delivered": "Гүл шоғы жеткізілді",
        "ord.title": "Менің тапсырыстарым", "ord.view": "Қадағалау", "ord.none": "Әзірге тапсырыс жоқ.",
        "ord.needPhoto": "Фото сіздің мақұлдауыңызды күтуде",
        "chat.hello": "Сәлем! Мен Florette көмекшісімін.\nНе іздейтініңізді жазыңыз: бюджет, гүл немесе мереке.\nМысалы: «20 000-ға дейін раушан» немесе «анаға туған күнге».",
        "chat.s1": "20 000 ₸ дейін раушан", "chat.s2": "Қызғалдақ", "chat.s3": "Арзан гүл шоғы", "chat.s4": "8 наурызға",
        "chat.err": "Кешіріңіз, жауап бере алмадым.",
        "err.generic": "Қате шықты. Қайталап көріңіз.", "err.network": "Серверге қосылу жоқ. Интернетті тексеріп, қайталап көріңіз.",
        "chat.title": "Florette көмекшісі", "chat.sub": "Бюджетке, түске не мерекеге қарай гүл шоғын таңдаймын",
        "chat.ph": "Мысалы: 20 000-ға дейін раушан", "chat.send": "Жіберу",
        "footer": "Florette · Түрксіб базары, Сүйінбай даңғылы 251/7, Алматы"
    }
};

let shopLang = localStorage.getItem("florette_lang") || "en";
if (!I18N[shopLang]) shopLang = "en";

function t(key, vars) {
    let s = (I18N[shopLang] && I18N[shopLang][key]) ?? I18N.en[key] ?? key;
    if (vars) Object.keys(vars).forEach(k => { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
}

// Server messages are in English. The shop shows them in the customer's language.
const SERVER_ERRORS = {
    "Check the bouquet, quantity and delivery time.": ["Проверьте букет, количество и время доставки.", "Гүл шоғын, санын және жеткізу уақытын тексеріңіз."],
    "Customer name is required.": ["Укажите имя.", "Атыңызды жазыңыз."],
    "Phone number must have at least 10 digits.": ["В номере телефона должно быть минимум 10 цифр.", "Телефон нөмірінде кемінде 10 сан болуы керек."],
    "Choose a channel.": ["Выберите канал.", "Арнаны таңдаңыз."],
    "Address is required.": ["Укажите адрес доставки.", "Жеткізу мекенжайын жазыңыз."],
    "Quantity must be from 1 to 20.": ["Количество: от 1 до 20.", "Саны 1-ден 20-ға дейін болуы керек."],
    "Unknown bouquet.": ["Такого букета нет в каталоге.", "Мұндай гүл шоғы каталогта жоқ."],
    "Enter your name.": ["Введите имя.", "Атыңызды енгізіңіз."],
    "Enter a valid phone number.": ["Введите правильный номер телефона.", "Дұрыс телефон нөмірін енгізіңіз."],
    "Password must contain at least 6 characters.": ["Пароль должен быть не короче 6 символов.", "Құпиясөз кемінде 6 таңбадан тұруы керек."],
    "An account with this phone number already exists.": ["Аккаунт с этим номером уже есть. Войдите в него.", "Бұл нөмірмен аккаунт бар. Соған кіріңіз."],
    "Incorrect phone number or password.": ["Неверный номер телефона или пароль.", "Телефон нөмірі немесе құпиясөз қате."],
    "Please log in.": ["Пожалуйста, войдите в кабинет.", "Кабинетке кіріңіз."],
    "Session expired. Please log in again.": ["Сессия закончилась. Войдите ещё раз.", "Сессия аяқталды. Қайта кіріңіз."],
    "Enter a valid order number.": ["Введите правильный номер заказа, например FL-0101.", "Дұрыс тапсырыс нөмірін енгізіңіз, мысалы FL-0101."],
    "Order not found.": ["Заказ не найден.", "Тапсырыс табылмады."],
    "Order not found": ["Заказ не найден.", "Тапсырыс табылмады."],
    "Only a new order can be paid in the demo.": ["Оплатить можно только новый заказ.", "Тек жаңа тапсырысты төлеуге болады."],
    "There is no new bouquet photo to check for this order.": ["Для этого заказа пока нет нового фото букета.", "Бұл тапсырыстың әзірге жаңа фотосы жоқ."],
    "Request is too large.": ["Слишком большой запрос.", "Сұраныс тым үлкен."]
};
const STOCK_ERROR = ["Не хватает цветов на складе для этого букета. Выберите другой букет или меньшее количество.",
                     "Бұл гүл шоғына қоймада гүл жетпейді. Басқа гүл шоғын немесе азырақ санын таңдаңыз."];

function serverError(msg) {
    if (!msg) return t("err.generic");
    const i = shopLang === "ru" ? 0 : shopLang === "kk" ? 1 : -1;
    if (i < 0) return msg;
    if (msg.startsWith("Not enough stock")) return STOCK_ERROR[i];
    let m = msg.match(/^This promo code was already used for order (FL-\d+)\.$/);
    if (m) return ["Этот промокод уже использован (заказ " + m[1] + ").", "Бұл промокод қолданылған (" + m[1] + " тапсырысы)."][i];
    if (msg === "This promo code belongs to another customer.") return ["Этот промокод принадлежит другому клиенту.", "Бұл промокод басқа клиенттікі."][i];
    if (msg === "This promo code has expired.") return ["Срок действия промокода закончился.", "Промокодтың мерзімі өтті."][i];
    if (msg === "Promo code not found.") return ["Такого промокода нет.", "Мұндай промокод жоқ."][i];
    return SERVER_ERRORS[msg] ? SERVER_ERRORS[msg][i] : msg;
}

function applyI18n() {
    document.documentElement.lang = shopLang === "kk" ? "kk" : shopLang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll("[data-lang]").forEach(b => {
        b.classList.toggle("on", b.dataset.lang === shopLang);
        b.setAttribute("aria-pressed", b.dataset.lang === shopLang ? "true" : "false");
    });
}

function setLang(lang) {
    if (!I18N[lang]) return;
    shopLang = lang;
    localStorage.setItem("florette_lang", lang);
    applyI18n();
    document.dispatchEvent(new Event("langchange"));
}

document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
applyI18n();

window.t = t;
window.serverError = serverError;
window.setLang = setLang;
