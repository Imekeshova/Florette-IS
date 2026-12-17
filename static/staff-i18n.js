/* Florette staff panel: KZ / RU / EN.
   The panel code writes English. This file translates the texts on the screen
   (words, buttons, hints) into Russian or Kazakh. Data from the database
   (names, bouquets, SQL columns) stays as it is. The language is shared with the shop. */

// English text -> [Russian, Kazakh]
const STAFF_T = {
    // header, login, roles
    "order & delivery system": ["система заказов и доставки", "тапсырыс және жеткізу жүйесі"],
    "Home": ["Главная", "Басты бет"], "Dashboard": ["Дашборд", "Дашборд"], "Orders": ["Заказы", "Тапсырыстар"],
    "Catalog": ["Каталог", "Каталог"], "Customers": ["Клиенты", "Клиенттер"], "Stock": ["Склад", "Қойма"],
    "SQL analysis": ["SQL-анализ", "SQL талдау"], "AI Forecast": ["ИИ-прогноз", "ЖИ болжамы"], "Review AI": ["ИИ по отзывам", "Пікірлер ЖИ"],
    "Prototype · Almaty": ["Прототип · Алматы", "Прототип · Алматы"], "Loading...": ["Загрузка...", "Жүктелуде..."],
    "Florette · Turksib market, Suyunbay Ave. 251/7, Almaty": ["Florette · рынок Турксиб, пр. Суюнбая 251/7, Алматы", "Florette · Түрксіб базары, Сүйінбай даңғылы 251/7, Алматы"],
    "Florette staff login": ["Вход для сотрудников Florette", "Florette қызметкерлерінің кіруі"],
    "Log in as": ["Войдите как", "Кіру:"], "Staff": ["Сотрудник", "Қызметкер"], "Manager": ["Менеджер", "Менеджер"],
    "(orders, catalog, stock) or as": ["(заказы, каталог, склад) или как", "(тапсырыстар, каталог, қойма) немесе"],
    "(everything, including the dashboard).": ["(всё, включая дашборд).", "(бәрі, дашбордты қоса)."],
    "Please log in as Staff or Manager.": ["Войдите как сотрудник или менеджер.", "Қызметкер немесе менеджер ретінде кіріңіз."],
    "Please log in.": ["Пожалуйста, войдите.", "Жүйеге кіріңіз."],
    "Demo: staff / staff123": ["Демо: staff / staff123", "Демо: staff / staff123"],
    "Log in": ["Войти", "Кіру"], "Log out": ["Выйти", "Шығу"], "Username": ["Логин", "Логин"], "Password": ["Пароль", "Құпиясөз"],
    "Are you a customer? Open the shop →": ["Вы клиент? Открыть магазин →", "Сіз клиентсіз бе? Дүкенді ашу →"],
    "Incorrect username or password.": ["Неверный логин или пароль.", "Логин немесе құпиясөз қате."],
    "The server is starting. Please wait a minute and try again.": ["Сервер запускается. Подождите минуту и попробуйте снова.", "Сервер іске қосылып жатыр. Бір минут күтіп, қайталап көріңіз."],

    // statuses and channels
    "New": ["Новый", "Жаңа"], "Paid": ["Оплачен", "Төленді"], "Being made": ["Собирается", "Жиналуда"],
    "Photo approved": ["Фото одобрено", "Фото мақұлданды"], "Picked up": ["Забран курьером", "Курьер алды"], "Delivered": ["Доставлен", "Жеткізілді"],
    "Walk-in": ["В магазине", "Дүкенде"],

    // home
    "open orders right now →": ["открытых заказов сейчас →", "қазір ашық тапсырыс →"],
    "Flowers that": ["Цветы, которые", "Фотодағыдай"], "look like the": ["выглядят как на", "көрінетін"], "photo.": ["фото.", "гүлдер."],
    "One order register for Instagram, WhatsApp and TikTok. The customer approves a photo of the bouquet, the courier takes it only after that, and every step gets a time.":
        ["Один журнал заказов для Instagram, WhatsApp и TikTok. Клиент одобряет фото букета, курьер забирает только после этого, и у каждого шага есть время.",
         "Instagram, WhatsApp және TikTok үшін бір тапсырыс журналы. Клиент гүл шоғының фотосын мақұлдайды, курьер содан кейін ғана алады, әр қадамның уақыты сақталады."],
    "Create an order →": ["Создать заказ →", "Тапсырыс жасау →"], "Open the dashboard": ["Открыть дашборд", "Дашбордты ашу"],
    "NEXT DELIVERY": ["СЛЕДУЮЩАЯ ДОСТАВКА", "КЕЛЕСІ ЖЕТКІЗУ"], "How an order moves": ["Как движется заказ", "Тапсырыс қалай жүреді"],
    "Open the orders →": ["Открыть заказы →", "Тапсырыстарды ашу →"],
    "Every channel gets one order number": ["Каждый канал получает один номер заказа", "Әр арна бір тапсырыс нөмірін алады"],
    "Kaspi QR or transfer is confirmed": ["Kaspi QR или перевод подтверждён", "Kaspi QR немесе аударым расталды"],
    "The florist follows the fixed recipe": ["Флорист собирает по рецепту", "Флорист рецепт бойынша жинайды"],
    "The customer approves the real bouquet": ["Клиент одобряет настоящий букет", "Клиент нақты гүл шоғын мақұлдайды"],
    "The courier takes it, the time is saved": ["Курьер забирает, время сохраняется", "Курьер алады, уақыт сақталады"],
    "Time is checked against the slot": ["Время сверяется со слотом", "Уақыт слотпен салыстырылады"],
    "Orders in progress": ["Заказы в работе", "Жұмыстағы тапсырыстар"], "All orders →": ["Все заказы →", "Барлық тапсырыстар →"],
    "overdue": ["просрочен", "кешікті"], "What the reviews told us": ["Что сказали отзывы", "Пікірлер не айтты"], "Review AI →": ["ИИ по отзывам →", "Пікірлер ЖИ →"],
    "negative reviews say the bouquet did not look like the photo.": ["негативных отзывов: букет не был похож на фото.", "теріс пікірде гүл шоғы фотоға ұқсамаған дейді."],
    "Fix: the customer approves a photo first": ["Решение: клиент сначала одобряет фото", "Шешім: клиент алдымен фотоны мақұлдайды"],
    "late, according to one customer who requested delivery at 09:00 and received the order at 10:45.": ["опоздание: клиент заказал доставку на 09:00, а получил в 10:45.", "кешігу: клиент 09:00-ге тапсырыс беріп, 10:45-те алған."],
    "Fix: time stamps and a late flag": ["Решение: отметки времени и флаг опоздания", "Шешім: уақыт белгілері және кешігу белгісі"],
    "Instagram, WhatsApp and TikTok orders can be entered in the same staff register.": ["Заказы из Instagram, WhatsApp и TikTok вводятся в один журнал.", "Instagram, WhatsApp және TikTok тапсырыстары бір журналға енгізіледі."],
    "Fix: one register with numbers": ["Решение: один журнал с номерами", "Шешім: нөмірлері бар бір журнал"],
    "Try the system": ["Попробуйте систему", "Жүйені байқап көріңіз"],
    "Create an order, attach a photo, approve it and send the courier. Watch the dashboard change.": ["Создайте заказ, прикрепите фото, одобрите и отправьте курьера. Смотрите, как меняется дашборд.", "Тапсырыс жасаңыз, фото тіркеңіз, мақұлдап, курьерді жіберіңіз. Дашборд қалай өзгеретінін көріңіз."],
    "See the dashboard": ["Смотреть дашборд", "Дашбордты көру"], "Create an order": ["Создать заказ", "Тапсырыс жасау"],
    "Open orders": ["Открытые заказы", "Ашық тапсырыстар"], "No open orders": ["Нет открытых заказов", "Ашық тапсырыс жоқ"],
    "Create one to see it here": ["Создайте, чтобы увидеть здесь", "Осында көру үшін біреуін жасаңыз"],
    "No open orders. Create the first one.": ["Нет открытых заказов. Создайте первый.", "Ашық тапсырыс жоқ. Біріншісін жасаңыз."],

    // dashboard
    "Business dashboard": ["Бизнес-дашборд", "Бизнес дашборды"], "All time": ["Всё время", "Барлық уақыт"],
    "January 2026": ["Январь 2026", "Қаңтар 2026"], "February 2026": ["Февраль 2026", "Ақпан 2026"], "March 2026": ["Март 2026", "Наурыз 2026"],
    "Last 30 days of history": ["Последние 30 дней", "Соңғы 30 күн"], "Holiday periods": ["Праздники", "Мерекелер"],
    "Include live orders": ["С текущими заказами", "Ағымдағы тапсырыстармен"], "Refresh": ["Обновить", "Жаңарту"],
    "Total Sales": ["Продажи", "Сатылым"], "Total Orders": ["Заказы", "Тапсырыстар"], "Best-selling Product": ["Хит продаж", "Ең көп сатылған"],
    "Low Stock Items": ["Мало на складе", "Қоймада аз"], "No sales yet": ["Продаж пока нет", "Әзірге сатылым жоқ"],
    "all stock above minimum": ["всё выше минимума", "бәрі минимумнан жоғары"], "Decision for today:": ["Решение на сегодня:", "Бүгінгі шешім:"],
    "no urgent reorder, stock is above the minimum": ["срочно заказывать не нужно, склад выше минимума", "шұғыл тапсырыс керек емес, қойма минимумнан жоғары"],
    "deliveries are on time, keep the courier plan": ["доставки вовремя, план курьеров оставить", "жеткізу уақытында, курьер жоспарын сақтау"],
    "reorder needed before stockout": ["нужно заказать, пока не закончилось", "таусылмай тұрып тапсырыс беру керек"],
    "On-time delivery": ["Доставка вовремя", "Уақытында жеткізу"], "Delivery duration": ["Время доставки", "Жеткізу ұзақтығы"],
    "pick-up to delivery": ["от забора до доставки", "алудан жеткізуге дейін"], "Revenue / order": ["Выручка / заказ", "Түсім / тапсырыс"],
    "average order value": ["средний чек", "орташа чек"], "Repeat customers": ["Повторные клиенты", "Қайта келген клиенттер"],
    "ordered 2+ times": ["заказали 2+ раза", "2+ рет тапсырыс берген"], "Average rating": ["Средняя оценка", "Орташа баға"],
    "Sales trend (weekly + live)": ["Динамика продаж (по неделям + текущие)", "Сатылым динамикасы (апта бойынша + ағымдағы)"],
    "Revenue (₸)": ["Выручка (₸)", "Түсім (₸)"], "Live": ["Сейчас", "Қазір"], "weekly sales": ["продажи за неделю", "апталық сатылым"],
    "live demo orders": ["текущие демо-заказы", "ағымдағы демо тапсырыстар"], "Sales by channel": ["Продажи по каналам", "Арналар бойынша сатылым"],
    "Best-selling bouquets": ["Самые продаваемые букеты", "Ең көп сатылған гүл шоқтары"], "Units": ["Штук", "Дана"],
    "Sales by weekday (Mon–Sun)": ["Продажи по дням недели (Пн–Вс)", "Апта күндері бойынша сатылым (Дс–Жс)"],
    "Deliveries per day": ["Доставки по дням", "Күн бойынша жеткізу"], "normal day": ["обычный день", "қалыпты күн"],
    "holiday period": ["праздник", "мереке"], "late": ["опоздание", "кешікті"], "No data for this period.": ["Нет данных за этот период.", "Бұл кезеңде дерек жоқ."],
    "Order": ["Заказ", "Тапсырыс"], "Customer": ["Клиент", "Клиент"], "Bouquet": ["Букет", "Гүл шоғы"], "Status": ["Статус", "Мәртебе"],
    "Delivery slot": ["Слот доставки", "Жеткізу уақыты"], "Stock alerts": ["Предупреждения по складу", "Қойма ескертулері"],
    "These items are at or below their minimum level. Order them from the supplier in the": ["Эти позиции на минимуме или ниже. Закажите их у поставщика во вкладке", "Бұл тауарлар минимумда немесе одан төмен. Оларды жеткізушіден мына бетте тапсырыс беріңіз:"],
    "tab.": ["", ""], "Item": ["Позиция", "Тауар"], "In stock": ["На складе", "Қоймада"], "Minimum": ["Минимум", "Минимум"], "Supplier": ["Поставщик", "Жеткізуші"],
    "No open orders. Create one in the Orders tab.": ["Нет открытых заказов. Создайте во вкладке «Заказы».", "Ашық тапсырыс жоқ. «Тапсырыстар» бетінде жасаңыз."],
    "All stock items are above their minimum level.": ["Все позиции выше минимума.", "Барлық тауар минимумнан жоғары."],
    "Managerial insights & decision support": ["Выводы для менеджера и поддержка решений", "Менеджерге арналған қорытынды және шешім қолдауы"],
    "Inventory": ["Склад", "Қойма"], "Logistics": ["Логистика", "Логистика"], "Assortment": ["Ассортимент", "Ассортимент"], "CRM & Channels": ["CRM и каналы", "CRM және арналар"],
    "Allocate extra couriers during peak 2-hour windows on 14 Feb and 8 Mar using Calculator 1 below.": ["Добавьте курьеров в пиковые 2-часовые окна 14 февраля и 8 марта (калькулятор 1 ниже).", "14 ақпан мен 8 наурыздың ең қызу 2 сағаттық уақытында қосымша курьер қойыңыз (төмендегі 1-калькулятор)."],
    "Prioritize stem safety stock for top-selling bouquets and feature them first in the online catalog.": ["Держите запас цветов для хитов продаж и показывайте их первыми в онлайн-каталоге.", "Ең көп сатылатын гүл шоқтарына гүл қорын ұстаңыз және оларды онлайн каталогта бірінші көрсетіңіз."],
    "Target returning customers with CRM promo codes to raise repeat rate and shift chats into tracked orders.": ["Давайте промокоды CRM, чтобы клиенты возвращались, и переводите чаты в учтённые заказы.", "Клиенттер қайта келуі үшін CRM промокодтарын беріңіз, чаттарды есепке алынған тапсырысқа айналдырыңыз."],
    "How managers use this Dashboard for decisions": ["Как менеджер принимает решения по дашборду", "Менеджер дашборд арқылы қалай шешім қабылдайды"],
    "Indicator / Chart": ["Показатель / график", "Көрсеткіш / график"], "What it measures": ["Что измеряет", "Нені өлшейді"],
    "Managerial decision": ["Решение менеджера", "Менеджер шешімі"], "Type": ["Тип", "Түрі"],
    "Total Sales & Trend": ["Продажи и динамика", "Сатылым және динамика"], "Live + historical revenue (₸) and order volume": ["Текущая и прошлая выручка (₸) и число заказов", "Ағымдағы және өткен түсім (₸), тапсырыс саны"],
    "Adjust daily marketing spend, run promo campaigns in slow weeks, track holiday ROI": ["Менять бюджет рекламы, запускать акции в тихие недели, считать окупаемость праздников", "Жарнама бюджетін өзгерту, тыныш апталарда акция жасау, мерекелердің өтелуін есептеу"],
    "Tactical": ["Тактическое", "Тактикалық"], "Total Orders & Weekday Chart": ["Заказы и график по дням", "Тапсырыстар және күндер графигі"],
    "Order load across Mon–Sun and 2-hour delivery slots": ["Нагрузка по дням недели и 2-часовым слотам", "Апта күндері мен 2 сағаттық слоттар бойынша жүктеме"],
    "Schedule florist & courier shifts on peak days (Fri–Sun, 14 Feb, 8 Mar)": ["Планировать смены флористов и курьеров в пиковые дни (Пт–Вс, 14 февраля, 8 марта)", "Ең қызу күндерде флорист пен курьер ауысымын жоспарлау (Жм–Жс, 14 ақпан, 8 наурыз)"],
    "Operational": ["Операционное", "Операциялық"], "Top bouquet by units sold & revenue share": ["Лучший букет по штукам и доле выручки", "Дана және түсім үлесі бойынша үздік гүл шоғы"],
    "Prioritize fresh stem procurement for flagship recipes and feature hits in catalog": ["В первую очередь закупать цветы для хитов и показывать их в каталоге", "Алдымен хит гүл шоқтарына гүл сатып алу және оларды каталогта көрсету"],
    "Managerial": ["Управленческое", "Басқарушылық"], "Items at or below safety threshold + supplier lead time": ["Позиции на минимуме + срок поставки", "Минимумдағы тауарлар + жеткізу мерзімі"],
    "Trigger immediate supplier reorder before popular bouquets go out of stock": ["Сразу заказать у поставщика, пока популярные букеты не закончились", "Танымал гүл шоқтары таусылмай тұрып жеткізушіге бірден тапсырыс беру"],
    "Sales by Channel & Repeat %": ["Продажи по каналам и % повторных", "Арналар бойынша сатылым және қайталау %"],
    "Revenue share across Instagram, WhatsApp, TikTok, Walk-in": ["Доля выручки Instagram, WhatsApp, TikTok и магазина", "Instagram, WhatsApp, TikTok және дүкен түсімінің үлесі"],
    "Shift ad budget to top ROI channel and issue CRM promo codes to raise retention": ["Перенести рекламу в самый выгодный канал и давать промокоды CRM", "Жарнаманы ең тиімді арнаға ауыстыру және CRM промокодтарын беру"],
    "Strategic": ["Стратегическое", "Стратегиялық"], "Structured": ["Структурированное", "Құрылымдалған"], "Semi-structured": ["Полуструктурированное", "Жартылай құрылымдалған"],
    "1. How many couriers do we need on a busy day?": ["1. Сколько курьеров нужно в загруженный день?", "1. Қызу күні қанша курьер керек?"],
    "Fixed rule: one courier can do about 3 deliveries in a 2-hour window. Look at the busiest 2-hour window of the day.": ["Правило: один курьер делает около 3 доставок за 2 часа. Смотрим самое загруженное 2-часовое окно дня.", "Ереже: бір курьер 2 сағатта шамамен 3 жеткізу жасайды. Күннің ең қызу 2 сағатына қараймыз."],
    "Day": ["День", "Күн"], "Deliveries per courier / 2 h": ["Доставок на курьера / 2 ч", "Бір курьерге жеткізу / 2 сағ"], "Couriers needed:": ["Нужно курьеров:", "Керек курьер:"],
    "2. How many flowers do we buy before a holiday?": ["2. Сколько цветов закупить перед праздником?", "2. Мереке алдында қанша гүл сатып алу керек?"],
    "Start from what we sold on the same day last year. The manager adds judgement: expected growth and a safety margin.": ["Берём продажи этого дня в прошлом году. Менеджер добавляет свою оценку: рост и запас.", "Өткен жылы осы күні не саттық, соны аламыз. Менеджер өсім мен қорды қосады."],
    "Holiday (last year)": ["Праздник (прошлый год)", "Мереке (өткен жыл)"], "8 March": ["8 марта", "8 наурыз"], "14 February": ["14 февраля", "14 ақпан"],
    "Growth:": ["Рост:", "Өсім:"], "Safety margin:": ["Запас:", "Қор:"], "Sold on that day:": ["Продано в этот день:", "Сол күні сатылды:"],
    "stems. Buy:": ["стеблей. Купить:", "сабақ. Сатып алу:"], "Stems sold": ["Продано стеблей", "Сатылған сабақ"], "Stems to buy": ["Купить стеблей", "Сатып алатын сабақ"],

    // orders
    "One register for every channel. Each order gets a number and moves through six steps; time stamps are saved at every step.": ["Один журнал для всех каналов. У каждого заказа есть номер и шесть шагов, время каждого шага сохраняется.", "Барлық арнаға бір журнал. Әр тапсырыстың нөмірі және алты қадамы бар, әр қадамның уақыты сақталады."],
    "Search": ["Поиск", "Іздеу"], "All": ["Все", "Барлығы"], "Channel": ["Канал", "Арна"], "Late only": ["Только опоздания", "Тек кешіккендер"],
    "+ New order": ["+ Новый заказ", "+ Жаңа тапсырыс"], "Amount": ["Сумма", "Сома"], "Photo": ["Фото", "Фото"], "live": ["сейчас", "қазір"],
    "none": ["нет", "жоқ"], "on time": ["вовремя", "уақытында"], "approved": ["одобрено", "мақұлданды"], "attached": ["прикреплено", "тіркелді"],
    "customer approves": ["одобряет клиент", "клиент мақұлдайды"], "No orders match.": ["Заказов не найдено.", "Тапсырыс табылмады."],
    "Order number, customer, phone, bouquet": ["Номер заказа, клиент, телефон, букет", "Тапсырыс нөмірі, клиент, телефон, гүл шоғы"],
    "Taken from stock": ["Списано со склада", "Қоймадан алынды"], "History": ["История", "Тарих"],
    "Nothing was taken from stock for this order (historical order from before the stock module).": ["Со склада ничего не списано (старый заказ, до модуля склада).", "Қоймадан ештеңе алынбаған (қойма модуліне дейінгі ескі тапсырыс)."],
    "Bouquet photo (customer approval)": ["Фото букета (одобрение клиента)", "Гүл шоғының фотосы (клиент мақұлдауы)"],
    "No photo yet. The florist adds a photo of the finished bouquet; the customer must approve it before the courier takes the order.": ["Фото пока нет. Флорист добавляет фото готового букета; клиент должен одобрить его до того, как курьер заберёт заказ.", "Фото әлі жоқ. Флорист дайын гүл шоғының фотосын қосады; курьер алмас бұрын клиент оны мақұлдауы керек."],
    "Photo file": ["Файл фото", "Фото файлы"], "or photo link": ["или ссылка на фото", "немесе фото сілтемесі"], "Attach photo": ["Прикрепить фото", "Фото тіркеу"],
    "Close": ["Закрыть", "Жабу"], "Customer approved the photo": ["Клиент одобрил фото", "Клиент фотоны мақұлдады"],
    "The customer asked to remake the bouquet:": ["Клиент попросил переделать букет:", "Клиент гүл шоғын қайта жасауды сұрады:"],
    "Make the changes and attach a new photo.": ["Внесите изменения и прикрепите новое фото.", "Өзгерістерді енгізіп, жаңа фото тіркеңіз."],
    "Open photo link": ["Открыть фото", "Фотоны ашу"], "Approved by the customer": ["Одобрено клиентом", "Клиент мақұлдады"],
    "Waiting for customer approval": ["Ждём одобрения клиента", "Клиенттің мақұлдауын күтеміз"],
    "This customer ordered in the online shop, so they approve the photo themselves on the \"Track order\" page. The status changes as soon as they press \"Approve\".": ["Клиент заказал в онлайн-магазине, поэтому сам одобряет фото на странице «Отследить заказ». Статус сменится, как только он нажмёт «Одобрить».", "Клиент онлайн дүкенде тапсырыс берді, сондықтан фотоны «Тапсырысты қадағалау» бетінде өзі мақұлдайды. Ол «Мақұлдау» басқанда мәртебе өзгереді."],
    "New order": ["Новый заказ", "Жаңа тапсырыс"], "Customer name": ["Имя клиента", "Клиент аты"], "Phone": ["Телефон", "Телефон"],
    "The flowers are taken from stock when you create the order.": ["Цветы списываются со склада при создании заказа.", "Тапсырыс жасалғанда гүлдер қоймадан алынады."],
    "Quantity": ["Количество", "Саны"], "Address": ["Адрес", "Мекенжай"], "Delivery date and time": ["Дата и время доставки", "Жеткізу күні мен уақыты"],
    "Cancel": ["Отмена", "Болдырмау"], "Create order": ["Создать заказ", "Тапсырыс жасау"],

    // catalog
    "Every bouquet has a photo, a fixed number of stems and a price. The number of bouquets that can be made is calculated from the stock. The order form takes the price from here, so the composition cannot change without the customer knowing.":
        ["У каждого букета есть фото, точное число стеблей и цена. Сколько букетов можно собрать, считается по складу. Форма заказа берёт цену отсюда, поэтому состав не изменится без ведома клиента.",
         "Әр гүл шоғының фотосы, нақты сабақ саны және бағасы бар. Қанша гүл шоғын жасауға болатыны қоймадан есептеледі. Тапсырыс формасы бағаны осы жерден алады, сондықтан құрам клиент білмей өзгермейді."],

    // CRM
    "Customers (CRM)": ["Клиенты (CRM)", "Клиенттер (CRM)"],
    "The system puts every customer into a group from their own orders: how many orders, how much money, how long ago. Nobody types the group by hand. Click a customer to see the order history.":
        ["Система сама относит клиента к группе по его заказам: сколько заказов, на какую сумму, как давно. Никто не вводит группу вручную. Нажмите на клиента, чтобы увидеть историю заказов.",
         "Жүйе әр клиентті өз тапсырыстары бойынша топқа бөледі: қанша тапсырыс, қанша ақша, қашан. Топты ешкім қолмен жазбайды. Тапсырыс тарихын көру үшін клиентті басыңыз."],
    "Regular": ["Постоянные", "Тұрақты"], "Sleeping": ["Спящие", "Ұйықтап жатқан"], "Newcomer": ["Новички", "Жаңа клиенттер"], "New customer": ["Новые", "Жаңа"],
    "Thank them: priority delivery slot, personal florist.": ["Поблагодарить: приоритетный слот, личный флорист.", "Алғыс айту: басым жеткізу уақыты, жеке флорист."],
    "Keep them: remind before birthdays and holidays.": ["Удержать: напоминать перед днями рождения и праздниками.", "Ұстап қалу: туған күн мен мерекелер алдында еске салу."],
    "Bring them back: automatic promo code -10%.": ["Вернуть: автоматический промокод -10%.", "Қайтару: автоматты промокод -10%."],
    "Ask for a review and the photo rating.": ["Попросить отзыв и оценку фото.", "Пікір мен фото бағасын сұрау."],
    "Automatic promo for the Sleeping group.": ["Автоматическая акция для группы «Спящие».", "«Ұйықтап жатқан» тобына автоматты акция."],
    "Every customer who ordered only once and did not come back for 30 days gets a personal code": ["Каждый клиент, который заказал один раз и не возвращался 30 дней, получает личный код", "Бір рет тапсырыс беріп, 30 күн қайтып келмеген әр клиент жеке код алады"],
    "(10% off one order, valid 30 days). The system makes the codes by itself. Codes made:": ["(скидка 10% на один заказ, 30 дней). Система делает коды сама. Создано кодов:", "(бір тапсырысқа 10% жеңілдік, 30 күн). Жүйе кодтарды өзі жасайды. Жасалған код:"],
    "· used:": ["· использовано:", "· қолданылды:"], "· discount given:": ["· дано скидок:", "· берілген жеңілдік:"],
    "All groups": ["Все группы", "Барлық топ"], "Group": ["Группа", "Топ"], "Spent": ["Потратил", "Жұмсады"], "Last order": ["Последний заказ", "Соңғы тапсырыс"],
    "First channel": ["Первый канал", "Алғашқы арна"], "Promo code": ["Промокод", "Промокод"], "Search name or phone": ["Поиск по имени или телефону", "Аты немесе телефон бойынша іздеу"],
    "Message to send:": ["Сообщение для отправки:", "Жіберілетін хабарлама:"], "Order history": ["История заказов", "Тапсырыс тарихы"],
    "Rating": ["Оценка", "Баға"], "No orders yet.": ["Заказов пока нет.", "Әзірге тапсырыс жоқ."],
    "2 orders": ["2 заказа", "2 тапсырыс"], "1 order, more than 30 days ago": ["1 заказ, больше 30 дней назад", "1 тапсырыс, 30 күннен бұрын"],
    "1 order in the last 30 days": ["1 заказ за последние 30 дней", "Соңғы 30 күнде 1 тапсырыс"], "3+ orders or 60 000 ₸+ spent": ["3+ заказа или потрачено 60 000 ₸+", "3+ тапсырыс немесе 60 000 ₸+ жұмсаған"],

    // stock
    "Stock & suppliers": ["Склад и поставщики", "Қойма және жеткізушілер"],
    "Every new order takes its flowers and packaging from stock automatically (the database does it). A delivery from a supplier is added with the Restock button. Stock data is simulated.":
        ["Каждый новый заказ автоматически списывает цветы и упаковку со склада (это делает база данных). Поставка добавляется кнопкой «Пополнить». Данные склада учебные.",
         "Әр жаңа тапсырыс гүл мен ораманы қоймадан автоматты түрде алады (оны дерекқор жасайды). Жеткізілім «Толықтыру» батырмасымен қосылады. Қойма деректері оқу үшін жасалған."],
    "Stock items": ["Позиции склада", "Қойма тауарлары"], "flowers, greenery, packaging": ["цветы, зелень, упаковка", "гүлдер, жасыл жапырақ, орама"],
    "Low stock": ["Мало на складе", "Қоймада аз"], "at or below the minimum": ["на минимуме или ниже", "минимумда немесе төмен"],
    "Stock value": ["Стоимость склада", "Қойма құны"], "quantity x cost per unit": ["количество x цена за единицу", "саны x бірлік бағасы"],
    "Suppliers": ["Поставщики", "Жеткізушілер"], "in the supplier list": ["в списке поставщиков", "жеткізушілер тізімінде"],
    "What to order from suppliers": ["Что заказать у поставщиков", "Жеткізушілерден не тапсырыс беру керек"],
    "For every item the system takes the daily use from the order history (60 days, orders x bouquet recipes) and the supplier's delivery time. If the stock will not last until a new delivery arrives (minimum + daily use x delivery days), it suggests an order that brings the item back to the minimum + 14 days of use (at least twice the minimum).":
        ["Для каждой позиции система берёт расход в день из истории заказов (60 дней, заказы x рецепты букетов) и срок поставки. Если запаса не хватит до новой поставки (минимум + расход в день x дни поставки), она предлагает заказ до уровня минимум + 14 дней расхода (не меньше двух минимумов).",
         "Әр тауар үшін жүйе тапсырыс тарихынан күндік шығынды (60 күн, тапсырыс x гүл шоғы рецепті) және жеткізу мерзімін алады. Қор жаңа жеткізілімге дейін жетпесе (минимум + күндік шығын x жеткізу күні), тауарды минимум + 14 күндік шығынға дейін толтыратын тапсырыс ұсынады (кемінде екі минимум)."],
    "Use / day": ["Расход / день", "Шығын / күн"], "Lasts": ["Хватит на", "Жетеді"], "Order at": ["Заказать к", "Тапсырыс күні"], "Suggested order": ["Предлагаемый заказ", "Ұсынылған тапсырыс"],
    "LOW": ["МАЛО", "АЗ"], "low": ["мало", "аз"], "Delivery arrived": ["Поставка пришла", "Жеткізілім келді"], "Total suggested purchase:": ["Итого предлагается закупить:", "Барлығы сатып алу ұсынылады:"],
    "Order messages by supplier": ["Сообщения поставщикам", "Жеткізушілерге хабарламалар"], "Copy message": ["Копировать сообщение", "Хабарламаны көшіру"],
    "Cost / unit": ["Цена / ед.", "Баға / бірлік"], "Updated": ["Обновлено", "Жаңартылды"], "+ Restock": ["+ Пополнить", "+ Толықтыру"],
    "Last stock movements": ["Последние движения склада", "Қойманың соңғы қозғалыстары"], "Time": ["Время", "Уақыт"], "Change": ["Изменение", "Өзгеріс"],
    "Reason": ["Причина", "Себеп"], "delivery": ["поставка", "жеткізілім"], "start": ["начало", "бастапқы"], "order": ["заказ", "тапсырыс"],
    "Supplies": ["Поставляет", "Жеткізеді"], "City": ["Город", "Қала"], "Days": ["Дни", "Күн"],
    "A delivery from the supplier arrived. How many units to add to stock?": ["Пришла поставка. Сколько единиц добавить на склад?", "Жеткізілім келді. Қоймаға қанша бірлік қосу керек?"],
    "Add to stock": ["Добавить на склад", "Қоймаға қосу"],
    "Nothing to order now: every item will last until a new delivery arrives.": ["Сейчас заказывать нечего: всего хватит до новой поставки.", "Қазір тапсырыс керек емес: бәрі жаңа жеткізілімге дейін жетеді."],
    "Message copied. Paste it into WhatsApp.": ["Сообщение скопировано. Вставьте его в WhatsApp.", "Хабарлама көшірілді. Оны WhatsApp-қа қойыңыз."],
    "Could not copy": ["Не удалось скопировать", "Көшіру мүмкін болмады"],

    // SQL
    "The database behind the system, and six business questions answered with SQL (SQLite). The queries run live when this page opens.":
        ["База данных системы и шесть бизнес-вопросов с ответами на SQL (SQLite). Запросы выполняются при открытии страницы.",
         "Жүйенің дерекқоры және SQL (SQLite) арқылы жауап берілген алты бизнес сұрақ. Сұраулар бет ашылғанда орындалады."],
    "Browse the database": ["Просмотр базы данных", "Дерекқорды қарау"], "Download CSV": ["Скачать CSV", "CSV жүктеу"],
    "← Prev": ["← Назад", "← Артқа"], "Next →": ["Далее →", "Келесі →"], "No rows.": ["Нет строк.", "Жол жоқ."], "Search in this table": ["Поиск в таблице", "Кестеден іздеу"],
    "Q1. What share of deliveries is late?": ["В1. Какая доля доставок опаздывает?", "С1. Жеткізудің қанша бөлігі кешігеді?"],
    "Part 1 problem: late delivery. How big is it in our data?": ["Проблема из части 1: опоздания. Насколько она велика?", "1-бөлімдегі мәселе: кешігу. Ол қаншалықты үлкен?"],
    "Q2. Which sales channel brings the most revenue?": ["В2. Какой канал приносит больше всего выручки?", "С2. Қай арна ең көп түсім әкеледі?"],
    "Where should the shop put its effort: Instagram, WhatsApp, TikTok or the shop itself?": ["Куда вкладывать силы: Instagram, WhatsApp, TikTok или сам магазин?", "Күшті қайда салу керек: Instagram, WhatsApp, TikTok әлде дүкеннің өзі?"],
    "Q3. Which 5 bouquets sell best? (JOIN with the catalog)": ["В3. Какие 5 букетов продаются лучше? (JOIN с каталогом)", "С3. Қай 5 гүл шоғы жақсы сатылады? (каталогпен JOIN)"],
    "What should the florists keep in stock? Stems come from the catalog table.": ["Что держать на складе? Число стеблей берётся из каталога.", "Қоймада не ұстау керек? Сабақ саны каталогтан алынады."],
    "Q4. How many customers order again?": ["В4. Сколько клиентов заказывают снова?", "С4. Қанша клиент қайта тапсырыс береді?"],
    "Customer intimacy strategy (Part 1): do customers come back? Customers are matched by phone number.": ["Стратегия близости к клиенту (часть 1): возвращаются ли клиенты? Клиенты сопоставляются по телефону.", "Клиентке жақындық стратегиясы (1-бөлім): клиенттер қайта келе ме? Клиенттер телефон бойынша салыстырылады."],
    "Q5. On which weekdays are the most deliveries?": ["В5. В какие дни недели больше всего доставок?", "С5. Аптаның қай күндері жеткізу көп?"],
    "How should courier shifts be planned during the week?": ["Как планировать смены курьеров в неделю?", "Курьер ауысымын аптаға қалай жоспарлау керек?"],
    "Q6. Are deliveries later on holiday days?": ["В6. В праздники доставки опаздывают чаще?", "С6. Мереке күндері жеткізу жиі кешіге ме?"],
    "Supports decision 1 (couriers). Holiday period = 13-15 Feb and 6-8 Mar.": ["Помогает решению 1 (курьеры). Праздники = 13–15 февраля и 6–8 марта.", "1-шешімге көмектеседі (курьерлер). Мереке = 13–15 ақпан және 6–8 наурыз."],
    "Holiday period": ["Праздники", "Мереке"], "Normal days": ["Обычные дни", "Қалыпты күндер"],
    "Try your own query": ["Свой запрос", "Өз сұрауыңыз"], "Run": ["Выполнить", "Орындау"],
    "Only SELECT is allowed. Tables: orders, customers, products, suppliers, stock, product_components, stock_movements, status_log, reviews. Views: v_orders, v_stock.":
        ["Разрешён только SELECT. Таблицы: orders, customers, products, suppliers, stock, product_components, stock_movements, status_log, reviews. Представления: v_orders, v_stock.",
         "Тек SELECT рұқсат. Кестелер: orders, customers, products, suppliers, stock, product_components, stock_movements, status_log, reviews. Көріністер: v_orders, v_stock."],

    // AI forecast
    "AI Demand Forecast & Inventory Advisor": ["ИИ-прогноз спроса и советник по складу", "ЖИ сұраныс болжамы және қойма кеңесшісі"],
    "7 days": ["7 дней", "7 күн"], "14 days": ["14 дней", "14 күн"], "30 days": ["30 дней", "30 күн"], "Normal": ["Обычно", "Қалыпты"],
    "Holiday Peak": ["Праздничный пик", "Мереке шыңы"], "Promo +20%": ["Акция +20%", "Акция +20%"], "Live pulse": ["Текущий темп", "Ағымдағы қарқын"], "Recalculate": ["Пересчитать", "Қайта есептеу"],
    "Forecasted Orders": ["Прогноз заказов", "Тапсырыс болжамы"], "Peak Day Forecast": ["Пиковый день", "Ең қызу күн"],
    "Forecast start": ["Начало прогноза", "Болжам басы"], "historical actual revenue": ["фактическая выручка", "нақты түсім"],
    "AI expected revenue": ["ожидаемая выручка (ИИ)", "күтілетін түсім (ЖИ)"], "confidence interval": ["доверительный интервал", "сенім аралығы"],
    "AI Managerial Recommendations": ["Рекомендации ИИ для менеджера", "Менеджерге ЖИ ұсыныстары"], "Share": ["Доля", "Үлес"], "Forecast": ["Прогноз", "Болжам"],
    "Est. Revenue": ["Ожид. выручка", "Күтілетін түсім"], "AI stockout & reorder advisor": ["ИИ-советник: дефицит и дозаказ", "ЖИ кеңесшісі: тапшылық және қайта тапсырыс"],
    "Projected stem/material consumption over 14 days vs current stock & supplier lead times.": ["Прогноз расхода цветов и материалов на 14 дней против склада и сроков поставки.", "14 күндік гүл мен материал шығыны болжамы, қойма мен жеткізу мерзімімен салыстыру."],
    "Days left": ["Осталось дней", "Қалған күн"], "Lead": ["Срок", "Мерзім"], "Reorder": ["Дозаказ", "Қайта тапсырыс"], "critical": ["критично", "қауіпті"], "ok": ["норма", "қалыпты"],
    "Weekday Seasonality Index": ["Индекс сезонности по дням", "Апта күндерінің маусымдық индексі"],
    "Learned demand multiplier vs average normal day (1.00x = baseline).": ["Множитель спроса относительно среднего обычного дня (1.00x = база).", "Орташа қалыпты күнге қатысты сұраныс көбейткіші (1.00x = негіз)."],
    "How the AI model works & Backtest validation": ["Как работает модель ИИ и проверка на истории", "ЖИ моделі қалай жұмыс істейді және тарих бойынша тексеру"],
    "Pure statistical time-series decomposition on real SQLite orders:": ["Статистическое разложение временного ряда по реальным заказам из SQLite:", "SQLite-тағы нақты тапсырыстар бойынша уақыт қатарын статистикалық жіктеу:"],
    "Out-of-sample test (last 14 normal days):": ["Проверка на новых данных (последние 14 обычных дней):", "Жаңа деректермен тексеру (соңғы 14 қалыпты күн):"],
    "Date": ["Дата", "Күні"], "Actual": ["Факт", "Нақты"], "Predicted": ["Прогноз", "Болжам"], "Actual ₸": ["Факт ₸", "Нақты ₸"], "Pred ₸": ["Прогноз ₸", "Болжам ₸"],
    "Not enough historical data.": ["Недостаточно истории.", "Тарих жеткіліксіз."], "Not enough history for 14-day backtest.": ["Недостаточно истории для проверки на 14 днях.", "14 күндік тексеруге тарих жеткіліксіз."],
    "Top stem demand by bouquet:": ["Спрос на стебли по букетам:", "Гүл шоқтары бойынша сабақ сұранысы:"], "Forecast units": ["Прогноз, шт.", "Болжам, дана"], "Stems needed": ["Нужно стеблей", "Керек сабақ"],

    // review AI
    "Sentiment and topic analysis of the public 2GIS reviews of Florette. A small rule-based language tool (Russian, Kazakh and English word lists) sorts each review. The owner reads the result and decides what to do.":
        ["Анализ тональности и тем открытых отзывов Florette в 2GIS. Небольшой инструмент на правилах (списки слов на русском, казахском и английском) сортирует каждый отзыв. Владелец читает результат и решает, что делать.",
         "Florette-тің 2GIS-тегі ашық пікірлерінің көңіл-күйі мен тақырыбын талдау. Ережеге негізделген шағын құрал (орыс, қазақ, ағылшын сөз тізімдері) әр пікірді сұрыптайды. Иесі нәтижені оқып, не істейтінін шешеді."],
    "Reviews analysed": ["Проанализировано отзывов", "Талданған пікір"], "Test on another shop": ["Проверка на другом магазине", "Басқа дүкенде тексеру"],
    "Need a human check": ["Нужна проверка человеком", "Адам тексеруі керек"], "copied text / review burst": ["скопированный текст / много отзывов сразу", "көшірілген мәтін / бір күнде көп пікір"],
    "What negative reviews complain about": ["На что жалуются в негативных отзывах", "Теріс пікірлер не туралы шағымданады"],
    "Service / communication": ["Сервис / общение", "Қызмет / сөйлесу"], "Photo does not match": ["Не похоже на фото", "Фотоға ұқсамайды"],
    "Price / payment": ["Цена / оплата", "Баға / төлем"], "Order content (quantity, extras)": ["Состав заказа (количество, дополнения)", "Тапсырыс құрамы (саны, қосымшалар)"],
    "Freshness": ["Свежесть", "Балғындық"], "Delivery time": ["Время доставки", "Жеткізу уақыты"], "Shop atmosphere": ["Атмосфера магазина", "Дүкен атмосферасы"],
    "Where the AI is wrong": ["Где ИИ ошибается", "ЖИ қай жерде қателеседі"], "human: positive, AI: unknown": ["человек: позитив, ИИ: неизвестно", "адам: оң, ЖИ: белгісіз"],
    "Reviews of Florette": ["Отзывы о Florette", "Florette туралы пікірлер"], "Review (translated)": ["Отзыв (перевод)", "Пікір (аударма)"],
    "Human": ["Человек", "Адам"], "AI": ["ИИ", "ЖИ"], "AI topics": ["Темы (ИИ)", "Тақырыптар (ЖИ)"], "Check": ["Проверка", "Тексеру"],
    "original (RU)": ["оригинал (RU)", "түпнұсқа (RU)"], "original (KZ)": ["оригинал (KZ)", "түпнұсқа (KZ)"], "original (KZ/RU)": ["оригинал (KZ/RU)", "түпнұсқа (KZ/RU)"],
    "verified": ["проверен", "тексерілген"], "positive": ["позитив", "оң"], "negative": ["негатив", "теріс"], "neutral": ["нейтрально", "бейтарап"], "unknown": ["неизвестно", "белгісіз"],
    "Human in the loop.": ["Человек принимает решение.", "Шешімді адам қабылдайды."],
    "The AI only sorts and counts. Flagged reviews (copied text, many reviews on one day, not verified) are shown to the owner as \"check this\", they are not deleted or judged by the program. The owner decides about refunds, staff training and answers to customers.":
        ["ИИ только сортирует и считает. Подозрительные отзывы (скопированный текст, много отзывов за день, не проверены) показываются владельцу как «проверить», программа их не удаляет и не оценивает. Владелец решает про возвраты, обучение сотрудников и ответы клиентам.",
         "ЖИ тек сұрыптайды және санайды. Күмәнді пікірлер (көшірілген мәтін, бір күнде көп пікір, тексерілмеген) иесіне «тексеру» деп көрсетіледі, бағдарлама оларды өшірмейді және бағаламайды. Ақшаны қайтару, қызметкерді оқыту және клиентке жауап туралы иесі шешеді."],

    "(Baseline + OLS Trend) × Weekday Seasonality × Live Velocity × Scenario Uplift": ["(База + тренд OLS) × сезонность по дням × текущий темп × сценарий", "(Негіз + OLS тренді) × апта күндерінің маусымдылығы × ағымдағы қарқын × сценарий"],
    ". Empirical holiday multiplier learned from 14 Feb & 8 Mar is": [". Праздничный множитель, найденный по 14 февраля и 8 марта:", ". 14 ақпан мен 8 наурыздан табылған мереке көбейткіші:"],
    "Part 1 ERP integration ready:": ["Интеграция с ERP (часть 1) готова:", "ERP интеграциясы (1-бөлім) дайын:"],

    // messages from the server
    "This order is already delivered.": ["Этот заказ уже доставлен.", "Бұл тапсырыс жеткізіліп қойған."],
    "Attach the photo of the finished bouquet first. The customer must approve it.": ["Сначала прикрепите фото готового букета. Клиент должен его одобрить.", "Алдымен дайын гүл шоғының фотосын тіркеңіз. Клиент оны мақұлдауы керек."],
    "This customer has a shop account: they approve the photo themselves in the shop (Track order).": ["У клиента есть аккаунт в магазине: он сам одобряет фото (Отследить заказ).", "Клиенттің дүкенде аккаунты бар: фотоны өзі мақұлдайды (Тапсырысты қадағалау)."],
    "The courier cannot take the order before the customer approves the photo.": ["Курьер не может забрать заказ, пока клиент не одобрил фото.", "Клиент фотоны мақұлдамайынша курьер тапсырысты ала алмайды."],
    "The order is already dispatched.": ["Заказ уже отправлен.", "Тапсырыс жіберіліп қойған."], "Use a JPG, PNG or WEBP photo.": ["Используйте фото JPG, PNG или WEBP.", "JPG, PNG немесе WEBP фото қолданыңыз."],
    "The photo is larger than 4 MB.": ["Фото больше 4 МБ.", "Фото 4 МБ-тан үлкен."], "Add a photo file or a link.": ["Добавьте файл фото или ссылку.", "Фото файлын немесе сілтемені қосыңыз."],
    "The link must start with http:// or https://": ["Ссылка должна начинаться с http:// или https://", "Сілтеме http:// немесе https:// деп басталуы керек"],
    "Check the bouquet, quantity and delivery time.": ["Проверьте букет, количество и время доставки.", "Гүл шоғын, санын және жеткізу уақытын тексеріңіз."],
    "Customer name is required.": ["Укажите имя клиента.", "Клиент атын жазыңыз."], "Phone number must have at least 10 digits.": ["В номере должно быть минимум 10 цифр.", "Нөмірде кемінде 10 сан болуы керек."],
    "Address is required.": ["Укажите адрес.", "Мекенжайды жазыңыз."], "Quantity must be from 1 to 20.": ["Количество: от 1 до 20.", "Саны 1-ден 20-ға дейін."],
    "Enter the quantity as a whole number.": ["Введите целое число.", "Бүтін сан енгізіңіз."], "Only one SELECT query is allowed.": ["Разрешён только один запрос SELECT.", "Тек бір SELECT сұрауына рұқсат."],
    "You do not have access to this page.": ["Нет доступа к этой странице.", "Бұл бетке рұқсат жоқ."],
};

