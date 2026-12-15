# 💸 ФинТрекер — PWA для финансовой грамотности

**🌐 Постоянная ссылка: https://nakaz1.github.io/fintracker/**
Работает на любом устройстве, устанавливается как приложение, работает офлайн.
Репозиторий: https://github.com/nakaz1/fintracker (деплой автоматический при `git push`).

Прототип: учёт трат, правило 50/30/20, цели накопления, подушка безопасности, долги и стратегии погашения.
Данные хранятся локально в браузере (localStorage), приложение работает офлайн.

## Запуск на ПК

```powershell
cd finance-pwa
powershell -ExecutionPolicy Bypass -File serve-tcp.ps1
# открыть http://localhost:8765
```

## Открыть на iPhone (локальная Wi-Fi сеть)

1. ПК и iPhone в одной Wi-Fi сети.
2. Запустить сервер: `powershell -ExecutionPolicy Bypass -File serve-tcp.ps1` (админ не нужен).
3. В окне сервера увидеть адрес вида `http://192.168.x.x:8765` — открыть его в **Safari** на iPhone.
4. Кнопка «Поделиться» → **«На экран „Домой“»** — приложение встанет как обычное.

Если телефон не подключается: брандмауэр должен разрешать TCP 8765
(правило "FinTracker PWA (TCP 8765)" уже создано), а Wi-Fi не должна быть гостевой
(изоляция клиентов).

⚠️ Офлайн-кэш (service worker) работает только по HTTPS. По локальному http приложение
работает, пока включён ПК. Для постоянного адреса и офлайна — задеплоить папку на
GitHub Pages / Netlify / Cloudflare Pages (бесплатно).

Альтернатива через интернет (нестабильно в некоторых сетях):
`cloudflared.exe tunnel --url http://localhost:8765 --no-autoupdate --protocol http2 --http-host-header localhost:8765`

## Важно

- Данные НЕ синхронизируются между устройствами — живут в браузере каждого устройства.
- Демо-данные можно очистить: в консоли браузера `localStorage.removeItem('fintracker')` и перезагрузка.

## Файлы

| Файл | Назначение |
|---|---|
| `index.html` | разметка, 4 вкладки |
| `styles.css` | тёмная тема, мобильная вёрстка |
| `app.js` | вся логика + localStorage |
| `manifest.webmanifest` | PWA-манифест |
| `sw.js` | service worker, офлайн-кэш |
| `icon*.svg`, `*.png` | иконки (PNG — для iPhone) |
| `serve.ps1` | локальный сервер на PowerShell |
| `make-icons.ps1` | генератор PNG-иконок |
