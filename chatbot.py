"""Florette chat assistant: rule-based bouquet finder (no external API).

Understands Russian, Kazakh and English keywords for budget, flower type,
colour, size, occasion. Returns short replies and matching catalog items.
"""
import re
import sqlite3
import os

from product_i18n import i18n_for, localized

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("FLORETTE_DB") or os.path.join(HERE, "florette.db")

# Keyword groups → filter tags
FLOWER_KEYS = {
    "tulip": ["tulip", "тюльпан", "тюльпаны", "түлпан", "қызғалдақ"],
    "rose": ["rose", "roses", "роз", "роза", "розы", "раушан"],
    "peony": ["peony", "peonies", "пион", "пионы", "пиондар"],
    "hydrangea": ["hydrangea", "гортенз", "гортензия"],
    "eustoma": ["eustoma", "lisianthus", "эустом", "лизиантус"],
    "gypsophila": ["гипсофил", "gypsophila", "облак", "гипсофила"],
    "mixed": ["mixed", "mix", "микс", "сборн", "ассорти", "seasonal", "сезон"],
    "chrysanthemum": ["chrysanthemum", "хризантем"],
    "alstroemeria": ["alstroemeria", "альстромер"],
}

COLOR_KEYS = {
    "red": ["red", "красн", "қызыл", "алый"],
    "pink": ["pink", "розов", "қызғылт", "blush"],
    "pastel": ["pastel", "пастел", "нежн", "soft"],
    "white": ["white", "бел", "ақ"],
    "peach": ["peach", "персик", "оранж", "coral", "шабдалы"],
}

OCCASION_KEYS = {
    "birthday": ["birthday", "день рождения", "др", "туған күн", "туған күні", "юбилей"],
    "march8": ["8 марта", "8 мар", "халықаралық әйелдер", "women", "марта", "мартов", "march", "наурыз"],
    "valentine": ["valentine", "14 февраля", "ақпан", "валентин", "любов", "махаббат", "возлюб"],
    "mom": ["маме", "мама", "ана", "матери", "mother", "mom"],
    "wedding": ["wedding", "свадьб", "үйлену", "невест", "той"],
    "gift": ["подарок", "gift", "сюрприз", "сыйлық"],
}

SIZE_KEYS = {
    "small": ["small", "маленьк", "мини", "компакт", "небольш", "кішкентай", "небольш"],
    "medium": ["medium", "средн", "средний", "среднее"],
    "large": ["large", "big", "больш", "крупн", "много", "үлкен", "корзин", "box", "бокс", "hat box", "luxury"],
}