const STAFF_DAYS = { Mon: ["Пн", "Дс"], Tue: ["Вт", "Сс"], Wed: ["Ср", "Ср"], Thu: ["Чт", "Бс"], Fri: ["Пт", "Жм"], Sat: ["Сб", "Сн"], Sun: ["Вс", "Жс"] };
const STAFF_MONTHS = { Jan: ["янв", "қаң"], Feb: ["фев", "ақп"], Mar: ["мар", "нау"], Apr: ["апр", "сәу"], May: ["мая", "мам"], Jun: ["июн", "мау"],
    Jul: ["июл", "шіл"], Aug: ["авг", "там"], Sep: ["сен", "қыр"], Oct: ["окт", "қаз"], Nov: ["ноя", "қар"], Dec: ["дек", "жел"] };

// Texts with numbers or names inside. {1}, {2}... = the matched parts; {t1} = the part translated with STAFF_T.
// Each entry: [regex, Russian, Kazakh]
const STAFF_P = [
    [/^(Staff|Manager) · (\w+) ·$/, "{t1} · {2} ·", "{t1} · {2} ·"],
    [/^Updated (\d\d:\d\d)$/, "Обновлено {1}", "Жаңартылды {1}"],
    [/^(.+) delivered · (.+) live$/, "{1} доставлено · {2} сейчас", "{1} жеткізілді · {2} қазір"],
    [/^(\d+) delivered · (\d+) active$/, "{1} доставлено · {2} в работе", "{1} жеткізілді · {2} жұмыста"],
    [/^([\d,]+) units · (.+)$/, "{1} шт. · {2}", "{1} дана · {2}"],
    [/^Low Stock Alert \((\d+) items\):$/, "Мало на складе ({1} поз.):", "Қоймада аз ({1} тауар):"],
    [/^(\d+) late orders$/, "{1} опозданий", "{1} кешіккен тапсырыс"],
    [/^(\d+) rated orders$/, "{1} оценённых заказов", "{1} бағаланған тапсырыс"],
    [/^(\d+) min$/, "{1} мин", "{1} мин"],
    [/^Week of ([\d-]+) (.+) · (\d+) orders · ([\d.]+)% on time$/, "Неделя с {1}: {2} · {3} заказов · {4}% вовремя", "{1} аптасы: {2} · {3} тапсырыс · {4}% уақытында"],
    [/^Live orders \(in progress \+ demo\) (.+) · (\d+) orders$/, "Текущие заказы (в работе + демо) {1} · {2} заказов", "Ағымдағы тапсырыстар (жұмыста + демо) {1} · {2} тапсырыс"],
    [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)( \(\d+\))?$/, "{d1}{2}", "{d1}{2}"],
    [/^([\d-]+): (\d+) orders, (\d+) late$/, "{1}: {2} заказов, {3} опозд.", "{1}: {2} тапсырыс, {3} кешікті"],
    [/^(\d+) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/, "{1} {m2}", "{1} {m2}"],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/, "{m1}", "{m1}"],
    [/^(\d+) (Jan|Feb|Mar) (\d{4}) \((holiday|normal)\)$/, "{1} {m2} {3} ({h4})", "{1} {m2} {3} ({h4})"],
    [/^([\d.,]+) (pcs|stem|sprig)( · low)?$/, "{1} {u2}{l3}", "{1} {u2}{l3}"],
    [/^(\d+) items at or below minimum stock$/, "{1} поз. на минимуме или ниже", "{1} тауар минимумда немесе төмен"],
    [/^(.+) \((.+)\)\. Trigger supplier reorder immediately taking delivery lead time into account\.$/, "{1} ({s2}). Срочно закажите у поставщика с учётом срока поставки.", "{1} ({s2}). Жеткізу мерзімін ескеріп, жеткізушіге бірден тапсырыс беріңіз."],
    [/^Holiday late deliveries reach ([\d.]+)% vs ([\d.]+)% on normal days$/, "В праздники опаздывает {1}% доставок против {2}% в обычные дни", "Мерекеде жеткізудің {1}% кешігеді, қалыпты күндері {2}%"],
    [/^(.+) leads sales \((\d+) units, ([\d.]+)% of revenue\)$/, "{1} лидирует по продажам ({2} шт., {3}% выручки)", "{1} сатылымда бірінші ({2} дана, түсімнің {3}%)"],
    [/^(.+) drives ([\d.]+)% of revenue · Repeat buyers: ([\d.]+)%$/, "{1} даёт {2}% выручки · Повторные покупатели: {3}%", "{1} түсімнің {2}% береді · Қайта сатып алушылар: {3}%"],
    [/^(\d+) orders on this day\. Busiest window: (.+) with (\d+) orders\.$/, "В этот день {1} заказов. Самое загруженное окно: {2}, {3} заказов.", "Бұл күні {1} тапсырыс. Ең қызу уақыт: {2}, {3} тапсырыс."],
    [/^stems \(x([\d.]+)\)\.$/, "стеблей (x{1}).", "сабақ (x{1})."],
    [/^→ (.+)$/, "→ {t1}", "→ {t1}"],
    [/^Next: (.+)$/, "Далее: {t1}", "Келесі: {t1}"],
    [/^Showing (\d+) of (\d+) orders\.$/, "Показано {1} из {2} заказов.", "{2} тапсырыстың {1} көрсетілді."],
    [/^(.+) · slot (.+)$/, "{1} · слот {2}", "{1} · уақыты {2}"],
    [/^Catalog recipe: (\d+) stems per bouquet\.$/, "Рецепт из каталога: {1} стеблей в букете.", "Каталог рецепті: бір гүл шоғында {1} сабақ."],
    [/^(.+) · (\d+) stems per bouquet$/, "{1} · {2} стеблей в букете", "{1} · бір гүл шоғында {2} сабақ"],
    [/^In stock: enough for (\d+) bouquet\(s\) of this kind\.$/, "На складе: хватит на {1} таких букетов.", "Қоймада: осындай {1} гүл шоғына жетеді."],
    [/^(\d+) stems ·$/, "{1} стеблей ·", "{1} сабақ ·"],
    [/^(\d+) can be made from stock$/, "можно собрать {1} из склада", "қоймадан {1} жасауға болады"],
    [/^(.+) spent · ([\d.]+) orders each$/, "потрачено {1} · {2} заказа на клиента", "жұмсалды {1} · бір клиентке {2} тапсырыс"],
    [/^(\d+) customer\(s\)$/, "{1} клиентов", "{1} клиент"],
    [/^(\d+) days before the last day of history$/, "за {1} дн. до конца истории", "тарих соңына {1} күн бұрын"],
    [/^delivery (\d+) day\(s\)$/, "поставка {1} дн.", "жеткізу {1} күн"],
    [/^· (.+) · delivery (\d+) day\(s\) · (.+)$/, "· {1} · поставка {2} дн. · {3}", "· {1} · жеткізу {2} күн · {3}"],
    [/^(\d+) rows · page (\d+) of (\d+)$/, "{1} строк · стр. {2} из {3}", "{1} жол · {3} беттің {2}-і"],
    [/^(\d+) of (\d+) deliveries were late \(([\d.]+)%\)\.$/, "{1} из {2} доставок опоздали ({3}%).", "{2} жеткізудің {1} кешікті ({3}%)."],
    [/^(.+) is the biggest channel with ([\d.]+)% of revenue; (.+) is the smallest\.$/, "{t1} — самый большой канал, {2}% выручки; {t3} — самый маленький.", "{t1} — ең үлкен арна, түсімнің {2}%; {t3} — ең кішісі."],
    [/^(.+) sells best \((\d+) units\)\. The top 5 are all in the shop's catalog, so stems per bouquet are known\.$/, "{1} продаётся лучше всех ({2} шт.). Все 5 есть в каталоге, поэтому число стеблей известно.", "{1} ең жақсы сатылады ({2} дана). Бесеуі де каталогта бар, сондықтан сабақ саны белгілі."],
    [/^(\d+) of (\d+) customers \(([\d.]+)%\) ordered more than once\.$/, "{1} из {2} клиентов ({3}%) заказывали больше одного раза.", "{2} клиенттің {1}-і ({3}%) бірнеше рет тапсырыс берді."],
    [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) is the busiest weekday \((\d+) orders\)\.$/, "{d1} — самый загруженный день ({2} заказов).", "{d1} — ең қызу күн ({2} тапсырыс)."],
    [/^Holiday period: ([\d.]+)% late, normal days: ([\d.]+)% late\.$/, "Праздники: {1}% опозданий, обычные дни: {2}%.", "Мереке: {1}% кешігу, қалыпты күндер: {2}%."],
    [/^Forecasted Revenue \((\d+)d\)$/, "Прогноз выручки ({1} дн.)", "Түсім болжамы ({1} күн)"],
    [/^(.+) \/ day avg$/, "{1} в день в среднем", "күніне орта есеппен {1}"],
    [/^live pulse x([\d.]+) · AOV (.+)$/, "текущий темп x{1} · средний чек {2}", "ағымдағы қарқын x{1} · орташа чек {2}"],
    [/^([\d-]+) \((Mon|Tue|Wed|Thu|Fri|Sat|Sun)\)$/, "{1} ({d2})", "{1} ({d2})"],
    [/^(.+) · ~([\d.]+) orders$/, "{1} · ~{2} заказов", "{1} · ~{2} тапсырыс"],
    [/^Backtest Accuracy \((\d+)d\)$/, "Точность на истории ({1} дн.)", "Тарих бойынша дәлдік ({1} күн)"],
    [/^MAE ([\d.]+) orders\/day · WAPE ([\d.]+)%$/, "MAE {1} заказов/день · WAPE {2}%", "MAE {1} тапсырыс/күн · WAPE {2}%"],
    [/^Need 21\+ days$/, "Нужно 21+ дней", "21+ күн керек"],
    [/^Actuals \(last (\d+) days\) vs AI Demand Forecast \((\d+) days\)$/, "Факт (последние {1} дн.) и ИИ-прогноз спроса ({2} дн.)", "Нақты (соңғы {1} күн) және ЖИ сұраныс болжамы ({2} күн)"],
    [/^Actual · (.+)$/, "Факт · {s1}", "Нақты · {s1}"],
    [/^Forecast · (.+)$/, "Прогноз · {s1}", "Болжам · {s1}"],
    [/^Predicted bouquet demand \((\d+) days\)$/, "Прогноз спроса на букеты ({1} дн.)", "Гүл шоқтарына сұраныс болжамы ({1} күн)"],
    [/^\+(\d+) live$/, "+{1} сейчас", "+{1} қазір"],
    [/^Next (\d+) days \((\w+)\): projected ([\d.]+) orders and (.+) KZT revenue(.*)\.$/, "Следующие {1} дн. ({c2}): прогноз {3} заказов и {4} ₸ выручки{s5}.", "Келесі {1} күн ({c2}): {3} тапсырыс және {4} ₸ түсім болжанады{s5}."],
    [/^Seasonality peak: (Mon|Tue|Wed|Thu|Fri|Sat|Sun) is the highest-demand weekday \(index ([\d.]+)x\) — schedule extra courier capacity\.$/, "Пик сезонности: {d1} — день с самым высоким спросом (индекс {2}x), добавьте курьеров.", "Маусымдық шың: {d1} — сұраныс ең жоғары күн (индекс {2}x), курьер қосыңыз."],
    [/^Top forecasted bouquet: (.+) \(~([\d.]+) units, (\d+) stems\)\. Total floral stems needed across catalog: (\d+)\.$/, "Главный букет по прогнозу: {1} (~{2} шт., {3} стеблей). Всего стеблей нужно: {4}.", "Болжам бойынша басты гүл шоғы: {1} (~{2} дана, {3} сабақ). Барлығы керек сабақ: {4}."],
    [/^Critical stockout risk \((\d+) items\): (.+) — reorder immediately considering supplier lead time\.$/, "Риск дефицита ({1} поз.): {s2} — срочно закажите с учётом срока поставки.", "Тапшылық қаупі ({1} тауар): {s2} — жеткізу мерзімін ескеріп, бірден тапсырыс беріңіз."],
    [/^Actual (\d+) orders vs Predicted ([\d.]+) orders · MAE =$/, "Факт {1} заказов, прогноз {2} заказов · MAE =", "Нақты {1} тапсырыс, болжам {2} тапсырыс · MAE ="],
    [/^([\d.]+) orders\/day$/, "{1} заказов/день", "{1} тапсырыс/күн"],
    [/^(\d+) before (.+) \+ (\d+) new$/, "{1} до {2} + {3} новых", "{2} дейін {1} + {3} жаңа"],
    [/^Negative \(first (\d+)\)$/, "Негатив (первые {1})", "Теріс (алғашқы {1})"],
    [/^(\d+) of (\d+)$/, "{1} из {2}", "{2}-дің {1}"],
    [/^(\d+) % negative$/, "{1} % негатива", "{1} % теріс"],
    [/^(\d+) of (\d+) reviews correct$/, "{1} из {2} отзывов верно", "{2} пікірдің {1} дұрыс"],
    [/^Topics found by the AI in the (\d+) negative reviews\. One review can have several topics\.$/, "Темы, которые ИИ нашёл в {1} негативных отзывах. У одного отзыва может быть несколько тем.", "ЖИ {1} теріс пікірден тапқан тақырыптар. Бір пікірде бірнеше тақырып болуы мүмкін."],
    [/^Only the (\d+) reviews that existed on (.+)$/, "Только {1} отзывов, которые были на {2}", "Тек {2} күні болған {1} пікір"],
    [/^(\d+) reviews on (.+), not verified$/, "{1} отзывов за {2}, не проверены", "{2} күні {1} пікір, тексерілмеген"],
    [/^text 100% the same as review (\d+)$/, "текст на 100% как у отзыва {1}", "мәтін {1}-пікірмен 100% бірдей"],
    [/^(\d+) orders in the demo data · ([\d.]+) % delivered on time · ([\d.]+) % come back$/, "{1} заказов в демо-данных · {2} % доставлено вовремя · {3} % возвращаются", "Демо деректерде {1} тапсырыс · {2} % уақытында жеткізілді · {3} % қайта келеді"],
    [/^(MON|TUE|WED|THU|FRI|SAT|SUN) (\d+) (JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/, "{D1} {2} {M3}", "{D1} {2} {M3}"],
    [/^(FL-\d+ · .+) · (New|Paid|Being made|Photo approved|Picked up|Delivered)$/, "{1} · {t2}", "{1} · {t2}"],
    [/^(\d+) stock item\(s\) at or below the minimum$/, "{1} поз. на минимуме или ниже", "{1} тауар минимумда немесе төмен"],
    [/^(\d+) chats$/, "{1} чата", "{1} чат"],
    [/^(.+) is now: (.+)$/, "{1} теперь: {t2}", "{1} енді: {t2}"],
    [/^Order (FL-\d+) created\. Price filled in from the catalog\.$/, "Заказ {1} создан. Цена взята из каталога.", "{1} тапсырысы жасалды. Баға каталогтан алынды."],
    [/^Photo attached to (FL-\d+)$/, "Фото прикреплено к {1}", "Фото {1} тапсырысына тіркелді"],
    [/^(.+): \+(\d+), now (.+) in stock$/, "{1}: +{2}, теперь на складе {3}", "{1}: +{2}, қоймада енді {3}"],
    [/^(.+): now (.+) in stock$/, "{1}: теперь на складе {2}", "{1}: қоймада енді {2}"],
    [/^Hello (.+)! Florette \(Turksib market\) would like to order: (.+)\. Please deliver in (\d+) day\(s\)\. Thank you!$/, "Здравствуйте, {1}! Florette (рынок Турксиб) хочет заказать: {s2}. Пожалуйста, доставьте за {3} дн. Спасибо!", "Сәлеметсіз бе, {1}! Florette (Түрксіб базары) тапсырыс бергісі келеді: {s2}. {3} күнде жеткізіп беріңізші. Рақмет!"],
    [/^Could not load this page: (.+)$/, "Не удалось открыть страницу: {t1}", "Бетті ашу мүмкін болмады: {t1}"],
    [/^Not enough stock for (.+)$/, "Не хватает на складе: {1}", "Қоймада жетпейді: {1}"],
    [/^(.+)\. Live KPIs from the shared SQLite database \(florette\.db\)\. Updates immediately when orders are placed or stock changes\.$/, "{t1}. Показатели в реальном времени из общей базы SQLite (florette.db). Обновляются сразу, когда появляется заказ или меняется склад.", "{t1}. Ортақ SQLite дерекқорынан (florette.db) нақты уақыттағы көрсеткіштер. Тапсырыс түскенде немесе қойма өзгергенде бірден жаңарады."],
    [/^(.+): ([\d.]+)\/([\d.]+) (pcs|stem|sprig) · (.+) \((\d+)d\)$/, "{1}: {2}/{3} {u4} · {5} ({6} дн.)", "{1}: {2}/{3} {u4} · {5} ({6} күн)"],
    [/^Normal weeks \(baseline seasonality \+ trend\)\. Calibrated live from SQLite order history(?: \+ (\d+) live orders)?\.$/, "Обычные недели (базовая сезонность + тренд). Модель настроена по истории заказов SQLite{p1}.", "Қалыпты апталар (негізгі маусымдылық + тренд). Модель SQLite тапсырыс тарихы бойынша бапталды{p1}."],
    [/^Holiday peak \(3-day floral rush at end of horizon\)\. Calibrated live from SQLite order history(?: \+ (\d+) live orders)?\.$/, "Праздничный пик (3 дня ажиотажа в конце периода). Модель настроена по истории заказов SQLite{p1}.", "Мереке шыңы (кезең соңында 3 күндік қарбаластық). Модель SQLite тапсырыс тарихы бойынша бапталды{p1}."],
    [/^CRM promo campaign \(\+20% demand uplift\)\. Calibrated live from SQLite order history(?: \+ (\d+) live orders)?\.$/, "Акция CRM (+20% к спросу). Модель настроена по истории заказов SQLite{p1}.", "CRM акциясы (сұраныс +20%). Модель SQLite тапсырыс тарихы бойынша бапталды{p1}."],
    [/^On the (\d+) Florette reviews the program is right in (\d+) cases \(([\d.]+) %\)\. This number is too good: we wrote the word lists after reading these same reviews\. The fair test is the other shop \(911 Flowers, (\d+) reviews the program had not seen\): ([\d.]+) % correct\.$/,
        "На {1} отзывах Florette программа права в {2} случаях ({3} %). Это слишком хорошо: списки слов мы писали, прочитав эти же отзывы. Честная проверка — другой магазин (911 Flowers, {4} отзыва, которых программа не видела): {5} % верно.",
        "Florette-тің {1} пікірінде бағдарлама {2} жағдайда дұрыс ({3} %). Бұл тым жақсы: сөз тізімдерін осы пікірлерді оқып жаздық. Әділ тексеру — басқа дүкен (911 Flowers, бағдарлама көрмеген {4} пікір): {5} % дұрыс."],
    [/^Test on 911 Flowers: it found (\d+) of (\d+) negative reviews\. Kazakh: (\d+) of (\d+) correct\. All (\d+) mistakes are reviews it could not classify:$/,
        "Проверка на 911 Flowers: найдено {1} из {2} негативных отзывов. Казахский: {3} из {4} верно. Все {5} ошибок — отзывы, которые программа не смогла определить:",
        "911 Flowers-те тексеру: {2} теріс пікірдің {1}-і табылды. Қазақша: {4}-тің {3}-і дұрыс. Барлық {5} қате — бағдарлама анықтай алмаған пікірлер:"],

    [/^Walk-in \((\d+)\)$/, "В магазине ({1})", "Дүкенде ({1})"],
    // dashboard decision line parts
    [/^reorder (\d+) low stock items? now \((.+)\)$/, "срочно заказать {1} поз. с минимумом ({2})", "минимумдағы {1} тауарға бірден тапсырыс беру ({2})"],
    [/^keep enough flowers for (.+), the best seller$/, "держать запас цветов для хита продаж «{1}»", "ең көп сатылатын «{1}» үшін гүл қорын ұстау"],
    [/^only ([\d.]+) % of deliveries are on time, add a courier on busy days$/, "вовремя только {1} % доставок, добавьте курьера в загруженные дни", "жеткізудің тек {1} % уақытында, қызу күндері курьер қосыңыз"],
];

