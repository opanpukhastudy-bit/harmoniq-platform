# Harmoniq

Платформа для публікації й читання матеріалів про ментальне здоров’я. Читачі знаходять авторів та зберігають статті, а автори публікують власні тексти з обкладинками. Публічні сторінки доступні без реєстрації.

[Issues](https://github.com/opanpukhastudy-bit/harmoniq-platform/issues) · [Projects репозиторію](https://github.com/opanpukhastudy-bit/harmoniq-platform/projects) · [Технічні рішення](TECH.md) · [Figma](https://www.figma.com/design/y0EqkXPtISzsWN1jywzaGb/?node-id=1057-33416)

## Учасники та відповідальність

Проєкт реалізовано індивідуально. Олексій Панпуха (@opanpukhastudy-bit) відповідає за архітектуру, frontend, backend, базу даних, тести, DevOps, документацію, планування задач та комунікацію. Незалежне рев’ю потребує іншого учасника.

## Запуск з кореня репозиторію

Node.js 24 LTS і npm. Спільний lock-файл для двох частин застосунку.

```bash
npm ci
npm test
npm run build
npm start
```

[Локальна версія](http://localhost:3001) · [Swagger UI](http://localhost:3001/docs/) · [OpenAPI JSON](http://localhost:3001/openapi.json)

Альтернативний запуск через Docker Compose — `docker compose up --build`. База і фото контейнера зберігаються в окремому томі content. Нативний запуск використовує каталог data/. Збірка frontend/dist/ потрібна після кожної зміни клієнта.

## Перевірка

1. На новій базі є 22 демоавтори та 12 статей. Демоавтори не мають паролів. Створіть власний акаунт через Join now. Виберіть JPEG, PNG або WebP до 1 МіБ.
2. Створіть статтю на /create. Заголовок 3–48 символів, текст 100–4000 символів. Додайте обкладинку та виберіть дату. Ctrl+B і Ctrl+I додають маркери форматування.
3. Збережіть статтю й перевірте My Profile → Saved Articles. Перевірте редагування, вихід і повторний вхід.
4. Для додаткового браузерного тесту встановіть Python Playwright і Chromium. Виконуйте на окремій тестовій базі, оскільки smoke.py створює акаунт і статтю.

```bash
python3 -m venv .venv
.venv/bin/pip install playwright
.venv/bin/playwright install chromium
.venv/bin/python smoke.py
```

## Розгортання

[Harmoniq](https://ample-charm-production-99c62a3b.up.railway.app) · [Swagger UI](https://ample-charm-production-99c62a3b.up.railway.app/docs/) · [OpenAPI](https://ample-charm-production-99c62a3b.up.railway.app/openapi.json)

1. У Railway підключіть гілку `main` і збирайте застосунок із кореневого `Dockerfile`. Використовуйте одну репліку для SQLite.
2. Створіть публічний домен. Встановіть `ORIGIN` рівним HTTPS-адресі сайту без кінцевого слеша. Сервер читає `PORT` із середовища Railway.
3. Підключіть том до `/app/data` і задайте `DATA_DIR=/app/data`, `NODE_ENV=production`. Процесу потрібен запис у цей каталог для `app.sqlite` та `images/`. У демонстраційному середовищі для доступу до тому використано `RAILWAY_RUN_UID=0`.
4. Для демонстраційних статей задайте `SEED=1`. Для запуску з порожньою базою задайте `SEED=0` до першого старту.
5. Після деплою перевірте `GET /api/articles`, створіть статтю з обкладинкою та повторіть деплой. Відкрийте посилання на статтю й перевірте текст та зображення.
