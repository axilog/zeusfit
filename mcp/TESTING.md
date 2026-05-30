# Быстрый старт: Тестирование MCP

## 1. Запуск бэкенда
```bash
cd /projects/zeusfit/api
uvicorn main:app --reload
```

## 2. Получение токена
```bash
# В новом терминале
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone": "+79000000001", "password": "admin123"}'

# Скопируй access_token из ответа
```

## 3. Установка токена
```bash
cd /projects/zeusfit/mcp
export ZEUS_ACCESS_TOKEN="твой_токен_здесь"
```

## 4. Тестирование

### Способ 1: Прямое тестирование инструментов
```bash
python test_tools.py
```

### Способ 2: Запуск MCP сервера
```bash
./test_mcp.sh
# или
TRANSPORT=stdio python -m src.main
```

### Способ 3: HTTP режим (для Next.js)
```bash
TRANSPORT=http PORT=8001 python -m src.main
```

## 5. Тестирование с Ollama

```bash
# Установи Ollama MCP CLI
npm install -g @modelcontextprotocol/inspector

# Запусти inspector
mcp-inspector python -m src.main

# Откроется браузер с UI для тестирования всех инструментов
```

## Примеры тестовых запросов

### Получить информацию о себе
```bash
curl http://localhost:8001/mcp \
  -H "Authorization: Bearer $ZEUS_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "user_get_me",
      "arguments": {}
    },
    "id": 1
  }'
```

### Список занятий
```bash
curl http://localhost:8001/mcp \
  -H "Authorization: Bearer $ZEUS_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "classes_list",
      "arguments": {"page": 1, "per_page": 10}
    },
    "id": 2
  }'
```

## Проверка доступных инструментов

```bash
# Список всех инструментов
curl http://localhost:8001/mcp \
  -H "Authorization: Bearer $ZEUS_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/list",
    "params": {},
    "id": 0
  }'
```

## Отладка

Если что-то не работает:

1. Проверь что бэкенд запущен: `curl http://localhost:8000/api/health`
2. Проверь токен: `echo $ZEUS_ACCESS_TOKEN`
3. Проверь логи MCP сервера
4. Проверь что все зависимости установлены: `pip install -e .`
