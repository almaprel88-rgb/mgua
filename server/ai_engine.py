"""Self-contained MGUA AI engine: photo OCR (Tesseract rus+eng), lecture formatter,
subject matcher, BM25/stemming RAG over user lectures + built-in corpus, test/quiz/math solver,
and optional external OpenAI-compatible Vision LLM upgrade if configured.
"""
from __future__ import annotations

import ast
import base64
from datetime import datetime, timezone
import io
import json
import logging
import math
import operator as op
import os
from pathlib import Path
import re
from typing import Any

import httpx

logger = logging.getLogger("mgua.ai")

AI_CONFIG_PATH = Path(os.environ.get("MGUA_DATA_DIR", "/var/lib/mgua")) / "ai_config.json"
MATERIALS_KB_PATH = Path(__file__).resolve().parent / "materials_kb.json"
_KB_CACHE: tuple[float, list[dict[str, Any]]] = (0.0, [])


def _load_materials_kb() -> list[dict[str, Any]]:
    """Load synced tickets & subject folders from materials_kb.json with mtime caching."""
    global _KB_CACHE
    if not MATERIALS_KB_PATH.is_file():
        return []
    try:
        mtime = MATERIALS_KB_PATH.stat().st_mtime
        if _KB_CACHE[0] == mtime and _KB_CACHE[1]:
            return _KB_CACHE[1]
        raw = json.loads(MATERIALS_KB_PATH.read_text(encoding="utf-8"))
        items = raw.get("items") if isinstance(raw, dict) else []
        if isinstance(items, list):
            _KB_CACHE = (mtime, items)
            return items
    except Exception as e:
        logger.warning("Failed to load materials_kb.json: %s", e)
    return []

STOPWORDS = {
    "и", "в", "во", "не", "что", "он", "на", "я", "с", "со", "как", "а", "то", "все", "она",
    "так", "его", "но", "да", "ты", "к", "у", "же", "вы", "за", "бы", "по", "только", "ее",
    "мне", "было", "вот", "от", "меня", "еще", "нет", "о", "из", "ему", "теперь", "когда",
    "даже", "ну", "вдруг", "ли", "если", "уже", "или", "ни", "быть", "был", "него", "до",
    "вас", "нибудь", "опять", "уж", "вам", "ведь", "там", "потом", "себя", "ничего", "ей",
    "может", "они", "тут", "где", "есть", "надо", "ней", "для", "мы", "тебя", "их", "чем",
    "была", "сам", "чтоб", "без", "будто", "чего", "раз", "тоже", "себе", "под", "будет",
    "ж", "тогда", "кто", "этот", "того", "потому", "этого", "какой", "совсем", "ним", "здесь",
    "этом", "один", "почти", "мой", "тем", "чтобы", "нее", "сейчас", "были", "куда", "зачем",
    "всех", "никогда", "можно", "при", "наконец", "два", "об", "другой", "хоть", "после",
    "над", "больше", "тот", "через", "эти", "нас", "про", "всего", "них", "какая", "много",
    "разве", "три", "эту", "моя", "впрочем", "хорошо", "свою", "этой", "перед", "иногда",
    "лучше", "чуть", "том", "нельзя", "такой", "им", "более", "всегда", "конечно", "всю",
    "между", "реши", "решить", "помоги", "помогите", "сделай", "сделать", "ответь", "ответить",
    "задание", "задачу", "задача", "тест", "вопрос", "вопросы", "контрольная", "контрольную",
    "дз", "домашка", "домашнее", "пожалуйста", "выбери", "выберите", "укажи", "укажите",
    "правильный", "верный", "вариант", "ответа", "ответ", "какие", "какое", "каких", "является",
}

SUBJECT_ALIASES: dict[str, list[str]] = {
    "Теория государства и права": ["тгп", "теория государства", "теории государства", "нормы права", "правоотношени", "источники права", "формы государства", "юридическая ответственность"],
    "История государства и права России": ["игпр", "история государства и права россии", "русская правда", "судебник", "соборное уложение", "петр i", "екатерина ii", "александр ii"],
    "История государства и права зарубежных стран": ["игпзс", "зарубежных стран", "хаммурапи", "законы xii таблиц", "салическая правда", "великая хартия", "кодекс наполеона", "ману"],
    "История России": ["история россии", "истории россии", "история", "рюрик", "крещение руси", "куликовск", "смутное время", "отечественная война", "реформы"],
    "Конституционное право": [
        "конституционное право", "конституционному праву", "конституц", "кп",
        "федеральное собрание", "государственная дума", "президент рф", "права и свободы человека",
        "конституционный строй", "гражданств", "уполномоченн", "омбудсмен", "референдум",
        "многопартийн", "политическ", "светск", "социальное государство", "федеративн",
        "предметы ведения", "субъект", "убежищ", "беженц", "переселенц", "соотечественник",
        "национально-культурн", "коренн", "малочисленн", "федеральные территории", "сириус", "поправк",
    ],
    "Основы российской государственности": ["орг", "основы российской государственности", "российской государственности", "цивилизацион", "пентабазис"],
    "Римское право": ["римское право", "римскому праву", "институции гая", "дигесты", "юстиниан", "манципация", "сервитут", "узуфрукт", "виндикац"],
    "Гражданское право": ["гражданское право", "гп", "гк рф", "сделка", "договор", "обязательство", "исковая давность", "право собственности"],
    "Уголовное право": ["уголовное право", "уп", "ук рф", "состав преступления", "вина", "умысел", "неосторожность", "необходимая оборона"],
    "Административное право": ["административное право", "коап", "административное правонарушение", "исполнительная власть"],
    "Латинский язык": ["латинский", "латынь", "латыни", "latin", "склонение", "спряжение"],
    "Иностранный язык": ["английский", "иностранный язык", "english", "present", "past simple", "grammar"],
    "Логика": ["логика", "логике", "силлогизм", "суждение", "умозаключение", "закон тождества", "понятие"],
    "Информационные технологии в юридической деятельности": ["информационные технологии", "ит в юр", "информатика", "эцп", "электронная подпись", "спс консультант"],
    "Введение в профессию и профессиональная этика": ["введение в профессию", "профессиональная этика", "этика юриста", "адвокатская этика", "судейская этика"],
    "Экономика": ["экономика", "экономике", "ввп", "инфляция", "спрос и предложение", "рынок", "издержки"],
    "Философия": ["философия", "философии", "онтология", "гносеология", "кант", "гегель", "аристотель", "платон"],
    "Безопасность жизнедеятельности": ["бжд", "безопасность жизнедеятельности", "чс", "гражданская оборона"],
}

