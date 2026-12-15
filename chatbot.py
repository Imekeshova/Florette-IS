"""Florette chat assistant: rule-based bouquet finder (no external API).

Understands Russian, Kazakh and English keywords for budget, flower type,
colour, size, occasion. Returns short replies and matching catalog items.
"""
import re
import sqlite3
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(HERE, "florette.db")

# Keyword groups → filter tags
FLOWER_KEYS = {
    "tulip": ["tulip", "тюльпан", "тюльпаны", "түлпан"],
    "rose": ["rose", "roses", "роз", "роза", "розы", "раушан"],
    "peony": ["peony", "peonies", "пион", "пионы", "пиондар"],
    "hydrangea": ["hydrangea", "гортенз", "гортензия"],
    "eustoma": ["eustoma", "lisianthus", "эустом", "лизиантус"],
    "mixed": ["mixed", "микс", "сборн", "ассорти", "seasonal", "сезон"],
    "chrysanthemum": ["chrysanthemum", "хризантем"],
    "alstroemeria": ["alstroemeria", "альстромер"],
}

COLOR_KEYS = {
    "red": ["red", "красн", "қызыл", "алый"],
    "pink": ["pink", "розов", "қызғылт", "blush"],
    "pastel": ["pastel", "пастел", "нежн", "soft"],
    "white": ["white", "бел", "ақ"],
    "peach": ["peach", "персик", "оранж", "coral"],
}

OCCASION_KEYS = {
    "birthday": ["birthday", "день рождения", "др", "туған күн", "туған күні", "юбилей"],
    "march8": ["8 марта", "8 мар", "халықаралық әйелдер", "women", "марта", "мартов"],
    "valentine": ["valentine", "14 февраля", "валентин", "любов", "махаббат", "возлюб"],
    "mom": ["маме", "мама", "ана", "матери", "mother"],
    "wedding": ["wedding", "свадьб", "үйлену", "невест"],
    "gift": ["подарок", "gift", "сюрприз", "сыйлық"],
}

SIZE_KEYS = {
    "small": ["small", "маленьк", "мини", "компакт", "небольш", "кішкентай", "небольш"],
    "medium": ["medium", "средн", "средний", "среднее"],
    "large": ["large", "больш", "крупн", "много", "үлкен", "корзин", "box", "бокс", "hat box", "luxury"],
}