BUDGET_PATTERNS = [
    # до 20000 / до 20к / under 20000
    (r"(?:до|under|up\s*to|below|макс(?:имум)?|не\s*дороже|бюджет\s*до)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "max"),
    # Kazakh: 20 000 ₸ дейін / 20 000-ға дейін
    (r"(\d[\d\s]*)\s*(?:к|тыс|000)?\s*(?:тенге|тг|₸)?\s*(?:-?(?:ға|ге|қа|ке))?\s*(?:дейін|шейін)", "max"),
    (r"(?:от|from|минимум|не\s*дешевле)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "min"),
    (r"(?:около|примерно|~|≈)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "around"),
    (r"(\d[\d\s]*)\s*(?:к|тыс|000)?\s*(?:тенге|тг|₸|kzt)?", "around"),
]

CHEAP_WORDS = ["дешев", "недорог", "бюджетн", "эконом", "арзан", "cheap", "affordable"]
EXPENSIVE_WORDS = ["премиум", "люкс", "luxury", "premium", "қымбат", "шикар"]

GREETINGS = ["привет", "здравствуй", "салам", "сәлем", "hello", "hi", "hey", "добрый", "қайырлы"]
HELP_WORDS = ["помог", "подскаж", "посовет", "что выбрать", "какой букет", "recommend", "advice", "кеңес"]
THANKS = ["спасибо", "рахмет", "thanks", "thank", "көп рахмет"]


def norm(text):
    t = (text or "").lower().replace("ё", "е")
    t = re.sub(r"\s+", " ", t).strip()
    return t


def parse_budget(text):
    """Return (min_price, max_price) or (None, None). Numbers like 20к → 20000."""
    t = norm(text)
    # holiday dates are not prices: "8 марта", "March 8", "14 ақпан"
    t = re.sub(r"(?<!\d)(?:8|14)\s*(?:марта|мар|march|наурыз\w*|февраля|feb\w*|ақпан\w*)"
               r"|(?:march|feb\w*)\s*(?:8|14)(?!\d)", " ", t)
    min_p, max_p = None, None

    if any(w in t for w in CHEAP_WORDS):
        max_p = 20000
    if any(w in t for w in EXPENSIVE_WORDS):
        min_p = 30000

    for pat, kind in BUDGET_PATTERNS:
        m = re.search(pat, t)
        if not m:
            continue
        raw = re.sub(r"\s+", "", m.group(1))
        try:
            n = int(raw)
        except ValueError:
            continue
        # 20 or 20к → 20000 if small number with context
        if n < 500 and ("к" in m.group(0) or "тыс" in m.group(0) or "000" in m.group(0) or n <= 100):
            n = n * 1000
        if n < 1000:
            continue  # ignore stem counts mistaken as budget
        if kind == "max":
            max_p = n if max_p is None else min(max_p, n)
        elif kind == "min":
            min_p = n if min_p is None else max(min_p, n)
        else:  # around ±25%
            min_p = int(n * 0.7) if min_p is None else min_p
            max_p = int(n * 1.3) if max_p is None else max_p
        break
    return min_p, max_p


def has_word(t, w):
    """Keyword test. Two-letter words must be whole words, three-letter words must start a word,
    longer ones can be anywhere (so "роз" finds "розы", but "ақ" does not find "қызғалдақ")."""
    if len(w) <= 2:
        return re.search(r"(?<!\w)" + re.escape(w) + r"(?!\w)", t) is not None
    if len(w) == 3:
        return re.search(r"(?<!\w)" + re.escape(w), t) is not None
    return w in t


def match_keys(text, groups):
    t = norm(text)
    found = []
    for tag, words in groups.items():
        if any(has_word(t, w) for w in words):
            found.append(tag)
    return found


def _has_obj(con, name):
    return con.execute(
        "SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name = ?",
        (name,),
    ).fetchone() is not None


def load_products(db_path=None):
    c = sqlite3.connect(db_path or DB, timeout=10)
    c.row_factory = sqlite3.Row
    try:
        has_orders = _has_obj(c, "orders")
        if has_orders:
            rows = [dict(r) for r in c.execute(
                """SELECT p.product_id, p.name, p.composition, p.stems, p.price, p.photo_link,
                          COALESCE(s.sold_units, 0) AS sold_units
                   FROM products p
                   LEFT JOIN (SELECT product_id, SUM(quantity) AS sold_units FROM orders GROUP BY product_id) s
                     ON s.product_id = p.product_id
                   ORDER BY p.price"""
            )]
        else:
            rows = [dict(r, sold_units=0) for r in c.execute(
                "SELECT product_id, name, composition, stems, price, photo_link FROM products ORDER BY price"
            )]

        has_stock = _has_obj(c, "stock") and _has_obj(c, "product_components")
        out_of_stock_ids = set()
        if has_stock:
            bad = c.execute(
                """SELECT DISTINCT pc.product_id
                   FROM product_components pc
                   JOIN stock st ON st.stock_id = pc.stock_id
                   WHERE st.quantity < pc.quantity"""
            ).fetchall()
            out_of_stock_ids = {r["product_id"] for r in bad}

        for r in rows:
            r["sold_units"] = int(r.get("sold_units") or 0)
            r["in_stock"] = r["product_id"] not in out_of_stock_ids
        return rows
    finally:
        c.close()


def product_tags(p):
    name = norm(p["name"] + " " + p["composition"])
    tags = set()
    for tag, words in FLOWER_KEYS.items():
        if any(w in name for w in words):
            tags.add(tag)
    for tag, words in COLOR_KEYS.items():
        if any(w in name for w in words):
            tags.add(tag)
    if p["stems"] <= 9:
        tags.add("small")
    elif p["stems"] <= 20:
        tags.add("medium")
    else:
        tags.add("large")
    if p["price"] <= 16000:
        tags.add("budget")
    elif p["price"] >= 40000:
        tags.add("premium")
    return tags


def score_product(p, flowers, colors, sizes, min_p, max_p, occasions):
    tags = product_tags(p)
    score = 0
    reasons = []

    if min_p is not None and p["price"] < min_p:
        return -1, []
    if max_p is not None and p["price"] > max_p:
        return -1, []

    if flowers:
        hit = [f for f in flowers if f in tags]
        if hit:
            score += 30 * len(hit)
            reasons.append(", ".join(hit))
        else:
            score -= 15

    if colors:
        hit = [c for c in colors if c in tags]
        if hit:
            score += 20 * len(hit)
            reasons.append("цвет: " + ", ".join(hit))
        else:
            score -= 10

    if sizes:
        hit = [s for s in sizes if s in tags]
        if hit:
            score += 15
        else:
            score -= 8

    # Occasion heuristics
    if "valentine" in occasions or "march8" in occasions:
        if "rose" in tags or "red" in tags or "pink" in tags:
            score += 12
            reasons.append("к празднику")
    if "mom" in occasions or "birthday" in occasions:
        if "mixed" in tags or "pastel" in tags or "peony" in tags:
            score += 10
    if "wedding" in occasions:
        if "pastel" in tags or "white" in tags or "peony" in tags:
            score += 12

    # Prefer mid matches when no filters
    if not flowers and not colors and not sizes and min_p is None and max_p is None:
        score += 5

    # Popularity boost from real DB sales and strong preference for in-stock bouquets
    score += min(8, p.get("sold_units", 0) // 3)
    if not p.get("in_stock", True):
        score -= 40

    score += max(0, 10 - abs(p["stems"] - 15) // 5)  # slight preference for common sizes
    return score, reasons


def format_product(p):
    return {
        "product_id": p["product_id"],
        "name": p["name"],
        "composition": p["composition"],
        "i18n": i18n_for(p["name"]),
        "stems": p["stems"],
        "price": p["price"],
        "photo_link": p.get("photo_link"),
        "sold_units": int(p.get("sold_units") or 0),
        "in_stock": bool(p.get("in_stock", True)),
    }


def _apply_history_context(text, history, flowers, colors, sizes, occasions, min_p, max_p):
    """Carry forward flower/occasion preferences on follow-ups like 'Дешевле' or 'Дороже'."""
    t = norm(text)
    cheaper = any(w in t for w in ["дешев", "подешев", "cheaper", "арзанырақ"])
    pricier = any(w in t for w in ["дорож", "подорож", "больше", "lux", "премиум", "more expensive", "pricier",
                                   "қымбатырақ"])
    another = any(w in t for w in ["другой", "еще", "ещё", "other", "another", "басқа"])
    other_color = any(w in t for w in ["другой цвет", "other color", "another color", "басқа түс"])
    if not (cheaper or pricier or another) or not history:
        return flowers, colors, sizes, occasions, min_p, max_p

    user_msgs = [
        (m.get("text") or "") for m in history
        if isinstance(m, dict) and m.get("role") == "user" and norm(m.get("text")) != t
    ][-4:]

    prev_min, prev_max = None, None
    for prev in reversed(user_msgs):
        if not flowers:
            flowers = match_keys(prev, FLOWER_KEYS)
        if not occasions:
            occasions = match_keys(prev, OCCASION_KEYS)
        if not sizes and not pricier:
            sizes = match_keys(prev, SIZE_KEYS)
        if not colors and not other_color:
            colors = match_keys(prev, COLOR_KEYS)
        if prev_min is None and prev_max is None:
            p_min, p_max = parse_budget(prev)
            if p_min is not None or p_max is not None:
                prev_min, prev_max = p_min, p_max

    if cheaper:
        cap = max(8000, int(prev_max * 0.75)) if prev_max else 18000
        max_p = cap if max_p is None else min(max_p, cap)
    if pricier and min_p is None:
        min_p = max(25000, int((prev_min or prev_max or 20000) * 1.25))
    return flowers, colors, sizes, occasions, min_p, max_p


# Reply texts in the three shop languages
TEXT = {
    "ru": {
        "empty": "Напишите, что ищете: например «розы до 20 000» или «букет маме на день рождения».",
        "empty_s": ["Розы до 20 000 ₸", "Тюльпаны", "Недорогой букет", "Большой букет"],
        "greet": "Сәлем! Я помощник Florette. Подскажу букет по бюджету, цвету или поводу.\n"
                 "Например: «красные розы», «до 15 тысяч», «маме на день рождения».",
        "greet_s": ["Красные розы", "До 15 000 ₸", "Пионы", "На 8 марта"],
        "thanks": "Пожалуйста! Если нужно — подберу ещё вариант или помогу оформить заказ в каталоге.",
        "thanks_s": ["Другой букет", "До 25 000 ₸", "Каталог"],
        "looking": "Ищу: {bits}.", "color": "цвет: ", "size": "размер: ", "occasion": "повод: ",
        "range": "бюджет {a}–{b} ₸", "upto": "до {n} ₸", "from": "от {n} ₸",
        "none": "По такому запросу в каталоге ничего не нашлось. Попробуйте смягчить бюджет или указать другой цветок.",
        "none_s": ["До 30 000 ₸", "Розы", "Тюльпаны", "Микс"],
        "one": "Рекомендую **{name}** — {comp}, {stems} стеблей, {price} ₸.",
        "many": "Нашла {n} варианта:", "item": "• **{name}** — {stems} стеблей, {price} ₸",
        "add": "Можете добавить в корзину в каталоге или уточнить запрос.",
        "more_s": ["Дешевле", "Дороже", "Другой цвет"],
        "catalog": "В каталоге {n} букетов от {a} до {b} ₸. Вот популярные:", "cat_item": "• **{name}** — {price} ₸",
        "cat_s": ["Розы", "До 20 000 ₸", "Большой букет"],
        "process": "Как устроен заказ в Florette:\n"
                   "1) Выбираете букет в каталоге или здесь в чате\n"
                   "2) Указываете адрес и время\n"
                   "3) Флорист делает букет и присылает фото — вы подтверждаете\n"
                   "4) Курьер забирает только после вашего «ок» и доставляет к слоту\n"
                   "Могу подобрать букет — напишите бюджет или цветок.",
        "process_s": ["Розы до 20 000", "Тюльпаны", "На день рождения"],
    },
    "en": {
        "empty": "Tell me what you are looking for, for example \u201croses up to 20 000\u201d or \u201ca bouquet for mom's birthday\u201d.",
        "empty_s": ["Roses up to 20 000 ₸", "Tulips", "Cheap bouquet", "Big bouquet"],
        "greet": "Hi! I am the Florette assistant. I can pick a bouquet by budget, color or occasion.\n"
                 "For example: \u201cred roses\u201d, \u201cup to 15 000\u201d, \u201cfor mom's birthday\u201d.",
        "greet_s": ["Red roses", "Up to 15 000 ₸", "Peonies", "For March 8"],
        "thanks": "You are welcome! I can find another bouquet, or you can order this one in the catalog.",
        "thanks_s": ["Another bouquet", "Up to 25 000 ₸", "Catalog"],
        "looking": "Looking for: {bits}.", "color": "color: ", "size": "size: ", "occasion": "occasion: ",
        "range": "budget {a}–{b} ₸", "upto": "up to {n} ₸", "from": "from {n} ₸",
        "none": "Nothing in the catalog matches this. Try a bigger budget or another flower.",
        "none_s": ["Up to 30 000 ₸", "Roses", "Tulips", "Mix"],
        "one": "I recommend **{name}**: {comp}, {stems} stems, {price} ₸.",
        "many": "I found {n} options:", "item": "• **{name}**: {stems} stems, {price} ₸",
        "add": "You can add one to the cart right here or ask for something else.",
        "more_s": ["Cheaper", "More expensive", "Other color"],
        "catalog": "The catalog has {n} bouquets from {a} to {b} ₸. Popular ones:", "cat_item": "• **{name}**: {price} ₸",
        "cat_s": ["Roses", "Up to 20 000 ₸", "Big bouquet"],
        "process": "How ordering at Florette works:\n"
                   "1) Choose a bouquet in the catalog or here in the chat\n"
                   "2) Enter the address and time\n"
                   "3) The florist makes the bouquet and sends a photo, you approve it\n"
                   "4) The courier takes it only after your OK and delivers it on time\n"
                   "I can pick a bouquet for you: write a budget or a flower.",
        "process_s": ["Roses up to 20 000", "Tulips", "For a birthday"],
    },
    "kk": {
        "empty": "Не іздейтініңізді жазыңыз, мысалы «20 000-ға дейін раушан» немесе «анаға туған күнге гүл».",
        "empty_s": ["20 000 ₸ дейін раушан", "Қызғалдақ", "Арзан гүл шоғы", "Үлкен гүл шоғы"],
        "greet": "Сәлем! Мен Florette көмекшісімін. Бюджет, түс немесе мереке бойынша гүл шоғын таңдап берем.\n"
                 "Мысалы: «қызыл раушан», «15 000 ₸ дейін», «анаға туған күнге».",
        "greet_s": ["Қызыл раушан", "15 000 ₸ дейін", "Пион", "8 наурызға"],
        "thanks": "Оқасы жоқ! Басқа нұсқа таңдап берейін, немесе каталогтан тапсырыс беріңіз.",
        "thanks_s": ["Басқа гүл шоғы", "25 000 ₸ дейін", "Каталог"],
        "looking": "Іздеймін: {bits}.", "color": "түс: ", "size": "өлшем: ", "occasion": "мереке: ",
        "range": "бюджет {a}–{b} ₸", "upto": "{n} ₸ дейін", "from": "{n} ₸ бастап",
        "none": "Мұндай гүл шоғы каталогта табылмады. Бюджетті үлкейтіп немесе басқа гүл жазып көріңіз.",
        "none_s": ["30 000 ₸ дейін", "Раушан", "Қызғалдақ", "Микс"],
        "one": "Ұсынамын: **{name}**, {comp}, {stems} гүл, {price} ₸.",
        "many": "{n} нұсқа таптым:", "item": "• **{name}**: {stems} гүл, {price} ₸",
        "add": "Себетке осы жерден қосуға болады немесе сұранысты нақтылаңыз.",
        "more_s": ["Арзанырақ", "Қымбатырақ", "Басқа түс"],
        "catalog": "Каталогта {n} гүл шоғы бар, бағасы {a}–{b} ₸. Танымалдары:", "cat_item": "• **{name}**: {price} ₸",
        "cat_s": ["Раушан", "20 000 ₸ дейін", "Үлкен гүл шоғы"],
        "process": "Florette-те тапсырыс былай жасалады:\n"
                   "1) Каталогтан немесе осы чаттан гүл шоғын таңдайсыз\n"
                   "2) Мекенжай мен уақытты жазасыз\n"
                   "3) Флорист гүл шоғын жасап, фотосын жібереді, сіз мақұлдайсыз\n"
                   "4) Курьер сіз мақұлдағаннан кейін ғана алып, уақытында жеткізеді\n"
                   "Гүл шоғын таңдап берейін: бюджет немесе гүл атауын жазыңыз.",
        "process_s": ["20 000 ₸ дейін раушан", "Қызғалдақ", "Туған күнге"],
    },
}

# Names of the found filters, shown in "Looking for: ..."
TAG_LABEL = {
    "ru": {"tulip": "тюльпаны", "rose": "розы", "peony": "пионы", "hydrangea": "гортензия", "eustoma": "эустома",
           "gypsophila": "гипсофила", "mixed": "микс", "chrysanthemum": "хризантемы", "alstroemeria": "альстромерия",
           "red": "красный", "pink": "розовый", "pastel": "пастельный", "white": "белый", "peach": "персиковый",
           "small": "маленький", "medium": "средний", "large": "большой",
           "birthday": "день рождения", "march8": "8 марта", "valentine": "14 февраля", "mom": "для мамы",
           "wedding": "свадьба", "gift": "подарок"},
    "en": {"tulip": "tulips", "rose": "roses", "peony": "peonies", "hydrangea": "hydrangea", "eustoma": "eustoma",
           "gypsophila": "gypsophila", "mixed": "mix", "chrysanthemum": "chrysanthemums", "alstroemeria": "alstroemeria",
           "red": "red", "pink": "pink", "pastel": "pastel", "white": "white", "peach": "peach",
           "small": "small", "medium": "medium", "large": "large",
           "birthday": "birthday", "march8": "March 8", "valentine": "Valentine's Day", "mom": "for mom",
           "wedding": "wedding", "gift": "gift"},
    "kk": {"tulip": "қызғалдақ", "rose": "раушан", "peony": "пион", "hydrangea": "гортензия", "eustoma": "эустома",
           "gypsophila": "гипсофила", "mixed": "микс", "chrysanthemum": "хризантема", "alstroemeria": "альстромерия",
           "red": "қызыл", "pink": "қызғылт", "pastel": "пастель", "white": "ақ", "peach": "шабдалы",
           "small": "шағын", "medium": "орташа", "large": "үлкен",
           "birthday": "туған күн", "march8": "8 наурыз", "valentine": "14 ақпан", "mom": "анаға",
           "wedding": "той", "gift": "сыйлық"},
}

CATALOG_WORDS = ["каталог", "все букет", "что есть", "ассортимент", "catalog", "what do you have", "не бар"]
PROCESS_WORDS = ["как заказ", "доставк", "фото", "оплат", "как работает", "process", "how to order",
                 "how does", "delivery", "жеткізу", "тапсырыс беру", "қалай тапсырыс"]


def _money(n):
    return f"{n:,}".replace(",", " ")


def reply(message, history=None, db_path=None, lang="ru"):
    """Main entry. history is optional list of {role, text}. lang = ru / en / kk (the shop language)."""
    if lang not in TEXT:
        lang = "ru"
    T, L = TEXT[lang], TAG_LABEL[lang]
    text = (message or "").strip()
    if not text:
        return {"reply": T["empty"], "products": [], "suggestions": T["empty_s"]}

    t = norm(text)
    products = load_products(db_path=db_path)

    # Greetings / thanks / help without search
    if any(has_word(t, g) for g in GREETINGS) and len(t.split()) <= 4:
        return {"reply": T["greet"], "products": [], "suggestions": T["greet_s"]}
    if any(has_word(t, th) for th in THANKS):
        return {"reply": T["thanks"], "products": [], "suggestions": T["thanks_s"]}

    # How it works
    if any(w in t for w in PROCESS_WORDS):
        return {"reply": T["process"], "products": [], "suggestions": T["process_s"]}

    min_p, max_p = parse_budget(text)
    flowers = match_keys(text, FLOWER_KEYS)
    colors = match_keys(text, COLOR_KEYS)
    sizes = match_keys(text, SIZE_KEYS)
    occasions = match_keys(text, OCCASION_KEYS)

    flowers, colors, sizes, occasions, min_p, max_p = _apply_history_context(
        text, history, flowers, colors, sizes, occasions, min_p, max_p
    )

    scored = []
    for p in products:
        sc, reasons = score_product(p, flowers, colors, sizes, min_p, max_p, occasions)
        if sc >= 0:
            scored.append((sc, p, reasons))
    scored.sort(key=lambda x: (-x[0], x[1]["price"]))

    top = scored[:3]
    picks = [format_product(p) for _, p, _ in top]
    label = lambda tags: ", ".join(L.get(x, x) for x in tags)

    # Build natural reply
    parts = []
    if flowers or colors or sizes or min_p or max_p or occasions:
        bits = []
        if flowers:
            bits.append(label(flowers))
        if colors:
            bits.append(T["color"] + label(colors))
        if sizes:
            bits.append(T["size"] + label(sizes))
        if min_p and max_p:
            bits.append(T["range"].format(a=_money(min_p), b=_money(max_p)))
        elif max_p:
            bits.append(T["upto"].format(n=_money(max_p)))
        elif min_p:
            bits.append(T["from"].format(n=_money(min_p)))
        if occasions:
            bits.append(T["occasion"] + label(occasions))
        parts.append(T["looking"].format(bits="; ".join(bits)))

    if not picks:
        parts.append(T["none"])
        suggestions = T["none_s"]
    else:
        if len(picks) == 1:
            p = picks[0]
            name, comp = localized(p, lang)
            parts.append(T["one"].format(name=name, comp=comp, stems=p["stems"], price=_money(p["price"])))
        else:
            parts.append(T["many"].format(n=len(picks)))
            for p in picks:
                parts.append(T["item"].format(name=localized(p, lang)[0], stems=p["stems"], price=_money(p["price"])))
        parts.append(T["add"])
        suggestions = [localized(p, lang)[0] for p in picks[:2]] + T["more_s"]

    # Catalog overview request
    if any(w in t for w in CATALOG_WORDS):
        min_cat = min((p["price"] for p in products), default=0)
        max_cat = max((p["price"] for p in products), default=0)
        parts = [T["catalog"].format(n=len(products), a=_money(min_cat), b=_money(max_cat))]
        popular = sorted(products, key=lambda x: (-x.get("sold_units", 0), x["price"]))[:4]
        picks = [format_product(p) for p in popular]
        for p in picks:
            parts.append(T["cat_item"].format(name=localized(p, lang)[0], price=_money(p["price"])))
        suggestions = T["cat_s"]

    return {
        "reply": "\n".join(parts),
        "products": picks,
        "suggestions": suggestions,
    }
