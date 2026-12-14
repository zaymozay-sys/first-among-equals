# Интеллект монстров

Проверка 14 400 боёв с крысой, волком, троллем, драконом и десятым скорпионом первого уровня. Четыре народа, по 30 боёв на вариант. Независимые контрольные сценарии, включая повторное моделирование каждого вида как ещё не побеждённого. Рост здоровья сохранён. В реальной игре повтор уже пройденного противника не получает прибавки. Выбран предел 10. Для выбора хода прибавляется целая часть числа уникальных побед на этом уровне, умноженного на 10/88. Итог не выше 100.

Команда node tests/hunt-intelligence.cjs ../full запускает модель без вещей. Параметр --kit даёт собранный комплект без закалки. Ниже результаты обеих серий в указанном порядке. Значение cap задаёт предел прибавки, n — число уже пройденных видов, wins — победы героя из 600.

Проверки Chromium пройдены для прогресса и элитных боёв на уровнях 50 и 100. Дополнительно node tests/hunt-consumables-113.cjs проверяет 9600 комбинаций линий и сроков действия в модуле правил.
    {"n":22,"level":4,"cap":0,"wins":99,"actions":8.54,"byMob":{"rat":55,"wolf":37,"troll":7,"dragon":0,"scorp10":0}}
    {"n":22,"level":4,"cap":10,"wins":86,"actions":8.35,"byMob":{"rat":50,"wolf":29,"troll":7,"dragon":0,"scorp10":0}}
    {"n":22,"level":4,"cap":20,"wins":81,"actions":8.16,"byMob":{"rat":35,"wolf":39,"troll":7,"dragon":0,"scorp10":0}}
    {"n":22,"level":4,"cap":30,"wins":69,"actions":7.88,"byMob":{"rat":30,"wolf":33,"troll":6,"dragon":0,"scorp10":0}}
    {"n":44,"level":5,"cap":0,"wins":95,"actions":8.78,"byMob":{"rat":43,"wolf":44,"troll":8,"dragon":0,"scorp10":0}}
    {"n":44,"level":5,"cap":10,"wins":72,"actions":8.52,"byMob":{"rat":38,"wolf":26,"troll":8,"dragon":0,"scorp10":0}}
    {"n":44,"level":5,"cap":20,"wins":65,"actions":7.75,"byMob":{"rat":31,"wolf":25,"troll":9,"dragon":0,"scorp10":0}}
    {"n":44,"level":5,"cap":30,"wins":49,"actions":7.33,"byMob":{"rat":25,"wolf":18,"troll":6,"dragon":0,"scorp10":0}}
    {"n":88,"level":7,"cap":0,"wins":109,"actions":9.44,"byMob":{"rat":58,"wolf":36,"troll":15,"dragon":0,"scorp10":0}}
    {"n":88,"level":7,"cap":10,"wins":53,"actions":8.04,"byMob":{"rat":31,"wolf":19,"troll":3,"dragon":0,"scorp10":0}}
    {"n":88,"level":7,"cap":20,"wins":25,"actions":6.66,"byMob":{"rat":13,"wolf":8,"troll":4,"dragon":0,"scorp10":0}}
    {"n":88,"level":7,"cap":30,"wins":22,"actions":5.58,"byMob":{"rat":15,"wolf":6,"troll":1,"dragon":0,"scorp10":0}}

    {"n":22,"level":4,"cap":0,"wins":365,"actions":9.82,"byMob":{"rat":117,"wolf":111,"troll":94,"dragon":23,"scorp10":20}}
    {"n":22,"level":4,"cap":10,"wins":345,"actions":9.37,"byMob":{"rat":116,"wolf":108,"troll":86,"dragon":18,"scorp10":17}}
    {"n":22,"level":4,"cap":20,"wins":325,"actions":9.45,"byMob":{"rat":98,"wolf":107,"troll":89,"dragon":18,"scorp10":13}}
    {"n":22,"level":4,"cap":30,"wins":316,"actions":9.07,"byMob":{"rat":99,"wolf":95,"troll":96,"dragon":17,"scorp10":9}}
    {"n":44,"level":5,"cap":0,"wins":352,"actions":9.99,"byMob":{"rat":112,"wolf":113,"troll":93,"dragon":17,"scorp10":17}}
    {"n":44,"level":5,"cap":10,"wins":348,"actions":9.72,"byMob":{"rat":112,"wolf":112,"troll":91,"dragon":21,"scorp10":12}}
    {"n":44,"level":5,"cap":20,"wins":310,"actions":9.73,"byMob":{"rat":109,"wolf":94,"troll":83,"dragon":12,"scorp10":12}}
    {"n":44,"level":5,"cap":30,"wins":292,"actions":9.5,"byMob":{"rat":109,"wolf":91,"troll":74,"dragon":8,"scorp10":10}}
    {"n":88,"level":7,"cap":0,"wins":335,"actions":10.46,"byMob":{"rat":108,"wolf":98,"troll":86,"dragon":21,"scorp10":22}}
    {"n":88,"level":7,"cap":10,"wins":306,"actions":10.21,"byMob":{"rat":103,"wolf":92,"troll":84,"dragon":12,"scorp10":15}}
    {"n":88,"level":7,"cap":20,"wins":245,"actions":8.86,"byMob":{"rat":90,"wolf":76,"troll":60,"dragon":10,"scorp10":9}}
    {"n":88,"level":7,"cap":30,"wins":192,"actions":8.07,"byMob":{"rat":85,"wolf":56,"troll":37,"dragon":5,"scorp10":9}}