const STAFF_SCEN = { normal: ["обычный", "қалыпты"], holiday: ["праздник", "мереке"], promo: ["акция", "акция"] };
const STAFF_UNITS = { pcs: ["шт.", "дана"], stem: ["шт.", "сабақ"], sprig: ["веток", "бұтақ"] };
const STAFF_HOLI = { holiday: ["праздник", "мереке"], normal: ["обычный", "қалыпты"] };
const STAFF_UPPER_DAYS = { MON: ["ПН", "ДС"], TUE: ["ВТ", "СС"], WED: ["СР", "СР"], THU: ["ЧТ", "БС"], FRI: ["ПТ", "ЖМ"], SAT: ["СБ", "СН"], SUN: ["ВС", "ЖС"] };
const STAFF_UPPER_MONTHS = { JAN: ["ЯНВ", "ҚАҢ"], FEB: ["ФЕВ", "АҚП"], MAR: ["МАР", "НАУ"], APR: ["АПР", "СӘУ"], MAY: ["МАЯ", "МАМ"], JUN: ["ИЮН", "МАУ"],
    JUL: ["ИЮЛ", "ШІЛ"], AUG: ["АВГ", "ТАМ"], SEP: ["СЕН", "ҚЫР"], OCT: ["ОКТ", "ҚАЗ"], NOV: ["НОЯ", "ҚАР"], DEC: ["ДЕК", "ЖЕЛ"] };

