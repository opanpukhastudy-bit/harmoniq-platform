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

Публічне розгортання ще не підтверджено. Перед захистом потрібно додати сюди посилання на сайт та його /docs/ (задачі #22, #36). Потрібен один процес Node з постійним диском, HTTPS і правильно заданим ORIGIN. Для Compose проксі має передавати запити на 127.0.0.1:3001. Перевірте доступ з іншого пристрою.
