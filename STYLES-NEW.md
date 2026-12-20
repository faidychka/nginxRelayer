# Новые стили интерфейса

11 стилей оформления поверх обычного вида панели. Взяты из Uptimeman, код ниже уже подогнан под Nginx Relay: пути, классы, ключи `localStorage`, названия.

Стили уже подключены в этом проекте: файлы лежат в `app/static/looks/`. Раздел 3 показывает, что и куда добавлено. Если код в разделах 7 и 8 разойдётся с файлами, верить файлам.

**Содержание**

1. [Как это работает](#1-как-это-работает)
2. [Стили](#2-стили)
3. [Как подключить](#3-как-подключить)
4. [Стекло iOS и его настройки](#4-стекло-ios-и-его-настройки)
5. [Как добавить свой стиль](#5-как-добавить-свой-стиль)
6. [Что учесть](#6-что-учесть)
7. [Код CSS](#7-код-css)
8. [Код JS](#8-код-js)

---

## 1. Как это работает

На `<html>` стоят три атрибута:

| Атрибут | Значения | Что задаёт |
|---|---|---|
| `data-style` | `std`, `ios`, `remna`, `mc`, `gh`, `tg`, `dc`, `vb`, `wa`, `ym`, `sp`, `mi` | Стиль целиком |
| `data-theme` | как сейчас в панели | Цвета. Действует в `std` и `ios`, у остальных цвета свои |
| `data-nav` | `bottom`, `top`, `left`, `right` | Место меню. Нужен всегда, хотя бы `bottom`: без него на телефоне не работает выдвижное меню |

- Каждый стиль — CSS внутри `html[data-style="…"] { … }`. Пока он не выбран, он ни на что не влияет, а `std` — это нынешний вид панели.
- Стиль переопределяет те же токены, что и тема (`--bg`, `--s1`, `--primary`, `--ok`, …), и затем меняет форму отдельных блоков.
- Выбор хранится в браузере, у каждого свой.
- В CSS используется вложенность без сборщика: Chrome и Edge 120+, Safari 17.2+, Firefox 117+.

---

## 2. Стили

| Стиль | Код | Фон | Панели | Акцент | Текст | Приглушённый | Работает | Упало | Радиус |
|---|---|---|---|---|---|---|---|---|---|
| Discord | `dc` | `#313338` | `#2b2d31` | `#5865f2` | `#dbdee1` | `#a3a9b2` | `#23a55a` | `#f5555a` | `8px` |
| Viber | `vb` | `#17151d` | `#211e2a` | `#7360f2` | `#f4f2fa` | `#a59fb8` | `#8dd06b` | `#ff6b7a` | `14px` |
| WhatsApp | `wa` | `#0b141a` | `#111b21` | `#00a884` | `#e9edef` | `#8fa0aa` | `#25d366` | `#f5707f` | `12px` |
| Яндекс Музыка | `ym` | `#0b0b0d` | `#18181c` | `#ffdb4d` | `#fff` | `#9d9da6` | `#ffdb4d` | `#ff5c6c` | `20px` |
| Spotify | `sp` | `#000` | `#181818` | `#1ed760` | `#fff` | `#b3b3b3` | `#1ed760` | `#ff6b78` | `8px` |
| Майами нуар | `mi` | `#0b0a14` | `rgb(17 13 25 / .88)` | `#e0202f` | `#f6eef0` | `#b5a6b3` | `#35c9b5` | `#ff5a63` | `4px` |
| Remnawave | `remna` | `#161b22` | `#161b22` | `#3bc9db` | `#c9d1d9` | `#8b949e` | `#38d9a9` | `#ff8787` | `8px` |
| Minecraft | `mc` | `#171615` | `#262423` | `#6cc349` | `#fff` | `#b1a8a4` | `#6cc349` | `#ff6b5e` | `0` |
| GitHub | `gh` | `#0d1117` | `#0d1117` | `#4493f8` | `#f0f6fc` | `#9198a1` | `#3fb950` | `#f85149` | `6px` |
| Telegram | `tg` | `#0e1621` | `#17212b` | `#6ab3f3` | `#f5f5f5` | `#7f91a4` | `#6dc264` | `#f0686d` | `10px` |

Цвета iOS берутся из выбранной темы.

| Стиль | Чем узнаётся |
|---|---|
| iOS | Обои с глянцевыми лентами, прозрачное стекло с изгибом у краёв, капля в меню, которую можно тащить |
| Remnawave | Тёмно-синяя панель, бирюзовый акцент, меню строкой под шапкой, иконки Phosphor |
| Minecraft | Прямые углы, объёмные кнопки, пиксельный шрифт, золотые искры снизу |
| GitHub | Рамки вместо заливки, вкладки с оранжевой чертой, иконки Octicons |
| Telegram | Колонка папок слева, синие заголовки блоков |
| Discord | Круглые кнопки меню, которые становятся квадратами, цветная полоса слева у карточек |
| Viber | Фиолетовая колонка меню с градиентом |
| WhatsApp | Узкая колонка с круглыми кнопками, зелёный акцент |
| Яндекс Музыка | Широкое меню, светящаяся волна за заголовком раздела |
| Spotify | Чёрный фон, меню и страница отдельными блоками, зелёный свет сверху |
| Майами нуар | Ночной город у моря, кровавая луна, узкие заглавные буквы. Свой стиль по мотивам нуара |

Логотипов, картинок и фирменных шрифтов этих сервисов в коде нет. Фирменные шрифты только названы в `font-family`: они сработают, если уже стоят у человека, иначе возьмётся запасной.

---

## 3. Как подключить

### Шаг 1. Файлы

Создайте папку `app/static/looks/` и сохраните туда файлы из разделов 7 и 8.

Иконки и две картинки слишком большие для этого документа. Они лежат готовыми в `app/static/looks/`:

| Файл | Что это | Лицензия |
|---|---|---|
| `remna-icons.css` | Phosphor Icons | MIT |
| `mc-icons.css` | pixelarticons | MIT |
| `gh-icons.css` | Octicons | MIT |
| `mi-icons.css` | Tabler Icons | MIT |
| `noir.svg` | Фон «Майами нуар» | Своя картинка |
| `doodle.svg` | Узор WhatsApp | Своя картинка |

Строку с лицензией в начале файлов иконок не удаляйте.

### Шаг 2. `<head>` в `index.html` и `login.html`

Рядом со скриптом, который ставит тему. Он должен идти до стилей, иначе при загрузке мигнёт обычный вид:

```html
<script>
  try {
    document.documentElement.dataset.style = localStorage.getItem('relay_style') || 'std';
    document.documentElement.dataset.nav = localStorage.getItem('relay_nav') || 'bottom';
  } catch (e) {}
</script>
```

Шрифты:

```html
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Montserrat:wght@400;500;600;700&family=Fira+Mono:wght@400;500;700&family=Tiny5&family=Golos+Text:wght@400;500;600;700&family=Oswald:wght@500;600&family=Open+Sans:wght@400;600;700&family=Noto+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
```

Стили, сразу после `style.css`. Порядок важен:

```html
<link rel="stylesheet" href="/static/looks/ios.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/remna.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/looks.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/mc.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/gh.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/tg.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/apps.css?v={{ asset_version }}">
<link rel="stylesheet" href="/static/looks/relay.css?v={{ asset_version }}">
```

### Шаг 3. Скрипты

В конце `<body>` обеих страниц, после остальных скриптов. `remna.js` должен быть раньше `ios.js`:

```html
<script src="/static/looks/remna.js?v={{ asset_version }}"></script>
<script src="/static/looks/ios.js?v={{ asset_version }}"></script>
```

### Шаг 4. Выбор стиля

В `index.html`, в начало `#paneSettingsTheme`. Сетку с темами, которая идёт ниже, оберните в `<div id="themes">`: у стилей со своими цветами она спрячется сама.

```html
<div class="g-styles" id="styles">
  <button type="button" class="style-card" data-style-val="std"><span class="style-pic"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Обычный</b><span class="hint">Плотные блоки на ровном фоне</span></button>
  <button type="button" class="style-card" data-style-val="ios"><span class="style-pic ios"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>iOS</b><span class="hint">Жидкое стекло и обои. Темы тоже работают</span></button>
  <button type="button" class="style-card" data-style-val="remna"><span class="style-pic rw"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Remnawave</b><span class="hint">Как в панели Remnawave. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="mc"><span class="style-pic mc"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Minecraft</b><span class="hint">Как на minecraft.net. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="gh"><span class="style-pic gh"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>GitHub</b><span class="hint">Как на github.com. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="tg"><span class="style-pic tg"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Telegram</b><span class="hint">Как Telegram Desktop. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="dc"><span class="style-pic dc"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Discord</b><span class="hint">Как в приложении Discord. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="vb"><span class="style-pic vb"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Viber</b><span class="hint">Фиолетовый, как Viber. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="wa"><span class="style-pic wa"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>WhatsApp</b><span class="hint">Как WhatsApp Web. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="ym"><span class="style-pic ym"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Яндекс Музыка</b><span class="hint">Чёрный с жёлтым и волной. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="sp"><span class="style-pic sp"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Spotify</b><span class="hint">Как плеер Spotify. Цвета свои, темы не действуют</span></button>
  <button type="button" class="style-card" data-style-val="mi"><span class="style-pic mi"><i class="p-card"></i><i class="p-dock"></i><i class="p-on"></i></span><b>Майами нуар</b><span class="hint">Ночной город и кровавая луна. Цвета свои, темы не действуют</span></button>
</div>
```

Под ней — настройки стекла, они видны только в стиле iOS:

```html
<div class="card p-5 space-y-4" id="glassCard">
  <div class="flex items-center justify-between gap-3">
    <div class="group-title" style="margin:0"><span class="msi">tune</span>Стекло</div>
    <div class="segmented" id="glassPresets">
      <button type="button" class="poll-interval-btn" data-preset="clear">Прозрачное</button>
      <button type="button" class="poll-interval-btn" data-preset="frost">Матовое</button>
      <button type="button" class="poll-interval-btn" data-preset="solid">Плотное</button>
    </div>
  </div>
  <div id="glassSet"></div>
</div>
```

В `app.js`, внутри `DOMContentLoaded`:

```js
document.getElementById('styles').addEventListener('click', e => {
    const card = e.target.closest('.style-card');
    if (!card) return;
    applyStyle(card.dataset.styleVal); // из ios.js, выбор сохраняет сама
    setTheme(document.documentElement.dataset.theme, false); // графики берут цвета из CSS, их надо перерисовать
});
```

### Что уже изменено в коде для Relay

| Было в Uptimeman | Стало здесь |
|---|---|
| Файлы в `/static/` | `/static/looks/` |
| Ключи `style`, `glass` | `relay_style`, `relay_glass` |
| `.login-card` | `.login` |
| Список `#nodes` | `#nodesContainer` |
| Логотип `/logo`, имя Uptimeman | `/static/img/logo.png`, Nginx Relay |
| Капля в меню ходит по всем кнопкам | Только по `.di[data-dock]`, чтобы случайно не дотащить её до «Выйти» |
| Есть иконки для всех значков | 19 значков Relay нет в наборах, они остаются из Material Symbols |

Правила для `.mon-row`, `.beats`, `.tpill`, `.addr`, `.pill`, `.ev-kind`, `.kv`, `.sort-menu`, `.bulk-bar`, `#log` и `#monitor` относятся к Uptimeman. Здесь они ничего не делают, их можно удалить.

---

## 4. Стекло iOS и его настройки

Карточка состоит из слоёв:

1. Фон карточки — лёгкое затемнение.
2. `.glass > i:first-child` — размытие и насыщенность на всю площадь.
3. Остальные `.glass > i` — четыре полосы вдоль краёв, в них фон изгибается.
4. `.glass::after` — светлая линия по контуру.

Изгиб делает SVG-фильтр `feDisplacementMap` внутри `backdrop-filter`. Карту смещений `ios.js` рисует на canvas под размер каждого блока.

**Почему полосы, а не вся карточка.** Изгиб считается заново на каждом кадре прокрутки. Когда фильтр стоял на всей площади, в Uptimeman было 10–20 кадров в секунду, с полосами и одним проходом стало 64–97 (GTX 1650, Edge, 1440×900).

| Настройка | Переменная | Пределы | Прозрачное | Матовое | Плотное |
|---|---|---|---|---|---|
| Размытие | `--g-blur` | 0–30 px | 1 | 14 | 24 |
| Преломление | `--g-bend` | 0–80 px | 40 | 34 | 20 |
| Ширина края | `--g-edge` | 8–50 px | 26 | 26 | 18 |
| Затемнение | `--g-tint` | 0–85 % | 26 | 34 | 72 |
| Насыщенность | `--g-sat` | 100–220 % | 125 | 160 | 140 |
| Блик по краю | `--g-rim` | 0–200 % | 100 | 100 | 60 |

Чего нельзя делать с родителями стеклянных блоков: ставить `opacity` меньше 1, `filter` или `mask`. `backdrop-filter` внутри них перестаёт видеть фон.

---

## 5. Как добавить свой стиль

1. Добавьте код стиля в списки `html:is(…)` в `looks.css` и `apps.css`. Общий блок из `apps.css` соберёт весь вид из переменных.
2. В конец `apps.css` допишите цвета:

```css
html[data-style="my"] {
  --font: "Noto Sans", system-ui, sans-serif;
  --bg: #101418; --bar: #151a20; --side: #151a20; --panel: #181e25; --over: #202831; --field: #26303a; --line: #2b3540;
  --text: #f2f5f7; --muted: #9aa7b3; --acc: #4da3ff; --ok: #3ecf7a; --warn: #f5b04c; --neg: #ff6b6b;
  --r: 12px; --r-in: 8px; --r-btn: 8px;
}
.style-pic.my { background: #101418; }
```

3. Добавьте код в массив внутри `applyStyle` в `ios.js`, иначе включится `std`.
4. Добавьте карточку `.style-card` с `data-style-val="my"`.

| Переменная | Что красит |
|---|---|
| `--bg`, `--panel`, `--over`, `--field` | Страница, карточки, наведение, поля и кнопки |
| `--bar`, `--side`, `--side-t` | Шапка, меню, текст меню |
| `--acc`, `--acc-h`, `--on-acc` | Акцент, он же при наведении, текст на нём |
| `--ok`, `--warn`, `--neg` | Состояния. `--ok-b`, `--neg-b`, `--on-ok` — для сплошных плашек |
| `--r`, `--r-in`, `--r-btn` | Радиусы карточек, вложенных блоков, кнопок |
| `--side-w`, `--bar-h`, `--max` | Ширина меню, высота шапки, ширина страницы |

---

## 6. Что учесть

- Изгиб стекла работает только в браузерах на Chromium. В Safari и Firefox остаётся обычное размытие.
- Каждая нода в Relay — отдельная карточка, значит отдельное стекло. Если нод много и прокрутка тормозит, поставьте «Преломление» на 0.
- В iOS панель всегда тёмная. Светлая тема меняет только акцент и оттенок обоев.
- Safari, Firefox и настоящий телефон не проверялись, только Edge.
- Место меню по умолчанию `bottom`. Выбора в настройках нет, другое можно задать ключом `relay_nav` в `localStorage`.
- Четыре плитки сверху нарочно без класса `g-stats`: он красит вторую плитку в цвет сбоя, а здесь это «В сети».
- Шрифты грузятся с Google Fonts. Без доступа к нему возьмутся системные.

---

## 7. Код CSS

Все файлы кладутся в `app/static/looks/`.

### `ios.css`

````css
/* Second look: "iOS" (Liquid Glass). On when <html data-style="ios">, see ios.js.
   Material numbers (depth, blur, saturation, rim) follow the presets of rust-glass
   (github.com/MasterKPG/rust-glass, MIT / Apache-2.0); the code here is our own CSS/SVG version.
   Themes keep working: a theme gives the accent and tints the wallpaper. */

#wall, .blob, .glass { display: none; }
html:not([data-style="ios"]) #glassCard { display: none; }

html[data-style="ios"] {
  --font: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", system-ui, sans-serif;
  --mono: ui-monospace, "SF Mono", "IBM Plex Mono", Menlo, Consolas, monospace;
  --text: #fff; --text-2: rgb(235 235 245 / .82); --muted: rgb(235 235 245 / .62);
  --ok: #30d158; --warn: #ff9f0a; --neg: #ff5a50;
  --surface: #1c1c1e;
  --s1: rgb(30 30 32 / .8); --s2: rgb(120 120 128 / .18); --s3: rgb(120 120 128 / .3);
  --ok-soft: color-mix(in srgb, var(--ok) 20%, transparent); --neg-soft: color-mix(in srgb, var(--neg) 20%, transparent);
  --primary-cont: rgb(120 120 128 / .3); --on-primary-cont: #fff;
  --outline: rgb(255 255 255 / .16); --line: rgb(255 255 255 / .12); --hair: rgb(255 255 255 / .12); --t3: rgb(235 235 245 / .5);
  --r: 26px; --r-in: 16px; --r-btn: 22px;
  /* spring close to a 0.5 s / 0.3 bounce one */
  --spring: linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1.004 83.8%, 1);
  /* light catching the rim: bright on top-left and bottom-right */
  --rim: inset 0 0 0 .5px rgb(255 255 255 / calc(.2 * var(--g-rim))), inset 1px 1px .5px -.5px rgb(255 255 255 / calc(.55 * var(--g-rim))), inset -1px -1px .5px -.5px rgb(255 255 255 / calc(.38 * var(--g-rim))), inset 0 0 14px rgb(255 255 255 / calc(.05 * var(--g-rim)));
  /* wallpaper, tinted by the theme */
  --w-a: color-mix(in oklab, var(--primary) 42%, #17171c); --w-b: color-mix(in oklab, var(--primary) 20%, #0b0b0e);
  --w-r: color-mix(in oklab, var(--primary) 12%, #0a0a0c); --w-h: color-mix(in oklab, var(--primary) 45%, #fff);
}
html[data-style="ios"][data-theme="dark"], html[data-style="ios"][data-theme="oled"] { --primary: #0a84ff; --on-primary: #fff; --rx: #409cff; --rx-fill: rgb(10 132 255 / .2); }
html[data-style="ios"][data-theme="dark"] { --w-a: #6f675d; --w-b: #4b453e; --w-r: #131313; --w-h: #d9d6d0; }
html[data-style="ios"][data-theme="oled"] { --w-a: #101014; --w-b: #000; --w-r: #050506; --w-h: #5a5a62; }

html[data-style="ios"] {
  #wall { display: block; position: fixed; inset: 0; z-index: -1; overflow: hidden; contain: strict; will-change: transform; background: var(--w-b); }
  #wall svg { width: 100%; height: 100%; display: block; }
  &[data-theme="xmas"] #wall { display: none; }

  body { font-size: 14px; line-height: 1.45; }
  .mono { font-family: var(--font); }

  /* ---------- glass ---------- */
  .dock-in, .modal-box, .sort-menu, .bulk-bar, .toast-pill, .topbar .btn-icon {
    background: rgb(40 40 44 / calc(var(--g-tint) * .6 + .26));
    -webkit-backdrop-filter: blur(12px) saturate(1.6);
    backdrop-filter: blur(calc(var(--g-blur) * .6 + 4px)) var(--lens,) saturate(1.5);
    box-shadow: var(--rim), 0 8px 28px rgb(0 0 0 / .28);
  }
  &:not(.lens) :is(.dock-in, .bulk-bar, .topbar .btn-icon) { backdrop-filter: blur(14px) saturate(1.6); }

  /* ---------- header: no bar, content fades under it ---------- */
  .topbar { background: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .topbar::before {
    content: ""; position: absolute; inset: 0 0 -20px; z-index: -1; pointer-events: none;
    background: linear-gradient(rgb(0 0 0 / .42), transparent);
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
    -webkit-mask: linear-gradient(#000 55%, transparent); mask: linear-gradient(#000 55%, transparent);
  }
  .topbar .btn-icon { width: 44px; height: 44px; color: #fff; }
  .app-title { font-size: 18px; font-weight: 700; letter-spacing: -.02em; }
  .app-sub { font-size: 12px; }
  .flag-box img { background: #2c2c2e; }
  #brandBox, #logoPreview { border-radius: 24%; }

  /* ---------- type ---------- */
  .section-head { margin: 0 6px 16px; align-items: center; }
  .h2 { font-size: clamp(28px, 4vw, 34px); font-weight: 700; letter-spacing: -.022em; line-height: 1.15; text-shadow: 0 1px 12px rgb(0 0 0 / .25); }
  .h2-meta { font-size: 17px; }
  .h3, .card-title { font-size: 17px; font-weight: 600; letter-spacing: -.01em; }
  .hint, .stat-sub, .app-sub { letter-spacing: 0; }

  /* ---------- cards ---------- */
  .card, .card-plain { border-radius: var(--r); }
  /* clear glass: the wallpaper stays sharp inside and bends at the rim */
  .card, .card-plain, .mini, #nodes > .list {
    --muted: rgb(240 240 246 / .78); --t3: rgb(240 240 246 / .7);
    position: relative; isolation: isolate; text-shadow: 0 1px 3px rgb(0 0 0 / .55);
    background: linear-gradient(rgb(255 255 255 / .05), rgb(255 255 255 / .015)), rgb(16 16 20 / var(--g-tint)); box-shadow: var(--rim), 0 10px 30px rgb(0 0 0 / .2);
  }
  .glass { display: block; position: absolute; inset: 0; z-index: -1; margin: 0 !important; overflow: hidden; border-radius: inherit; corner-shape: inherit; background: none; box-shadow: none !important; pointer-events: none; }
  .glass::after { content: ""; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; box-shadow: var(--rim); }
  .glass i { position: absolute; -webkit-backdrop-filter: var(--lens); backdrop-filter: var(--lens); }
  .glass i:first-child { inset: 0; -webkit-backdrop-filter: blur(var(--g-blur)) saturate(var(--g-sat)); backdrop-filter: blur(var(--g-blur)) saturate(var(--g-sat)); }
  .page.active { animation-name: ios-rise; } .tab-pane.active { animation-name: ios-rise; } /* a fading parent would switch the glass off */
  @supports (corner-shape: superellipse(1.5)) { .card, .card-plain, #nodes > .list { border-radius: 35px; corner-shape: superellipse(1.5); } }

  /* settings-app icons: white glyph on a coloured tile */
  .stat-label > .msi, .card-title > .msi, .group-title > .msi {
    --tile: #0a84ff; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; font-size: 19px; color: #fff;
    background: linear-gradient(color-mix(in srgb, var(--tile) 82%, #fff), var(--tile));
    font-variation-settings: "FILL" 1, "wght" 500, "GRAD" 0, "opsz" 24;
  }
  .g-stats > :nth-child(1) .msi, #pBk .card:nth-child(1) .group-title .msi { --tile: #30b84f; }
  .g-stats > :nth-child(2) .msi, #pTg .card:nth-child(2) .group-title .msi, #dIncidents-card .msi { --tile: #ff3b30; }
  .g-stats > :nth-child(3) .msi, .tab-pane .card:nth-child(2) .group-title .msi { --tile: #ff9500; }
  .g-stats > :nth-child(5) .msi, .tab-pane .card:nth-child(3) .group-title .msi { --tile: #5e5ce6; }
  .tab-pane .card:nth-child(4) .group-title .msi { --tile: #ff2d78; }
  .tab-pane .card:nth-child(5) .group-title .msi { --tile: #30b0c7; }
  .stat-label { font-size: 13px; }
  .stat-value { font-weight: 700; letter-spacing: -.025em; font-size: clamp(24px, 2.8vw, 34px); }
  .group-title { font-size: 17px; font-weight: 600; gap: 10px; margin-left: 0; }

  /* ---------- grouped lists: hairlines instead of gaps ---------- */
  .list { gap: 0; border-radius: 0; }
  .list > * { background: transparent; }
  .list > * + *, .kv + .kv { box-shadow: inset 0 .5px 0 rgb(255 255 255 / .16); }
  #nodes > .list { border-radius: var(--r); }
  .row-toggle { padding: 13px 2px; font-weight: 400; font-size: 15px; }
  .row-toggle .hint { font-size: 12px; }
  .backup-row { padding: 12px 2px; }
  .kv-list { gap: 0; }
  .kv { background: none; border-radius: 0; padding: 11px 2px; }
  .kv-k { font-size: 14px; color: #fff; } .kv-v { font-size: 14px; font-weight: 400; color: var(--muted); }
  .kv-v.ok { color: var(--ok); } .kv-v.warn { color: var(--warn); } .kv-v.neg { color: var(--neg); }
  .mini { border-radius: 18px; }
  .mini .stat-label { font-size: 12px; } .mini-value { font-size: 17px; }
  .chart, .steps, .note, .code, .times-ed, .flag-pop { background: rgb(120 120 128 / .14); }

  /* monitor rows */
  .mon-row { padding: 12px 14px 12px 16px; }
  .mon-row:hover { background: rgb(255 255 255 / .05); }
  .mon-row.is-sel { background: color-mix(in srgb, var(--primary) 18%, transparent); }
  .mon-row.dragging { background: #3a3a3e; border-radius: 22px; box-shadow: var(--rim), 0 18px 44px rgb(0 0 0 / .5); }
  .mon-row .t1 { font-size: 15px; font-weight: 600 !important; letter-spacing: -.01em; }
  .beats i { border-radius: 99px; }
  .pill, .badge-status, .chk { font-size: 12px; font-weight: 600; }
  .pill, .pill.p-info, .pill.p-muted, .pill.p-warn { background: color-mix(in srgb, var(--c, #8e8e93) 20%, transparent); }
  .pill.p-ok { --c: var(--ok); } .pill.p-warn { --c: var(--warn); } .pill.p-neg { --c: var(--neg); }
  .pill.p-info { --c: #64b5ff; } .pill.p-muted { --c: #c4a7ff; }
  .tpill { font-size: 11px; color: #fff; background: var(--s3); }
  .addr > * { font-size: 12px; }
  .sel-box { border-radius: 50%; }

  /* ---------- controls ---------- */
  .btn { font-weight: 600; font-size: 15px; letter-spacing: -.01em; border-radius: 99px; transition: transform 500ms var(--spring), background-color 150ms, color 150ms; }
  .btn-sm { font-size: 13px; }
  .btn:active { transform: scale(1.05); transition-duration: 150ms; }
  .btn-tonal, .btn-secondary, .btn-outlined, .btn-icon, .tool-btn { background: rgb(120 120 128 / .32); color: #fff; box-shadow: var(--rim); }
  .btn-primary, #selBtn.on, .tool-btn.active { background: linear-gradient(color-mix(in srgb, var(--primary) 88%, #fff), var(--primary)); color: var(--on-primary); box-shadow: var(--rim), 0 4px 14px color-mix(in srgb, var(--primary) 35%, transparent); }
  .btn-text, .btn-ghost { background: none; box-shadow: none; color: color-mix(in srgb, var(--primary) 70%, #fff); }
  .tool-btn { font-size: 13px; font-weight: 600; } .tool-btn .msi { color: color-mix(in srgb, var(--primary) 60%, #fff); }
  .mon-row .btn-icon { box-shadow: none; background: var(--s2); }

  .segmented, .tabs { gap: 0; padding: 3px; border-radius: 99px; background: rgb(60 60 66 / .55); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .14); width: max-content; max-width: 100%; }
  .poll-interval-btn, .tab-nav-btn { height: 34px; background: none; box-shadow: none; color: var(--text-2); border-radius: 99px; font-size: 13px; font-weight: 600; }
  .poll-interval-btn.active, .tab-nav-btn.active { background: rgb(150 150 158 / .5); color: #fff; box-shadow: var(--rim), 0 2px 8px rgb(0 0 0 / .2); }

  .tabs { margin-bottom: 16px; padding: 3px !important; } /* the markup sets padding inline */
  .tab-nav-btn[data-port] { background: var(--s3); }

  .switch { width: 64px; height: 28px; border-radius: 14px; background: rgb(120 120 128 / .42); box-shadow: none; }
  .switch::after, .switch:checked::after { top: 2px; left: 2px; width: 38px; height: 24px; border-radius: 12px; background: #fff; box-shadow: 0 2px 6px rgb(0 0 0 / .25); transition: transform 450ms var(--spring), background 150ms, box-shadow 150ms; }
  .switch:checked { background: #30c552; }
  .switch:checked::after { transform: translateX(22px); }
  /* held: the thumb lifts into a clear drop */
  .switch:active::after { transform: scale(1.3, 1.4); background: rgb(255 255 255 / .28); box-shadow: var(--rim), 0 4px 12px rgb(0 0 0 / .3); }
  .switch:checked:active::after { transform: translateX(22px) scale(1.3, 1.4); }

  .tf-input, .tf-split { background: rgb(120 120 128 / .24); border-radius: 16px; }
  .tf-input { font-size: 16px; } .tf-input.mono { font-size: 16px; }
  textarea.tf-input { font-size: 13px; }
  .tf-split .tf-input { background: none; } .tf-split .tf-port { border-radius: 0; }
  .tf > label { font-size: 13px; }
  select.tf-input option { background: #2c2c2e; color: #fff; }
  .mon-search, .mon-sort { background: var(--s1); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .14); font-size: 15px; }
  .mon-search:focus-within { box-shadow: inset 0 0 0 1.5px var(--primary); }

  /* ---------- tab bar: the selection is a drop that slides, and can be dragged ---------- */
  .dock-in { touch-action: none; }
  .di { z-index: 1; transition: color 200ms; -webkit-user-drag: none; }
  .di.on { background: none; box-shadow: none; color: color-mix(in srgb, var(--primary) 62%, #fff); }
  .di .lb, .di.on .lb { font-size: 11px; font-weight: 600; }
  .blob { display: block; position: absolute; left: 0; top: 0; border-radius: 99px; background: rgb(150 150 158 / .34); pointer-events: none; transition: transform 550ms var(--spring), width 300ms, height 300ms, background 200ms, box-shadow 200ms; }
  .blob.held { background: rgb(255 255 255 / .1); box-shadow: var(--rim), 0 6px 20px rgb(0 0 0 / .35); transition: width 300ms, height 300ms, background 200ms, box-shadow 200ms; }

  /* left / right menu becomes the sidebar of a desktop app */
  @media (min-width: 900px) {
    &[data-nav="left"] .dock, &[data-nav="right"] .dock { top: 14px; bottom: 14px; transform: none; width: 220px; }
    &[data-nav="left"] .dock-in, &[data-nav="right"] .dock-in { height: 100%; border-radius: 30px; padding: 14px 10px; gap: 4px; }
    &[data-nav="left"] .di, &[data-nav="right"] .di { flex-direction: row; justify-content: flex-start; gap: 12px; height: 46px; padding: 0 16px; border-radius: 23px; }
    &[data-nav="left"] .di .lb, &[data-nav="right"] .di .lb { font-size: 15px; font-weight: 500; }
    &[data-nav="left"] body { padding-left: 238px; } &[data-nav="right"] body { padding-right: 238px; }
  }

  /* ---------- menus, sheets, toasts ---------- */
  .modal-overlay { background: rgb(0 0 0 / .4); }
  .modal-overlay.active { animation: none; } /* a fading parent would switch the glass off while it runs */
  .modal-box { background: rgb(30 30 33 / .72); -webkit-backdrop-filter: blur(26px) saturate(1.7); backdrop-filter: blur(22px) var(--lens,) saturate(1.6); border-radius: 34px; box-shadow: var(--rim), 0 24px 70px rgb(0 0 0 / .45); animation: ios-pop 420ms var(--spring); }
  .modal-head .h3 { font-size: 20px; font-weight: 700; }
  .sort-menu { background: rgb(38 38 42 / .72); -webkit-backdrop-filter: blur(26px) saturate(1.7); backdrop-filter: blur(20px) var(--lens,) saturate(1.6); border-radius: 24px; overflow: hidden; transform-origin: top right; animation: ios-pop 380ms var(--spring); }
  .sort-opt { font-size: 15px; } .sort-opt:hover { background: rgb(255 255 255 / .08); } .sort-opt.sel { background: none; }
  .sort-opt .msi { color: color-mix(in srgb, var(--primary) 70%, #fff); }
  .bulk-bar { border-radius: 26px; padding: 8px 8px 8px 18px; }
  .toasts { top: calc(16px + env(safe-area-inset-top, 0px)); bottom: auto; }
  .toast-pill { background: rgb(38 38 42 / .78); color: #fff; border-radius: 99px; padding: 13px 22px 13px 18px; font-size: 15px; -webkit-backdrop-filter: blur(20px) saturate(1.6); backdrop-filter: blur(20px) saturate(1.6); animation: ios-drop 480ms var(--spring); }
  .theme-card { border-radius: 20px; }
  /* glass settings */
  #glassSet { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 20px 32px; }
  .g-row { display: grid; grid-template-columns: 1fr auto; gap: 10px 12px; align-items: center; cursor: pointer; } .g-row b { display: block; font-size: 15px; font-weight: 500; } .g-row output { font-variant-numeric: tabular-nums; color: var(--muted); }
  .g-row input { grid-column: 1 / -1; appearance: none; width: 100%; height: 28px; margin: 0; background: linear-gradient(90deg, var(--primary) calc(var(--at) * 100%), rgb(120 120 128 / .45) 0) center / 100% 6px no-repeat; border-radius: 14px; cursor: pointer; }
  .g-row input::-webkit-slider-thumb { appearance: none; width: 38px; height: 24px; border: 0; border-radius: 12px; background: #fff; box-shadow: 0 2px 8px rgb(0 0 0 / .35); } .g-row input::-moz-range-thumb { width: 38px; height: 24px; border: 0; border-radius: 12px; background: #fff; }
  .g-row input:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }

  @media (max-width: 639px) {
    .modal-overlay { padding: 8px; }
    .modal-box { border-radius: 38px; max-height: calc(100vh - 60px); max-height: calc(100dvh - 60px); animation: ios-sheet 460ms var(--spring); }
    .modal-head { padding-top: 26px; }
    .modal-head::before { content: ""; position: absolute; left: 50%; top: 8px; width: 36px; height: 5px; margin-left: -18px; border-radius: 3px; background: rgb(235 235 245 / .35); }
    .stat-label { font-size: 12px; }
    .stat-label > .msi { width: 26px; height: 26px; font-size: 16px; border-radius: 7px; }
  }
  @media (prefers-reduced-transparency: reduce) {
    --s1: #1c1c1e; .card, .card-plain, .mini, #nodes > .list { background: #1c1c1e; } .glass { display: none; }
    .dock-in, .modal-box, .sort-menu, .bulk-bar, .toast-pill, .topbar .btn-icon { background: #2c2c2e; -webkit-backdrop-filter: none; backdrop-filter: none; }
  }
}
@keyframes ios-rise { from { transform: translateY(8px); } }
@keyframes ios-pop { from { opacity: 0; transform: scale(.86); } }
@keyframes ios-sheet { from { transform: translateY(60%); } }
@keyframes ios-drop { from { opacity: 0; transform: translateY(-40px) scale(.8); } }

/* style picker (Settings → Appearance), visible in both looks */
.g-styles { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
@media (min-width: 760px) { .g-styles { grid-template-columns: repeat(3, 1fr); } }
@media (min-width: 1200px) { .g-styles { grid-template-columns: repeat(4, 1fr); } }
.style-card { display: flex; flex-direction: column; padding: 10px 10px 14px; border: 0; border-radius: 20px; background: var(--s2); color: var(--text); font: 500 14px var(--font); text-align: left; cursor: pointer; }
.style-card.active { box-shadow: inset 0 0 0 2px var(--primary); }
.style-card:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.style-card b { display: block; margin: 10px 6px 0; font-weight: 600; } .style-card .hint { display: block; margin: 2px 6px 0; }
.style-pic { position: relative; display: block; width: 100%; flex: none; height: 104px; border-radius: 12px; overflow: hidden; background: #0e0e10; }
.style-pic i { position: absolute; display: block; }
.style-pic .p-card { left: 12px; right: 12px; top: 12px; height: 44px; border-radius: 10px; background: #1f1f24; }
.style-pic .p-dock { left: 50%; bottom: 10px; width: 62%; height: 24px; margin-left: -31%; border-radius: 12px; background: #2a2a30; }
.style-pic .p-on { left: 50%; bottom: 13px; width: 17%; height: 18px; margin-left: -28%; border-radius: 9px; background: #f2f2f3; }
.style-pic.ios { background: radial-gradient(120% 60% at 20% 100%, #111 48%, #c9c5be 50%, #111 53%, transparent 68%), radial-gradient(90% 50% at 90% 0, #111 48%, #c9c5be 50%, #111 53%, transparent 66%), #6f675d; }
.style-pic.ios .p-card { border-radius: 14px; background: rgb(30 30 32 / .8); }
.style-pic.ios .p-dock { background: rgb(60 60 66 / .4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .5), 0 4px 12px rgb(0 0 0 / .3); }
.style-pic.ios .p-on { background: rgb(170 170 178 / .55); }
````

### `remna.css`

````css
/* Third look: "Remnawave". On when <html data-style="remna">, see remna.js and applyStyle in ios.js.
   Colours and sizes are the values the Remnawave panel uses (its Mantine theme): dark palette, cyan accent,
   soft icon tiles, outline badges, header with a nav row (or the 300px sidebar when the menu is left/right).
   The colours are fixed, as in the original, so themes do not apply here. */

.rw-burger, .rw-only { display: none; }

html[data-style="remna"] {
  color-scheme: dark;
  --d0: #c9d1d9; --d1: #b1bac4; --d2: #8b949e; --d3: #6e7681; --d4: #484f58; --d5: #30363d; --d6: #21262d; --d7: #161b22; --d8: #0d1117;
  --cyan: #3bc9db; --teal: #38d9a9; --red: #ff8787; --brd: rgb(255 255 255 / .08);
  --primary: #3bc9db; --on-primary: #fff; --bg: #161b22; --surface: #161b22;
  --text: #c9d1d9; --text-2: #b1bac4; --muted: #8b949e; --t3: #8b949e;
  --ok: #38d9a9; --warn: #ffd43b; --neg: #ff8787; --rx: #3bc9db; --tx: #6e7681; --rx-fill: rgb(21 170 191 / .15);
  --s1: rgb(255 255 255 / .02); --s2: rgb(255 255 255 / .02); --s3: #30363d;
  --ok-soft: rgb(18 184 134 / .15); --neg-soft: rgb(250 82 82 / .15);
  --primary-cont: rgb(21 170 191 / .15); --on-primary-cont: #3bc9db;
  --outline: #484f58; --line: #484f58; --hair: #30363d; --scheme-shadow: rgb(0 0 0 / .4);
  --r: 8px; --r-in: 8px; --r-btn: 8px; --ease: ease;
  --font: Montserrat, "Segoe UI", sans-serif; --mono: "Fira Mono", ui-monospace, Consolas, monospace;
  --head: 117px;
  scrollbar-color: #0d9488 rgb(22 27 35 / .6);
}

html[data-style="remna"] {
  /* no wallpaper or Christmas scene here */
  body { background: var(--d7); font-size: 14px; line-height: 1.55; padding: 0 0 32px; }
  body::before, body::after { content: none; }
  * { scrollbar-color: #0d9488 rgb(22 27 35 / .6); }
  #wall, .blob { display: none; }
  .mono, .stat-value, .mini-value, .addr > *, .tf-input.mono, .kv-v, .mon-pills .pill, .time-n { font-family: var(--mono); }
  h1, h2, h3, .t1, .card-title, .group-title { color: #fff; }
  .rw-only { display: revert; }
  .rw-hide { display: none; }

  /* Phosphor duotone icons, drawn over the hidden ligature text */
  .msi[data-i] { text-indent: 9em; }
  .msi[data-i]:where(:not(.tf-select-icon)) { position: relative; }
  .msi[data-i]::before { content: ""; position: absolute; inset: 0; margin: auto; width: 1em; height: 1em; background: currentColor; -webkit-mask: var(--ph) center / contain no-repeat; mask: var(--ph) center / contain no-repeat; }

  /* ---------- header: brand row 64px, nav row 52px ---------- */
  .wrap { max-width: none; padding: 0 20px; }
  .main { padding: 16px 32px 0; }
  .topbar { height: 64px; margin: 0 0 53px; background: var(--d7); -webkit-backdrop-filter: none; backdrop-filter: none; }
  #brandBox { width: 40px; height: 40px; border-radius: 0; background: none; color: var(--cyan); }
  #brandBox .msi { font-size: 34px; }
  #brandBox img { background: none; object-fit: contain; }
  .topbar .min-w-0 > .app-title { font: 700 18px/1.4 Unbounded, sans-serif; color: #fff; }
  .app-title b, .brand-big b { font-weight: inherit; color: #22b8cf; }
  .topbar .min-w-0:has(> .app-title) { display: flex; align-items: center; gap: 14px; }
  .app-sub { font-size: 12px; font-weight: 600; height: 26px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--d4); color: var(--d0); white-space: nowrap; }
  .topbar .btn-icon {
    width: 44px; height: 44px; border-radius: 16px; border: 1px solid var(--d4); color: #fff;
    background: linear-gradient(135deg, var(--d6), var(--d7)); box-shadow: 0 2px 8px rgb(0 0 0 / .2), 0 1px 4px rgb(0 0 0 / .1); transition: all .2s cubic-bezier(.4, 0, .2, 1);
  }
  .topbar .btn-icon:hover { color: #66d9e8; border-color: var(--cyan); background: linear-gradient(135deg, var(--d5), var(--d6)); box-shadow: 0 4px 16px rgb(0 0 0 / .3), 0 0 0 1px rgb(6 182 212 / .2); transform: translateY(-1px); }
  .topbar form .btn-icon { color: var(--cyan); border-color: var(--cyan); background: transparent; }
  .topbar .btn-icon .msi { font-size: 22px; transition: transform .2s; }
  .topbar .btn-icon:hover .msi { transform: scale(1.1); }

  .dock { inset: 64px 0 auto 0; width: auto; transform: none; z-index: 41; }
  .dock-in { height: 53px; gap: 4px; padding: 0 20px; border-radius: 0; background: var(--d7); -webkit-backdrop-filter: none; backdrop-filter: none; border-top: 1px solid rgb(255 255 255 / .06); border-bottom: 1px solid var(--d4); box-shadow: none; }
  .di { flex: none; flex-direction: row; gap: 8px; height: 100%; padding: 0 12px; border-radius: 0; color: var(--d1); transition: color .15s, background-color .15s; }
  .di .lb, .di.on .lb { font-size: 15px; font-weight: 500; }
  .di .msi { font-size: 18px; }
  .di:hover { color: #fff; background: rgb(255 255 255 / .03); }
  .di.on { color: var(--cyan); background: none; box-shadow: none; text-shadow: .25px 0 currentColor, -.25px 0 currentColor; }
  .di.on::after { content: ""; position: absolute; left: 8px; right: 8px; bottom: 0; height: 2px; border-radius: 2px 2px 0 0; background: var(--cyan); }

  /* ---------- page header card ---------- */
  .section { margin-top: 0; scroll-margin-top: 130px; }
  .section-head { align-items: center; gap: 12px 16px; margin: 0 0 16px; padding: 16px; border: 1px solid var(--brd); border-radius: 8px; background: rgb(255 255 255 / .02); box-shadow: 0 1px 3px rgb(0 0 0 / .05), 0 28px 23px -7px rgb(0 0 0 / .05); }
  .h2, .h3 { font-size: 18px; line-height: 1.45; font-weight: 600; letter-spacing: 0; }
  .h2-meta { font-size: 14px; }
  .section-head > .h2 { display: flex; align-items: center; margin-right: auto; }
  .section-head > .h2::before { content: ""; width: 44px; height: 44px; margin-right: 16px; border: 1px solid rgb(21 170 191 / .3); border-radius: 8px; background: var(--hi) center / 24px no-repeat, linear-gradient(135deg, rgb(21 170 191 / .15), rgb(16 152 173 / .1)); }

  /* ---------- cards ---------- */
  .card, .card-plain, .mini { border: 1px solid var(--brd); border-radius: 8px; background: rgb(255 255 255 / .02); }
  .p-5 { padding: 16px; }
  .g-stats, .g-2, .g-detail { gap: 10px; }
  .tab-pane .card { background: linear-gradient(135deg, var(--d6), var(--d7)); border-color: var(--d4); }

  /* soft tile: Mantine ThemeIcon */
  .stat-label > .msi, .card-title > .msi, .group-title > .msi, .ev-kind {
    --c: 21 170 191; --ct: #3bc9db;
    width: 44px; height: 44px; border-radius: 8px; font-size: 24px; display: grid; place-items: center; flex: none;
    color: var(--ct); border: 1px solid rgb(var(--c) / .3); background: linear-gradient(135deg, rgb(var(--c) / .15), rgb(var(--c) / .1));
  }
  .stat-label > .msi { position: absolute; left: 16px; top: 0; bottom: 0; margin: auto; border-radius: 16px; }
  .g-stats > :nth-child(1) .msi { --c: 18 184 134; --ct: #38d9a9; }
  .g-stats > :nth-child(2) .msi, #dIncidents-card .msi { --c: 250 82 82; --ct: #ff8787; }
  .g-stats > :nth-child(3) .msi { --c: 253 126 20; --ct: #ffa94d; }
  .g-stats > :nth-child(4) .msi { --c: 34 139 230; --ct: #4dabf7; }
  .ev-kind { width: 34px; height: 34px; } .ev-kind .msi { font-size: 18px; }
  .ev-kind.down, .ev-kind.auth_fail { --c: 250 82 82; --ct: #ff8787; }
  .ev-kind.up { --c: 18 184 134; --ct: #38d9a9; }

  .stat { position: relative; min-height: 98px; justify-content: center; padding: 14px 16px 14px 76px; }
  .stat-label { display: block; font-size: 14px; line-height: 1.4; letter-spacing: .01em; color: var(--d2); }
  .stat-value { margin: 0; font-size: 20px; line-height: 1.2; font-weight: 700; color: #fff; letter-spacing: 0; }
  .stat-sub { margin-top: 2px; font-size: 12px; }
  .mini { padding: 10px 14px; } .mini .stat-label { font-size: 13px; } .mini-value { font-size: 16px; margin-top: 2px; color: #fff; }
  .card-title, .group-title { font-size: 18px; font-weight: 600; gap: 16px; margin: 0; }
  .tab-pane .group-title:not(.flush), .g-detail .group-title { padding-bottom: 16px; border-bottom: 1px solid rgb(72 79 88 / .3); }
  .hint { font-size: 13px; }
  .chart, .steps, .note, .code, .times-ed, .flag-pop { border: 1px solid var(--brd); border-radius: 8px; background: rgb(255 255 255 / .02); }

  /* ---------- monitor rows: node cards ---------- */
  #nodes > .list { gap: 8px; border-radius: 0; overflow: visible; }
  .mon-row {
    --g: 107 114 128; padding: 12px 16px; border: 1px solid rgb(var(--g) / .3); border-radius: 8px;
    background: linear-gradient(135deg, rgb(var(--g) / .15), var(--d7)) !important; transition: border-color .15s;
  }
  .mon-row:has(.st-up) { --g: 45 212 191; } .mon-row:has(.st-down) { --g: 239 68 68; } .mon-row:has(.st-wait) { --g: 245 158 11; } .mon-row.is-off { --g: 107 114 128; }
  .mon-row:hover { border-color: #339af0; }
  .mon-row.is-sel { border-color: var(--cyan); }
  .mon-row.dragging { border-color: #4dabf7; border-radius: 8px; box-shadow: 0 12px 32px rgb(0 0 0 / .4); }
  .mon-row .t1 { font-size: 16px; font-weight: 600 !important; }
  .flag-box { border-radius: 8px; }
  .mon-row .flag-box { width: 34px; height: 34px; }
  .flag-box[class*="st-"] { border: 1px solid var(--st); background: transparent; color: var(--st); }
  .flag-box img { background: var(--d6); }
  .st-dot { width: 60%; height: 60%; border-radius: 0; box-shadow: none; -webkit-mask: var(--pulse) center / contain no-repeat; mask: var(--pulse) center / contain no-repeat; }
  .st-down .st-dot { -webkit-mask-image: var(--warnc); mask-image: var(--warnc); }
  .beats { height: 22px; } .beats i, .bars i { border-radius: 2px; }
  .beats i.ok, .bars i.ok { background: #12b886; } .beats i.neg, .bars i.neg { background: #fa5252; } .bars i.warn { background: #fab005; }
  .addr { border-radius: 4px; box-shadow: none; } .addr > * { font-size: 13px; color: var(--d2); opacity: 1; } .addr > :hover { color: #228be6; background: none; }
  .tpill { border: 1px solid var(--cyan); background: none; border-radius: 6px; padding: 1px 7px; font-size: 11px; font-weight: 700; text-transform: uppercase; }

  /* outline badges */
  .badge-status, .pill, .chk { height: 26px; border: 1px solid currentColor; border-radius: 8px; background: none !important; font-size: 12px; font-weight: 700; letter-spacing: .25px; }
  .badge-status { text-transform: uppercase; color: var(--d1); } .mon-row > .badge-status { width: 128px; }
  .badge-status.online { color: var(--teal); } .badge-status.offline { color: var(--red); }
  .pill.p-info { color: #4dabf7; } .pill.p-muted { color: #9775fa; }

  /* ---------- buttons ---------- */
  .btn, .tool-btn { height: 36px; padding: 0 18px; border-radius: 8px; font-size: 14px; font-weight: 600; letter-spacing: 0; transition: all .2s ease; }
  .btn::after { content: none; }
  .btn:active { transform: translateY(1px); }
  .btn-sm { padding: 0 14px; }
  .btn .msi { font-size: 18px; }
  .btn-tonal, .btn-secondary, .btn-outlined, .tool-btn { --c: 134 142 150; color: var(--d0); border: 1px solid rgb(var(--c) / .3); background: linear-gradient(135deg, rgb(var(--c) / .15), rgb(73 80 87 / .1)); box-shadow: none; }
  .btn-tonal:hover, .btn-secondary:hover, .tool-btn:hover { background: rgb(134 142 150 / .25); }
  .btn-primary, #selBtn.on, .tool-btn.active { color: #3bc9db; border: 1px solid rgb(21 170 191 / .3); background: linear-gradient(135deg, rgb(21 170 191 / .15), rgb(16 152 173 / .1)); }
  .btn-primary:hover { background: rgb(21 170 191 / .25); }
  .btn-text, .btn-ghost { padding: 0 14px; color: var(--d1); background: none; } .btn-text:hover { background: rgb(134 142 150 / .12); }
  .btn-icon { width: 36px; padding: 0; color: var(--d1); border: 1px solid var(--d4); background: none; }
  .btn-icon:hover { background: rgb(134 142 150 / .1); }
  .btn-icon.btn-danger { border-color: rgb(250 82 82 / .6); }
  .tool-btn { padding: 0 14px; box-sizing: border-box; }

  .tabs { gap: 8px; flex-wrap: wrap; padding: 0 0 16px !important; }
  .tab-nav-btn { height: 40px; padding: 0 16px; border: 1px solid var(--brd); border-radius: 8px; background: rgb(255 255 255 / .02); box-shadow: none; color: var(--d0); font-size: 14px; }
  .tab-nav-btn:hover { background: var(--d5); border-color: var(--d4); }
  .tab-nav-btn.active { color: var(--cyan); border-color: rgb(21 170 191 / .3); background: rgb(21 170 191 / .12); }
  .tab-nav-btn[data-port] { height: 32px; padding: 0 12px; font-size: 13px; }
  .segmented { gap: 0; padding: 4px; width: max-content; max-width: 100%; border-radius: 8px; background: var(--d6); }
  .poll-interval-btn { height: 30px; padding: 0 12px; border: 1px solid transparent; border-radius: 8px; background: none; box-shadow: none; color: var(--d2); font-size: 14px; }
  .poll-interval-btn.active { color: var(--cyan); border-color: rgb(21 170 191 / .3); background: rgb(21 170 191 / .12); }

  /* ---------- fields ---------- */
  .tf > label { font-size: 14px; font-weight: 500; color: var(--d0); padding: 0; }
  .tf-input, .tf-split, .mon-search, .mon-sort { height: 36px; border: 1px solid var(--d4); border-radius: 8px; background: var(--d6); box-shadow: none !important; transition: border-color .1s ease; }
  .tf-input { padding: 0 12px; font-size: 14px; }
  .tf-input.mono { font-size: 14px; }
  textarea.tf-input { border-radius: 8px; }
  .tf-input:focus, .tf-split:focus-within, .mon-search:focus-within, .mon-sort:focus-within { border-color: #0c8599; }
  .tf-split .tf-input { height: 34px; border: 0; background: none; } .tf-split .tf-port { height: 22px; border-radius: 0; border-left: 1px solid var(--d4); }
  .tf-suffix, .tf-select-icon { bottom: 8px; right: 12px; }
  .time-row .tf-input { height: 36px; }
  .mon-search input, .mon-sort { font-size: 14px; }
  ::placeholder { color: var(--d3) !important; }
  .check input, .choice input[type=radio] { background: var(--d6); border-radius: 4px; box-shadow: inset 0 0 0 1px var(--d4); }
  .choice input[type=radio] { border-radius: 50%; }
  .check input:checked { background: #0c8599; }
  .choice { border: 1px solid var(--brd); border-radius: 8px; } .choice:has(input:checked) { border-color: #0c8599; box-shadow: none; }
  .sel-box { width: 20px; height: 20px; border-radius: 4px; box-shadow: inset 0 0 0 1px var(--d4); } .is-sel .sel-box { background: #0c8599; }
  .switch { width: 46px; height: 24px; border-radius: 8px; background: var(--d5); box-shadow: none; transition: background-color .15s; }
  .switch::after, .switch:checked::after { top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 6px; background: #fff; transition: left .15s ease; }
  .switch:checked { background: #0c8599; } .switch:checked::after { left: 25px; }

  /* ---------- lists and tables ---------- */
  .list { gap: 0; border-radius: 0; }
  .list > * { background: none; }
  .row-toggle { padding: 12px 0; font-weight: 500; }
  .backup-row { padding: 12px 0; }
  .list > .row-toggle + .row-toggle, .backup-row + .backup-row { border-top: 1px solid rgb(72 79 88 / .4); }
  .kv-list { gap: 6px; } .kv { border: 1px solid var(--brd); border-radius: 8px; } .kv-k { font-size: 13px; } .kv-v { font-size: 13px; }
  .table { font-size: 14px; } .table th { font-size: 14px; font-weight: 700; color: var(--d0); } .table td { border-color: var(--d5); }
  .table tbody tr:hover td { background: var(--d5); }

  /* ---------- modal, menu, toast ---------- */
  .modal-overlay { background: rgb(0 0 0 / .6); }
  .modal-box { border: 1px solid var(--brd); border-radius: 8px; background: var(--d7); animation: fade .2s ease; }
  .modal-head { padding: 12px 20px; background: rgb(22 27 35 / .95); border-bottom: 1px solid rgb(255 255 255 / .06); }
  .modal-head .h3 { font-size: 16px; } .modal-head .btn-icon { border: 0; }
  .modal-body { padding: 16px 20px 20px; } .modal-foot { padding: 12px 20px; border-top: 1px solid rgb(255 255 255 / .06); }
  .sort-menu { padding: 4px; border: 1px solid var(--d4); border-radius: 8px; background: var(--d6); box-shadow: 0 8px 32px rgb(0 0 0 / .4), 0 2px 8px rgb(0 0 0 / .2); }
  .sort-opt { padding: 7px 12px; border-radius: 8px; } .sort-opt + .sort-opt { border: 0; } .sort-opt:hover, .sort-opt.sel { background: var(--d5); } .sort-opt .msi { color: var(--cyan); }
  .bulk-bar { top: calc(var(--head) + 8px); border-radius: 8px; border: 1px solid var(--d4); background: var(--d6); }
  .toasts { left: auto; right: 16px; top: 16px; bottom: auto; transform: none; align-items: flex-end; }
  .toast-pill { position: relative; min-width: 280px; padding: 14px 16px 14px 28px; border: 1px solid var(--d4); border-radius: 8px; background: var(--d6); color: #fff; font-size: 14px; }
  .toast-pill .led { position: absolute; left: 10px; top: 8px; bottom: 8px; width: 6px; height: auto; border-radius: 8px; } .toast-pill .led-on { background: #12b886; } .toast-pill .led-off { background: #fa5252; }
  .style-card { border-radius: 8px; border: 1px solid var(--brd); } .style-card.active { border-color: var(--cyan); box-shadow: none; }
  #themes { display: none; }

  /* sign-in page: no card, big name over the form */
  .login { border: 0; background: none; width: min(400px, 100%) !important; }
  .login .brand-big { font: 700 34px/1.3 Unbounded, sans-serif; color: #fff; }
  .login .empty-icon { width: 56px; height: 56px; margin: 0 !important; background: none; color: #22b8cf; } .login .empty-icon img { background: none !important; object-fit: contain !important; border-radius: 0; }
  .login .empty-icon img + .msi { visibility: hidden; }
  .login .btn { height: 36px !important; color: #fff; border: 1px solid var(--d4); background: var(--d6); } .login .btn:hover { background: var(--d5); }

  /* the menu has two places here: the row under the header (bottom / top) or the sidebar (left / right) */
  #navSeg [data-nav="bottom"] { display: none; }
  &[data-nav="bottom"] #navSeg [data-nav="top"] { color: var(--cyan); border-color: rgb(21 170 191 / .3); background: rgb(21 170 191 / .12); }
  &[data-nav] .dock { bottom: auto; }
  @media (min-width: 1024px) { .g-stats { grid-template-columns: repeat(5, 1fr); } }
  /* very wide screens: one 64px row, content inset, as in the original */
  @media (min-width: 2048px) { .main { padding: 16px 10vw 0; } }

  /* ---------- sidebar ---------- */
  .dock-in .rw-brand { display: none; }
}

/* sidebar: the menu is left / right on a desktop, or the burger menu on a phone */
@media (min-width: 900px) {
  html[data-style="remna"]:is([data-nav="left"], [data-nav="right"]) { --head: 64px; }
  html[data-style="remna"][data-nav="left"] body { padding: 0 0 32px 312px; }
  html[data-style="remna"][data-nav="right"] body { padding: 0 312px 32px 0; }
  html[data-style="remna"]:is([data-nav="left"], [data-nav="right"]) {
    .topbar { margin-bottom: 0; } .topbar .flex.items-center.gap-3 > * { display: none; } .topbar .app-sub { display: flex; }
    .topbar .flex.items-center.gap-3 > .min-w-0 { display: block; } .topbar .app-title { display: none; }
    .dock { top: 12px; bottom: 12px; width: 300px; transform: none; }
  }
  html[data-style="remna"][data-nav="left"] .dock { left: 12px; right: auto; }
  html[data-style="remna"][data-nav="right"] .dock { right: 12px; left: auto; }
}
@media (max-width: 899px) {
  html[data-style="remna"] {
    --head: 64px;
    .topbar, &[data-nav="top"] .topbar { margin-bottom: 0; }
    .main { padding: 16px 16px 0; }
    .rw-burger { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 0; background: none; color: var(--d0); cursor: pointer; }
    .rw-burger i, .rw-burger i::before, .rw-burger i::after { content: ""; display: block; width: 24px; height: 2px; border-radius: 4px; background: currentColor; }
    .rw-burger i { position: relative; } .rw-burger i::before { position: absolute; top: -8px; } .rw-burger i::after { position: absolute; top: 8px; }
    .topbar #brandBox, .topbar .app-title { display: none; }
    &[data-nav] .dock { inset: 12px auto 12px 12px; width: 300px; max-width: calc(100vw - 24px); z-index: 48; transform: translateX(calc(-100% - 24px)); visibility: hidden; transition: transform .3s ease-in-out, visibility .3s; }
    &[data-nav].rw-open .dock { transform: none; visibility: visible; }
    &.rw-open .topbar { z-index: 47; } /* the dimmer under the open menu */
    &.rw-open .topbar::after { content: ""; position: fixed; inset: 0; background: rgb(0 0 0 / .5); }
    .section-head { padding: 12px; }
    .toasts { left: 16px; max-width: none; width: auto; }
    .modal-box { border-radius: 8px 8px 0 0; animation: fade .2s ease; }
    .stat { padding: 12px 12px 12px 64px; } .stat-label > .msi { left: 10px; } .g-stats { grid-template-columns: 1fr; gap: 10px; } .g-stats > :last-child { grid-column: auto; }
    .stat { min-height: 84px; }
  }
}
@media (min-width: 480px) and (max-width: 899px) { html[data-style="remna"] .g-stats { grid-template-columns: 1fr 1fr; } }

/* what both sidebars look like; remna.js sets the class */
html[data-style="remna"].rw-side {
  .dock-in { flex-direction: column; height: 100%; gap: 1px; padding: 16px; border: 0; border-radius: 16px; background: radial-gradient(circle at 20% 20%, rgb(6 182 212 / .1), transparent 50%), linear-gradient(135deg, var(--d8), var(--d7)); box-shadow: 0 1px 1px rgb(0 0 0 / .075), 0 4px 4px rgb(0 0 0 / .075), 0 16px 16px rgb(0 0 0 / .075); }
  .dock-in .rw-brand { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 4px 0 12px; margin-bottom: 20px; border-bottom: 1px solid rgb(255 255 255 / .06); font: 700 18px/1.4 Unbounded, sans-serif; color: #fff; }
  .rw-brand b { font-weight: inherit; color: #22b8cf; } .rw-brand .msi { font-size: 32px; color: #22b8cf; } .rw-brand img { width: 30px; height: 30px; object-fit: contain; } .rw-brand img + .msi { display: none; }
  .rw-brand::after { content: ""; position: absolute; left: 16px; right: 16px; bottom: 0; height: 1px; background: linear-gradient(90deg, transparent, rgb(6 182 212 / .3), transparent); }
  .di { flex: none; justify-content: flex-start; gap: 12px; width: calc(100% - 8px); height: 40px; padding: 0 12px; color: var(--d0); border: solid transparent; border-width: 0 3px; border-radius: 8px; transition: all .2s cubic-bezier(.4, 0, .2, 1); }
  .di .lb, .di.on .lb { font-size: 14px; font-weight: 400; } .di .msi { font-size: 20px; }
  .di:hover { transform: translateX(2px); background: linear-gradient(135deg, transparent, rgb(6 182 212 / .05) 50%, transparent); }
  .di.on { transform: translateX(2px); text-shadow: none; border-color: var(--cyan); background: linear-gradient(135deg, rgb(6 182 212 / .15), rgb(6 182 212 / .1)); }
  .di.on::after { content: none; }
}

.style-pic.rw { background: #161b22; }
.style-pic.rw .p-card { top: 40px; height: 48px; border-radius: 6px; border: 1px solid rgb(45 212 191 / .3); background: linear-gradient(135deg, rgb(45 212 191 / .15), #161b22); }
.style-pic.rw .p-dock { left: 0; bottom: auto; top: 0; width: 100%; height: 28px; margin: 0; border-radius: 0; background: none; border-bottom: 1px solid #484f58; }
.style-pic.rw .p-on { left: 12px; bottom: auto; top: 26px; width: 22%; height: 2px; margin: 0; border-radius: 2px; background: #3bc9db; }
````

### `looks.css`

````css
/* What all looks with fixed colours but Remnawave have in common. Loaded before mc.css, gh.css, tg.css and apps.css. */

html:is([data-style="mc"], [data-style="gh"], [data-style="tg"], [data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) {
  color-scheme: dark;
  /* colours are fixed: no wallpaper, no Christmas scene, no themes */
  #wall, .blob, .rw-brand, #themes, #navSeg [data-nav="bottom"], .rw-hide { display: none; }
  .rw-only:not(.rw-brand) { display: revert; }
  * { scrollbar-color: inherit; }
}
html:is([data-style="gh"], [data-style="tg"], [data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) body:is(*)::before, html:is([data-style="gh"], [data-style="tg"], [data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) body:is(*)::after { content: none; }

/* own icon set, drawn over the hidden ligature text (see remna.js) */
html:is([data-style="mc"], [data-style="gh"], [data-style="mi"]) {
  .msi[data-i] { text-indent: 9em; }
  .msi[data-i]:where(:not(.tf-select-icon)) { position: relative; }
  .msi[data-i]::before { content: ""; position: absolute; inset: 0; margin: auto; width: 1em; height: 1em; background: currentColor; -webkit-mask: var(--ph) center / contain no-repeat; mask: var(--ph) center / contain no-repeat; }
}

/* phone: the menu is a drawer on the left, as in both the GitHub and the Telegram app window */
@media (max-width: 899px) {
  html:is([data-style="gh"], [data-style="tg"], [data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"])[data-nav] {
    .dock { inset: 0 auto 0 0; width: 290px; max-width: 84vw; z-index: 48; transform: translateX(-105%); visibility: hidden; transition: transform .2s ease-out, visibility .2s; }
    &.rw-open .dock { transform: none; visibility: visible; }
    &.rw-open .topbar { z-index: 47; } &.rw-open .topbar::after { content: ""; position: fixed; inset: 0; background: rgb(0 0 0 / .5); }
    .dock-in { flex-direction: column; align-items: stretch; justify-content: flex-start; height: 100%; gap: 2px; padding: 0 8px 12px; border: 0; border-radius: 0; background: var(--surface); }
    .rw-brand { display: flex; align-items: center; gap: 12px; margin: 0 -8px 8px; padding: 16px; border-bottom: 1px solid var(--line); font-size: 15px; font-weight: 600; }
    .rw-brand img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; } .rw-brand img + .msi { display: none; } .rw-brand b { font-weight: inherit; } .rw-brand .msi { font-size: 28px; }
    .di { flex: none; flex-direction: row; justify-content: flex-start; gap: 16px; width: 100%; height: 44px; padding: 0 14px; border-radius: 6px; }
    .di .lb, .di.on .lb { font-size: 14px; } .di.on::after { content: none; } .di.on { background: var(--s3); }
    .modal-box { border-radius: 12px 12px 0 0; }
  }
}
````

### `mc.css`

````css
/* Fourth look: "Minecraft", after minecraft.net. On when <html data-style="mc">.
   Colours, sizes and the bevelled buttons follow that site; the pixel font (Tiny5, OFL),
   icons (pixelarticons, MIT) and the background are free or our own. Nothing from Mojang is used.
   Colours are fixed here, so themes do not apply. */

html[data-style="mc"] {
  --k0: #171615; --k1: #262423; --k2: #3d3938; --k3: #6b6562; --green: #3c8527; --lime: #6cc349; --gold: #ffc42b;
  --primary: #6cc349; --on-primary: #fff; --bg: #171615; --surface: #262423;
  --text: #fff; --text-2: #d0c5c0; --muted: #b1a8a4; --t3: #b1a8a4;
  --ok: #6cc349; --warn: #ffc42b; --neg: #ff6b5e; --rx: #6cc349; --tx: #6b6562; --rx-fill: rgb(60 133 39 / .35);
  --s1: #262423; --s2: #1e1c1b; --s3: #3d3938; --ok-soft: #1d3f13; --neg-soft: #4c1712;
  --primary-cont: #2a641c; --on-primary-cont: #fff; --outline: #6b6562; --line: #3d3938; --hair: #3d3938; --scheme-shadow: rgb(0 0 0 / .5);
  --r: 0; --r-in: 0; --r-btn: 0; --ease: steps(3);
  --font: "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif; --px: "Tiny5", "Noto Sans", sans-serif; --mono: var(--font);
  --bevel: inset 0 4px 0 var(--k3), inset -4px 0 0 var(--k3);
  --head: 80px;
  scrollbar-color: var(--k3) var(--k0);

  /* square corners everywhere: the one thing every element of that site shares */
  *, *::before, *::after { border-radius: 0 !important; }

  /* ---------- background: dark, with gold light and sparks at the bottom ---------- */
  body { background: var(--k0); font-size: 14px; line-height: 1.6; padding: 0 0 64px; }
  body::before {
    content: ""; position: fixed; inset: 0; z-index: -2; height: auto; pointer-events: none; animation: none; filter: none;
    background: linear-gradient(transparent 55%, rgb(147 117 40 / .18) 78%, rgb(147 117 40 / .75)), var(--k1);
  }
  body::after {
    --y: linear-gradient(#fff27a, #fff27a); --g: linear-gradient(#a3913f, #a3913f);
    content: ""; position: fixed; inset: auto 0 0; z-index: -1; height: 46vh; pointer-events: none;
    background: var(--y) 5% 46% / 8px 8px, var(--g) 13% 78% / 6px 6px, var(--y) 21% 62% / 8px 8px, var(--g) 29% 24% / 4px 4px, var(--y) 38% 84% / 5px 5px, var(--g) 47% 38% / 6px 6px, var(--g) 56% 70% / 4px 4px, var(--y) 64% 52% / 8px 8px, var(--y) 73% 88% / 5px 5px, var(--g) 81% 30% / 8px 8px, var(--g) 88% 66% / 5px 5px, var(--y) 95% 44% / 8px 8px;
    background-repeat: no-repeat; animation: mc-sparks 4s steps(8) infinite alternate;
  }
  h1, h2, h3, .t1 { color: #fff; }
  .mono { font-family: var(--font); }
  .link, a.hint { color: var(--lime); }

  /* ---------- header: 80px bar, menu in the same row ---------- */
  .wrap { max-width: 1400px; padding: 0 24px; }
  .main { padding-top: 64px; }
  .topbar { height: 80px; margin: 0; background: rgb(38 36 35 / .94); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); box-shadow: 0 4px 0 rgb(0 0 0 / .25); border-bottom: 1px solid #000; }
  #brandBox { display: none; }
  .topbar .app-title { font: 400 34px/1 var(--px); letter-spacing: 0; text-transform: uppercase; color: #d0c5c0; text-shadow: 0 2px 0 #8c8480, 0 4px 0 #000, 2px 4px 0 #000, -2px 2px 0 #000; }
  .topbar .app-sub { font-size: 11px; font-weight: 700; margin-top: 7px; color: var(--text-2); text-transform: uppercase; }
  .led { width: 8px; height: 8px; }
  .topbar .btn-icon { width: 40px; height: 36px; border: 2px solid var(--green); background: none; color: var(--lime); box-shadow: none; }
  .topbar .btn-icon:hover { background: var(--green); color: #fff; }

  .dock { left: max(0px, (100vw - 1400px) / 2); right: auto; top: 0; bottom: auto; width: auto; margin-left: 300px; transform: none; z-index: 41; }
  .dock-in { height: 80px; padding: 0; gap: 34px; align-items: center; background: none; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .di { flex: none; flex-direction: row; gap: 8px; height: 38px; padding: 0; color: #fff; background: none !important; box-shadow: none !important; transition: none; }
  .di .lb, .di.on .lb { font-size: 12px; font-weight: 700; text-transform: uppercase; }
  .di .msi { font-size: 18px; }
  .di:hover, .di.on { color: var(--lime); }
  .di.on::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: var(--lime); }
  &[data-nav="top"] .topbar { margin: 0; }

  /* ---------- page title: gold pixel letters on a panel with blocks on top ---------- */
  .section { margin-top: 0; scroll-margin-top: 110px; }
  .section-head { position: relative; align-items: center; gap: 14px 16px; margin: 0 0 24px; padding: 24px; background: var(--k0); border-top: 4px solid var(--k2); }
  .section-head::before, .section-head::after { content: ""; position: absolute; right: 88px; bottom: 100%; width: 44px; height: 40px; margin-bottom: 4px; background: var(--k0); border-top: 4px solid var(--k2); pointer-events: none; }
  .section-head::after { right: 0; }
  .h2 { font: 400 38px/1.05 var(--px); letter-spacing: 0; text-transform: uppercase; color: var(--gold); background: linear-gradient(#fff27a, #ffc42b) text; -webkit-text-fill-color: transparent; }
  .h2-meta { font: 400 26px var(--px); -webkit-text-fill-color: var(--text-2); }
  .h3, .card-title, .group-title { font: 400 23px/1.25 var(--px); letter-spacing: .02em; color: #fff; }
  .card-title, .group-title { gap: 14px; }
  #monitor .h2 { font-size: 30px; text-transform: none; }

  /* ---------- panels ---------- */
  .card, .card-plain { background: var(--k1); box-shadow: var(--bevel); }
  .g-stats { gap: 16px; }
  /* inventory slot */
  .stat-label > .msi, .card-title > .msi, .group-title > .msi, .flag-box, .ev-kind {
    width: 40px; height: 40px; display: grid; place-items: center; flex: none; font-size: 24px; color: var(--lime);
    background: #2b2827; box-shadow: inset 3px 3px 0 #0d0c0b, inset -3px -3px 0 #6b6562;
  }
  .ev-kind { width: 34px; height: 34px; color: var(--gold); } .ev-kind .msi { font-size: 18px; }
  .ev-kind.up { color: var(--ok); } .ev-kind.down, .ev-kind.auth_fail { color: var(--neg); }
  .g-stats > :nth-child(2) .msi { color: var(--neg); } .g-stats > :nth-child(3) .msi { color: var(--gold); } .g-stats > :nth-child(4) .msi { color: #5fd3e8; } .g-stats > :nth-child(5) .msi { color: #ff9d3b; }
  .stat { padding: 20px 20px 18px; }
  .stat-label { font-size: 13px; font-weight: 700; color: var(--text-2); gap: 12px; }
  .stat-value { font: 400 38px/1.1 var(--px); letter-spacing: 0; color: var(--gold); margin-top: 12px; }
  .stat-sub, .hint { font-size: 12px; color: var(--muted); }
  .mini { background: var(--k2); box-shadow: inset 0 -4px 0 #262423; } .mini .stat-label { font-size: 12px; } .mini-value { font: 400 21px/1.2 var(--px); color: #fff; }
  .chart, .steps, .note, .code, .times-ed, .flag-pop { background: #111; box-shadow: inset 0 0 0 2px var(--k2); }
  .kv { background: var(--k2); } .kv-list { gap: 2px; } .kv-k, .kv-v { font-size: 13px; }

  /* ---------- monitor rows: the accordion list of the site ---------- */
  #nodes > .list { gap: 0; overflow: visible; }
  .mon-row { --st: var(--k3); padding: 16px 20px; background: var(--k1); border-bottom: 4px solid #000; box-shadow: inset 0 4px 0 var(--k2), inset 6px 0 0 var(--st); }
  .mon-row:has(.st-up) { --st: var(--green); } .mon-row:has(.st-down) { --st: #c5281c; } .mon-row:has(.st-wait) { --st: var(--gold); } .mon-row.is-off { --st: var(--k3); }
  .mon-row:hover { background: var(--k2); box-shadow: inset 0 4px 0 var(--k3), inset 6px 0 0 var(--st); }
  .mon-row.is-sel { background: #22381b; }
  .mon-row.dragging { background: var(--k2); box-shadow: 0 0 0 2px #fff, 0 16px 0 rgb(0 0 0 / .35); }
  .mon-row .t1 { font: 400 20px/1.2 var(--px) !important; letter-spacing: .02em; }
  .mon-row .flag-box { width: 46px; height: 46px; }
  .flag-box img { inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); background: #2b2827; image-rendering: pixelated; }
  /* a block: lit top, shaded bottom */
  .st-dot { width: 22px; height: 22px; background: linear-gradient(color-mix(in srgb, var(--st) 60%, #fff) 0 5px, var(--st) 5px 17px, color-mix(in srgb, var(--st) 60%, #000) 17px); box-shadow: 0 0 0 2px #000; }
  .flag-box.st-down { --st: #e03a2c !important; }
  .beats { gap: 2px; height: 22px; } .beats i { background: #111; } .beats i, .bars i { box-shadow: inset 0 3px 0 rgb(255 255 255 / .28), inset 0 -3px 0 rgb(0 0 0 / .3); }
  .beats i.ok, .bars i.ok { background: #52a535; } .beats i.neg, .bars i.neg { background: #d8392b; }
  .tpill { color: var(--k0); background: var(--lime); font-weight: 800; text-transform: uppercase; }
  .addr { box-shadow: inset 0 0 0 2px var(--k3); } .addr > * { font-size: 12px; } .addr-port { border-left-width: 2px; border-color: var(--k3); }
  .pill, .badge-status, .chk { height: 28px; font-size: 12px; font-weight: 700; color: #fff !important; background: var(--k3); box-shadow: inset 0 3px 0 rgb(255 255 255 / .18), inset 0 -3px 0 rgb(0 0 0 / .28); }
  .pill.p-ok, .badge-status.online, .chk { background: var(--green); } .pill.p-neg, .badge-status.offline, .chk.neg { background: #b3271b; }
  .pill.p-warn { background: #b87700; } .pill.p-info { background: #2379a8; } .pill.p-muted { background: #7546b3; }
  .badge-status .led { background: #fff !important; }

  /* ---------- buttons ---------- */
  .btn, .tool-btn, .poll-interval-btn, .tab-nav-btn {
    --b: #6b6562; --hi: #8c8480; --lo: #48423f;
    height: 46px; padding: 0 18px; border: 2px solid #000; color: #fff; background: var(--b); box-shadow: inset 0 4px 0 var(--hi), inset 0 -4px 0 var(--lo);
    font: 800 13px var(--font); letter-spacing: .03em; text-transform: uppercase; transition: none;
  }
  .btn::after { content: none; }
  .btn:hover, .tool-btn:hover, .poll-interval-btn:hover, .tab-nav-btn:hover { background: color-mix(in srgb, var(--b) 86%, #fff); color: #fff; }
  .btn:active, .tool-btn:active { transform: none; box-shadow: inset 0 4px 0 var(--lo), inset 0 -4px 0 var(--hi); }
  .btn:focus-visible, .tool-btn:focus-visible, .poll-interval-btn:focus-visible, .tab-nav-btn:focus-visible, .di:focus-visible, .style-card:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .btn-sm, .tool-btn { height: 40px; padding: 0 14px; font-size: 12px; }
  .btn-primary, #selBtn.on, .tool-btn.active, .poll-interval-btn.active, .tab-nav-btn.active { --b: #3c8527; --hi: #52a535; --lo: #2a641c; }
  .btn .msi, .tool-btn .msi { font-size: 18px; color: inherit; }
  .btn-text, .btn-ghost { background: none; border-color: transparent; box-shadow: none; color: var(--lime); }
  .btn-text:hover { background: none; color: #86d562; text-decoration: underline; text-underline-offset: 4px; }
  .btn-icon { width: 40px; height: 40px; padding: 0; }
  .btn-icon.btn-danger, .btn-danger:not(.btn-text) { --b: #b3271b; --hi: #e05345; --lo: #79160d; color: #fff !important; } .btn-danger:hover { background: #d8392b !important; } .btn-text.btn-danger:hover { background: none !important; }
  .tool-btn { box-sizing: border-box; }
  .segmented, .tabs { gap: 0; }
  .tabs { padding: 0 0 24px !important; }
  .poll-interval-btn { height: 40px; padding: 0 14px; font-size: 12px; } .tab-nav-btn { height: 44px; }
  .poll-interval-btn + .poll-interval-btn, .tab-nav-btn + .tab-nav-btn { margin-left: -2px; }
  .tab-nav-btn[data-port] { height: 34px; margin: 0; padding: 0 10px; font-size: 11px; } #fPortPresets { gap: 6px; }

  /* ---------- fields ---------- */
  .tf > label { font-size: 13px; font-weight: 700; color: var(--text-2); padding: 0; }
  .tf-input, .tf-split, .mon-search, .mon-sort { height: 46px; background: #111; border: 2px solid var(--k3); box-shadow: none !important; transition: none; font-size: 15px; }
  .tf-input:hover, .mon-search:hover, .mon-sort:hover { border-color: #8c8480; }
  .tf-input:focus, .tf-split:focus-within, .mon-search:focus-within, .mon-sort:focus-visible { border-color: #fff; }
  .tf-input.mono { font-size: 15px; } textarea.tf-input { font-size: 13px; }
  .tf-split .tf-input { height: 42px; border: 0; background: none; } .tf-split .tf-port { height: 26px; border-left: 2px solid var(--k3); }
  .tf-suffix, .tf-select-icon { bottom: 13px; } .time-row .tf-input { height: 46px; }
  .check input, .choice input[type=radio], .sel-box { background: #111; box-shadow: inset 0 0 0 2px var(--k3); }
  .check input:checked, .is-sel .sel-box { background: var(--green); box-shadow: inset 0 0 0 2px #86d562; }
  .choice { background: var(--k2); } .choice:has(input:checked) { box-shadow: inset 0 0 0 2px var(--lime); } .choice input[type=radio]:checked { background: var(--lime); box-shadow: inset 0 0 0 5px #111, 0 0 0 2px var(--lime); }
  .switch { width: 56px; height: 28px; border: 2px solid #000; background: #6b6562; box-shadow: inset 0 4px 0 #48423f; transition: none; }
  .switch::after, .switch:checked::after { top: -2px; left: -2px; width: 28px; height: 28px; box-sizing: border-box; border: 2px solid #000; background: #d0c5c0; box-shadow: inset 0 3px 0 #fff, inset 0 -4px 0 #8c8480; transition: left 120ms steps(3); }
  .switch:checked { background: var(--green); box-shadow: inset 0 4px 0 #2a641c; } .switch:checked::after { left: 26px; }

  /* ---------- lists, tables, menus, windows ---------- */
  .list { gap: 0; } .list > :not(.mon-row) { background: none; }
  .row-toggle { padding: 14px 2px; font-weight: 600; } .backup-row { padding: 14px 2px; }
  .list > .row-toggle + .row-toggle, .backup-row + .backup-row { border-top: 2px solid var(--k2); }
  .table { font-size: 13px; } .table td { border-top: 2px solid var(--k2); } .table tbody tr:hover td { background: var(--k2); }
  .modal-overlay { background: rgb(0 0 0 / .72); }
  .modal-box { background: var(--k1); border: 2px solid #000; box-shadow: var(--bevel); animation: none; padding-top: 4px; padding-right: 4px; }
  .modal-head .h3 { font-size: 26px; } .modal-foot { gap: 12px; }
  .sort-menu { padding: 0; background: var(--k2); border: 2px solid #000; box-shadow: none; } .sort-opt + .sort-opt { border-top: 2px solid var(--k1); } .sort-opt:hover, .sort-opt.sel { background: var(--green); } .sort-opt .msi { color: #fff; }
  .bulk-bar { top: 92px; background: var(--k2); border: 2px solid #000; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .toasts { left: auto; right: 0; top: 92px; bottom: auto; transform: none; align-items: flex-end; }
  .toast-pill { min-width: 260px; padding: 16px 22px; background: #212121; color: #fff; border: 2px solid #000; box-shadow: inset 0 0 0 3px #555; font: 400 18px var(--px); animation: mc-toast .3s steps(6); }
  .toast-pill .led { width: 14px; height: 14px; box-shadow: 0 0 0 2px #000; }
  .style-card { background: var(--k2); border: 2px solid #000; } .style-card.active { border-color: var(--lime); box-shadow: none; } .style-card b { font: 400 19px var(--px); }

  &[data-nav="bottom"] #navSeg [data-nav="top"] { --b: #3c8527; --hi: #52a535; --lo: #2a641c; }

  /* ---------- sign-in ---------- */
  .login { padding: 32px 28px 28px !important; }
  .login .empty-icon { display: none; }
  .login .brand-big { font: 400 44px/1 var(--px); text-transform: uppercase; color: #d0c5c0; text-shadow: 0 3px 0 #8c8480, 0 6px 0 #000, 3px 6px 0 #000, -3px 3px 0 #000; }

  /* burger: the green hexagon */
  .rw-burger { order: 9; width: 42px; height: 46px; padding: 0; border: 0; place-items: center; background: linear-gradient(#52a535, #2a641c); clip-path: polygon(50% 0, 100% 24%, 100% 76%, 50% 100%, 0 76%, 0 24%); color: #fff; cursor: pointer; }
  .rw-burger i { width: 16px; height: 10px; border: solid #fff; border-width: 2px 0; background: linear-gradient(#fff, #fff) center / 100% 2px no-repeat; }
}
@keyframes mc-sparks { from { transform: translateY(0); opacity: .55; } to { transform: translateY(-24px); opacity: 1; } }
@keyframes mc-toast { from { transform: translateX(100%); } }
.brand-big b { font-weight: inherit; }

/* menu on the left / right: a column of list rows */
@media (min-width: 900px) {
  html[data-style="mc"]:is([data-nav="left"], [data-nav="right"]) {
    .dock { top: 144px; margin: 0; width: 240px; transform: none; }
    .dock-in { flex-direction: column; align-items: stretch; height: auto; gap: 0; background: var(--k1); box-shadow: var(--bevel); padding: 4px 4px 0 0; }
    .di { justify-content: flex-start; height: 60px; gap: 14px; padding: 0 18px; border-bottom: 4px solid #000; }
    .di .lb, .di.on .lb { font: 400 18px var(--px); text-transform: none; }
    .di .msi { font-size: 24px; }
    .di.on { background: var(--k2) !important; color: #fff; } .di.on::after { left: 0; right: auto; top: 0; width: 6px; height: auto; }
  }
  html[data-style="mc"][data-nav="left"] { body { padding: 0 0 64px; } .dock { left: 24px; right: auto; } .main { padding-left: 288px; max-width: none; } .topbar .wrap { max-width: none; } }
  html[data-style="mc"][data-nav="right"] { body { padding: 0 0 64px; } .dock { right: 24px; left: auto; } .main { padding-right: 288px; max-width: none; } .topbar .wrap { max-width: none; } }
}
@media (min-width: 900px) and (max-width: 1080px) { html[data-style="mc"]:not([data-nav="left"], [data-nav="right"]) { .dock { margin-left: 260px; } .dock-in { gap: 20px; } .di .msi { display: none; } } }

/* phone: burger opens the menu under the header */
@media (max-width: 899px) {
  html[data-style="mc"] {
    .rw-burger { display: grid; }
    .topbar .flex.items-center.gap-3 { flex: 1; } .topbar .flex.items-center.gap-3 .rw-burger { order: 9; margin-left: auto; }
    .wrap { padding: 0 16px; } .topbar .app-title { font-size: 27px; }
    &[data-nav] .dock { inset: 80px 0 auto; width: auto; margin: 0; display: none; }
    &[data-nav].rw-open .dock { display: block; }
    .dock-in { flex-direction: column; align-items: stretch; gap: 0; height: auto; background: var(--k1); border-bottom: 4px solid #000; }
    .di { justify-content: flex-start; height: 60px; gap: 14px; padding: 0 20px; border-top: 2px solid var(--k2); } .di .lb, .di.on .lb { font-size: 15px; } .di .msi { font-size: 24px; }
    .di.on { background: var(--k2) !important; } .di.on::after { right: auto; top: 0; width: 6px; height: auto; }
    .h2 { font-size: 32px; } .section-head { padding: 18px 16px; }
    .stat { padding: 16px; } .stat-value { font-size: 32px; } .stat-label { font-size: 12px; white-space: normal; } .stat-label > .msi { width: 34px; height: 34px; font-size: 20px; }
    .mon-row { padding: 14px 12px 14px 18px; }
    .modal-box { border-width: 2px 0 0; }
    .toasts { left: 0; align-items: stretch; width: auto; max-width: none; }
  }
}

.style-pic.mc { background: radial-gradient(#fff27a, #fff27a) 20% 84% / 5px 5px no-repeat, linear-gradient(#ffc42b, #ffc42b) 74% 92% / 4px 4px no-repeat, linear-gradient(transparent 50%, #937528), #262423; }
.style-pic.mc .p-card { top: 34px; height: 32px; border-radius: 0; background: #171615; border-top: 3px solid #6b6562; }
.style-pic.mc .p-dock { left: 0; bottom: auto; top: 0; width: 100%; height: 20px; margin: 0; border-radius: 0; background: #262423; border-bottom: 3px solid #000; }
.style-pic.mc .p-on { left: 12px; bottom: 10px; width: 34%; height: 20px; margin: 0; border-radius: 0; background: #3c8527; box-shadow: inset 0 4px 0 #52a535, inset 0 -4px 0 #2a641c; }
````

### `gh.css`

````css
/* Fifth look: "GitHub", dark. On when <html data-style="gh">.
   Colours and sizes are the public Primer values (@primer/primitives, MIT), icons are Octicons (MIT).
   The GitHub logo is not used. Colours are fixed, so themes do not apply. */

html[data-style="gh"] {
  --c0: #0d1117; --c1: #151b23; --inset: #010409; --ctl: #212830; --ctl-h: #262c36; --brd: #3d444d; --brd-m: #3d444db3; --neutral: #656c7633;
  --blue: #1f6feb; --accent: #4493f8; --green: #238636;
  --primary: #4493f8; --on-primary: #fff; --bg: #0d1117; --surface: #0d1117;
  --text: #f0f6fc; --text-2: #f0f6fc; --muted: #9198a1; --t3: #9198a1;
  --ok: #3fb950; --warn: #d29922; --neg: #f85149; --rx: #4493f8; --tx: #656c76; --rx-fill: #388bfd1a;
  --s1: #0d1117; --s2: #151b23; --s3: #212830; --ok-soft: #2ea04326; --neg-soft: #f851491a;
  --primary-cont: #388bfd1a; --on-primary-cont: #4493f8; --outline: #3d444d; --line: #3d444db3; --hair: #3d444d; --scheme-shadow: #010409cc;
  --r: 6px; --r-in: 6px; --r-btn: 6px; --ease: cubic-bezier(.3, 0, .5, 1);
  --font: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
  --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
  scrollbar-color: #3d444d transparent;

  body { background: var(--c0); font-size: 14px; line-height: 1.5; padding: 0 0 48px; }
  .link, a.hint { color: var(--accent); }
  .mono { font-family: var(--font); }
  :focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }

  /* ---------- repository header: name row, then the tabs ---------- */
  .wrap { max-width: 1280px; padding: 0 32px; }
  .main { padding-top: 24px; }
  .topbar { height: 64px; margin: 0 0 48px; background: var(--inset); -webkit-backdrop-filter: none; backdrop-filter: none; }
  .topbar .wrap { max-width: none; padding: 0 16px; }
  #brandBox { width: 32px; height: 32px; color: #fff; background: none; } #brandBox .msi { font-size: 28px; }
  .topbar .min-w-0:has(> .app-title) { display: flex; align-items: center; }
  .topbar .app-title { font-size: 14px; font-weight: 600; }
  .topbar .app-sub { font-size: 14px; color: var(--text); white-space: nowrap; } .topbar .app-sub::before { content: "/"; margin: 0 2px 0 8px; color: var(--muted); }
  .dock { inset: 64px 0 auto; width: auto; transform: none; z-index: 41; }
  .dock-in { height: 48px; gap: 8px; padding: 0 16px; border-radius: 0; background: var(--inset); border-bottom: 1px solid var(--brd); box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; align-items: center; }
  .di { flex: none; flex-direction: row; gap: 8px; height: 32px; padding: 0 8px; border-radius: 6px; color: var(--text); transition: background-color .12s; }
  .di .msi { font-size: 16px; color: var(--muted); } .di .lb { font-size: 14px; font-weight: 400; } .di.on .lb { font-weight: 600; font-size: 14px; }
  .di:hover { background: var(--neutral); }
  .di.on { background: none; box-shadow: none; } .di.on:hover { background: var(--neutral); }
  .di.on::after { content: ""; position: absolute; left: 0; right: 0; bottom: -8px; height: 2px; border-radius: 6px; background: #f78166; }

  /* ---------- headings and boxes ---------- */
  .section { margin-top: 0; scroll-margin-top: 130px; }
  .section-head { align-items: center; margin: 0 0 16px; padding-bottom: 8px; border-bottom: 1px solid var(--brd-m); }
  .h2 { font-size: 24px; line-height: 1.5; font-weight: 400; letter-spacing: 0; color: var(--text); }
  .h2-meta { display: inline-block; min-width: 20px; padding: 0 6px; border-radius: 24px; background: var(--neutral); color: var(--text); font: 500 12px/18px var(--font); text-align: center; vertical-align: middle; }
  .h2-meta:empty { display: none; }
  #monitor .h2 { font-size: 24px; font-weight: 600; }
  .card, .card-plain { background: none; border: 1px solid var(--brd); border-radius: 6px; }
  .p-5 { padding: 16px; }
  .card-title, .group-title, .h3 { font-size: 16px; font-weight: 600; gap: 8px; }
  /* the title strip of a Box */
  .card > .group-title:first-child, .card > .card-title:first-child, .card > .justify-between:first-child, .card > .chart-head:first-child { margin: -16px -16px 16px !important; padding: 10px 16px; min-height: 48px; background: var(--c1); border-bottom: 1px solid var(--brd); border-radius: 5px 5px 0 0; }
  .card > .justify-between:first-child .group-title { margin: 0 !important; }
  .card-title, .group-title { font-size: 14px; }
  .stat-label > .msi, .card-title > .msi, .group-title > .msi { width: 1em; height: 1em; font-size: 16px; border-radius: 0; background: none; color: var(--muted); }
  .g-stats, .g-2, .g-detail { gap: 16px; }
  .stat { padding: 16px; } .stat-label { font-size: 12px; font-weight: 600; gap: 8px; color: var(--muted); } .stat-value { font-size: 24px; font-weight: 600; margin-top: 8px; line-height: 1.5; } .stat-sub { font-size: 12px; margin: 0; }
  .g-stats > :nth-child(1) .msi { color: var(--ok); } .g-stats > :nth-child(2) .msi { color: var(--neg); } .g-stats > :nth-child(3) .msi { color: var(--warn); } .g-stats > :nth-child(4) .msi { color: var(--accent); } .g-stats > :nth-child(5) .msi { color: #ab7df8; }
  .mini { background: none; border: 1px solid var(--brd); padding: 12px 16px; } .mini .stat-label { font-size: 12px; } .mini-value { font-size: 16px; font-weight: 600; }
  .chart, .steps, .note, .times-ed { background: var(--c1); border: 1px solid var(--brd-m); border-radius: 6px; } .chart { background: none; border: 0; }
  .code, .cmd { background: var(--c1); border-radius: 6px; } code { background: var(--neutral); border-radius: 6px; color: var(--text); }
  .kv-list { gap: 0; } .kv { padding: 8px 0; border-radius: 0; background: none; } .kv + .kv { border-top: 1px solid var(--brd-m); } .kv-k, .kv-v { font-size: 13px; }
  .hint { font-size: 12px; }

  /* ---------- monitors: the list of workflow runs ---------- */
  #nodes > .list { gap: 0; border: 1px solid var(--brd); border-radius: 6px; }
  .mon-row { padding: 12px 16px; background: none; transition: none; }
  .mon-row + .mon-row { border-top: 1px solid var(--brd-m); }
  .mon-row:hover { background: var(--c1); }
  .mon-row.is-sel { background: #388bfd1a; }
  .mon-row.dragging { border: 1px solid var(--blue); border-radius: 6px; background: var(--c1); box-shadow: 0 8px 24px #010409; }
  .mon-row .t1 { font-size: 16px; font-weight: 600 !important; } .mon-row:hover .t1 { color: var(--accent); }
  .mon-row .flag-box { width: 24px; height: 24px; }
  .flag-box[class*="st-"] { background: none; }
  /* round check mark, cross or dot, as next to a commit */
  .st-dot { width: 20px; height: 20px; border-radius: 0; box-shadow: none; -webkit-mask: var(--i-dot) center / contain no-repeat; mask: var(--i-dot) center / contain no-repeat; }
  .st-up .st-dot { -webkit-mask-image: var(--i-ok); mask-image: var(--i-ok); } .st-down .st-dot { -webkit-mask-image: var(--i-bad); mask-image: var(--i-bad); }
  /* contribution squares */
  .mon-row .beats { flex: 0 1 357px; } .beats { gap: 3px; height: auto; align-items: center; }
  .beats i { flex: 0 1 9px; min-width: 4px; aspect-ratio: 1; border-radius: 2px; background: var(--c1); outline: 1px solid #ffffff0d; outline-offset: -1px; }
  .beats i.ok { background: #2ea043; } .beats i.neg { background: #da3633; } .bars i { border-radius: 2px; } .bars i.ok { background: #2ea043; } .bars i.neg { background: #da3633; }
  .tpill { padding: 0 7px; border: 1px solid var(--brd); border-radius: 2em; background: none; color: var(--muted); font-size: 12px; line-height: 18px; font-weight: 500; }
  .addr { border-radius: 6px; box-shadow: none; background: #388bfd1a; } .addr > * { font: 12px/1.5 var(--mono); padding: 0 6px; color: var(--accent); opacity: 1; } .addr-port { border-color: var(--c0); }
  .pill, .chk { height: 20px; border: 1px solid var(--brd); border-radius: 2em; background: none; color: var(--muted); font-size: 12px; font-weight: 500; line-height: 18px; } .pill .msi { font-size: 12px; }
  .pill.p-ok, .chk { color: var(--ok); border-color: #238636; background: none; } .pill.p-neg, .chk.neg { color: var(--neg); border-color: #da3633; background: none; } .pill.p-warn { color: var(--warn); border-color: #9e6a03; background: none; } .pill.p-info { color: var(--accent); border-color: var(--blue); background: none; } .pill.p-muted { color: #ab7df8; border-color: #8957e5; background: none; }
  .badge-status { height: 26px; padding: 0 10px; border-radius: 2em; background: #656c76; color: #fff; font-size: 12px; font-weight: 500; } .badge-status .led { display: none; }
  .badge-status.online { background: var(--green); color: #fff; } .badge-status.offline { background: #da3633; color: #fff; }

  /* ---------- buttons ---------- */
  .btn, .tool-btn { height: 32px; padding: 0 12px; border: 1px solid var(--brd); border-radius: 6px; background: var(--ctl); color: var(--text); font-size: 14px; font-weight: 500; letter-spacing: 0; box-shadow: none; transition: background-color 80ms; box-sizing: border-box; }
  .btn::after { content: none; } .btn:active { transform: none; background: #2a313c; }
  .btn:hover, .tool-btn:hover { background: var(--ctl-h); color: var(--text); }
  .btn .msi, .tool-btn .msi { font-size: 16px; color: var(--muted); }
  .btn-primary, #selBtn.on { background: var(--green); border-color: #ffffff26; color: #fff; } .btn-primary:hover, #selBtn.on:hover { background: #29903b; color: #fff; } .btn-primary .msi, #selBtn.on .msi { color: #fff; }
  .btn-text, .btn-ghost { background: none; border-color: transparent; color: var(--accent); } .btn-text:hover { background: var(--neutral); color: var(--accent); }
  .btn-icon { width: 32px; padding: 0; } .btn-icon.btn-danger .msi { color: var(--neg); }
  .btn-danger { color: #fa5e55 !important; } .btn-danger:hover { background: #b62324 !important; color: #fff !important; } .btn-danger:hover .msi { color: #fff !important; }
  .topbar .btn-icon { background: none; }
  .tool-btn.active { background: var(--blue); border-color: var(--blue); color: #fff; } .tool-btn.active .msi { color: #fff; }
  .poll-interval-btn .msi { font-size: 16px; }
  .segmented { gap: 0; width: max-content; max-width: 100%; border-radius: 6px; background: var(--ctl-h); }
  .poll-interval-btn { height: 32px; padding: 0 12px; border: 1px solid transparent; border-radius: 6px; background: none; box-shadow: none; color: var(--text); font-size: 14px; font-weight: 400; } .poll-interval-btn.active { background: var(--c0); border-color: #656c76; color: var(--text); font-weight: 600; }
  .tabs { gap: 8px; padding: 0 0 8px !important; margin-bottom: 16px; border-bottom: 1px solid var(--brd-m); overflow: visible; flex-wrap: wrap; }
  .tab-nav-btn { position: relative; height: 32px; padding: 0 8px; border-radius: 6px; background: none; box-shadow: none; color: var(--text); font-size: 14px; font-weight: 400; } .tab-nav-btn:hover { background: var(--neutral); }
  .tabs .tab-nav-btn.active { background: none; color: var(--text); font-weight: 600; } .tabs .tab-nav-btn.active::after { content: ""; position: absolute; left: 0; right: 0; bottom: -9px; height: 2px; border-radius: 6px; background: #f78166; }
  .tab-nav-btn[data-port] { height: 24px; border: 1px solid var(--brd); border-radius: 2em; font-size: 12px; color: var(--accent); }

  /* ---------- fields ---------- */
  .tf > label { font-size: 14px; font-weight: 600; color: var(--text); padding: 0; }
  .tf-input, .tf-split, .mon-search, .mon-sort { height: 32px; border: 1px solid var(--brd); border-radius: 6px; background: var(--c0); box-shadow: none !important; transition: none; }
  .tf-input, .tf-input.mono { padding: 0 12px; font-size: 14px; } textarea.tf-input { border-radius: 6px; padding: 8px 12px; font-size: 12px; }
  .tf-input:focus, .tf-split:focus-within, .mon-search:focus-within, .mon-sort:focus-visible { border-color: var(--blue); outline: 1px solid var(--blue); outline-offset: 0; }
  .tf-split .tf-input { height: 30px; border: 0; outline: 0; background: none; } .tf-split .tf-port { height: 20px; border-left: 1px solid var(--brd); border-radius: 0; }
  select.tf-input, .mon-sort { background: var(--ctl); }
  .tf-suffix, .tf-select-icon { bottom: 6px; right: 12px; } .tf-select-icon { font-size: 16px; bottom: 8px; } .time-row .tf-input { height: 32px; }
  .mon-search input { font-size: 14px; } .mon-search .msi, .mon-sort .msi { font-size: 16px; } .mon-sort { font-weight: 500; padding: 0 12px; }
  .check { font-size: 14px; color: var(--text); } .check input, .sel-box { width: 16px; height: 16px; border-radius: 3px; background: var(--c0); box-shadow: inset 0 0 0 1px #656c76; } .choice input[type=radio] { width: 16px; height: 16px; background: var(--c0); box-shadow: inset 0 0 0 1px #656c76; }
  .sel-box .msi { font-size: 12px; } .check input:checked, .is-sel .sel-box { background: var(--blue); box-shadow: none; color: #fff; } .check input:checked::after { background: #fff; inset: 3px; } .choice input[type=radio]:checked { background: #fff; box-shadow: inset 0 0 0 5px var(--blue); }
  .choice { border: 1px solid var(--brd); border-radius: 6px; background: none; } .choice:has(input:checked) { border-color: var(--blue); box-shadow: none; background: #388bfd1a; }
  .switch { width: 48px; height: 24px; border: 1px solid var(--brd); border-radius: 6px; background: var(--inset); box-shadow: none; }
  .switch::after, .switch:checked::after { top: -1px; left: -1px; width: 24px; height: 24px; box-sizing: border-box; border: 1px solid #656c76; border-radius: 6px; background: var(--ctl-h); transition: left 80ms; }
  .switch:checked { background: var(--blue); border-color: var(--blue); } .switch:checked::after { left: 23px; border-color: var(--blue); background: #fff; }

  /* ---------- lists, tables, windows ---------- */
  .list { gap: 0; border-radius: 0; } .list > * { background: none; }
  .row-toggle, .backup-row { padding: 12px 0; } .row-toggle { font-weight: 600; } .row-toggle .hint { font-size: 12px; }
  .list > .row-toggle + .row-toggle, .backup-row + .backup-row { border-top: 1px solid var(--brd-m); }
  .ev-kind { width: 32px; height: 32px; background: var(--c1); border: 1px solid var(--brd); color: var(--muted); } .ev-kind.up { color: #fff; background: #238636; border-color: transparent; } .ev-kind.down, .ev-kind.auth_fail { color: #fff; background: #da3633; border-color: transparent; }
  .table { font-size: 14px; } .table th { font-size: 12px; font-weight: 600; } .table tbody tr:hover td { background: var(--c1); }
  .modal-overlay { background: #21283066; } .modal-box { border: 1px solid var(--brd); border-radius: 12px; background: var(--inset); box-shadow: 0 24px 48px #010409; }
  .modal-head { padding: 12px 12px 12px 16px; border-bottom: 1px solid var(--brd-m); } .modal-head .h3 { font-size: 14px; } .modal-head .btn-icon { border: 0; background: none; } .modal-body { padding: 16px; } .modal-foot { padding: 16px; border-top: 1px solid var(--brd-m); }
  .sort-menu, .flag-pop { padding: 8px; border: 1px solid var(--brd); border-radius: 12px; background: var(--inset); box-shadow: 0 6px 12px -3px #01040966, 0 6px 18px #01040966; } .sort-opt { padding: 6px 8px; border-radius: 6px; } .sort-opt + .sort-opt { border: 0; } .sort-opt:hover { background: var(--neutral); } .sort-opt .msi { font-size: 16px; color: var(--text); }
  .bulk-bar { top: 120px; border: 1px solid var(--brd); border-radius: 6px; background: var(--c1); box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .toasts { left: 16px; bottom: 16px; transform: none; align-items: flex-start; } .toast-pill { padding: 12px 16px; border: 1px solid var(--brd); border-radius: 6px; background: var(--c1); color: var(--text); font-size: 14px; font-weight: 400; }
  .style-card { border: 1px solid var(--brd); border-radius: 6px; background: none; } .style-card.active { border-color: var(--blue); box-shadow: 0 0 0 1px var(--blue); }
  &[data-nav="bottom"] #navSeg [data-nav="top"] { background: var(--c0); border-color: #656c76; font-weight: 600; }

  /* ---------- sign-in ---------- */
  .login { border: 0 !important; padding: 0 !important; width: min(308px, 100%) !important; }
  .login .empty-icon { width: 48px; height: 48px; background: none; color: #fff; } .login .empty-icon .msi { font-size: 48px; } .login .empty-icon img { background: none !important; } .login .empty-icon img + .msi { visibility: hidden; }
  .login .brand-big { font-size: 24px; font-weight: 300; }
  .login form { padding: 16px; border: 1px solid var(--brd-m); border-radius: 6px; background: var(--c1); } .login .btn { height: 32px !important; margin-top: 16px !important; }

  .rw-burger { width: 32px; height: 32px; padding: 0; border: 1px solid var(--brd); border-radius: 6px; background: none; place-items: center; cursor: pointer; }
  .rw-burger i { width: 14px; height: 9px; border: solid var(--muted); border-width: 1.5px 0; background: linear-gradient(var(--muted), var(--muted)) center / 100% 1.5px no-repeat; }
}

/* menu on the left / right: the settings sidebar */
@media (min-width: 900px) {
  html[data-style="gh"]:is([data-nav="left"], [data-nav="right"]) {
    body { padding: 0 0 48px; } .main { max-width: 1500px; } .mon-row .beats { flex-basis: 178px; gap: 2px; } .topbar { margin: 0; border-bottom: 1px solid var(--brd); }
    .dock { top: 88px; bottom: auto; width: 240px; transform: none; }
    .dock-in { flex-direction: column; align-items: stretch; height: auto; gap: 2px; padding: 0; background: none; border: 0; border-radius: 0; }
    .di { justify-content: flex-start; height: 32px; border-radius: 6px; } .di.on { background: var(--neutral); } .di.on::after { left: -8px; right: auto; top: 4px; bottom: 4px; width: 4px; height: auto; background: var(--blue); }
  }
  html[data-style="gh"][data-nav="left"] { .dock { left: max(32px, calc((100vw - 1500px) / 2 + 32px)); right: auto; } .main { padding-left: 296px; } }
  html[data-style="gh"][data-nav="right"] { .dock { right: max(32px, calc((100vw - 1500px) / 2 + 32px)); left: auto; } .main { padding-right: 296px; } }
}
@media (max-width: 1180px) { html[data-style="gh"] .mon-row .beats { flex-basis: 200px; gap: 2px; } }
@media (max-width: 899px) {
  html[data-style="gh"], html[data-style="gh"][data-nav] {
    .topbar { margin: 0; border-bottom: 1px solid var(--brd); } .wrap { padding: 0 16px; } .rw-burger { display: grid; }
    .g-stats { gap: 12px; } .app-sub { overflow: hidden; }
  }
}

.style-pic.gh { background: #0d1117; }
.style-pic.gh .p-card { top: 42px; height: 50px; border-radius: 4px; border: 1px solid #3d444d; background: linear-gradient(#151b23 14px, #3d444d 14px 15px, transparent 15px); }
.style-pic.gh .p-dock { left: 0; bottom: auto; top: 0; width: 100%; height: 30px; margin: 0; border-radius: 0; background: #010409; border-bottom: 1px solid #3d444d; }
.style-pic.gh .p-on { left: 12px; bottom: auto; top: 28px; width: 22%; height: 2px; margin: 0; border-radius: 2px; background: #f78166; }
````

### `tg.css`

````css
/* Sixth look: "Telegram Desktop", night. On when <html data-style="tg">.
   Colours are those of the app's own night theme (windowBg, dialogsBg, sideBarBg, activeButtonBg and so on).
   No logo or pictures of Telegram are used. Colours are fixed, so themes do not apply. */

html[data-style="tg"] {
  --win: #17212b; --chat: #0e1621; --over: #202b36; --field: #242f3d; --act: #2b5278; --bubble: #182533; --sep: #101921;
  --blue: #5288c1; --link: #6ab3f3;
  --primary: #6ab3f3; --on-primary: #fff; --bg: #0e1621; --surface: #17212b;
  --text: #f5f5f5; --text-2: #c3cfdb; --muted: #7f91a4; --t3: #7f91a4;
  --ok: #6dc264; --warn: #f5b04c; --neg: #f0686d; --rx: #6ab3f3; --tx: #3e546a; --rx-fill: rgb(82 136 193 / .22);
  --s1: #17212b; --s2: #202b36; --s3: #242f3d; --ok-soft: rgb(109 194 100 / .14); --neg-soft: rgb(236 57 66 / .14);
  --primary-cont: #242f3d; --on-primary-cont: #6ab3f3; --outline: #313c49; --line: #232f39; --hair: #232f39; --scheme-shadow: #04080e90;
  --r: 10px; --r-in: 8px; --r-btn: 6px; --ease: ease-out;
  --font: "Open Sans", "Segoe UI", system-ui, sans-serif; --mono: Consolas, "Liberation Mono", Menlo, monospace;
  scrollbar-color: #ffffff53 transparent;

  body { background: var(--chat); font-size: 14px; line-height: 1.45; padding: 0 0 32px; }
  .link, a.hint { color: var(--link); text-decoration: none; } .link:hover { text-decoration: underline; }
  .mono { font-family: var(--font); }

  /* ---------- top bar: the chat header ---------- */
  .wrap { max-width: 1200px; padding: 0 20px; } .main { padding-top: 16px; }
  .topbar { height: 54px; margin: 0; background: var(--win); border-bottom: 1px solid var(--sep); -webkit-backdrop-filter: none; backdrop-filter: none; } .topbar .wrap { max-width: none; }
  #brandBox { width: 38px; height: 38px; color: #fff; background: linear-gradient(#72d5fd, #2a9ef1); } #brandBox img { background: var(--win); }
  .topbar .app-title { font-size: 14px; font-weight: 600; line-height: 1.35; } .topbar .app-sub { font-size: 13px; line-height: 1.3; } .topbar .app-sub .led { display: none; }
  .topbar .btn-icon { background: none; color: var(--muted); } .topbar .btn-icon:hover { background: var(--over); color: var(--text); }

  /* ---------- menu: the folder column ---------- */
  .dock { left: 0; right: auto; top: 0; bottom: 0; width: 80px; transform: none; z-index: 41; }
  .dock-in { flex-direction: column; justify-content: flex-start; gap: 0; height: 100%; padding: 8px 0; border-radius: 0; background: var(--chat); border-right: 1px solid var(--sep); box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .di { flex: none; width: 100%; height: 66px; gap: 5px; border-radius: 0; color: #768c9e; transition: background-color .12s; }
  .di .msi, .di.on .msi { font-size: 27px; font-variation-settings: "FILL" 1, "wght" 400, "GRAD" 0, "opsz" 24; } .di .lb, .di.on .lb { font-size: 11px; font-weight: 600; }
  .di:hover { color: #768c9e; background: #1e2733; } .di.on { color: #64b9fa; background: #25303e; box-shadow: none; }

  /* ---------- panels ---------- */
  .section { margin-top: 0; scroll-margin-top: 74px; }
  .section-head { align-items: center; margin: 0 4px 14px; min-height: 36px; }
  .h2 { font-size: 19px; font-weight: 600; letter-spacing: 0; } .h2-meta { font-size: 14px; } .h3 { font-size: 16px; font-weight: 600; }
  .card, .card-plain { background: var(--win); border-radius: 10px; } .g-stats, .g-2, .g-detail { gap: 12px; } .p-5 { padding: 16px 20px; }
  /* section titles are plain blue text, as in the app's settings */
  .card-title, .group-title { font-size: 14px; font-weight: 600; color: var(--link); } .card-title > .msi, .group-title > .msi { display: none; }
  .stat { padding: 14px 16px; } .stat-label { font-size: 13px; font-weight: 400; color: var(--muted); }
  .stat-label > .msi, .ev-kind, .empty-icon { --a: #72d5fd; --b: #2a9ef1; color: #fff; background: linear-gradient(var(--a), var(--b)); } .stat-label > .msi { width: 32px; height: 32px; font-size: 18px; }
  .g-stats > :nth-child(1) .msi, .ev-kind.up { --a: #a0de7e; --b: #54cb68; } .g-stats > :nth-child(2) .msi, .ev-kind.down, .ev-kind.auth_fail { --a: #ff885e; --b: #ff516a; } .g-stats > :nth-child(3) .msi { --a: #ffcd6a; --b: #ffa85c; } .g-stats > :nth-child(5) .msi { --a: #e0a2f3; --b: #d669ed; }
  .stat-value { font-size: 24px; font-weight: 600; margin-top: 10px; } .stat-sub, .hint { font-size: 13px; }
  .mini { background: var(--win); border-radius: 10px; } .mini .stat-label { font-size: 13px; } .mini-value { font-size: 15px; font-weight: 600; }
  .chart { background: none; } .steps, .note, .times-ed, .flag-pop, .code { background: var(--chat); border-radius: 8px; font-size: 13px; }
  .kv-list { gap: 0; } .kv { padding: 8px 0; background: none; } .kv-k { font-size: 13px; } .kv-v { font-size: 13px; color: var(--link); } .kv-v.ok { color: var(--ok); } .kv-v.warn { color: var(--warn); } .kv-v.neg { color: var(--neg); }

  /* ---------- monitors: the chat list ---------- */
  #nodes > .list { gap: 0; padding: 6px 0; border-radius: 10px; background: var(--win); overflow: hidden; }
  .mon-row { gap: 14px; padding: 9px 14px; background: none; transition: none; } .mon-row:hover { background: var(--over); } .mon-row.is-sel { background: var(--act); }
  .mon-row.dragging { border-radius: 0; background: var(--over); box-shadow: 0 4px 16px #04080e; }
  .mon-row .t1 { font-size: 14px; font-weight: 600 !important; }
  .mon-row .flag-box { width: 46px; height: 46px; }
  .flag-box[class*="st-"] { --a: #8ba0b5; --b: #617589; background: linear-gradient(var(--a), var(--b)); }
  .flag-box.st-up { --a: #a0de7e; --b: #54cb68; } .flag-box.st-down { --a: #ff885e; --b: #ff516a; } .flag-box.st-wait { --a: #ffcd6a; --b: #ffa85c; }
  .st-dot { width: 100%; height: 100%; display: grid; place-items: center; background: none; box-shadow: none; }
  .st-dot::after { content: "pause"; font: 24px/1 "Material Symbols Rounded"; font-feature-settings: "liga"; font-variation-settings: "FILL" 1, "wght" 600; color: #fff; } .st-up .st-dot::after { content: "check"; } .st-down .st-dot::after { content: "close"; } .st-wait .st-dot::after { content: "schedule"; }
  .beats { height: 20px; gap: 3px; } .beats i { min-width: 2px; border-radius: 2px; background: #313c49; } .beats i.ok { background: var(--blue); } .beats i.neg { background: #ec5b61; } .bars i.ok { background: var(--blue); }
  .route { margin-top: 2px; } .tpill { padding: 0; background: none; color: var(--link); font-size: 13px; font-weight: 400; } .tpill::after { content: ":"; }
  .addr { box-shadow: none; } .addr > * { padding: 0; font-size: 13px; font-weight: 400; color: var(--muted); opacity: 1; } .addr > :hover { color: var(--link); background: none; text-decoration: underline; } .addr-port { border: 0; } .addr-port::before { content: ":"; }
  #dRoute { gap: 6px; } #dRoute .tpill, #dRoute .addr > * { padding: 0; font-size: 13px; }
  .pill, .chk { height: 24px; border-radius: 12px; background: var(--field); color: var(--muted); font-size: 12px; font-weight: 600; } .pill.p-ok, .chk { color: #8fd287; background: var(--ok-soft); } .pill.p-neg, .chk.neg { color: var(--neg); background: var(--neg-soft); } .pill.p-info { color: var(--link); background: rgb(106 179 243 / .13); } .pill.p-muted { color: var(--muted); background: var(--field); }
  /* unread counter */
  .badge-status { height: 24px; border-radius: 12px; background: #3e546a; color: #fff; font-size: 12px; font-weight: 600; } .badge-status .led { display: none; } .badge-status.online { background: #4082bc; color: #fff; } .badge-status.offline { background: #d1434b; color: #fff; }

  /* ---------- buttons ---------- */
  .btn, .tool-btn { height: 36px; padding: 0 16px; border-radius: 6px; background: var(--field); color: var(--link); font-size: 14px; font-weight: 600; letter-spacing: 0; box-shadow: none; box-sizing: border-box; transition: background-color .12s; } .btn::after { content: none; } .btn:active { transform: none; }
  .btn:hover, .tool-btn:hover { background: #2b3848; color: #7dbdf5; } .btn .msi { font-size: 19px; }
  .btn-primary, #selBtn.on, .tool-btn.active { background: #2f6ea5; color: #fff; } .btn-primary:hover, #selBtn.on:hover { background: #3476ab; color: #fff; }
  .btn-text, .btn-ghost { background: none; color: #6ab2f2; } .btn-text:hover { background: #1d2a39; }
  .btn-icon { width: 36px; padding: 0; border-radius: 50%; background: none; color: var(--muted); } .btn-icon:hover { background: var(--field); color: var(--text); } .btn-icon.btn-danger { color: var(--muted) !important; } .btn-icon.btn-danger:hover { color: var(--neg) !important; }
  .segmented { gap: 0; } .poll-interval-btn { height: 32px; padding: 0 14px; border-radius: 16px; background: none; box-shadow: none; color: var(--muted); font-size: 13px; font-weight: 600; } .poll-interval-btn:hover { background: var(--over); } .poll-interval-btn.active { background: rgb(106 179 243 / .15); color: var(--link); }
  /* folders on top: text with a thick rounded line */
  .tabs { gap: 4px; padding: 0 8px !important; margin-bottom: 12px; border-radius: 10px; background: var(--win); }
  .tab-nav-btn { position: relative; height: 42px; padding: 0 14px; border-radius: 0; background: none; box-shadow: none; color: var(--muted); font-size: 14px; font-weight: 600; } .tab-nav-btn.active { background: none; color: var(--link); }
  .tabs .tab-nav-btn.active::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--link); }
  .tab-nav-btn[data-port] { height: 28px; padding: 0 12px; border-radius: 14px; background: var(--field); color: var(--link); font-size: 12px; }

  /* ---------- fields: a line under the text ---------- */
  .tf > label { font-size: 13px; color: var(--link); padding: 0; }
  .tf-input, .tf-split { height: 38px; padding: 0 2px; border-radius: 0; background: none; box-shadow: inset 0 -1px 0 #3b4857 !important; font-size: 14px; } .tf-input.mono { font-size: 14px; }
  .tf-input:focus, .tf-split:focus-within { box-shadow: inset 0 -2px 0 #6396cb !important; } .tf-split { padding: 0; } .tf-split .tf-input, .tf-split .tf-input:focus { box-shadow: none !important; } .tf-split .tf-port { height: 20px; padding-left: 14px; border-radius: 0; border-left: 1px solid #3b4857; }
  .tf-suffix, .tf-select-icon { right: 4px; bottom: 9px; } .time-row .tf-input { height: 38px; } select.tf-input option { background: var(--win); } textarea.tf-input { padding: 8px 2px; font-size: 13px; }
  .mon-search, .mon-sort { height: 36px; border-radius: 18px; background: var(--field); box-shadow: none !important; } .mon-search input { font-size: 14px; } .flag-q { padding: 0 14px; border-radius: 18px; background: var(--field); box-shadow: none !important; }
  .check { font-size: 14px; color: var(--text); } .check input, .sel-box, .choice input[type=radio] { background: none; box-shadow: inset 0 0 0 2px #4f6276; } .check input { border-radius: 4px; } .sel-box { width: 22px; height: 22px; border-radius: 50%; } .sel-box .msi { font-size: 16px; }
  .check input:checked { background: var(--blue); box-shadow: none; } .check input:checked::after { background: #fff; } .is-sel .sel-box { background: #54cb68; box-shadow: 0 0 0 2px #fff; color: #fff; } .choice input[type=radio]:checked { background: radial-gradient(var(--link) 0 5px, transparent 5.5px); box-shadow: inset 0 0 0 2px var(--link); }
  .choice { border-radius: 8px; background: none; } .choice:hover { background: var(--over); } .choice:has(input:checked) { box-shadow: none; }
  .switch { width: 36px; height: 14px; margin: 3px 2px; border-radius: 7px; background: #4f6276; box-shadow: none; } .switch::after, .switch:checked::after { top: -3px; left: -2px; width: 20px; height: 20px; box-sizing: border-box; border: 2px solid #4f6276; border-radius: 50%; background: var(--win); transition: left .12s; } .switch:checked { background: var(--blue); } .switch:checked::after { left: 18px; border-color: var(--blue); }

  /* ---------- lists, windows ---------- */
  .list { gap: 0; border-radius: 0; } .list > * { background: none; }
  .row-toggle, .backup-row { margin: 0 -20px; padding: 10px 20px; } .row-toggle { font-weight: 400; } .row-toggle:hover, .backup-row:hover { background: var(--over); } .row-toggle .hint { font-size: 13px; }
  .ev-kind { width: 38px; height: 38px; } .ev-kind .msi { font-size: 20px; font-variation-settings: "FILL" 1, "wght" 500; }
  .table { font-size: 13px; } .table tbody tr:hover td { background: var(--over); }
  .modal-overlay { background: rgb(0 0 0 / .5); } .modal-box { border-radius: 12px; background: var(--win); } .modal-head { padding: 16px 14px 8px 24px; } .modal-head .h3 { font-size: 17px; } .modal-foot { padding: 10px 16px 14px; }
  .modal-foot .btn-primary { background: none; color: #6ab2f2; } .modal-foot .btn-primary:hover { background: #1d2a39; }
  .sort-menu { padding: 6px 0; border-radius: 10px; background: var(--win); box-shadow: 0 4px 20px #04080eb0, 0 0 0 1px var(--sep); } .sort-opt { padding: 9px 16px; } .sort-opt + .sort-opt { border: 0; } .sort-opt:hover, .sort-opt.sel { background: var(--field); } .sort-opt .msi { color: var(--link); }
  .bulk-bar { top: 62px; border-radius: 10px; background: var(--win); box-shadow: 0 2px 10px #04080e; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .toasts { bottom: 40px; } .toast-pill { padding: 11px 18px; border-radius: 10px; background: rgb(0 0 0 / .78); color: #fff; font-weight: 400; box-shadow: none; } .toast-pill .led-on { background: var(--ok); }
  .style-card { border-radius: 10px; background: var(--over); } .style-card.active { box-shadow: 0 0 0 2px var(--blue); }
  &[data-nav="bottom"] #navSeg [data-nav="left"] { background: rgb(106 179 243 / .15); color: var(--link); }

  /* ---------- log: messages in a group chat ---------- */
  #log .card { background: none; padding: 0; } #log thead { display: none; } #log .table, #logBody { display: block; }
  #logBody:has(.ev-kind) { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  #logBody tr:has(.ev-kind) { position: relative; display: flex; align-items: flex-end; gap: 14px; min-width: 260px; max-width: min(560px, 100% - 48px); margin-left: 48px; padding: 8px 12px 7px 14px; border-radius: 14px 14px 14px 4px; background: var(--bubble); }
  #logBody tr:has(.ev-kind) td { height: auto; padding: 0; border: 0; background: none !important; } #logBody td:first-child:has(.ev-kind) { position: absolute; left: -48px; bottom: 0; } #logBody td.ev-text { flex: 1; min-width: 0; font-size: 14px; overflow-wrap: anywhere; } #logBody td.ev-text::first-line { font-weight: 600; color: var(--link); } #logBody tr:has(.ev-kind) td.r { font-size: 11px; color: #6d7f8f; }

  /* ---------- sign-in ---------- */
  .login { background: none !important; text-align: center; } .login .empty-icon { width: 100px; height: 100px; } .login .empty-icon .msi { font-size: 56px; } .login .brand-big { font-size: 22px; font-weight: 600; } .login .tf > label { text-align: left; } .login .btn { height: 42px !important; }

  .rw-burger { width: 40px; height: 40px; margin-left: -10px; padding: 0; border: 0; border-radius: 50%; background: none; place-items: center; cursor: pointer; } .rw-burger i { width: 18px; height: 12px; border: solid var(--muted); border-width: 2px 0; background: linear-gradient(var(--muted), var(--muted)) center / 100% 2px no-repeat; }
  .rw-brand { display: none; }
}

@media (min-width: 900px) {
  html[data-style="tg"]:not([data-nav="top"], [data-nav="right"]) body:has(.dock) { padding: 0 0 32px 80px; }
  html[data-style="tg"][data-nav="right"] { body { padding: 0 80px 32px 0; } .dock { left: auto; right: 0; } .dock-in { border: 0; border-left: 1px solid var(--sep); } }
  html[data-style="tg"]:is([data-nav="left"], [data-nav="right"]) { .dock { top: 0; bottom: 0; width: 80px; transform: none; } .dock-in, .di { border-radius: 0; } .di { height: 66px; } }
  html[data-style="tg"][data-nav="top"] {
    .topbar { margin-bottom: 43px; } .dock { inset: 54px 0 auto; width: auto; } .dock-in { flex-direction: row; height: 43px; padding: 0 12px; background: var(--win); border: 0; border-bottom: 1px solid var(--sep); }
    .di { width: auto; height: 42px; padding: 0 14px; color: var(--muted); } .di .ind { display: none; } .di .lb, .di.on .lb { font-size: 14px; } .di:hover { background: var(--over); } .di.on { color: var(--link); background: none; } .di.on::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--link); }
    .section { scroll-margin-top: 117px; }
  }
}
@media (max-width: 899px) {
  html[data-style="tg"], html[data-style="tg"][data-nav] {
    .topbar { margin: 0; } .rw-burger { display: grid; } .wrap { padding: 0 14px; } .g-stats { gap: 8px; } .rw-burger ~ .flag-box { display: none; }
    .mon-row { gap: 12px; padding: 9px 12px; }
  }
}

.style-pic.tg { background: linear-gradient(90deg, #0e1621 34px, #17212b 34px); }
.style-pic.tg .p-card { top: 14px; left: 46px; right: auto; width: 46%; height: 26px; border-radius: 9px 9px 9px 2px; background: #242f3d; }
.style-pic.tg .p-dock { left: 0; bottom: auto; top: 12px; width: 34px; height: 30px; margin: 0; border-radius: 0; background: #25303e linear-gradient(#5eb5f7, #5eb5f7) center / 14px 12px no-repeat; }
.style-pic.tg .p-on { left: auto; right: 12px; bottom: 14px; width: 42%; height: 28px; margin: 0; border-radius: 9px 9px 2px 9px; background: #2b5278; }
````

### `apps.css`

````css
/* Looks after well-known apps: Discord (dc), Viber (vb), WhatsApp (wa), Yandex Music (ym), Spotify (sp),
   and our own "Miami noir" (mi). The first block is shared and works from variables; each look then sets
   its colours and the few things that make it recognisable. No logos, pictures or fonts of those apps are used.
   Colours are fixed, so themes do not apply. Wallpaper, icon and phone-menu rules are in looks.css. */

html:is([data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) {
  --side-w: 80px; --bar-h: 56px; --max: 1240px; --gap: 12px;
  --on-acc: #fff; --acc-h: color-mix(in srgb, var(--acc) 86%, #fff); --soft: color-mix(in srgb, var(--acc) 18%, transparent);
  --primary: var(--acc); --on-primary: var(--on-acc); --surface: var(--panel); --s1: var(--panel); --s2: var(--over); --s3: var(--field);
  --text-2: var(--text); --t3: var(--muted); --rx: var(--acc); --tx: var(--field); --rx-fill: var(--soft); --hair: var(--line); --outline: var(--line);
  --ok-soft: color-mix(in srgb, var(--ok) 16%, transparent); --neg-soft: color-mix(in srgb, var(--neg) 16%, transparent);
  --primary-cont: var(--field); --on-primary-cont: var(--acc); --scheme-shadow: rgb(0 0 0 / .5); --ease: ease-out; --mono: Consolas, "Liberation Mono", Menlo, monospace;
  scrollbar-color: var(--field) transparent;

  body { background: var(--bg); font-size: 14px; line-height: 1.45; padding: 0 0 32px; }
  .link, a.hint { color: var(--acc); }
  .mono { font-family: var(--font); }
  :focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
  .wrap { max-width: var(--max); padding: 0 20px; } .main { padding-top: 16px; }

  /* header */
  .topbar { height: var(--bar-h); margin: 0; background: var(--bar, var(--bg)); border-bottom: 1px solid var(--line); -webkit-backdrop-filter: none; backdrop-filter: none; } .topbar .wrap { max-width: none; }
  #brandBox { width: 36px; height: 36px; color: var(--on-acc); background: var(--acc); } #brandBox .msi { font-size: 21px; }
  .topbar .app-title { font-size: 15px; font-weight: 700; line-height: 1.3; } .topbar .app-sub { font-size: 12px; }
  .topbar .btn-icon { background: none; color: var(--muted); } .topbar .btn-icon:hover { background: var(--field); color: var(--text); }

  /* menu: a column on the left unless another place is chosen */
  .dock { left: 0; right: auto; top: 0; bottom: 0; width: var(--side-w); transform: none; z-index: 41; }
  .dock-in { flex-direction: column; justify-content: flex-start; align-items: center; gap: 4px; height: 100%; padding: 10px 8px; border-radius: 0; background: var(--side); border: 0; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
  .di { flex: none; width: 100%; height: 60px; border-radius: 10px; color: var(--side-t, var(--muted)); transition: background-color .12s, color .12s; }
  .di .msi, .di.on .msi { font-size: 25px; } .di .lb, .di.on .lb { font-size: 11px; font-weight: 600; }
  .di:hover { color: var(--text); background: var(--over); } .di.on { color: var(--acc); background: var(--field); box-shadow: none; }

  /* panels */
  .section { margin-top: 0; scroll-margin-top: calc(var(--bar-h) + 18px); }
  .section-head { align-items: center; min-height: 40px; margin: 0 2px 14px; }
  .h2 { font-size: 22px; font-weight: 700; letter-spacing: 0; } .h2-meta { font-size: 14px; } .h3 { font-size: 17px; font-weight: 700; }
  .card, .card-plain, .mini { background: var(--panel); border-radius: var(--r); } .g-stats, .g-2, .g-detail { gap: var(--gap); } .p-5 { padding: 18px 20px; }
  .card-title, .group-title { font-size: 15px; font-weight: 700; } .card-title > .msi, .group-title > .msi { width: 1em; height: 1em; font-size: 20px; border-radius: 0; background: none; color: var(--muted); }
  .stat { padding: 16px; } .stat-label { font-size: 13px; font-weight: 500; color: var(--muted); } .stat-label > .msi { width: 32px; height: 32px; font-size: 18px; color: var(--c, var(--acc)); background: color-mix(in srgb, var(--c, var(--acc)) 18%, transparent); }
  .g-stats > :nth-child(1) { --c: var(--ok); } .g-stats > :nth-child(2) { --c: var(--neg); } .g-stats > :nth-child(3) { --c: var(--warn); }
  .stat-value { font-size: 26px; font-weight: 700; margin-top: 10px; } .stat-sub, .hint { font-size: 12px; }
  .mini .stat-label { font-size: 12px; } .mini-value { font-size: 16px; font-weight: 700; }
  .chart { background: none; } .steps, .note, .times-ed, .flag-pop, .code { background: var(--well, var(--bg)); border-radius: var(--r-in); font-size: 13px; }
  .kv-list { gap: 0; } .kv { padding: 9px 0; border-radius: 0; background: none; } .kv + .kv { border-top: 1px solid var(--line); } .kv-k, .kv-v { font-size: 13px; }

  /* monitors */
  #nodes > .list { gap: 0; padding: 6px; border-radius: var(--r); background: var(--panel); }
  .mon-row { gap: 14px; padding: 9px 12px; border-radius: var(--r-in); background: none; transition: none; } .mon-row:hover { background: var(--over); } .mon-row.is-sel { background: var(--soft); }
  .mon-row.dragging { border-radius: var(--r-in); background: var(--field); box-shadow: 0 8px 24px rgb(0 0 0 / .5); }
  .mon-row .t1 { font-size: 15px; font-weight: 600 !important; } .mon-row .flag-box { width: 44px; height: 44px; }
  .flag-box[class*="st-"] { background: color-mix(in srgb, var(--st) 22%, var(--panel)); color: var(--st); }
  .st-dot { width: 100%; height: 100%; display: grid; place-items: center; background: none; box-shadow: none; }
  .st-dot::after { content: "pause"; font: 24px/1 "Material Symbols Rounded"; font-feature-settings: "liga"; font-variation-settings: "FILL" 1, "wght" 600; color: var(--st); }
  .st-up .st-dot::after { content: "check"; } .st-down .st-dot::after { content: "close"; } .st-wait .st-dot::after { content: "schedule"; }
  .beats { height: 20px; gap: 3px; } .beats i { min-width: 2px; border-radius: 2px; background: var(--field); } .beats i.ok { background: var(--beat, var(--ok)); } .beats i.neg { background: var(--neg); }
  .tpill { border-radius: 4px; font-size: 11px; color: var(--acc); background: var(--soft); } .addr { box-shadow: none; background: var(--field); border-radius: 4px; } .addr > * { font-size: 12px; } .addr-port { color: var(--acc); }
  .pill, .chk { height: 24px; border-radius: 12px; background: var(--field); color: var(--muted); font-size: 12px; } .pill.p-ok, .chk { color: var(--ok); background: var(--ok-soft); } .pill.p-neg, .chk.neg { color: var(--neg); background: var(--neg-soft); } .pill.p-warn { color: var(--warn); } .pill.p-info { color: var(--text); background: var(--field); } .pill.p-muted { color: var(--muted); background: var(--field); }
  .badge-status { height: 24px; border-radius: 12px; background: var(--field); color: var(--text); font-size: 12px; } .badge-status .led { display: none; } .badge-status.online { color: var(--on-ok, #fff); background: var(--ok-b, var(--ok)); } .badge-status.offline { color: #fff; background: var(--neg-b, var(--neg)); }

  /* buttons */
  .btn, .tool-btn { height: 38px; padding: 0 16px; border-radius: var(--r-btn); background: var(--field); color: var(--text); font-size: 14px; font-weight: 600; letter-spacing: 0; box-shadow: none; box-sizing: border-box; transition: background-color .12s; } .btn::after { content: none; } .btn:active { transform: none; }
  .btn:hover, .tool-btn:hover { background: color-mix(in srgb, var(--field) 88%, #fff); color: var(--text); } .btn .msi { font-size: 19px; }
  .btn-primary, #selBtn.on, .tool-btn.active { background: var(--acc); color: var(--on-acc); } .btn-primary:hover, #selBtn.on:hover, .tool-btn.active:hover { background: var(--acc-h); color: var(--on-acc); }
  .btn-text, .btn-ghost { background: none; color: var(--text-btn, var(--acc)); } .btn-text:hover { background: var(--over); color: var(--text); }
  .btn-icon { width: 36px; height: 36px; padding: 0; border-radius: 50%; background: none; color: var(--muted); } .btn-icon:hover { background: var(--field); color: var(--text); } .btn-icon.btn-danger { color: var(--muted) !important; } .btn-icon.btn-danger:hover { color: var(--neg) !important; }
  .poll-interval-btn, .tab-nav-btn { height: 34px; padding: 0 14px; border-radius: 17px; background: var(--field); box-shadow: none; color: var(--text); font-size: 13px; font-weight: 600; } .poll-interval-btn:hover, .tab-nav-btn:hover { background: color-mix(in srgb, var(--field) 88%, #fff); } .poll-interval-btn.active, .tab-nav-btn.active { background: var(--acc); color: var(--on-acc); }
  .tabs { gap: 8px; padding: 0 0 14px !important; } .tab-nav-btn[data-port] { height: 28px; padding: 0 12px; font-size: 12px; }

  /* fields */
  .tf > label { font-size: 13px; color: var(--muted); padding: 0; }
  .tf-input, .tf-split { height: 42px; padding: 0 14px; border-radius: var(--r-in); background: var(--field); box-shadow: none !important; font-size: 14px; } .tf-input.mono { font-size: 14px; } textarea.tf-input { padding: 10px 14px; border-radius: var(--r-in); font-size: 13px; }
  .tf-input:focus, .tf-split:focus-within, .mon-search:focus-within { outline: 2px solid var(--acc); outline-offset: -2px; } .tf-split { padding: 0; } .tf-split .tf-input { outline: 0; background: none; } .tf-split .tf-port { height: 24px; border-radius: 0; }
  .tf-suffix, .tf-select-icon { bottom: 11px; } .time-row .tf-input { height: 42px; } select.tf-input option { background: var(--panel); }
  .mon-search, .mon-sort { height: 40px; border-radius: var(--r-search, 20px); background: var(--field); box-shadow: none !important; } .mon-search input:focus-visible { outline: 0; }
  .check { font-size: 14px; } .check input:checked, .is-sel .sel-box { background: var(--acc); color: var(--on-acc); } .check input:checked::after { background: var(--on-acc); }
  .choice { border-radius: var(--r-in); background: var(--over); } .choice input[type=radio]:checked { background: var(--on-acc); box-shadow: inset 0 0 0 6px var(--acc); }
  .switch { width: 44px; height: 24px; border-radius: 12px; background: color-mix(in srgb, var(--muted) 60%, var(--panel)); box-shadow: none; } .switch::after, .switch:checked::after { top: 3px; left: 3px; width: 18px; height: 18px; background: #fff; transition: left .15s; } .switch:checked { background: var(--sw, var(--acc)); } .switch:checked::after { left: 23px; }

  /* lists and windows */
  .list { gap: 0; border-radius: 0; } .list > * { background: none; }
  .row-toggle, .backup-row { padding: 12px 0; } .row-toggle { font-weight: 500; } .row-toggle .hint { font-size: 12px; } .list > .row-toggle + .row-toggle, .backup-row + .backup-row { border-top: 1px solid var(--line); }
  .ev-kind { width: 36px; height: 36px; color: var(--acc); background: var(--soft); } .ev-kind.up { color: var(--ok); background: var(--ok-soft); } .ev-kind.down, .ev-kind.auth_fail { color: var(--neg); background: var(--neg-soft); } .ev-kind .msi { font-size: 19px; }
  .table { font-size: 13px; } .table td { border-color: var(--line); } .table tbody tr:hover td { background: var(--over); }
  .modal-overlay { background: rgb(0 0 0 / .7); } .modal-box { border-radius: max(var(--r), 8px); background: var(--panel); }
  .sort-menu { padding: 6px; border-radius: var(--r-in); background: var(--field); box-shadow: 0 8px 24px rgb(0 0 0 / .5); } .sort-opt { padding: 9px 12px; border-radius: 6px; } .sort-opt + .sort-opt { border: 0; } .sort-opt:hover, .sort-opt.sel { background: color-mix(in srgb, var(--field) 85%, #fff); } .sort-opt .msi { color: var(--acc); }
  .bulk-bar { top: calc(var(--bar-h) + 8px); border-radius: var(--r-in); background: var(--field); -webkit-backdrop-filter: none; backdrop-filter: none; }
  .toasts { bottom: 32px; } .toast-pill { padding: 12px 18px; border-radius: var(--r-in); background: var(--toast, var(--field)); color: var(--toast-t, var(--text)); }
  .style-card { border-radius: var(--r-in); background: var(--over); } .style-card.active { box-shadow: 0 0 0 2px var(--acc); }
  &[data-nav="bottom"] #navSeg [data-nav="left"] { background: var(--acc); color: var(--on-acc); }

  .login .brand-big { font-size: 24px; font-weight: 700; } .login .empty-icon { background: var(--acc); color: var(--on-acc); } .login .btn { height: 46px !important; }
  .rw-burger { width: 40px; height: 40px; margin-left: -8px; padding: 0; border: 0; border-radius: 50%; background: none; place-items: center; cursor: pointer; } .rw-burger i { width: 18px; height: 12px; border: solid var(--text); border-width: 2px 0; background: linear-gradient(var(--text), var(--text)) center / 100% 2px no-repeat; }
}

@media (min-width: 900px) {
  html:is([data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) {
    body:has(.dock) { padding: 0 0 32px var(--side-w); }
    &[data-nav="right"] { body:has(.dock) { padding: 0 var(--side-w) 32px 0; } .dock { left: auto; right: 0; } }
    &:is([data-nav="left"], [data-nav="right"]) { .dock { top: 0; bottom: 0; width: var(--side-w); transform: none; } }
    &[data-nav="top"] {
      --side-w: 0px;
      .topbar { margin-bottom: 52px; } .dock { inset: var(--bar-h) 0 auto; width: auto; } .section { scroll-margin-top: calc(var(--bar-h) + 70px); }
      .dock-in { flex-direction: row; align-items: center; height: 52px; padding: 0 12px; } .di { flex-direction: row; gap: 8px; width: auto; height: 38px; padding: 0 14px; } .di .msi, .di.on .msi { font-size: 20px; } .di .lb, .di.on .lb { font-size: 14px; }
    }
  }
  /* icons only, the name appears beside the icon */
  html:is([data-style="dc"], [data-style="wa"]):not([data-nav="top"]) {
    .di .lb { position: absolute; left: calc(100% + 14px); padding: 8px 12px; max-width: none; border-radius: 6px; background: #111214; color: #fff; font-size: 14px; opacity: 0; pointer-events: none; transition: opacity .1s; } .di:is(:hover, :focus-visible) .lb { opacity: 1; }
    &[data-nav="right"] .di .lb { left: auto; right: calc(100% + 14px); }
  }
  /* wide menu, icon and name in a row */
  html:is([data-style="ym"], [data-style="sp"]):not([data-nav="top"]) {
    --side-w: 232px; .dock-in { align-items: stretch; padding: 16px 12px; } .di { flex-direction: row; justify-content: flex-start; gap: 14px; height: 46px; padding: 0 14px; } .di .lb, .di.on .lb { font-size: 14px; }
  }
}
@media (max-width: 899px) {
  html:is([data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) { .rw-burger { display: grid; } .rw-burger ~ .flag-box { display: none; } .wrap { padding: 0 14px; } .g-stats { gap: 8px; } .mon-row { gap: 12px; padding: 9px 8px; } #log .table td.r { white-space: normal !important; width: 62px; font-size: 12px; } #log .table td { padding-left: 6px; padding-right: 6px; } }
}

/* ==================== Discord ==================== */
html[data-style="dc"] {
  --font: "gg sans", "Noto Sans", "Helvetica Neue", Helvetica, Arial, sans-serif;
  --bg: #313338; --bar: #313338; --side: #1e1f22; --panel: #2b2d31; --over: #35373c; --field: #1e1f22; --well: #1e1f22; --line: #3f4147;
  --text: #dbdee1; --muted: #a3a9b2; --acc: #5865f2; --acc-h: #4752c4; --ok: #23a55a; --ok-b: #248046; --warn: #f0b232; --neg: #f5555a; --neg-b: #da373c; --rx: #7983f5; --sw: #23a55a; --text-btn: #00a8fc;
  --r: 8px; --r-in: 6px; --r-btn: 4px; --r-search: 4px; --side-w: 72px; --bar-h: 48px;
  .link, a.hint { color: #00a8fc; } h2, h3, .t1, .stat-value, .mini-value { color: #f2f3f5; }
  .topbar { box-shadow: 0 1px 2px rgb(0 0 0 / .3); border-color: #1e1f22; }
  .btn:not(.btn-icon, .btn-text, .btn-primary), .tool-btn:not(.active) { background: #4e5058; color: #fff; } .btn:not(.btn-icon, .btn-text, .btn-primary):hover, .tool-btn:not(.active):hover { background: #6d6f78; }
  .tool-btn .msi, .tpill, .addr-port { color: #c9cdfb; } .tool-btn.active .msi { color: #fff; }
  /* an embed: coloured line on the left */
  .stat { border-left: 4px solid var(--c, var(--acc)); border-radius: 4px; }
  .tf > label { font-size: 12px; font-weight: 700; text-transform: uppercase; color: #b5bac1; } .poll-interval-btn, .tab-nav-btn { border-radius: 4px; background: none; color: #b5bac1; } .poll-interval-btn.active, .tab-nav-btn.active { background: #43444b; color: #fff; }
  /* avatar with the presence mark in its corner */
  .mon-row .flag-box, #monitor .flag-box { overflow: visible; } .mon-row .flag-box { width: 40px; height: 40px; } .flag-box[class*="st-"] { background: #5865f2; } .flag-box img { border-radius: 50%; }
  .flag-box[class*="st-"]::after { content: ""; position: absolute; z-index: 2; right: -3px; bottom: -3px; width: 12px; height: 12px; border: 3px solid var(--panel); border-radius: 50%; background: var(--st); } .flag-box.st-down::after { background: linear-gradient(var(--panel), var(--panel)) center / 8px 3px no-repeat, #f23f43; }
  .st-dot::after, .st-dot.st-dot::after { content: "dns" !important; color: #fff; font-size: 22px; }
  #log .card { background: none; padding: 0; } #log thead { display: none; } #log .table td { border: 0; padding: 8px 12px 8px 4px; vertical-align: top; } #logBody .ev-kind { width: 40px; height: 40px; color: #fff; background: #5865f2; } #logBody .ev-kind.up { background: #23a55a; } #logBody .ev-kind:is(.down, .auth_fail) { background: #da373c; } #logBody .ev-text { font-size: 15px; } #logBody .ev-text::first-line { font-weight: 600; color: #f2f3f5; } #logBody td:first-child { width: 56px; }
}
@media (min-width: 900px) {
  html[data-style="dc"]:not([data-nav="top"]) {
    .dock-in { gap: 8px; padding: 12px 0; } .di { width: 48px; height: 48px; border-radius: 24px; background: #313338; color: #dbdee1; transition: border-radius .15s, background-color .15s; } .di:hover, .di.on { border-radius: 16px; background: #5865f2; color: #fff; }
    .di::before { content: ""; position: absolute; left: -12px; top: 0; bottom: 0; margin: auto; width: 4px; height: 0; border-radius: 0 4px 4px 0; background: #fff; transition: height .15s; } .di:hover::before { height: 20px; } .di.on::before { height: 40px; }
    &[data-nav="right"] .di::before { left: auto; right: -12px; border-radius: 4px 0 0 4px; }
  }
}

/* ==================== Viber ==================== */
html[data-style="vb"] {
  --font: Roboto, "Open Sans", "Segoe UI", system-ui, sans-serif;
  --bg: #17151d; --bar: #211e2a; --side: linear-gradient(#7d6cf5, #5a48d0); --panel: #211e2a; --over: #2b2737; --field: #312d3e; --line: #332f40;
  --text: #f4f2fa; --muted: #a59fb8; --acc: #7360f2; --acc-h: #8575f5; --ok: #8dd06b; --on-ok: #14220c; --warn: #ffb84d; --neg: #ff6b7a; --neg-b: #d8394c; --rx: #9a8bff; --beat: #8a7bf7; --text-btn: #a99dff;
  --r: 14px; --r-in: 10px; --r-btn: 20px; --side-w: 84px;
  .link, a.hint, .tpill, .addr-port, .tool-btn:not(.active) .msi, .ev-kind:not(.up, .down, .auth_fail) { color: #a99dff; }
  .di { color: #ffffffd0; } .di:hover { color: #fff; background: #ffffff1f; } .di.on { color: #fff; background: #ffffff33; }
  .mon-row .flag-box { width: 48px; height: 48px; } .flag-box[class*="st-"] { background: linear-gradient(135deg, #9c8ffb, #6a57e8); } .flag-box.st-down { background: linear-gradient(135deg, #ff8f8f, #e0425a); } .flag-box.st-wait { background: linear-gradient(135deg, #ffcf7a, #f09a2a); } .flag-box.is-off { background: #5b556c; } .st-dot::after { color: #fff; }
  .badge-status.online { background: #7360f2; color: #fff; }
  .section-head .h2 { font-weight: 600; } .tabs { border-bottom: 1px solid var(--line); gap: 0; margin-bottom: 14px; padding: 0 !important; } .tabs .tab-nav-btn { height: 42px; border-radius: 0; background: none; color: var(--muted); } .tabs .tab-nav-btn.active { color: #a99dff; background: none; box-shadow: inset 0 -3px 0 #7360f2; }
}
/* ==================== WhatsApp ==================== */
html[data-style="wa"] {
  --font: "Segoe UI", "Helvetica Neue", Helvetica, "Open Sans", Arial, sans-serif;
  --bg: #0b141a; --bar: #202c33; --side: #202c33; --panel: #111b21; --over: #202c33; --field: #2a3942; --well: #0b141a; --line: #222d34;
  --text: #e9edef; --muted: #8fa0aa; --acc: #00a884; --acc-h: #06cf9c; --on-acc: #06110e; --ok: #25d366; --ok-b: #00a884; --on-ok: #06110e; --warn: #ffd279; --neg: #f5707f; --neg-b: #c5344a; --side-t: #aebac1;
  --r: 12px; --r-in: 8px; --r-btn: 24px; --r-search: 8px; --side-w: 64px; --bar-h: 60px;
  .di.on { color: #e9edef; }
  .h2 { font-weight: 700; } .poll-interval-btn.active, .tab-nav-btn.active { background: #0a332c; color: #00d9a6; }
  #nodes > .list { padding: 0; } .mon-row { border-radius: 0; padding: 11px 16px; } .mon-row + .mon-row { box-shadow: inset 0 1px 0 var(--line); } .mon-row .flag-box { width: 49px; height: 49px; } .mon-row .t1 { font-size: 16px; font-weight: 400 !important; }
  .flag-box[class*="st-"] { background: #6a7175; } .flag-box.st-up { background: #00a884; } .flag-box.st-down { background: #c5344a; } .st-dot::after { color: #fff; }
  .tpill { padding: 0; background: none; color: #53bdeb; font-size: 13px; font-weight: 400; } .addr { background: none; } .addr > * { padding: 0; font-size: 13px; color: var(--muted); } .addr-port { border: 0; } .addr-port::before { content: ":"; }
  .ev-kind { color: #fff; background: #54656f; } .ev-kind.up { color: #fff; background: #00a884; } .ev-kind:is(.down, .auth_fail) { color: #fff; background: #c5344a; }
  /* the log is a conversation on a doodle wallpaper */
  #log .card { padding: 18px; background: #0b141a url(/static/looks/doodle.svg) 0 0 / 260px; border: 1px solid var(--line); } #log thead, #logBody:has(.ev-kind) td:first-child { display: none; } #log .table, #logBody { display: block; }
  #logBody:has(.ev-kind) { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; } #logBody tr:has(.ev-kind) { position: relative; display: flex; align-items: flex-end; gap: 14px; max-width: min(560px, 94%); padding: 7px 9px 6px 11px; border-radius: 0 8px 8px; background: #202c33; box-shadow: 0 1px 1px rgb(0 0 0 / .25); }
  #logBody tr:has(.ev-kind)::before { content: ""; position: absolute; left: -8px; top: 0; border: 4px solid transparent; border-top-color: #202c33; border-right-color: #202c33; } #logBody tr:has(.ev-kind:not(.up, .down, .auth_fail)) { align-self: flex-end; border-radius: 8px 0 8px 8px; background: #005c4b; } #logBody tr:has(.ev-kind:not(.up, .down, .auth_fail))::before { left: auto; right: -8px; border-color: #005c4b transparent transparent #005c4b; }
  #logBody tr:has(.ev-kind) td { height: auto; padding: 0; border: 0; background: none !important; } #logBody .ev-text { font-size: 14px; overflow-wrap: anywhere; } #logBody tr:has(.ev-kind) td.r { font-size: 11px; color: #ffffffa6; } #logBody tr:has(.ev-kind:not(.up, .down, .auth_fail)) td.r::after { content: "done_all"; margin-left: 4px; font: 15px/1 "Material Symbols Rounded"; font-feature-settings: "liga"; vertical-align: -3px; color: #53bdeb; }
}
@media (min-width: 900px) { html[data-style="wa"]:not([data-nav="top"]) { .di { width: 44px; height: 44px; border-radius: 50%; } } }

/* ==================== Yandex Music ==================== */
html[data-style="ym"] {
  --font: "YS Text", "Golos Text", "Helvetica Neue", Arial, sans-serif;
  --bg: #0b0b0d; --bar: rgb(11 11 13 / .9); --side: #131316; --panel: #18181c; --over: #222227; --field: #2a2a30; --line: #26262c;
  --text: #fff; --muted: #9d9da6; --acc: #ffdb4d; --acc-h: #ffe680; --on-acc: #1a1a1a; --ok: #ffdb4d; --on-ok: #1a1a1a; --warn: #ff9d4d; --neg: #ff5c6c; --neg-b: #d92f43; --text-btn: #ffdb4d;
  --r: 20px; --r-in: 14px; --r-btn: 22px;
  .di.on { color: #fff; background: #2a2a30; } .di.on .msi { color: #ffdb4d; }
  .topbar { border: 0; } .poll-interval-btn.active, .tab-nav-btn.active { background: #fff; color: #111; }
  /* a glowing wave behind the page title */
  .section-head { position: relative; min-height: 132px; padding: 24px 28px; border-radius: 24px; overflow: hidden; isolation: isolate; background: #17120f; } .section-head .h2 { font-size: 32px; } .section-head .seg-label, .section-head .hint, .section-head .h2-meta { color: #ffffffd9; }
  .section-head::before { content: ""; position: absolute; inset: -60% -10%; z-index: -1; background: radial-gradient(closest-side, #ffb02ecc, transparent) 8% 40% / 46% 70% no-repeat, radial-gradient(closest-side, #ff4d6dcc, transparent) 45% 70% / 50% 70% no-repeat, radial-gradient(closest-side, #a04dffcc, transparent) 85% 30% / 50% 80% no-repeat; animation: ym-wave 14s ease-in-out infinite alternate; }
  .section-head::after { content: ""; position: absolute; inset: 0; z-index: -1; background: rgb(0 0 0 / .38); } .section-head .btn:not(.btn-primary), .section-head .poll-interval-btn:not(.active) { background: rgb(0 0 0 / .45); color: #fff; }
  .mon-row .flag-box { border-radius: 10px; }
}
@keyframes ym-wave { to { transform: translateX(7%) scale(1.15, 1.3) rotate(4deg); } }

/* ==================== Spotify ==================== */
html[data-style="sp"] {
  --font: Montserrat, "Helvetica Neue", Helvetica, Arial, sans-serif;
  --bg: #000; --bar: #000; --side: #121212; --panel: #181818; --over: #2a2a2a; --field: #2a2a2a; --well: #121212; --line: #2a2a2a;
  --text: #fff; --muted: #b3b3b3; --acc: #1ed760; --acc-h: #3be477; --on-acc: #000; --ok: #1ed760; --on-ok: #000; --warn: #ffa42b; --neg: #ff6b78; --neg-b: #c8283a; --text-btn: #b3b3b3; --toast: #fff; --toast-t: #000;
  --r: 8px; --r-in: 6px; --r-btn: 24px; --bar-h: 64px; --max: none;
  .topbar { border: 0; } .di.on { color: #fff; } .di .lb { font-weight: 700; }
  .poll-interval-btn.active, .tab-nav-btn.active { background: #fff; color: #000; } .btn-primary { font-weight: 700; } .btn-primary:hover { transform: scale(1.03); }
  .section-head .h2 { font-size: 34px; font-weight: 700; letter-spacing: -.03em; } .badge-status.online { color: #1ed760; background: none; } .badge-status.offline { color: #ff6b78; background: none; }
  /* a numbered track list with square covers */
  #nodes > .list { counter-reset: n; background: none; padding: 0; } .mon-row { counter-increment: n; } .mon-row::before { content: counter(n); width: 20px; flex: none; text-align: right; color: var(--muted); font-size: 15px; } .selecting .mon-row::before { content: none; }
  .mon-row .flag-box { width: 46px; height: 46px; border-radius: 4px; } .flag-box.st-up { background: linear-gradient(135deg, #1ed760, #0b5f2b); } .flag-box.st-down { background: linear-gradient(135deg, #ff6b78, #7d1320); } .flag-box.st-wait { background: linear-gradient(135deg, #ffa42b, #7d4b08); } .st-dot::after { color: #fff; } .mon-row:has(.st-up) .t1 { color: #1ed760; }
  /* an equaliser */
  .beats { align-items: flex-end; height: 24px; } .beats i { height: 70%; } .beats i:nth-child(3n) { height: 100%; } .beats i:nth-child(4n+1) { height: 50%; } .beats i:nth-child(5n+2) { height: 85%; }
}
@media (min-width: 900px) {
  html[data-style="sp"] .main { min-height: calc(100vh - 80px); padding: 24px 24px 32px; border-radius: 8px; background: linear-gradient(#1f5a38, #121212 300px) #121212; margin-right: 8px; margin-left: 8px; }
  html[data-style="sp"]:not([data-nav="top"]) { .dock { top: 64px; bottom: 8px; left: 8px; width: 224px; } .dock-in { border-radius: 8px; } body:has(.dock) .topbar { margin-left: -232px; } &[data-nav="right"] { .dock { left: auto; right: 8px; } body:has(.dock) .topbar { margin: 0 -232px 0 0; } } }
  html[data-style="sp"][data-nav="top"] .dock-in { background: #000; }
}

/* ==================== Miami noir: our own look ==================== */
html[data-style="mi"] {
  --font: "Golos Text", "Segoe UI", system-ui, sans-serif; --head-f: Oswald, "Arial Narrow", sans-serif;
  --bg: #0b0a14; --bar: rgb(13 10 20 / .82); --side: rgb(13 10 20 / .82); --panel: rgb(17 13 25 / .88); --over: rgb(255 255 255 / .06); --field: #2a2233; --well: rgb(0 0 0 / .4); --line: rgb(255 255 255 / .1);
  --text: #f6eef0; --muted: #b5a6b3; --acc: #e0202f; --acc-h: #f23a47; --ok: #35c9b5; --on-ok: #04211d; --warn: #ffb35c; --neg: #ff5a63; --neg-b: #b8121f; --rx: #ff5a63; --text-btn: #ff7a80; --surface: #130f1b;
  --r: 4px; --r-in: 4px; --r-btn: 3px; --r-search: 4px; --side-w: 88px; --bar-h: 60px;
  body::before { content: ""; position: fixed; inset: 0; z-index: -1; background: url(/static/looks/noir.svg) center bottom / cover no-repeat; pointer-events: none; height: auto; filter: none; animation: none; }
  #brandBox { border-radius: 4px; } .topbar .app-title { font: 600 21px/1.15 var(--head-f); letter-spacing: .08em; text-transform: uppercase; }
  .h2 { font: 600 34px/1.15 var(--head-f); text-transform: uppercase; letter-spacing: .03em; } .card-title, .group-title, .h3 { font: 500 19px/1.3 var(--head-f); letter-spacing: .03em; } .stat-value, .mini-value { font-family: var(--head-f); font-weight: 600; } .stat-value { font-size: 34px; }
  .group-title > .msi, .card-title > .msi { color: #ff5a63; } .link, a.hint, .tpill, .addr-port, .tool-btn:not(.active) .msi, .ev-kind:not(.up, .down, .auth_fail) { color: #ff7a80; }
  .di { border-radius: 4px; color: #cbbcc8; } .di.on { color: #fff; background: #b8121f; }
  .card, .mini, #nodes > .list { box-shadow: inset 0 0 0 1px var(--line); } .card { border-top: 2px solid #b8121f; }
  .modal-box, .sort-menu { background: #130f1b; }
  .flag-box, .stat-label > .msi, .ev-kind { border-radius: 4px; } .st-up .st-dot::after { content: "fingerprint"; } .st-down .st-dot::after { content: "water_drop"; }
  .poll-interval-btn, .tab-nav-btn, .pill, .chk, .badge-status { border-radius: 3px; } .pill.p-muted, .pill.p-info { background: #2a2233; }
  .login { background: rgb(13 10 20 / .86); } .login .brand-big { font: 600 34px/1.2 var(--head-f); letter-spacing: .08em; text-transform: uppercase; } .login .empty-icon { border-radius: 4px; }
}

/* previews in the settings */
.style-pic:is(.dc, .vb, .wa, .ym, .sp) { background: linear-gradient(90deg, var(--a) 30px, var(--b) 30px); }
.style-pic:is(.dc, .vb, .wa, .ym, .sp) .p-card { top: 14px; left: 42px; right: 12px; height: 34px; border-radius: 8px; background: var(--c1); }
.style-pic:is(.dc, .vb, .wa, .ym, .sp) .p-dock { left: 7px; bottom: auto; top: 14px; width: 16px; height: 16px; margin: 0; border-radius: 6px; background: var(--d); }
.style-pic:is(.dc, .vb, .wa, .ym, .sp) .p-on { left: 42px; bottom: 14px; width: 34%; height: 24px; margin: 0; border-radius: var(--q, 12px); background: var(--e); }
.style-pic.dc { --a: #1e1f22; --b: #313338; --c1: #2b2d31; --d: #5865f2; --e: #5865f2; --q: 4px; } .style-pic.vb { --a: #6a58e6; --b: #17151d; --c1: #2b2737; --d: #fff; --e: #7360f2; }
.style-pic.wa { --a: #202c33; --b: #0b141a; --c1: #202c33; --d: #00a884; --e: #005c4b; --q: 8px 0 8px 8px; } .style-pic.ym { --a: #131316; --b: #0b0b0d; --c1: linear-gradient(90deg, #d98a1e, #d63d5b, #7f3dcc); --d: #ffdb4d; --e: #ffdb4d; } .style-pic.sp { --a: #121212; --b: linear-gradient(#1f5a38, #121212); --c1: #181818; --d: #fff; --e: #1ed760; }
.style-pic.sp { background: linear-gradient(90deg, #121212 28px, #000 28px 32px, transparent 32px), linear-gradient(#1f5a38, #121212); }
.style-pic.mi { background: url(/static/looks/noir.svg) center bottom / cover; } .style-pic.mi .p-card { border-radius: 2px; border-top: 2px solid #b8121f; background: rgb(17 13 25 / .85); } .style-pic.mi .p-dock { border-radius: 2px; background: rgb(13 10 20 / .85); } .style-pic.mi .p-on { border-radius: 2px; background: #b8121f; }
````

### `relay.css`

````css
/* What Relay needs on top of the looks. Loaded last. */
html[data-style]:not([data-style="std"]) {
  .section { margin-top: 32px; }                    /* here all sections are on one page */
  .section-head { margin-bottom: 16px; }
  .topbar .logo-mark { width: 36px; height: 36px; }
  .di.add .msi { color: var(--on-primary); }
}
html[data-style="mc"] .topbar .logo-mark { display: none; }

/* the second line of the traffic charts is as important as the first one here */
html:is([data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) { --tx: var(--muted); }

/* phone: long tile names and the port line do not fit next to the burger button */
@media (max-width: 899px) {
  html[data-style="remna"] .topbar { .app-sub { display: none; } .app-title { display: block; white-space: nowrap; } .btn-icon { flex: none; } }
}
@media (max-width: 479px) {
  html:is([data-style="dc"], [data-style="vb"], [data-style="wa"], [data-style="ym"], [data-style="sp"], [data-style="mi"]) .stat {
    padding: 14px 12px; .stat-label { font-size: 12px; gap: 7px; } .stat-label > .msi { width: 26px; height: 26px; font-size: 15px; }
  }
}
````

---

## 8. Код JS

### `remna.js`

````js
// Shared by all looks but "std" and "ios": icon sets, burger menu, sidebar logo. Styles: remna, mc, gh, tg, apps .css.
// Icons are tagged with data-i="<material name>"; the icon file of the look (loaded only when it is on) maps it to a picture.
(() => {
  const root = document.documentElement;
  // names that all four icon files have; any other icon stays a Material Symbol instead of an empty square
  const HAVE = new Set('add arrow_back arrow_drop_down auto_awesome backup badge check check_circle checklist close construction content_copy delete dns dock_to_bottom dock_to_left dock_to_right download edit encrypted error fact_check favorite flag forum gpp_bad history home http image info insights key lan language link link_off lock logout monitor_heart monitoring move_up network_ping notifications open_in_new palette pause pause_circle play_arrow progress_activity public receipt_long refresh report save schedule search send settings settings_backup_restore sort speed style timeline travel_explore trending_up tune upload upload_file verified'.split(' '));
  const tag = el => { const n = el.textContent.trim(); if (!HAVE.has(n)) delete el.dataset.i; else if (el.dataset.i !== n) el.dataset.i = n; };
  const tagAll = node => { if (node.matches?.('.msi')) tag(node); node.querySelectorAll?.('.msi').forEach(tag); };
  const watch = new MutationObserver(list => list.forEach(m => {
    const own = m.target.nodeType === 1 && m.target.closest('.msi'); if (own) tag(own);
    m.addedNodes.forEach(tagAll);
  }));

  const dock = document.querySelector('.dock-in'), bar = document.querySelector('.topbar .flex.items-center.gap-3');
  const open = v => { root.classList.toggle('rw-open', v); document.querySelector('.rw-burger')?.setAttribute('aria-expanded', v); };
  if (dock && bar) {
    dock.insertAdjacentHTML('afterbegin', '<div class="rw-brand rw-only"><img src="/static/img/logo.png" alt="" onerror="this.remove()"><span class="msi">monitor_heart</span><span><b>Nginx</b> Relay</span></div>');
    bar.insertAdjacentHTML('afterbegin', '<button class="rw-burger" type="button" aria-label="Меню" aria-expanded="false"><i></i></button>');
    document.addEventListener('click', e => {
      if (e.target.closest('.rw-burger') && !root.classList.contains('rw-open')) open(true);
      else if (!e.target.closest('.dock') || e.target.closest('.di')) open(false);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  }

  const narrow = matchMedia('(max-width: 899px)');
  const side = () => root.classList.toggle('rw-side', narrow.matches || ['left', 'right'].includes(root.dataset.nav));
  narrow.addEventListener('change', side); new MutationObserver(side).observe(root, { attributeFilter: ['data-nav'] }); side();

  // looks that come with their own icon set
  const SETS = { remna: 'remna-icons.css', mc: 'mc-icons.css', gh: 'gh-icons.css', mi: 'mi-icons.css' };
  window.setIcons = style => {
    watch.disconnect(); open(false);
    document.getElementById('iconSet')?.remove();
    if (!SETS[style]) return;
    document.head.insertAdjacentHTML('beforeend', `<link id="iconSet" rel="stylesheet" href="/static/looks/${SETS[style]}">`);
    tagAll(document.body);
    watch.observe(document.body, { childList: true, subtree: true });
  };
})();
````

### `ios.js`

````js
// "iOS" look: wallpaper, light-bending glass edges and the draggable tab bar drop.
// Styles are in ios.css. Nothing here runs or shows while the standard look is on.
(() => {
  const root = document.documentElement, NS = 'http://www.w3.org/2000/svg';
  const on = () => root.dataset.style === 'ios';

  // ---------- wallpaper: glossy ribbons, coloured by the theme through CSS variables ----------
  const ribbon = (d, w) => `<path d="${d}" stroke="#000" stroke-opacity=".28" stroke-width="${w * 1.25}" transform="translate(0 ${w * .16})" filter="url(#wsoft)"/>
    <path d="${d}" style="stroke:var(--w-r)" stroke-width="${w}"/>
    <path d="${d}" style="stroke:var(--w-h)" stroke-opacity=".55" stroke-width="${w * .1}" transform="translate(0 ${-w * .25})" filter="url(#wedge)"/>
    <path d="${d}" style="stroke:var(--w-h)" stroke-opacity=".25" stroke-width="${w * .05}" transform="translate(0 ${w * .3})" filter="url(#wedge)"/>`;
  const wall = document.createElement('div');
  wall.id = 'wall'; wall.setAttribute('aria-hidden', 'true');
  wall.innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" fill="none"><defs>
    <linearGradient id="wbg" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--w-a)"/><stop offset="1" style="stop-color:var(--w-b)"/></linearGradient>
    <filter id="wsoft" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1400"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="wedge" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1400"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
    <rect width="1600" height="1000" fill="url(#wbg)"/>
    ${ribbon('M-100 120C260 20 520 260 860 170S1380-40 1720 90', 74)}
    ${ribbon('M-100 560C180 420 420 700 800 640S1280 300 1720 420', 96)}
    ${ribbon('M-100 900C240 760 460 980 820 840S1340 760 1720 900', 84)}
    ${ribbon('M260-100C340 240 160 420 420 640S620 900 560 1120', 58)}
    ${ribbon('M1180-100C1060 220 1340 420 1220 700S1380 940 1330 1120', 64)}</svg>`;
  document.body.prepend(wall);

  // ---------- lens: the rim of the glass bends what is behind it ----------
  // Only Chromium can run an SVG filter on the backdrop; elsewhere the CSS blur alone is used.
  const canLens = /Chrome\//.test(navigator.userAgent);
  const defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.style.position = 'absolute';
  if (canLens) document.body.append(defs);

  // ---------- glass settings (Settings → Appearance), kept in this browser ----------
  // [key, name, min, max, unit, what it does]
  const SET = [['blur', 'Размытие', 0, 30, 'px', 'Насколько мутное стекло'], ['bend', 'Преломление', 0, 80, 'px', 'Как сильно края гнут фон'], ['edge', 'Ширина края', 8, 50, 'px', 'Толщина скруглённой кромки'],
    ['tint', 'Затемнение', 0, 85, '%', 'Темнее — текст читается легче'], ['sat', 'Насыщенность', 100, 220, '%', 'Яркость красок за стеклом'], ['rim', 'Блик по краю', 0, 200, '%', 'Светлая линия по контуру']];
  const PRESETS = { clear: { blur: 1, bend: 40, edge: 26, tint: 26, sat: 125, rim: 100 }, frost: { blur: 14, bend: 34, edge: 26, tint: 34, sat: 160, rim: 100 }, solid: { blur: 24, bend: 20, edge: 18, tint: 72, sat: 140, rim: 60 } };
  const cfg = { ...PRESETS.clear };
  try { const s = JSON.parse(localStorage.getItem('relay_glass')) || {}; for (const [k, , a, z] of SET) if (Number.isFinite(s[k])) cfg[k] = Math.min(z, Math.max(a, s[k])); } catch (e) {}
  const setVars = () => { for (const [k, , , , u] of SET) root.style.setProperty('--g-' + k, u === '%' ? cfg[k] / 100 : cfg[k] + 'px'); };
  setVars();

  // glass made of one piece: [selector, bevel depth px, bend px]; the bend follows the setting
  const GLASS = [['.dock-in', 16, 22], ['.topbar .btn-icon', 12, 14], ['.bulk-bar', 14, 18], ['.sort-menu', 18, 26], ['.modal-box', 24, 34]];
  const PANES = '.main .card, .login, .mini';

  // displacement map: red/green say how far each pixel looks towards the middle
  // of a w × h shape; only the sw × sh piece at (ox, oy) is drawn
  function bendMap(w, h, r, depth, ox, oy, sw, sh) {
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const g = c.getContext('2d'), img = g.createImageData(sw, sh), px = img.data;
    const hx = w / 2 - r, hy = h / 2 - r;
    for (let y = oy, i = 0; y < oy + sh; y++) for (let x = ox; x < ox + sw; x++, i += 4) {
      const dx = x + .5 - w / 2, dy = y + .5 - h / 2, qx = Math.abs(dx) - hx, qy = Math.abs(dy) - hy;
      let nx = 0, ny = 0, inside; // distance to the outline and the direction out of the shape
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); inside = r - l; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { inside = r - qx; nx = 1; } else { inside = r - qy; ny = 1; }
      const t = Math.min(1, Math.max(0, 1 - inside / depth)), k = (1 - Math.sqrt(1 - t * t)) * .5; // round bevel
      px[i] = 127.5 - nx * Math.sign(dx) * k * 255; px[i + 1] = 127.5 - ny * Math.sign(dy) * k * 255; px[i + 2] = 127; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  let n = 0;
  const made = new Map(); // same size and settings → same filter
  function lens(el, w, h, r, depth, bend, part) {
    const [ox, oy, sw, sh] = part || [0, 0, w, h];
    if (!bend) { el.style.setProperty('--lens', 'blur(0px)'); return; }
    const key = [w, h, r, depth, bend, ox, oy, sw, sh, !part].join();
    let id = made.get(key);
    if (!id) {
      made.set(key, id = 'lens-' + ++n);
      // menus and windows: red bends a little less than blue, a thin colour fringe like in real glass.
      // Cards get one plain pass: there are many of them and three passes each made scrolling slow.
      const ch = (name, row, k) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend * 2 * k}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/><feColorMatrix in="d${name}" values="${row}  0 0 0 1 0" result="${name}"/>`;
      const f = document.createElementNS(NS, 'filter');
      for (const [k, v] of Object.entries({ id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', x: 0, y: 0, width: sw, height: sh, 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
      f.innerHTML = `<feImage href="${bendMap(w, h, r, Math.min(depth, w / 2, h / 2), ox, oy, sw, sh)}" x="0" y="0" width="${sw}" height="${sh}" preserveAspectRatio="none" result="map"/>`
        + (part ? `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend * 2}" xChannelSelector="R" yChannelSelector="G"/>` : ch('r', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0', .92) + ch('g', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0', 1) + ch('b', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', 1.08)
        + '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>');
      defs.append(f);
    }
    el.style.setProperty('--lens', `url(#${id})`);
  }
  const radius = (el, w, h) => Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);

  // A card is blurred as a whole, but bent only in strips along its edges: the middle has nothing to bend,
  // and bending the full area of a big card on every scrolled frame is too slow.
  function pane(el) {
    let g = el.querySelector(':scope > .glass');
    if (!g) { g = document.createElement('div'); g.className = 'glass'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<i></i>'; el.append(g); }
    const w = el.offsetWidth, h = el.offsetHeight; if (!canLens || !w || !h) return;
    const key = [w, h, cfg.bend, cfg.edge].join(); if (g._key === key) return; g._key = key;
    const t = Math.ceil(Math.max(cfg.edge, cfg.bend, 36)) + 4, r = radius(el, w, h);
    const parts = h <= t * 2.6 || w <= t * 2.6 ? [[0, 0, w, h]] : [[0, 0, w, t], [0, h - t, w, t], [0, t, t, h - 2 * t], [w - t, t, t, h - 2 * t]];
    while (g.children.length > parts.length + 1) g.lastChild.remove();
    while (g.children.length < parts.length + 1) g.append(document.createElement('i'));
    parts.forEach((p, k) => {
      const s = g.children[k + 1]; [s.style.left, s.style.top, s.style.width, s.style.height] = p.map(v => v + 'px');
      lens(s, w, h, r, cfg.edge, cfg.bend, p);
    });
  }
  const params = new Map();
  const shape = el => {
    if (made.size > 160) { made.clear(); defs.replaceChildren(); queueMicrotask(glassAll); return; } // many window sizes were tried: start over
    const p = params.get(el); if (!p) return pane(el);
    const w = el.offsetWidth, h = el.offsetHeight; if (canLens && w && h) lens(el, w, h, radius(el, w, h), p[0], Math.round(p[1] * cfg.bend / 40));
  };
  const ro = new ResizeObserver(es => { if (on()) es.forEach(e => e.target.isConnected ? shape(e.target) : ro.unobserve(e.target)); });
  for (const [sel, depth, bend] of GLASS) document.querySelectorAll(sel).forEach(el => { params.set(el, [depth, bend]); ro.observe(el); });
  const watchPanes = () => document.querySelectorAll(PANES).forEach(el => { ro.observe(el); if (on()) pane(el); });
  const glassAll = () => { document.querySelectorAll('.glass').forEach(g => g._key = ''); params.forEach((p, el) => shape(el)); watchPanes(); };
  // the monitor list is drawn anew on every refresh
  const nodes = document.getElementById('nodesContainer');
  if (nodes) new MutationObserver(watchPanes).observe(nodes, { childList: true });

  const box = document.getElementById('glassSet');
  if (box) {
    box.innerHTML = SET.map(([k, name, a, z, u, hint]) => `<label class="g-row"><span><b>${name}</b><span class="hint">${hint}</span></span><output id="g-${k}"></output><input type="range" min="${a}" max="${z}" data-g="${k}" aria-label="${name}"></label>`).join('');
    const seg = document.getElementById('glassPresets');
    const show = () => {
      for (const [k, , a, z, u] of SET) { const i = box.querySelector(`[data-g=${k}]`); i.value = cfg[k]; i.style.setProperty('--at', (cfg[k] - a) / (z - a)); document.getElementById('g-' + k).textContent = cfg[k] + ' ' + u; }
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('active', SET.every(([k]) => PRESETS[b.dataset.preset][k] === cfg[k])));
    };
    let wait;
    const change = v => { Object.assign(cfg, v); setVars(); show(); try { localStorage.setItem('relay_glass', JSON.stringify(cfg)); } catch (e) {} cancelAnimationFrame(wait); wait = requestAnimationFrame(glassAll); };
    box.addEventListener('input', e => change({ [e.target.dataset.g]: +e.target.value }));
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) change(PRESETS[b.dataset.preset]); });
    show();
  }

  // ---------- tab bar drop ----------
  const dock = document.querySelector('.dock-in');
  let place = () => {};
  if (dock) {
    const blob = document.createElement('span'); blob.className = 'blob'; dock.prepend(blob);
    const tabs = [...dock.querySelectorAll('.di[data-dock]')];
    let drag = null, moved = false;
    const column = () => getComputedStyle(dock).flexDirection === 'column';
    place = () => {
      const t = dock.querySelector('.di.on'); if (!t || drag || !on()) return;
      blob.style.width = t.offsetWidth + 'px'; blob.style.height = t.offsetHeight + 'px';
      blob.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop}px)`;
    };
    new MutationObserver(place).observe(dock, { subtree: true, attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(place).observe(dock);
    tabs.forEach(t => t.draggable = false);
    const nearest = e => tabs.reduce((best, t) => {
      const b = t.getBoundingClientRect(), d = column() ? Math.abs(e.clientY - b.top - b.height / 2) : Math.abs(e.clientX - b.left - b.width / 2);
      return d < best.d ? { t, d } : best;
    }, { d: Infinity }).t;
    dock.addEventListener('pointerdown', e => {
      moved = false;
      if (on() && e.button === 0 && e.target.closest('.di.on')) drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      moved = true; blob.classList.add('held');
      const b = dock.getBoundingClientRect(), col = column(), first = tabs[0], last = tabs[tabs.length - 1];
      const at = (p, size, a, z) => Math.max(a, Math.min(z, p - size / 2));
      const x = col ? first.offsetLeft : at(e.clientX - b.left, blob.offsetWidth, first.offsetLeft, last.offsetLeft);
      const y = col ? at(e.clientY - b.top, blob.offsetHeight, first.offsetTop, last.offsetTop) : first.offsetTop;
      blob.style.transform = `translate(${x}px, ${y}px) scale(1.1, 1.16)`;
    });
    const end = e => {
      if (!drag) return;
      drag = null; blob.classList.remove('held');
      if (moved && e.type === 'pointerup') location.hash = nearest(e).getAttribute('href');
      place();
      setTimeout(() => moved = false); // the click that follows a drag is swallowed below
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    dock.addEventListener('click', e => { if (moved) e.preventDefault(); }, true);
  }

  window.applyStyle = name => {
    name = ['ios', 'remna', 'mc', 'gh', 'tg', 'dc', 'vb', 'wa', 'ym', 'sp', 'mi'].includes(name) ? name : 'std';
    root.dataset.style = name;
    root.classList.toggle('lens', canLens);
    setIcons(name); // remna.js
    try { localStorage.setItem('relay_style', name); } catch (e) {}
    document.querySelectorAll('.style-card').forEach(c => { c.classList.toggle('active', c.dataset.styleVal === name); c.setAttribute('aria-pressed', c.dataset.styleVal === name); });
    if (on()) { glassAll(); requestAnimationFrame(place); }
  };
  applyStyle(root.dataset.style);
})();
````