// small words inside longer texts
function staffSub(v, i) {
    const R = [
        [/~?([\d.]+) orders\b/g, ["$1 заказ.", "$1 тапсырыс"]],
        [/\b([\d.]+) (pcs|stem|sprig)( left)?\b/g, null],
        [/\(holiday\)/g, ["(праздник)", "(мереке)"]],
        [/\bRange:/g, ["Диапазон:", "Аралық:"]],
        [/\((Mon|Tue|Wed|Thu|Fri|Sat|Sun)\)/g, null],
        [/ ?\(boosted by (\d+) live orders\)/g, [" (с учётом {1} текущих заказов)", " ({1} ағымдағы тапсырысты қоса)"]],
    ];
    let out = v;
    R.forEach(([re, tr]) => {
        out = out.replace(re, (...m) => {
            if (re.source.includes("pcs")) return m[1] + " " + STAFF_UNITS[m[2]][i] + (m[3] ? (i === 0 ? " осталось" : " қалды") : "");
            if (re.source.includes("Mon|")) return "(" + STAFF_DAYS[m[1]][i] + ")";
            return tr[i].replace("$1", m[1]).replace("{1}", m[1]);
        });
    });
    return out;
}

let staffLang = localStorage.getItem("florette_lang") || "en";
if (!["en", "ru", "kk"].includes(staffLang)) staffLang = "en";

