"""Review analysis for Florette (the AI proof of concept in Part 4).

Method: a small rule-based NLP classifier (word lists for Russian, Kazakh and English).
 1. Sentiment: positive / negative, from the count of positive and negative word stems.
 2. Themes: which topics a review talks about (photo, freshness, delivery time, service, ...).
 3. Check: it compares the AI labels with our manual labels (reviews.json).
 4. Suspicious reviews: finds copied texts and bursts of reviews on one day.

No internet and no extra libraries are needed. Run it alone:  python3 sentiment.py
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))

NEG_PHRASES = ["не рекоменд", "не совет", "не соответств", "не как на фото", "не первой свежести", "кеңес бермеймін",
               "не отвеча", "не понравил", "ожидание и реальность", "ожидание & реальность"]
NEG_WORDS = ["ужас", "обман", "разочар", "огорчен", "плох", "нашар", "солып", "вял", "опозда", "не будет",
             "жаль", "жалко", "хуже", "некачествен", "не слушает", "обещали"]
POS_WORDS = ["красив", "свеж", "отлично", "отличн", "лучш", "рекомендую", "спасибо", "понравил", "довол", "уютн",
             "вежлив", "приветлив", "благодар", "достойно", "шикарн", "хорош", "рад", "приятн", "счастлив"]

THEMES = {
    "photo_mismatch": ["как на фото", "соответств", "фото и рекламе", "совсем другой", "оформление оказалось",
                       "меньше, чем", "үлгі", "ожидание"],
    "freshness": ["свеж", "завял", "подвял", "вял", "солып", "срезаны головки"],
    "delivery_timing": ["опозда", "курьер", "доставил", "во время", "вовремя", "выехал", "забрал заказ"],
    "service": ["обслуживан", "сервис", "продавц", "персонал", "отвеча", "сообщени", "вежлив", "приветлив", "сотрудник"],
    "order_content": ["штук", "записк", "записоч", "комбо", "ленту"],
    "price_payment": ["цен", "стоим", "тенге", "оплат", "забрали", "теңге", "бағасына", "доступн"],
    "atmosphere": ["уютн", "помещени", "атмосфер", "обстановк"],
}


def norm(text):
    return re.sub(r"\s+", " ", text.lower().replace("ё", "е"))


def classify(text):
    """Returns (sentiment, themes, score_details)."""
    t = norm(text)
    neg = 0
    for p in NEG_PHRASES:
        if p in t:
            neg += 2
            t = t.replace(p, " ")  # do not count the same words again (for example "не рекомендую")
    neg += sum(1 for w in NEG_WORDS if w in t)
    pos = sum(1 for w in POS_WORDS if w in t)
    sentiment = "negative" if neg > 0 and neg >= pos else ("positive" if pos > 0 else "unknown")
    t_all = norm(text)
    themes = sorted(k for k, words in THEMES.items() if any(w in t_all for w in words))
    return sentiment, themes, {"negative_hits": neg, "positive_hits": pos}


def words(text):
    return set(re.findall(r"[а-яa-zәғқңөұүһі]+", norm(text)))


def similarity(a, b):
    wa, wb = words(a), words(b)
    return len(wa & wb) / len(wa | wb) if wa and wb else 0.0


def analyse(reviews):
    """reviews: list of dicts from reviews.json or from the database."""
    out, tp = [], dict(tp=0, fp=0, fn=0)
    sent_ok = 0
    for r in reviews:
        s, th, why = classify(r["text"])
        manual_th = sorted(r["manual_themes"])
        tp["tp"] += len(set(th) & set(manual_th))
        tp["fp"] += len(set(th) - set(manual_th))
        tp["fn"] += len(set(manual_th) - set(th))
        ok = s == r["manual_sentiment"]
        sent_ok += ok
        out.append(dict(r, ai_sentiment=s, ai_themes=th, sentiment_match=ok, why=why))
    n = len(reviews)
    prec = tp["tp"] / (tp["tp"] + tp["fp"]) if tp["tp"] + tp["fp"] else 0
    rec = tp["tp"] / (tp["tp"] + tp["fn"]) if tp["tp"] + tp["fn"] else 0

    # the first 14 reviews existed when we chose the business (3 Dec 2026)
    old = [x for x in out if x["date"] < "2026-12-01"]
    old_ok = sum(x["sentiment_match"] for x in old)

    # suspicious reviews: copies and bursts
    flags = {}
    for i, a in enumerate(reviews):
        for b in reviews[i + 1:]:
            sim = similarity(a["text"], b["text"])
            if sim >= 0.6 and len(a["text"]) > 150:
                flags.setdefault(a["id"], []).append("text %d%% the same as review %d" % (round(sim * 100), b["id"]))
                flags.setdefault(b["id"], []).append("text %d%% the same as review %d" % (round(sim * 100), a["id"]))
    per_day = {}
    for r in reviews:
        per_day[r["date"]] = per_day.get(r["date"], 0) + 1
    for r in reviews:
        if per_day[r["date"]] >= 5 and not r["verified"]:
            flags.setdefault(r["id"], []).append("%d reviews on %s, not verified" % (per_day[r["date"]], r["date"]))
    for x in out:
        x["flags"] = flags.get(x["id"], [])

    theme_count = {}
    for x in out:
        if x["manual_sentiment"] == "negative":
            for th in x["ai_themes"]:
                theme_count[th] = theme_count.get(th, 0) + 1
    return {
        "reviews": out,
        "summary": {
            "total": n,
            "sentiment_correct": sent_ok,
            "sentiment_accuracy": round(100 * sent_ok / n, 1),
            "old_total": len(old),
            "old_correct": old_ok,
            "old_accuracy": round(100 * old_ok / len(old), 1),
            "theme_precision": round(100 * prec, 1),
            "theme_recall": round(100 * rec, 1),
            "manual_negative": sum(1 for r in reviews if r["manual_sentiment"] == "negative"),
            "manual_positive": sum(1 for r in reviews if r["manual_sentiment"] == "positive"),
            "old_negative": sum(1 for r in old if r["manual_sentiment"] == "negative"),
            "old_positive": sum(1 for r in old if r["manual_sentiment"] == "positive"),
            "flagged": sum(1 for x in out if x["flags"]),
            "negative_theme_count": dict(sorted(theme_count.items(), key=lambda kv: -kv[1])),
        },
    }


def load():
    with open(os.path.join(HERE, "data", "reviews.json"), encoding="utf-8") as fh:
        return json.load(fh)


def analyse_test():
    """Fair test: reviews of ANOTHER shop (911 Flowers) that we did not use when we wrote the word lists."""
    with open(os.path.join(HERE, "data", "test_reviews.json"), encoding="utf-8") as fh:
        data = json.load(fh)
    rows, ok = [], 0
    for r in data:
        s, _, _ = classify(r["text"])
        good = s == r["manual_sentiment"]
        ok += good
        rows.append(dict(r, ai_sentiment=s, sentiment_match=good))
    errors = [x for x in rows if not x["sentiment_match"]]
    return {
        "total": len(rows),
        "correct": ok,
        "accuracy": round(100 * ok / len(rows), 1),
        "manual_negative": sum(1 for r in rows if r["manual_sentiment"] == "negative"),
        "negative_found": sum(1 for r in rows if r["manual_sentiment"] == "negative" and r["ai_sentiment"] == "negative"),
        "kazakh_total": sum(1 for r in rows if r["lang"].startswith("KZ")),
        "kazakh_correct": sum(1 for r in rows if r["lang"].startswith("KZ") and r["sentiment_match"]),
        "errors": errors,
    }


if __name__ == "__main__":
    res = analyse(load())
    print(json.dumps(res["summary"], indent=1))
    t = analyse_test()
    print("TEST on other shop:", t["correct"], "/", t["total"], t["accuracy"], "% | Kazakh:", t["kazakh_correct"], "/", t["kazakh_total"])
    for x in res["reviews"]:
        mark = "ok " if x["sentiment_match"] else "ERR"
        print(mark, x["id"], x["manual_sentiment"], "->", x["ai_sentiment"], x["ai_themes"], "| manual:", x["manual_themes"], x["flags"])
