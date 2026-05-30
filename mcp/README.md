# Zeus Fitness MCP Server

MCP-сервер для ZeusFit. Полное покрытие всех API-эндпоинтов
для ролей: client, trainer, admin, superadmin.

## Установка

```bash
pip install -e .
# или
pip install mcp httpx pydantic
```

## Переменные окружения

```bash
cp .env.example .env
# заполни .env
```

| Переменная | Описание | По умолчанию |
|---|---|---|
| `API_URL` | Base URL бэкенда | `http://localhost:8000/api` |
| `ZEUS_ACCESS_TOKEN` | JWT access token текущего пользователя | — (обязательно) |
| `TRANSPORT` | `stdio` или `http` | `stdio` |
| `PORT` | Порт HTTP-сервера | `8001` |

## Запуск

### stdio (для Ollama Cloud / локальной разработки)
```bash
API_URL=http://localhost:8000/api \
ZEUS_ACCESS_TOKEN=eyJ... \
python -m src.main
```

### HTTP-сервер (для Next.js)
```bash
TRANSPORT=http \
PORT=8001 \
API_URL=http://localhost:8000/api \
ZEUS_ACCESS_TOKEN=eyJ... \
python -m src.main
```

## Подключение в Next.js (Ollama Cloud)

```typescript
import { Ollama } from 'ollama'

const ollama = new Ollama({
  host: 'https://ollama.com',
  headers: { Authorization: 'Bearer ' + process.env.OLLAMA_API_KEY },
})

const response = await ollama.chat({
  model: 'qwen2.5:72b-cloud',
  messages: [
    {
      role: 'system',
      content: `Роль пользователя: ${user.role}. ID: ${user.id}.`,
    },
    ...conversationHistory,
  ],
  mcp_servers: [
    {
      type: 'url',
      url: process.env.MCP_URL, // http://localhost:8001/mcp
    },
  ],
})
```

**Важно**: `ZEUS_ACCESS_TOKEN` на сервере должен соответствовать JWT
текущего пользователя. Обновляй его при каждом запросе — передавай токен
из заголовка Authorization запроса Next.js.

## Структура

```
zeus-fitness-mcp/
├── src/
│   ├── __init__.py
│   ├── main.py                      # Точка входа, регистрация всех инструментов
│   ├── client.py                    # HTTP-клиент, auth headers, handle_error
│   ├── tools_auth.py                # auth_register, auth_login, auth_refresh, auth_logout
│   ├── tools_users.py               # user_get_me, user_update_me, user_list, user_block...
│   ├── tools_memberships.py         # membership_get_my, membership_purchase, freeze...
│   ├── tools_classes.py             # classes_list, booking_create, booking_cancel...
│   ├── tools_pt_checkin_balance.py  # PT пакеты/сессии, check-in, balance, bonuses
│   └── tools_remaining.py           # services, products, trainers, progress, finance...
├── pyproject.toml
├── .env.example
└── README.md
```

## Инструменты (70+)

| Модуль | Инструменты |
|---|---|
| Auth | auth_register, auth_login, auth_refresh, auth_logout |
| Users | user_get_me, user_update_me, user_update_privacy, user_get_referral, user_list, user_get, user_create, user_update, user_delete, user_block, user_unblock |
| Membership config | membership_levels_list, time_windows_list, membership_durations_list, membership_options_list, membership_templates_list |
| Memberships | membership_get_my, membership_list, membership_get, membership_purchase, membership_freeze, membership_unfreeze, membership_cancel_preview, membership_cancel, membership_extend |
| Classes | class_types_list, classes_list, classes_my_available, class_get, class_create, class_update, class_delete, class_participants |
| Bookings | bookings_my, booking_create, booking_cancel |
| PT | pt_packages_my, pt_packages_list, pt_package_purchase, pt_sessions_my, pt_session_create, pt_session_cancel, pt_session_excuse |
| Check-in | checkin_create, checkin_scan, checkin_today, checkin_history |
| Balance | balance_my, balance_topup, balance_topup_self, balance_history_my, balance_history |
| Bonuses | bonuses_my, bonuses_history_my, bonuses_streak_my |
| Services | services_list, service_purchase, service_purchases_my |
| Products | products_list, product_purchase, product_purchases_my |
| Trainers | trainers_list, trainer_get, trainer_schedule_my, trainer_clients_my, trainer_stats_my, trainer_salary_my, trainer_schedule |
| Progress | progress_my, progress_create, goals_my, goal_create, goal_update |
| Finance | finance_revenue, finance_payments, finance_salary_calculate, finance_salary_mark_paid, finance_salaries |
| Reports | report_attendance, report_summary |
| Settings | settings_get, settings_update |
| Audit | audit_log_list |