function staffTr(text) {
    if (staffLang === "en" || !text) return text;
    const i = staffLang === "ru" ? 0 : 1;
    const raw = text.trim();
    if (!raw || !/[A-Za-z]/.test(raw)) return text;
    const lead = text.slice(0, text.indexOf(raw)), tail = text.slice(text.indexOf(raw) + raw.length);
    const core = raw.replace(/[\s\u00a0]+/g, " ");
    if (STAFF_T[core]) return lead + STAFF_T[core][i] + tail;
    for (const [re, ru, kk] of STAFF_P) {
        const m = core.match(re);
        if (!m) continue;
        const tpl = i === 0 ? ru : kk;
        const out = tpl.replace(/\{([tdmuhlDMscp]?)(\d)\}/g, (_, kind, n) => {
            const v = m[Number(n)] || "";
            if (kind === "t") return STAFF_T[v] ? STAFF_T[v][i] : v;
            if (kind === "s") return staffSub(v, i);
            if (kind === "p") return v ? (i === 0 ? " + " + v + " текущих заказа" : " + " + v + " ағымдағы тапсырыс") : "";
            if (kind === "c") return STAFF_SCEN[v] ? STAFF_SCEN[v][i] : v;
            if (kind === "d") return STAFF_DAYS[v] ? STAFF_DAYS[v][i] : v;
            if (kind === "m") return STAFF_MONTHS[v] ? STAFF_MONTHS[v][i] : v;
            if (kind === "u") return STAFF_UNITS[v] ? STAFF_UNITS[v][i] : v;
            if (kind === "h") return STAFF_HOLI[v] ? STAFF_HOLI[v][i] : v;
            if (kind === "l") return v ? " · " + STAFF_T.low[i] : "";
            if (kind === "D") return STAFF_UPPER_DAYS[v] ? STAFF_UPPER_DAYS[v][i] : v;
            if (kind === "M") return STAFF_UPPER_MONTHS[v] ? STAFF_UPPER_MONTHS[v][i] : v;
            return v;
        });
        return lead + out + tail;
    }
    return text;
}