# Built-in concise legal & academic knowledge snippets for MGUA core subjects (used when no user lectures match)
BUILTIN_KB: list[dict[str, str]] = [
    {
        "subject": "Теория государства и права",
        "title": "Признаки государства и формы государства",
        "body": (
            "Признаки государства: публичная власть, территориальная организация населения, суверенитет (внутренний и внешний), "
            "монополия на правотворчество и легальное принуждение, сбор налогов и сборов, наличие казны и символов.\n"
            "Форма государства включает 3 элемента: 1) форма правления (монархия — абсолютная, ограниченная/парламентская, дуалистическая; "
            "республика — президентская, парламентская, смешанная); 2) форма государственного устройства (унитарное государство, федерация, конфедерация); "
            "3) политический режим (демократический, авторитарный, тоталитарный)."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Норма права: структура и виды",
        "body": (
            "Норма права — общеобязательное, формально определённое правило поведения, установленное и охраняемое государством.\n"
            "Классическая трёхзвенная структура нормы права: гипотеза (условия действия нормы — «если»), "
            "диспозиция (само правило поведения, права и обязанности — «то»), санкция (меры государственного принуждения за нарушение — «иначе»).\n"
            "По характеру предписаний нормы делятся на управомочивающие, обязывающие и запрещающие; по степени определённости — императивные и диспозитивные."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Источники (формы) права и система права",
        "body": (
            "Основные источники (формы) права: нормативный правовой акт (НПА — Конституция, законы, подзаконные акты), "
            "правовой обычай, судебный прецедент, нормативный договор, правовая доктрина, религиозные тексты.\n"
            "В РФ основной источник права — нормативный правовой акт (романо-германская правовая семья).\n"
            "Элементы системы права: норма права → институт права → подотрасль права → отрасль права."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Правоотношение, юридические факты и правонарушение",
        "body": (
            "Структура правоотношения: субъекты (правоспособность, дееспособность, деликтоспособность), объект и содержание (субъективные права и юридические обязанности).\n"
            "Юридические факты делятся на события (не зависят от воли людей: абсолютные и относительные) и действия (правомерные — юридические акты и поступки; неправомерные — правонарушения).\n"
            "Состав правонарушения (4 элемента): объект, объективная сторона (деяние, последствия, причинная связь), субъект, субъективная сторона (вина: умысел — прямой и косвенный, или неосторожность — легкомыслие и небрежность; мотив, цель).\n"
            "Виды юридической ответственности: уголовная, административная, гражданско-правовая, дисциплинарная, материальная. Принципы: законность, справедливость, неотвратимость, индивидуализация, гуманизм, non bis in idem."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Теории происхождения государства и права",
        "body": (
            "Основные теории происхождения государства:\n"
            "- Теологическая (Фома Аквинский, Ж. Маритен) — божественная воля.\n"
            "- Патриархальная (Аристотель, Р. Фильмер, Н. Михайловский) — разрастание семьи, власть монарха подобна власти отца.\n"
            "- Договорная / естественно-правовая (Т. Гоббс, Дж. Локк, Ж.-Ж. Руссо, Г. Гроций) — общественный договор для защиты естественных прав и порядка.\n"
            "- Теория насилия (Л. Гумплович, Е. Дюринг, К. Каутский) — завоевание одних племён другими.\n"
            "- Классовая / марксистская (К. Маркс, Ф. Энгельс, В. И. Ленин) — разделение труда, частная собственность, раскол общества на антагонистические классы.\n"
            "- Ирригационная (К. Виттфогель) — необходимость совместных крупных ирригационных работ.\n"
            "- Психологическая (Л. Петражицкий, Г. Тард) — потребность людей подчиняться и властвовать.\n"
            "- Органическая (Г. Спенсер) — государство как живой организм."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Функции и механизм (аппарат) государства",
        "body": (
            "Функции государства — основные направления деятельности государства, выражающие его сущность и социальное назначение. "
            "Делятся на внутренние (экономическая, социальная, политическая, налоговая, экологическая, охрана правопорядка) и внешние (оборона, дипломатия, международное сотрудничество).\n"
            "Формы осуществления функций: правовые (правотворческая, правоисполнительная, правоохранительная) и организационные.\n"
            "Механизм государства — целостная система государственных органов, учреждений и предприятий, осуществляющих государственную власть и функции. "
            "Принципы организации: разделение властей, законность, гласность, демократизм, профессионализм, федерализм."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Правовое государство и гражданское общество",
        "body": (
            "Правовое государство — государство, вся деятельность которого подчинена праву и направлена на защиту прав и свобод человека.\n"
            "Признаки правового государства: верховенство права и закона, приоритет и гарантированность прав и свобод человека, разделение властей (законодательная, исполнительная, судебная) и система сдержек и противовесов, взаимная ответственность государства и личности, независимость суда.\n"
            "Гражданское общество — сфера самопроявления свободных граждан и добровольно сформировавшихся негосударственных объединений (семья, бизнес, НКО, профсоюзы, СМИ, партии), ограждённая от произвольного вмешательства государства."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Понятие, признаки, принципы и типы правопонимания",
        "body": (
            "Признаки права: нормативность, общеобязательность, формальная определённость (письменное закрепление), системность, обеспеченность государственным принуждением, волевой характер.\n"
            "Основные типы правопонимания: 1) естественно-правовой (юснатурализм — право вытекает из природы человека и разума, выше позитивного закона); "
            "2) нормативистский / позитивистский (право — система норм, исходящих от государства; Г. Кельзен); "
            "3) социологический (право — реальные правоотношения и судебная практика, «живое право»); "
            "4) историческая школа права (Ф. Савиньи, Г. Пухта — право как продукт народного духа); "
            "5) психологическая школа (Л. Петражицкий — императивно-атрибутивные эмоции); 6) интегративный подход.\n"
            "Функции права: регулятивная (статическая и динамическая) и охранительная."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Правотворчество, действие НПА и систематизация законодательства",
        "body": (
            "Стадии законодательного процесса в РФ: 1) законодательная инициатива (ст. 104 Конституции РФ); 2) обсуждение и принятие в Государственной Думе (в 3 чтениях); "
            "3) одобрение Советом Федерации (14 дней); 4) подписание и обнародование (промульгация) Президентом РФ (14 дней); 5) официальное опубликование и вступление в силу.\n"
            "Действие НПА: во времени (по общему правилу обратной силы не имеет, кроме смягчающих ответственность норм), в пространстве (территориальный и экстерриториальный принципы), по кругу лиц.\n"
            "Виды систематизации законодательства: 1) учёт; 2) инкорпорация (объединение актов без изменения содержания — официальная и неофициальная); "
            "3) консолидация (укрупнение нескольких актов в один новый без изменения сути); 4) кодификация (коренная переработка с созданием нового сводного акта — кодекса, основ, устава)."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Реализация права, применение права, толкование и пробелы в праве",
        "body": (
            "Формы реализации права: 1) соблюдение (пассивное воздержание от запрещённого); 2) исполнение (активное выполнение обязанностей); "
            "3) использование (осуществление субъективных прав по желанию); 4) применение права (особая властная деятельность компетентных органов по вынесению индивидуально-конкретного решения — правоприменительного акта).\n"
            "Стадии применения права: установление фактических обстоятельств дела → выбор и анализ нормы права (юридическая квалификация) → вынесение и доведение акта применения права.\n"
            "Толкование права — уяснение и разъяснение смысла правовых норм. Способы: грамматический (филологический), логический, систематический, историко-политический, телеологический (целевой). По объёму: буквальное, расширительное (распространительное), ограничительное. По субъектам: официальное (нормативное — аутентичное и легальное; казуальное) и неофициальное (доктринальное, профессиональное, обыденное).\n"
            "Пробел в праве — полное или частичное отсутствие правовой нормы для урегулирования конкретных отношений. Способы преодоления: аналогия закона (применение нормы, регулирующей сходные отношения) и аналогия права (решение исходя из общих начал и смысла законодательства). В уголовном и административном праве аналогия запрещена."
        ),
    },
    {
        "subject": "Теория государства и права",
        "title": "Законность, правопорядок, правосознание и правовые семьи мира",
        "body": (
            "Законность — строгое и неуклонное соблюдение и исполнение законов и подзаконных актов всеми субъектами права. Правопорядок — результат реализации законности, состояние упорядоченности общественных отношений.\n"
            "Правосознание — система взглядов, идей, чувств и оценок о праве (структура: правовая идеология и правовая психология; виды: обыденное, профессиональное, научное/доктринальное). Деформации правосознания: правовой нигилизм, правовой идеализм, инфантилизм, перерождение.\n"
            "Основные правовые семьи мира (классификация Р. Давида): 1) романо-германская / континентальная (главный источник — НПА, деление на публичное и частное право, кодификация — РФ, Германия, Франция); "
            "2) англосаксонская / общего права (главный источник — судебный прецедент, Великобритания, США); "
            "3) религиозная (мусульманское, индусское право — Коран, Сунна); 4) традиционная / обычного права (страны Африки, Дальнего Востока)."
        ),
    },
    {
        "subject": "Конституционное право",
        "title": "Основы конституционного строя и органы власти РФ",
        "body": (
            "Конституция РФ принята всенародным голосованием 12 декабря 1993 года (поправки 2020 года).\n"
            "Ст. 1 Конституции РФ: Российская Федерация — демократическое федеративное правовое государство с республиканской формой правления.\n"
            "Ст. 2: человек, его права и свободы являются высшей ценностью. Ст. 3: носителем суверенитета и единственным источником власти является многонациональный народ.\n"
            "Ст. 10: разделение властей на законодательную (Федеральное Собрание: Совет Федерации и Государственная Дума — 450 депутатов, избираются на 5 лет), "
            "исполнительную (Правительство РФ) и судебную (Конституционный Суд РФ, Верховный Суд РФ и др.). Президент РФ — глава государства, избирается на 6 лет."
        ),
    },
    {
        "subject": "История государства и права России",
        "title": "Ключевые памятники права России",
        "body": (
            "Русская Правда (XI–XII вв., Краткая, Пространная, Сокращённая редакции — Ярослав Мудрый, сыновья Ярослава, Владимир Мономах): вира за убийство, продажа, закуп, холоп, смерд.\n"
            "Псковская судная грамота (1397–1467 гг.): развитое гражданское право, договорные отношения, «извет», «позовница».\n"
            "Судебник 1497 г. (Иван III): единый свод, введение правила Юрьева дня (неделя до и неделя после 26 ноября), пожилое.\n"
            "Судебник 1550 г. (Иван IV): усиление центральной власти, ответственность судей за взяточничество.\n"
            "Соборное уложение 1649 г. (Алексей Михайлович): 25 глав, 967 статей, окончательное закрепощение крестьян (бессрочный сыск беглых), систематизация права.\n"
            "Артикул воинский 1715 г. (Пётр I), Табель о рангах 1722 г., Полное собрание законов и Свод законов Российской империи (М. М. Сперанский, 1830–1832 гг.), "
            "Судебная реформа 1864 г. (суд присяжных, адвокатура, независимость судей, мировой суд)."
        ),
    },
    {
        "subject": "История государства и права зарубежных стран",
        "title": "Памятники права Древнего мира и Средневековья",
        "body": (
            "Законы Хаммурапи (Вавилон, XVIII в. до н. э.): принцип талиона («око за око»), 3 категории населения (авилум, мушкенум, вардум).\n"
            "Законы Ману (Древняя Индия): 4 варны (брахманы, кшатрии, вайшьи, шудры).\n"
            "Законы XII таблиц (Древний Рим, 451–450 гг. до н. э.): цивильное право, манципация, легисакционный процесс.\n"
            "Салическая правда (Франки, начало VI в., Хлодвиг): вергельд (штраф за убийство), наследование аллода только по мужской линии (титул 59).\n"
            "Великая хартия вольностей (Англия, 1215 г., Иоанн Безземельный): ст. 39 — никто не может быть арестован иначе как по законному приговору равных и по закону страны.\n"
            "Каролина (Германия, 1532 г., Карл V): инквизиционный процесс, теория формальных доказательств.\n"
            "Кодекс Наполеона / Французский гражданский кодекс 1804 г.: институционная система (лица, имущества, способы приобретения собственности), равенство перед законом."
        ),
    },
    {
        "subject": "Римское право",
        "title": "Основные институты римского частного права",
        "body": (
            "Три статуса лица (caput): status libertatis (свобода), status civitatis (гражданство), status familiae (положение в семье); их утрата — capitis deminutio (maxima, media, minima).\n"
            "Вещи делятся на res mancipi (земля в Италии, рабы, рабочий скот, сельские сервитуты — отчуждались через манципацию или in iure cessio) и res nec mancipi (через traditio).\n"
            "Права на чужие вещи (iura in re aliena): сервитуты (предиальные и личные — узуфрукт, узус), эмфитевзис, суперфиций, залог (фидуция, пигнус, ипотека).\n"
            "Иски: вещные (виндикационный — rei vindicatio для возврата вещи невладеющему собственнику, негаторный — actio negatoria для устранения помех) и личные.\n"
            "Контракты (4 вида): вербальные (стипуляция), литтеральные, реальные (заём/mutuum, ссуда/commodatum, хранение/depositum, залог), консенсуальные (купля-продажа/emptio-venditio, наём/locatio-conductio, поручение/mandatum, товарищество/societas)."
        ),
    },
    {
        "subject": "Логика",
        "title": "Основные законы логики и суждения",
        "body": (
            "Четыре основных закона формальной логики: 1) закон тождества (A есть A); 2) закон непротиворечия (неверно, что A и не-A одновременно истинны); "
            "3) закон исключённого третьего (либо A, либо не-A — третьего не дано); 4) закон достаточного основания (всякая мысль должна быть обоснована).\n"
            "Логический квадрат категорических суждений: A (общеутвердительное — «Все S суть P»), E (общеотрицательное — «Ни один S не есть P»), "
            "I (частноутвердительное — «Некоторые S суть P»), O (частноотрицательное — «Некоторые S не суть P»). "
            "A–E — противоположность (контрарность), I–O — подпротивоположность (субконтрарность), A–O и E–I — противоречие (контрадикторность), A–I и E–O — подчинение."
        ),
    },
]


def _stem_ru(word: str) -> str:
    w = word.lower().replace("ё", "е")
    if len(w) <= 3:
        return w
    # Lightweight Russian suffix stripper for high-recall lexical matching
    for suf in (
        "иями", "ями", "ами", "ого", "его", "ому", "ему", "ими", "ыми", "ость", "ение", "ание",
        "иях", "ях", "ах", "ов", "ев", "ей", "ой", "ий", "ый", "ая", "яя", "ое", "ее",
        "ые", "ие", "ом", "ем", "им", "ым", "ую", "юю", "ам", "ям", "их", "ых", "ся", "сь",
        "ть", "ти", "ет", "ут", "ют", "ит", "ат", "ят", "ал", "ил", "ел", "а", "я", "о", "е", "и", "ы", "у", "ю", "ь",
    ):
        if len(w) > len(suf) + 2 and w.endswith(suf):
            return w[:-len(suf)]
    return w


def _tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-zA-Zа-яА-ЯёЁ0-9]{2,}", text.lower().replace("ё", "е"))
    return [_stem_ru(w) for w in words if w not in STOPWORDS]


def _clean_text(text: str) -> str:
    s = str(text or "").replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def ocr_image_data_url(data_url: str) -> str:
    """Decode base64 image data URL, preprocess for readability, and run Tesseract rus+eng OCR."""
    try:
        from PIL import Image, ImageEnhance, ImageOps
        import pytesseract
    except ImportError:
        return ""

    raw = data_url
    if "," in raw and raw.startswith("data:"):
        raw = raw.split(",", 1)[1]
    try:
        img_bytes = base64.b64decode(raw)
        img = Image.open(io.BytesIO(img_bytes))
    except Exception as e:
        logger.warning("Failed to decode image: %s", e)
        return ""

    # Resize small images up for better OCR accuracy, cap huge images to protect 1GB VPS RAM
    img = ImageOps.exif_transpose(img)
    w, h = img.size
    max_side = max(w, h)
    if max_side < 900 and max_side > 0:
        scale = min(2.2, 1200 / max_side)
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
    elif max_side > 2200:
        scale = 2200 / max_side
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)

    gray = ImageOps.grayscale(img)
    gray = ImageOps.autocontrast(gray, cutoff=1)
    gray = ImageEnhance.Sharpness(gray).enhance(1.6)

    # Check if image is dark-mode screenshot (mean luminance < 110) -> invert for Tesseract!
    try:
        small = gray.resize((64, 64))
        pixels = list(small.getdata())
        if sum(pixels) / len(pixels) < 115:
            gray = ImageOps.invert(gray)
    except Exception:
        pass

    try:
        text = pytesseract.image_to_string(gray, lang="rus+eng", config="--oem 3 --psm 6")
        return _clean_text(text)
    except Exception as e:
        logger.warning("Tesseract OCR failed: %s", e)
        return ""


def detect_subject(text: str, user_subjects: list[str], explicit_subject: str = "") -> str:
    """Match text against the student's actual MSAL subjects and known aliases."""
    clean_subjects = [s.strip() for s in user_subjects if s and s.strip()]
    if explicit_subject and explicit_subject.strip() and explicit_subject.strip() != "auto":
        return explicit_subject.strip()

    low = text.lower().replace("ё", "е")
    # 1. Explicit phrase like "лекция по <предмету>" or "предмет: <...>"
    m = re.search(r"(?:лекци[яию]|конспект|дз|тест|контрольн\w*)\s+по\s+([^\n.,:;!?]{3,65})", low)
    hint = m.group(1).strip() if m else ""
    m2 = re.search(r"(?:предмет|дисциплина)\s*[:—-]\s*([^\n.,;!?]{3,70})", low)
    if m2:
        hint = m2.group(1).strip()

    def score_name(candidate: str, probe: str) -> float:
        c_low = candidate.lower().replace("ё", "е")
        if c_low in probe:
            return 10.0 + len(c_low) * 0.05
        c_toks = set(_tokenize(c_low))
        p_toks = set(_tokenize(probe))
        if not c_toks:
            return 0.0
        overlap = len(c_toks & p_toks)
        return overlap / len(c_toks) * 6.0 if overlap else 0.0

    best_subj = ""
    best_score = 0.0

    # Check user's actual MSAL subjects first (highest priority)
    for subj in clean_subjects:
        sc = score_name(subj, hint or low)
        if hint:
            sc += score_name(subj, low) * 0.35
        # Boost via aliases if canonical subject matches alias table
        for canon, kws in SUBJECT_ALIASES.items():
            if canon.lower() in subj.lower() or subj.lower() in canon.lower():
                for kw in kws:
                    if kw in (hint or low):
                        sc += 3.5
                    elif kw in low:
                        sc += 1.5
        if sc > best_score:
            best_score = sc
            best_subj = subj

    if best_score >= 2.2 and best_subj:
        return best_subj

    # Fallback to canonical alias dictionary
    for canon, kws in SUBJECT_ALIASES.items():
        sc = score_name(canon, hint or low)
        for kw in kws:
            if kw in (hint or low):
                sc += 3.5
            elif kw in low:
                sc += 1.4
        if sc > best_score:
            best_score = sc
            best_subj = canon

    if best_score >= 2.2 and best_subj:
        return best_subj

    if hint and len(hint) >= 3:
        return hint[0].upper() + hint[1:]
    return clean_subjects[0] if clean_subjects else "Общие лекции"


def format_lecture_markdown(raw_text: str, subject: str) -> tuple[str, str, str]:
    """Turn messy pasted or OCR'd lecture notes into clean structured Markdown.
    Returns (title, formatted_md, short_summary).
    """
    text = _clean_text(raw_text)
    # Strip leading command wrapper like "Запиши лекцию по ТГП:"
    text = re.sub(
        r"^(?:пожалуйста[,\s]+)?(?:сохрани|запиши|оформи|добавь|опубликуй)\s+(?:эту\s+)?(?:лекци[юя]|конспект)(?:\s+по\s+[^\n:]{2,60})?[\s:.-]*",
        "",
        text,
        flags=re.I,
    ).strip()

    lines = [ln.strip() for ln in text.split("\n")]
    # Merge broken OCR lines inside paragraphs while preserving headings, bullets, and numbered lines
    merged: list[str] = []
    for ln in lines:
        if not ln:
            if merged and merged[-1] != "":
                merged.append("")
            continue
        is_struct = bool(re.match(r"^(?:#+|[-•*▪▫]|(?:\d+|[IVX]+)[.)]|Тема\b|Лекция\b|§|\d+\.\d+|[А-ЯA-ZЁ][^—–:\n]{2,48}\s*(?:—|–)\s+)", ln, re.I))
        prev_is_title = len(merged) == 1 and len(merged[0]) <= 70
        if merged and merged[-1] != "" and not is_struct and not prev_is_title and not re.search(r"[.!?:;)]$", merged[-1]) and len(merged[-1]) < 110:
            merged[-1] = merged[-1] + " " + ln
        else:
            merged.append(ln)

    non_empty = [ln for ln in merged if ln]
    if not non_empty:
        return (f"Лекция · {subject}", text, "")

    # Extract title
    first = non_empty[0].lstrip("#•-* ").strip()
    if len(first) <= 120 and not re.match(r"^\d+[.)]\s", first):
        title = re.sub(r"^(?:тема|лекция(?:\s*№?\s*\d+)?)\s*[:.—-]?\s*", "", first, flags=re.I).strip() or first
        body_lines = merged[merged.index(non_empty[0]) + 1:]
    else:
        # Derive title from first sentence
        sent = re.split(r"[.!?\n]", first)[0].strip()
        title = (sent[:85] + "…") if len(sent) > 88 else sent
        body_lines = merged

    title = title[0].upper() + title[1:] if title else f"Лекция по предмету {subject}"

    out: list[str] = []
    definitions: list[str] = []
    key_points: list[str] = []

    for ln in body_lines:
        if not ln:
            if out and out[-1] != "":
                out.append("")
            continue
        # Detect headings (e.g. "1. Понятие...", "Вопрос 2...", ALL CAPS short line)
        if re.match(r"^(?:##?\s+|(?:вопрос|раздел|часть|пункт)\s+\d+|\d+\.\s+[А-ЯA-Z][^.;]{4,80}$)", ln, re.I) and len(ln) <= 95:
            clean_h = re.sub(r"^#+\s*", "", ln).strip()
            out.append(f"\n## {clean_h}")
            key_points.append(clean_h)
            continue
        # Bullet normalization
        if re.match(r"^[-•*▪▫—]\s+", ln):
            item = re.sub(r"^[-•*▪▫—]\s+", "", ln).strip()
            # Bold term before dash ("Термин — описание")
            item = re.sub(r"^([А-ЯA-ZЁ][^—–:\-]{2,48}?)\s*(?:—|–|-|:)\s+", r"**\1** — ", item)
            out.append(f"- {item}")
            continue
        # Definition line ("Термин — это ...")
        m_def = re.match(r"^([А-ЯA-ZЁ][^—–:\n]{2,52}?)\s*(?:—|–|-)\s*(?:это\s+)?(.{12,})$", ln)
        if m_def:
            term = m_def.group(1).strip()
            desc = m_def.group(2).strip()
            out.append(f"- **{term}** — {desc}")
            if len(definitions) < 5:
                definitions.append(f"**{term}** — {desc[:120]}")
            continue
        # Highlight dates and legal articles inline
        styled = re.sub(r"\b(ст\.\s*\d+(?:\.\d+)?(?:\s*(?:ч\.\s*\d+|п\.\s*\d+|ГК|УК|ТК|КоАП|Конституции)\s*РФ?)?)", r"**\1**", ln)
        out.append(styled)

    body_md = "\n".join(out).strip()
    if not body_md:
        body_md = text

    summary_lines: list[str] = []
    if key_points:
        summary_lines.append("**Основные разделы:** " + " · ".join(key_points[:5]))
    if definitions:
        summary_lines.append("**Ключевые термины:** " + "; ".join(definitions[:3]))
    summary = "\n".join(summary_lines) if summary_lines else (body_md[:180].replace("\n", " ") + ("…" if len(body_md) > 180 else ""))

    now_label = datetime.now(timezone.utc).strftime("%d.%m.%Y")
    formatted = f"# {title}\n\n> **Предмет:** {subject} · **Дата:** {now_label}\n\n"
    if summary_lines:
        formatted += "### Главное в лекции\n" + "\n".join(f"- {s}" for s in summary_lines) + "\n\n---\n\n"
    formatted += body_md
    return title[:120], formatted, summary[:300]


def _safe_math_eval(expr: str) -> str | None:
    """Safely evaluate basic arithmetic / algebra expressions without eval()."""
    cleaned = expr.strip().replace(",", ".").replace("×", "*").replace("÷", "/").replace("−", "-").replace("^", "**")
    if not re.fullmatch(r"[\d\s+\-*/().%]+", cleaned) or not re.search(r"\d", cleaned):
        return None
    if not re.search(r"[+\-*/%]", cleaned):
        return None
    ops = {
        ast.Add: op.add, ast.Sub: op.sub, ast.Mult: op.mul,
        ast.Div: op.truediv, ast.Pow: op.pow, ast.Mod: op.mod,
        ast.USub: op.neg, ast.UAdd: op.pos,
    }
    def _eval(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in ops:
            if isinstance(node.op, ast.Pow):
                right = _eval(node.right)
                if abs(right) > 100:
                    raise ValueError("exponent too large")
                return ops[type(node.op)](_eval(node.left), right)
            return ops[type(node.op)](_eval(node.left), _eval(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in ops:
            return ops[type(node.op)](_eval(node.operand))
        raise ValueError("unsupported")
    try:
        tree = ast.parse(cleaned, mode="eval")
        res = _eval(tree.body)
        if isinstance(res, float) and res.is_integer():
            return str(int(res))
        return f"{res:.6f}".rstrip("0").rstrip(".") if isinstance(res, float) else str(res)
    except Exception:
        return None


def _split_chunks(doc_text: str) -> list[str]:
    parts = [p.strip() for p in re.split(r"\n{2,}|(?=\n## )", doc_text) if len(p.strip()) >= 20]
    return parts or ([doc_text.strip()] if doc_text.strip() else [])


LEGAL_SYNONYM_GROUPS: list[tuple[str, ...]] = [
    ("норм", "правил", "предписан"),
    ("гипотез", "услов"),
    ("диспозиц", "поведен", "правомоч"),
    ("санкц", "наказан", "принужден", "ответствен"),
    ("источник", "форм", "нпа", "закон"),
    ("правонарушен", "деликт", "преступлен", "проступ"),
    ("вин", "умысел", "неосторожн"),
    ("правоспособн", "дееспособн", "правосубъектн", "деликтоспособн"),
    ("толкован", "интерпретац", "разъяснен"),
    ("пробел", "аналог", "коллиз"),
    ("систематизац", "кодификац", "инкорпорац", "консолидац"),
    ("правотворчеств", "законотворчеств", "законодательн"),
    ("монарх", "республик", "правлен"),
    ("федерац", "унитарн", "конфедерац", "устройств"),
    ("демократ", "авторитарн", "тоталитарн", "режим"),
    ("суверенитет", "независим", "верховенств"),
    ("законност", "правопоряд"),
    ("правосознан", "культур", "нигилизм"),
    ("гражданств", "натурализац", "филиац", "оптац", "апатрид"),
    ("референдум", "плебисцит", "народовласт", "голосован"),
    ("парт", "многопартийн", "плюрализм", "объединен"),
    ("омбудсмен", "уполномочен", "гарант"),
    ("беженц", "переселенц", "убежищ", "соотечественник", "иностран"),
    ("поправк", "пересмотр", "конституционн"),
    ("светск", "религиозн", "совест", "вероисповедан"),
    ("веден", "полномоч", "компетенц", "разграничен"),
    ("субъект", "республик", "округ", "территор", "сириус"),
]

_SYN_MAP: dict[str, set[str]] = {}
for _grp in LEGAL_SYNONYM_GROUPS:
    _s = set(_grp)
    for _tok in _grp:
        _SYN_MAP.setdefault(_tok, set()).update(_s)


def _expand_query_tokens(toks: set[str]) -> set[str]:
    expanded = set(toks)
    for t in toks:
        for key, syns in _SYN_MAP.items():
            if t.startswith(key) or key.startswith(t):
                expanded.update(syns)
    return expanded


def _rank_passages(query: str, docs: list[dict[str, Any]], subject_hint: str = "") -> list[dict[str, Any]]:
    q_toks = _tokenize(query)
    if not q_toks:
        return []
    q_set = set(q_toks)
    q_expanded = _expand_query_tokens(q_set)
    q_nums = set(re.findall(r"\b\d{3,4}\b", query))
    q_arts = set(re.findall(r"ст\.?\s*\d+", query.lower()))

    scored: list[dict[str, Any]] = []
    for doc in docs:
        subj_boost = 1.38 if (subject_hint and doc.get("subject", "").lower() == subject_hint.lower()) else 1.0
        src = doc.get("source", "kb")
        source_boost = 1.45 if src == "lecture" else (1.28 if src == "ticket" else 1.0)
        title_text = doc.get("title", "") + " " + " ".join(doc.get("key_terms") or [])
        title_toks = set(_tokenize(title_text))
        for chunk in _split_chunks(doc.get("text", "")):
            c_toks = _tokenize(chunk + " " + title_text)
            if not c_toks:
                continue
            c_set = set(c_toks)
            exact_overlap = q_set & c_set
            syn_overlap = (q_expanded & c_set) - exact_overlap
            if not exact_overlap and not syn_overlap:
                continue
            tf = sum(c_toks.count(t) for t in exact_overlap) + 0.5 * sum(c_toks.count(t) for t in syn_overlap)
            cov = (len(exact_overlap) + 0.55 * len(syn_overlap)) / max(1, len(q_set))
            title_cov = len(q_set & title_toks) / max(1, len(q_set))
            prec = len(exact_overlap) / max(1, min(len(c_set), 40))
            score = (cov * 4.5 + title_cov * 2.8 + prec * 1.8 + math.log1p(tf) * 0.8) * subj_boost * source_boost
            if q_nums and (q_nums & set(re.findall(r"\b\d{3,4}\b", chunk))):
                score += 2.5
            if q_arts and (q_arts & set(re.findall(r"ст\.?\s*\d+", chunk.lower()))):
                score += 3.0
            scored.append({
                "score": score,
                "overlap": len(exact_overlap) + len(syn_overlap),
                "coverage": cov,
                "chunk": chunk,
                "title": doc.get("title", ""),
                "subject": doc.get("subject", ""),
                "source": src,
                "lecture_id": doc.get("lecture_id"),
                "folder": doc.get("folder", ""),
                "ticket_id": doc.get("ticket_id"),
            })
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored


def _parse_quiz_questions(text: str) -> list[dict[str, Any]]:
    """Detect numbered multiple-choice questions (e.g. '1. ... а) ... б) ... в) ...')."""
    # Split by numbered question starts if multiple questions exist
    blocks = re.split(r"(?=(?:^|\n)\s*(?:Вопрос\s*)?\d{1,2}[.)]\s+)", text.strip(), flags=re.I)
    questions: list[dict[str, Any]] = []
    opt_rx = re.compile(r"(?:^|\n|\s)([А-ГA-Dа-гa-d1-4])[.)]\s+([^\n]+?)(?=(?:\s+[А-ГA-Dа-гa-d1-4][.)]\s|\n|$))")

    for blk in blocks:
        blk = blk.strip()
        if len(blk) < 12:
            continue
        lines = blk.split("\n")
        options: list[tuple[str, str]] = []
        q_lines: list[str] = []
        for ln in lines:
            m = re.match(r"^\s*([А-ЯA-Zа-яa-z])[.)]\s+(.+)$", ln.strip())
            if m and len(m.group(1)) == 1 and m.group(1).lower() in "абвгдеabcd":
                options.append((m.group(1).upper(), m.group(2).strip()))
            else:
                if not options:
                    q_lines.append(ln.strip())
                else:
                    options[-1] = (options[-1][0], options[-1][1] + " " + ln.strip())
        if len(options) < 2:
            # Try inline options on one line ("а) ... б) ... в) ...")
            found = list(opt_rx.finditer(blk))
            if len(found) >= 2 and all(m.group(1).lower() in "абвгдеabcd" for m in found):
                q_part = blk[:found[0].start()].strip()
                options = [(m.group(1).upper(), m.group(2).strip()) for m in found]
                q_lines = [q_part]
        if len(options) >= 2 and " ".join(q_lines).strip():
            questions.append({"question": " ".join(q_lines).strip(), "options": options})
    return questions


def _load_llm_config() -> dict[str, str] | None:
    key = os.environ.get("MGUA_AI_API_KEY", "").strip()
    url = os.environ.get("MGUA_AI_API_URL", "").strip()
    model = os.environ.get("MGUA_AI_MODEL", "").strip()
    if not key and AI_CONFIG_PATH.exists():
        try:
            cfg = json.loads(AI_CONFIG_PATH.read_text(encoding="utf-8"))
            key = str(cfg.get("api_key") or "").strip()
            url = str(cfg.get("api_url") or url).strip()
            model = str(cfg.get("model") or model).strip()
        except Exception:
            pass
    if not key:
        return None
    return {
        "api_key": key,
        "api_url": url or "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "model": model or "gemini-2.5-flash",
    }


async def _call_external_llm(
    cfg: dict[str, str],
    system_prompt: str,
    user_text: str,
    images: list[str],
    history: list[dict[str, str]],
) -> str | None:
    content: list[dict[str, Any]] = [{"type": "text", "text": user_text}]
    for img in images[:4]:
        if img.startswith("data:image/"):
            content.append({"type": "image_url", "image_url": {"url": img}})
    messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for h in history[-6:]:
        role = h.get("role")
        if role in ("user", "assistant") and h.get("content"):
            messages.append({"role": role, "content": str(h["content"])[:2500]})
    messages.append({"role": "user", "content": content})

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            r = await client.post(
                cfg["api_url"],
                headers={"Authorization": f"Bearer {cfg['api_key']}", "Content-Type": "application/json"},
                json={"model": cfg["model"], "messages": messages, "temperature": 0.25, "max_tokens": 2500},
            )
            if r.status_code == 200:
                data = r.json()
                return data["choices"][0]["message"]["content"]
            logger.warning("External LLM HTTP %s: %s", r.status_code, r.text[:250])
    except Exception as e:
        logger.warning("External LLM call failed: %s", e)
    return None


async def solve_or_process(
    message: str,
    mode: str,
    subject: str,
    images: list[str],
    history: list[dict[str, str]],
    lectures: list[dict[str, Any]],
    user_subjects: list[str],
) -> dict[str, Any]:
    """Main AI entrypoint: OCR photos, optionally format/publish lecture, or solve HW/test/question."""
    ocr_parts: list[str] = []
    for idx, img in enumerate(images[:4]):
        extracted = ocr_image_data_url(img)
        if extracted:
            ocr_parts.append(extracted)

    ocr_text = "\n\n".join(ocr_parts).strip()
    combined = "\n\n".join(p for p in [message.strip(), ocr_text] if p).strip()

    if not combined and not images:
        return {"ok": True, "reply": "Напиши вопрос, вставь задание/тест или прикрепи фото.", "ocrText": "", "action": "chat"}

    # Detect intent automatically if mode == 'auto'
    intent = mode
    low_msg = message.lower()
    if intent == "auto":
        if re.search(r"(?:^|\s)(?:запиши|сохрани|оформи|добавь|опубликуй)\s+(?:эту\s+)?(?:лекци[юя]|конспект)", low_msg) or (
            len(combined) > 380 and re.search(r"^(?:лекция|тема\s*№?\s*\d|конспект)", combined.strip(), re.I)
        ):
            intent = "lecture"
        elif images or re.search(r"(?:реши|помоги с|контрольн|тест|задач[ауи]|дз|домашн|вариант|казус)", low_msg) or _parse_quiz_questions(combined):
            intent = "solve"
        else:
            intent = "chat"

    detected_subject = detect_subject(combined, user_subjects, explicit_subject=subject)

    # Check if optional external LLM is configured
    llm_cfg = _load_llm_config()

    # 1. LECTURE MODE — Format cleanly and return payload for server to publish into SQLite
    if intent == "lecture":
        if not combined:
            return {
                "ok": True,
                "action": "chat",
                "ocrText": ocr_text,
                "reply": "Не удалось распознать текст лекции на фото. Попробуй сделать более чёткий снимок при хорошем освещении или вставь текст лекции.",
            }
        title, formatted_md, summary = format_lecture_markdown(combined, detected_subject)
        if llm_cfg:
            sys_p = (
                "Ты помощник студента МГЮА. Красиво отформатируй присланную лекцию на русском языке в структурированный Markdown: "
                "заголовок `# Тема`, блок `### Главное в лекции` (3–5 тезисов), разделы `##`, списки, выдели **жирным** термины, даты и статьи законов. "
                "Не выдумывай факты, которых нет в лекции."
            )
            llm_out = await _call_external_llm(llm_cfg, sys_p, f"Предмет: {detected_subject}\n\nМатериал лекции:\n{combined}", images, [])
            if llm_out:
                formatted_md = llm_out.strip()
                first_h = re.search(r"^#\s+(.+)$", formatted_md, re.M)
                if first_h:
                    title = first_h.group(1).strip()[:120]
        return {
            "ok": True,
            "action": "publish_lecture",
            "ocrText": ocr_text,
            "lecture": {
                "subject": detected_subject,
                "title": title,
                "content_md": formatted_md,
                "summary": summary,
            },
            "reply": (
                f"### Лекция оформлена и опубликована\n"
                f"**Предмет:** {detected_subject}\n"
                f"**Тема:** {title}\n\n"
                f"Конспект сохранён в разделе **«Материалы» → {detected_subject}** и теперь автоматически используется при решении твоих ДЗ и тестов.\n\n---\n\n"
                f"{formatted_md}"
            ),
        }

    # 2. SOLVE / CHAT MODE — Build searchable corpus (user's lectures + synced tickets/folders + built-in MGUA KB)
    docs: list[dict[str, Any]] = []
    for lec in lectures:
        docs.append({
            "source": "lecture",
            "lecture_id": lec["id"],
            "subject": lec["subject"],
            "title": lec["title"],
            "text": lec["content_md"],
        })
    kb_materials = _load_materials_kb()
    for item in kb_materials:
        docs.append({
            "source": "ticket",
            "subject": item.get("subject", ""),
            "folder": item.get("folder", ""),
            "folder_id": item.get("folder_id", ""),
            "ticket_id": item.get("ticket_id"),
            "title": item.get("title", ""),
            "key_terms": item.get("key_terms") or [],
            "text": item.get("body", ""),
        })
    for item in BUILTIN_KB:
        docs.append({
            "source": "kb",
            "subject": item["subject"],
            "title": item["title"],
            "text": item["body"],
        })

    # Direct ticket lookup if user explicitly asks for a ticket number (e.g. "билет 43" or "билет 5 по тгп")
    m_ticket = re.search(r"(?:билет|вопрос)\s*№?\s*(\d{1,3})\b", combined.lower())
    if m_ticket and not images and not _parse_quiz_questions(combined):
        t_num = int(m_ticket.group(1))
        low_c = combined.lower()
        matches = [x for x in kb_materials if x.get("kind") == "ticket" and x.get("ticket_id") == t_num]
        if len(matches) > 1:
            narrowed = [
                x for x in matches
                if (detected_subject and x.get("subject", "").lower() == detected_subject.lower())
                or ("личн" in low_c and x.get("folder_id") == "tgp_teacher")
                or ("тгп" in low_c and "теория государства" in x.get("subject", "").lower())
                or ((re.search(r"(?:^|\s)кп(?:\s|$)", low_c) or "конституц" in low_c) and "конституционное" in x.get("subject", "").lower())
                or ("истор" in low_c and x.get("subject", "") == "История России")
            ]
            if narrowed:
                matches = narrowed
        if matches and len(combined) < 120:
            hit = matches[0]
            return {
                "ok": True,
                "action": "solve",
                "subject": hit.get("subject") or detected_subject,
                "ocrText": ocr_text,
                "usedLectures": [],
                "reply": (
                    f"### {hit.get('subject')} · {hit.get('folder')} · Билет № {t_num}\n\n"
                    f"**{hit.get('question', '')}**\n\n"
                    f"{hit.get('body', '')}"
                ),
            }

    # If external Vision LLM is configured, use it with top lecture passages as RAG context!
    if llm_cfg:
        top = _rank_passages(combined, docs, subject_hint=detected_subject)[:5]
        lec_ctx = "\n\n".join(
            f"[{'Лекция пользователя' if x['source']=='lecture' else 'Справочник'}: {x['subject']} — {x['title']}]\n{x['chunk']}"
            for x in top
        )
        sys_p = (
            "Ты умный учебный ИИ-помощник студента МГЮА. Решаешь домашние задания, тесты, контрольные работы, юридические казусы и задачи (в том числе по фото). "
            "Отвечай красиво на русском в Markdown: структурированно, по шагам, с чётким итоговым ответом. "
            "Если ниже приведены релевантные лекции пользователя — опирайся на них в первую очередь и явно указывай источник (название лекции). "
            "Если лекций по теме нет — решай самостоятельно максимально точно и понятно."
        )
        prompt = f"Предмет: {detected_subject}\n\n"
        if lec_ctx:
            prompt += f"=== МАТЕРИАЛЫ ИЗ ЛЕКЦИЙ ===\n{lec_ctx}\n\n"
        prompt += f"=== ЗАДАНИЕ ПОЛЬЗОВАТЕЛЯ ===\n{combined or 'Реши задание на прикреплённом фото.'}"
        llm_out = await _call_external_llm(llm_cfg, sys_p, prompt, images, history)
        if llm_out:
            used_lectures = list({x["title"] for x in top if x["source"] == "lecture"})
            return {
                "ok": True,
                "action": "solve",
                "subject": detected_subject,
                "ocrText": ocr_text,
                "usedLectures": used_lectures,
                "reply": llm_out.strip(),
            }

    # Self-contained built-in solver (works 100% offline/on-VPS without any external API key)
    if not combined:
        return {
            "ok": True,
            "action": "solve",
            "ocrText": "",
            "reply": (
                "Фото получено, но текст на нём не распознался автоматически (возможно, мелкий шрифт, блики или неразборчивый почерк).\n\n"
                "**Совет:** сфотографируй текст крупнее и ровнее при хорошем свете либо скопируй условие текстом."
            ),
        }

    # 2a. Check pure math / arithmetic expressions inside the task
    math_answers: list[str] = []
    for ln in combined.split("\n"):
        cand = re.sub(r"^(?:\d+[.)]\s*|[а-яa-z][.)]\s*|реши\w*\s*:?\s*)", "", ln.strip(), flags=re.I)
        cand = cand.rstrip("=?. ")
        val = _safe_math_eval(cand)
        if val is not None:
            math_answers.append(f"- `{cand}` = **{val}**")
    if math_answers and len(math_answers) >= max(1, len([l for l in combined.split("\n") if l.strip()]) // 2):
        return {
            "ok": True,
            "action": "solve",
            "subject": detected_subject,
            "ocrText": ocr_text,
            "usedLectures": [],
            "reply": "### Решение вычислений\n" + "\n".join(math_answers),
        }

    # 2b. Multiple-choice test / control work solver (scores each option against user lectures + KB)
    quiz = _parse_quiz_questions(combined)
    if quiz:
        lines_out = [f"### Разбор теста ({detected_subject})\n"]
        used_lectures_set: set[str] = set()
        for idx, q in enumerate(quiz, 1):
            q_text = re.sub(r"^(?:Вопрос\s*)?\d{1,2}[.)]\s*", "", q["question"], flags=re.I).strip()
            opt_scores: list[tuple[float, str, str, dict[str, Any] | None]] = []
            for letter, opt_txt in q["options"]:
                hits = _rank_passages(q_text + " " + opt_txt, docs, subject_hint=detected_subject)
                top_hit = hits[0] if hits else None
                sc = top_hit["score"] if top_hit else 0.0
                # Extra boost if exact option words appear inside top passage
                if top_hit:
                    opt_toks = set(_tokenize(opt_txt))
                    chunk_toks = set(_tokenize(top_hit["chunk"]))
                    if opt_toks:
                        sc += (len(opt_toks & chunk_toks) / len(opt_toks)) * 4.0
                opt_scores.append((sc, letter, opt_txt, top_hit))
            opt_scores.sort(key=lambda x: x[0], reverse=True)
            best_sc, best_letter, best_opt, best_hit = opt_scores[0]
            lines_out.append(f"**{idx}. {q_text}**")
            if best_hit and best_sc >= 2.2:
                src_tag = f"из лекции «{best_hit['title']}»" if best_hit["source"] == "lecture" else f"по базе «{best_hit['title']}»"
                if best_hit["source"] == "lecture":
                    used_lectures_set.add(best_hit["title"])
                snippet = best_hit["chunk"].replace("\n", " ")[:240]
                lines_out.append(f"- **Вероятный ответ:** **{best_letter}) {best_opt}**")
                lines_out.append(f"- **Обоснование ({src_tag}):** {snippet}…\n")
            else:
                lines_out.append(f"- Точного совпадения в сохранённых лекциях и базе по этому вопросу пока нет. Пришли лекцию по теме **«{detected_subject}»** — я запомню её и сразу решу точно.\n")
        return {
            "ok": True,
            "action": "solve",
            "subject": detected_subject,
            "ocrText": ocr_text,
            "usedLectures": sorted(used_lectures_set),
            "reply": "\n".join(lines_out).strip(),
        }

    # 2c. Open-ended homework / question solver using Lectures RAG + Built-in KB
    hits = _rank_passages(combined, docs, subject_hint=detected_subject)
    strong = [h for h in hits if h["score"] >= 1.8][:3]
    if strong:
        if strong[0].get("subject") and (not subject or subject == "auto") and detected_subject in ("", "Общие лекции"):
            detected_subject = strong[0]["subject"]
        used_lectures = sorted({h["title"] for h in strong if h["source"] == "lecture"})
        used_tickets = any(h["source"] == "ticket" for h in strong)
        parts_out = [f"### Решение / разбор · {detected_subject}\n"]
        if used_lectures:
            parts_out.append("> **Источник:** твои лекции — " + ", ".join(f"«{t}»" for t in used_lectures) + "\n")
        elif used_tickets:
            parts_out.append("> **Источник:** база билетов и учебных материалов МГЮА\n")
        else:
            parts_out.append("> **Источник:** встроенная учебная база МГЮА (добавь лекции по этому предмету, чтобы ИИ решал строго по твоему преподавателю)\n")
        for i, h in enumerate(strong, 1):
            label = f"Лекция «{h['title']}»" if h["source"] == "lecture" else h["title"]
            parts_out.append(f"**{i}. {label}**\n{h['chunk']}\n")
        if math_answers:
            parts_out.append("**Вычисления:**\n" + "\n".join(math_answers))
        return {
            "ok": True,
            "action": "solve",
            "subject": detected_subject,
            "ocrText": ocr_text,
            "usedLectures": used_lectures,
            "reply": "\n".join(parts_out).strip(),
        }

    # Nothing matched yet — helpful guidance + show OCR preview if photo was sent
    hint_msg = (
        f"### По предмету «{detected_subject}» пока мало материала\n"
        f"Я просканировал запрос{', включая текст с фото' if ocr_text else ''}, но в сохранённых лекциях и встроенной базе пока нет точного материала по этой теме.\n\n"
        f"**Как быстро научить меня этой теме:**\n"
        f"1. Переключи режим вверху чата на **«Добавить лекцию»** и пришли фото конспекта или текст лекции.\n"
        f"2. Я красиво оформлю лекцию, опубликую её в **«Материалы → {detected_subject}»** и сразу смогу решать ДЗ, тесты и контрольные по ней."
    )
    return {
        "ok": True,
        "action": "solve",
        "subject": detected_subject,
        "ocrText": ocr_text,
        "usedLectures": [],
        "reply": hint_msg,
    }
