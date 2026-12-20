"""Generate a compact Turkish study readout, keeping assumptions and missingness visible."""

from .study import SIM


def num(value):
    return "—" if value is None else f"{value:.4f}".replace(".", ",")


def interval(bounds):
    return "—" if bounds is None else " – ".join(num(x) for x in bounds)


def markdown(report: dict) -> str:
    source = "SİMÜLASYON" if report["source"] == SIM else "SAHA GİRDİSİ"
    note = (
        "Bütün kararlar yapay olarak üretildi. Hiç kimse araştırmaya katılmadı. "
        "Bu prova, ECHO ürününün insanlar üzerindeki başarısına kanıt sağlamaz."
        if report["source"] == SIM
        else "Sonuçlar girilen dosyalara dayanır. Araç, kaynağı ve tahminlerin ne zaman "
        "mühürlendiğini bağımsız olarak doğrulayamaz."
    )
    names = {
        "core": "Altı ortak görev",
        "repeat": "Tekrar",
        "novel": "Yeni sahne",
        "external": "Oyun dışında",
    }
    labels = {"active": "Uyarlamalı", "balanced": "Dengeli rastgele"}
    lines = [
        f"# ECHO · Sıradaki karar · {source}",
        "",
        f"> **{note}**",
        "",
        "## Aynı sürede hangi sahneler daha çok şey öğretiyor?",
        "",
        "Planda her gruba altı kez 15 saniye ayrılır. Ertesi gün için yapılan tahminlerin "
        "Brier hatası önce her kayıt için ayrı hesaplandı. Düşük hata daha iyi.",
        "",
        "| Hedef | Eşleşen blok | Rastgele eksi uyarlamalı hata | %95 aralık |",
        "|---|---:|---:|---:|",
    ]
    for key, group in report["results"].items():
        delta = group["balanced_minus_active"]
        lines.append(
            f"| {names[key]} | {delta['units']} | {num(delta['estimate'])} | {interval(delta['interval95'])} |"
        )
    lines += [
        "",
        "İlk satır birincil karşılaştırmadır. Pozitif fark uyarlamalı grubu destekler. "
        "Her iki kolda da en az bir yanıtı olan bloklar sayılır. "
        "Sekizden az blokta aralık verilmez. Çizgi eksik bir ölçümü gösterir.",
        "",
        "Eksik kararlar için olası en düşük ve en yüksek fark "
        f"**{interval(report['missing_core_outcome_bounds'])}**. "
        "Bu sınırlar, örnekleme belirsizliğinden ayrı olarak hesaplandı.",
        "",
        "## Kişinin geçmişi ne kattı?",
        "",
        "| Grup | Yanıt veren / atanmış | Gözlenen / planlanan | Sabit tahmin | Son seçim | Basit model | Gözlemci |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    core = report["results"]["core"]
    for arm, label in labels.items():
        row = core[arm]
        scores = row["person_mean_brier"]
        lines.append(
            f"| {label} | {row['with_answers']} / {row['assigned']} | "
            f"{row['observed_items']} / {row['eligible_items']} | {num(scores['generic'])} | "
            f"{num(scores['recent'])} | {num(scores['simple'])} | {num(scores['observer'])} |"
        )
    lines += [
        "",
        "Aynı grupta ve aynı sayıda geçmiş yanıtı olan kayıtların geçmişleri ikişer ikişer "
        "değiştirildi. Pozitif fark doğru geçmiş kullanıldığında hatanın düştüğü anlamına gelir.",
        "",
        "| Grup | Eşleşen çift | Değiştirilmiş geçmiş eksi kendi geçmişi | %95 aralık |",
        "|---|---:|---:|---:|",
    ]
    for arm, label in labels.items():
        swap = core[arm]["identity"]["swapped_minus_own"]
        lines.append(
            f"| {label} | {swap['units']} | {num(swap['estimate'])} | {interval(swap['interval95'])} |"
        )
    lines += [
        "",
        "Yalnızca iki tarafın da yanıt verdiği çiftler karşılaştırıldı. "
        "Sabit tahmin ve gözlemci için kullanılan olasılıklar tasarım varsayımlarıdır. "
        "Yeni sahneler aynı davranış ailelerinden gelir. Dış görev ayrıca değerlendirilir.",
        "",
        f"Protokol `{report['revision']}`",
        "",
        f"Mühür `{report['commitment']}`",
        "",
    ]
    if "rehearsal" in report:
        run = report["rehearsal"]
        parts = [
            "python3 -m research.next_choice simulate --brief",
            f"--seed {run['seed']} --pairs {report['allocation']['positions'] // 2}",
            f"--missing {run['missing']} --draws {report['intervals']['draws']}",
        ]
        if run["independent"]:
            parts.append("--independent")
        if "external" in report["results"]:
            parts.append("--external")
        lines.extend(["Tekrarlamak için", "", "```sh", " ".join(parts), "```", ""])
    return "\n".join(lines)
