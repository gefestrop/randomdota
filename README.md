# Dota Random

Русскоязычный генератор случайных предметов, героев, сборок и испытаний Dota 2. Приложение — статический сайт: при запуске в браузере собственный backend не нужен.

В генераторе сборки есть опция **«Обязательно добавить ботинок»**: при включении самый левый слот всегда содержит случайный ботинок, а оставшиеся пять предметов сохраняют уникальность и учитывают выбранные режим/фильтры. Пул сборки исключает компоненты и ранние/расходуемые записи Bracer, Headdress, Blood Grenade и Oblivion Staff; Bloodslinger (улучшенная Blood Grenade) остаётся разрешён. Все предметы по-прежнему доступны в каталоге и обычном генераторе отдельных предметов.

## Локальный запуск

Требуется Node.js 20 или новее.

```bash
npm install
npm run dev
```

Vite покажет локальный адрес (обычно `http://localhost:5173`). База из `server/src/data/seed-db.json` автоматически копируется в `public/data/dota-db.json` перед запуском.

## Сборка и предпросмотр

```bash
npm run build
npm run preview
```

`npm run build` проверяет типы и собирает сайт в `dist/`. JSON-база и ресурсы включаются в сборку; приложение загружает базу как статический файл `data/dota-db.json` относительно адреса сайта. Для локального обновления базы запустите `npm run sync` (нужен доступ к Valve Data Feed и OpenDota), затем снова выполните сборку.

## Публикация на GitHub Pages

1. Создайте GitHub-репозиторий и отправьте проект в ветку `main`.
2. В репозитории откройте **Settings → Pages**.
3. В **Build and deployment → Source** выберите **GitHub Actions**.
4. После push в `main` workflow `.github/workflows/deploy.yml` синхронизирует базу (если upstream доступны), запускает тесты и сборку, затем публикует `dist/` на Pages.
5. GitHub покажет URL сайта в настройках Pages и в окружении `github-pages`.

Workflow также запускается вручную через **Actions → Deploy to GitHub Pages → Run workflow** и по расписанию раз в 6 часов. Если синхронизация источников временно не удалась, workflow продолжает сборку с последним seed-снимком в репозитории.

По умолчанию Vite использует относительный `base: './'`, поэтому JS, CSS, шрифты, favicon и JSON работают и на корне домена, и в подпути репозитория (`https://<owner>.github.io/<repo>/`). Маршрутизация использует `HashRouter`, например `/#/heroes`, поэтому серверные rewrite-правила не нужны. Для специального хоста base можно переопределить переменной `VITE_BASE_PATH`, например:

```bash
# PowerShell
$env:VITE_BASE_PATH = '/dota-random/'
npm run build

# bash
VITE_BASE_PATH=/dota-random/ npm run build
```

## Игровые данные и патчи

Во время сборки браузер получает готовый JSON-снимок, а не обращается к игровым API напрямую. Скрипт `npm run sync` на build-time получает данные Valve Data Feed и OpenDota, объединяет их и обновляет `server/src/data/seed-db.json`; `scripts/prepare-data.mjs` копирует seed в `public/data/dota-db.json`. Снимок включает обычные и нейтральные предметы, героев, локализованные поля и метаданные. Браузер кэширует JSON в LocalStorage и использует кэш при временной сетевой ошибке.

Статус предмета в пуле определяется полями `availabilityStatus`, `isNeutral`, `neutralTier`, `available` и `service`. Возможные `availabilityStatus`: `shop`, `neutral`, `removed`, `neutral-removed` и `service-unavailable`. Только первые два статуса участвуют в генерации; остальные остаются в каталоге с причиной недоступности. Build-time merge классифицирует оставшиеся в feed legacy-записи; клиент дополнительно применяет ту же проверку к опубликованным снимкам перед сохранением в LocalStorage, чтобы старый JSON/API-кэш не вернул запрещённый дроп. После обновления игры проверьте результат `npm run sync` и опубликованный JSON; если Valve/OpenDota временно продолжают отдавать удалённую запись, её ключ нужно внести в таблицы статусов в `server/src/services/merge.ts` и `src/store/useDataStore.ts`.

### Проверенная ревизия патчей 7.41 и 7.42

Сверены полные разделы **Item Updates** и **Neutral Item Updates** официальных заметок Valve. В патчах изменилось множество рецептов, характеристик и распределений по тиру; эти изменения обновляются из актуального Valve Data Feed/OpenDota при `npm run sync`. Зафиксированные статусы для оставшихся в фидах удалённых записей:

| Статус | Предметы |
| --- | --- |
| Удалены из игры · 7.41 | Cornucopia, Eternal Shroud |
| Удалены из игры · 7.42 | Javelin, Helm of the Overlord, Khanda (внутренний ключ `angels_demise`) |
| Удалены из нейтрального пула · 7.41 | Whisper of the Dread |
| Удалены из нейтрального пула · 7.42 | Dagger of Ristul, Duelist Gloves, Occult Bracelet, Essence Ring, Medallion of Courage, Poor Man’s Shield, Searing Signet, Cloak of Flames, Flayer’s Bota, Giant’s Maul, Unrelenting Eye, Spider Legs, Stygian Desolator |
| Служебные/недоступные записи, не для броска в магазинную сборку | Pocket Roshan, Animal Courier и Flying Courier; купируемые обычные магазинные предметы (например Belt of Strength, Mask of Madness, Sabatons of Mordiggian) остаются доступны |

Проверены также магазинные добавления/возвраты 7.41 (включая Chasm Stone, Shawl, Splintmail, Wizard Hat, Consecrated Wraps, Crella’s Crozier, Essence Distiller, Specialist’s Array и Hydra’s Breath) и 7.42 (Greater Horn of Battle, Quarterstaff, Bloodslinger, Caduceus, Ristul’s Devotion, Sabatons of Mordiggian, Skypiercer и Starforge), а также изменения нейтральной системы 7.42: четыре тира, старт 0/15/30/50 минут, пулы вариантов и переносы предметов между тирами. Важная особенность Valve feed: некоторые оставшиеся neutral-only записи приходят с `neutral_item_tier: -1`; build-time merge и клиентская проверка явно классифицируют их по списку ротаций патча и сохраняют в каталоге как недоступные, а не возвращают в магазинный пул. Проверены магазинные изменения рецептов/стоимости, включая переносы компонентов; для актуальных записей эти параметры берутся из синхронизируемых источников, поэтому сводка работает со снимком последнего успешного `npm run sync`. Предметы, выпадающие только с Tormentor (например, Greater Horn of Battle), не считаются обычным магазинным пулом генератора.

Источники: [Valve 7.41](https://www.dota2.com/patches/7.41?l=english), [Valve 7.42](https://www.dota2.com/patches/7.42?l=english), [Valve Item Data Feed](https://www.dota2.com/datafeed/itemlist?language=english).

## Хранение в браузере

- Настройки: `dota-random-settings`.
- Избранное: `dota-random:collection:favorites:v1`.
- История генераций: `dota-random:collection:history:v1`.
- Кэш базы: `dota-random-db-cache-v1`.

Эти данные локальны для браузера и не синхронизируются между устройствами.

## Проверки

```bash
npm test
npm run typecheck
npm run build
```

Для проверки base path можно собрать с `VITE_BASE_PATH=/dota-random/` и проверить локально через `npm run preview` или любой статический сервер, смонтированный в `/dota-random/`.

## Технологии и права

React, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, React Router, Vitest. Dota 2 и связанные материалы принадлежат Valve Corporation. Dota Random — неофициальный фанатский проект, не связанный с Valve.