BUDGET_PATTERNS = [
    # до 20000 / до 20к / under 20000
    (r"(?:до|under|макс(?:имум)?|не\s*дороже|бюджет\s*до)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "max"),
    (r"(?:от|from|минимум|не\s*дешевле)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "min"),
    (r"(?:около|примерно|~|≈)\s*(\d[\d\s]*)\s*(?:к|тыс|000)?", "around"),
    (r"(\d[\d\s]*)\s*(?:к|тыс|000)?\s*(?:тенге|тг|₸|kzt)?", "around"),
]

CHEAP_WORDS = ["дешев", "недорог", "бюджетн", "эконом", "арзан", "cheap", "affordable"]
EXPENSIVE_WORDS = ["премиум", "люкс", "luxury", "premium", "қымбат", "шикар"]

GREETINGS = ["привет", "здравствуй", "салам", "сәлем", "hello", "hi", "hey", "добрый"]
HELP_WORDS = ["помог", "подскаж", "посовет", "что выбрать", "какой букет", "recommend", "advice", "кеңес"]
THANKS = ["спасибо", "рахмет", "thanks", "thank"]


def norm(text):
    t = (text or "").lower().replace("ё", "е")
    t = re.sub(r"\s+", " ", t).strip()
    return t


def parse_budget(text):
    """Return (min_price, max_price) or (None, None). Numbers like 20к → 20000."""
    t = norm(text)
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


def match_keys(text, groups):
    t = norm(text)
    found = []
    for tag, words in groups.items():
        if any(w in t for w in words):
            found.append(tag)
    return found


def load_products():
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    rows = [dict(r) for r in c.execute(
        "SELECT product_id, name, composition, stems, price, photo_link FROM products ORDER BY price"
    )]
    c.close()
    return rows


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

    score += max(0, 10 - abs(p["stems"] - 15) // 5)  # slight preference for common sizes
    return score, reasons


def format_product(p):
    return {
        "product_id": p["product_id"],
        "name": p["name"],
        "composition": p["composition"],
        "stems": p["stems"],
        "price": p["price"],
        "photo_link": p.get("photo_link"),
    }


def reply(message, history=None):
    """Main entry. history is optional list of {role, text}."""
    text = (message or "").strip()
    if not text:
        return {
            "reply": "Напишите, что ищете: например «розы до 20 000» или «букет маме на день рождения».",
            "products": [],
            "suggestions": ["Розы до 20 000 ₸", "Тюльпаны", "Недорогой букет", "Большой букет"],
        }

    t = norm(text)
    products = load_products()

    # Greetings / thanks / help without search
    if any(g in t for g in GREETINGS) and len(t.split()) <= 4:
        return {
            "reply": "Сәлем! Я помощник Florette. Подскажу букет по бюджету, цвету или поводу.\n"
                     "Например: «красные розы», «до 15 тысяч», «маме на день рождения».",
            "products": [],
            "suggestions": ["Красные розы", "До 15 000 ₸", "Пионы", "На 8 марта"],
        }
    if any(th in t for th in THANKS):
        return {
            "reply": "Пожалуйста! Если нужно — подберу ещё вариант или помогу оформить заказ в каталоге.",
            "products": [],
            "suggestions": ["Другой букет", "До 25 000 ₸", "Каталог"],
        }

    min_p, max_p = parse_budget(text)
    flowers = match_keys(text, FLOWER_KEYS)
    colors = match_keys(text, COLOR_KEYS)
    sizes = match_keys(text, SIZE_KEYS)
    occasions = match_keys(text, OCCASION_KEYS)

    scored = []
    for p in products:
        sc, reasons = score_product(p, flowers, colors, sizes, min_p, max_p, occasions)
        if sc >= 0:
            scored.append((sc, p, reasons))
    scored.sort(key=lambda x: (-x[0], x[1]["price"]))

    top = scored[:3]
    picks = [format_product(p) for _, p, _ in top]

    # Build natural reply
    parts = []
    if flowers or colors or sizes or min_p or max_p or occasions:
        bits = []
        if flowers:
            bits.append(", ".join(flowers))
        if colors:
            bits.append("цвет: " + ", ".join(colors))
        if sizes:
            bits.append("размер: " + ", ".join(sizes))
        if min_p and max_p:
            bits.append(f"бюджет {min_p:,}–{max_p:,} ₸".replace(",", " "))
        elif max_p:
            bits.append(f"до {max_p:,} ₸".replace(",", " "))
        elif min_p:
            bits.append(f"от {min_p:,} ₸".replace(",", " "))
        if occasions:
            bits.append("повод: " + ", ".join(occasions))
        parts.append("Ищу: " + "; ".join(bits) + ".")

    if not picks:
        parts.append("По такому запросу в каталоге ничего не нашлось. Попробуйте смягчить бюджет или указать другой цветок.")
        suggestions = ["До 30 000 ₸", "Розы", "Тюльпаны", "Микс"]
    else:
        if len(picks) == 1:
            p = picks[0]
            parts.append(f"Рекомендую **{p['name']}** — {p['composition']}, {p['stems']} стеблей, {p['price']:,} ₸.".replace(",", " "))
        else:
            parts.append(f"Нашла {len(picks)} варианта:")
            for p in picks:
                parts.append(f"• **{p['name']}** — {p['stems']} стеблей, {p['price']:,} ₸".replace(",", " "))
        parts.append("Можете добавить в корзину в каталоге или уточнить запрос.")
        suggestions = [p["name"] for p in picks[:2]] + ["Дешевле", "Дороже", "Другой цвет"]

    # Catalog overview request
    if any(w in t for w in ["каталог", "все букет", "что есть", "ассортимент", "catalog", "list"]):
        parts = ["В каталоге 12 букетов от 8 000 до 65 000 ₸. Вот несколько популярных:"]
        popular = sorted(products, key=lambda x: x["price"])[:4]
        picks = [format_product(p) for p in popular]
        for p in picks:
            parts.append(f"• **{p['name']}** — {p['price']:,} ₸".replace(",", " "))
        suggestions = ["Розы", "До 20 000 ₸", "Большой букет"]

    # How it works
    if any(w in t for w in ["как заказ", "доставк", "фото", "оплат", "как работает", "process"]):
        return {
            "reply": "Как устроен заказ в Florette:\n"
                     "1) Выбираете букет в каталоге или здесь в чате\n"
                     "2) Указываете адрес и время\n"
                     "3) Флорист делает букет и присылает фото — вы подтверждаете\n"
                     "4) Курьер забирает только после вашего «ок» и доставляет к слоту\n"
                     "Могу подобрать букет — напишите бюджет или цветок.",
            "products": [],
            "suggestions": ["Розы до 20 000", "Тюльпаны", "На день рождения"],
        }

    return {
        "reply": "\n".join(parts),
        "products": picks,
        "suggestions": suggestions,
    }