// ---- applying it to the page: every text the panel draws is translated as it appears
const staffOrig = new WeakMap();   // text node -> {orig: English, out: what we wrote}
const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/;
const ATTRS = ["placeholder", "title", "aria-label"];

function staffNode(n) {
    const p = n.parentElement;
    if (!p || SKIP.test(p.tagName) || p.closest("[data-no-tr]")) return;
    const cur = n.nodeValue;
    const rec = staffOrig.get(n);
    const orig = rec && cur === rec.out ? rec.orig : cur;
    const out = staffTr(orig);
    staffOrig.set(n, { orig, out });
    if (out !== cur) n.nodeValue = out;
}
function staffAttrs(el) {
    ATTRS.forEach(a => {
        if (!el.hasAttribute(a)) return;
        const key = "data-en-" + a, cur = el.getAttribute(a), last = el.getAttribute("data-tr-" + a);
        const orig = el.hasAttribute(key) && cur === last ? el.getAttribute(key) : cur;
        const out = staffTr(orig);
        el.setAttribute(key, orig); el.setAttribute("data-tr-" + a, out);
        if (out !== cur) el.setAttribute(a, out);
    });
}
function staffWalk(root) {
    if (root.nodeType === 3) return staffNode(root);
    if (root.nodeType !== 1 || SKIP.test(root.tagName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) staffNode(n);
    if (root.matches && root.matches("[placeholder],[title],[aria-label]")) staffAttrs(root);
    root.querySelectorAll && root.querySelectorAll("[placeholder],[title],[aria-label]").forEach(staffAttrs);
}

const staffObserver = new MutationObserver(list => {
    staffObserver.disconnect();
    list.forEach(m => {
        if (m.type === "characterData") staffNode(m.target);
        else if (m.type === "attributes") staffAttrs(m.target);
        else m.addedNodes.forEach(staffWalk);
    });
    staffWatch();
});
function staffWatch() {
    staffObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function setStaffLang(lang) {
    staffLang = lang;
    localStorage.setItem("florette_lang", lang);
    document.documentElement.lang = lang;
    staffObserver.disconnect();
    staffWalk(document.body);
    staffWatch();
    document.querySelectorAll("[data-slang]").forEach(b => b.classList.toggle("on", b.dataset.slang === lang));
}

// the KZ / RU / EN switch in the header
(function addSwitch() {
    const head = document.querySelector("header.top");
    if (!head) return;
    const box = document.createElement("div");
    box.className = "staff-lang";
    box.setAttribute("data-no-tr", "");
    box.innerHTML = [["kk", "KZ"], ["ru", "RU"], ["en", "EN"]].map(([l, t]) =>
        '<button type="button" data-slang="' + l + '" class="' + (l === staffLang ? "on" : "") + '">' + t + "</button>").join("");
    head.appendChild(box);
    box.addEventListener("click", e => { const b = e.target.closest("[data-slang]"); if (b) setStaffLang(b.dataset.slang); });
})();

document.documentElement.lang = staffLang;
staffWalk(document.body);
staffWatch();
window.staffTr = staffTr;
