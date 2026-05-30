from asyncio import Queue
from uuid import UUID


class SSEManager:
    def __init__(self):
        self._connections: dict[UUID, list[Queue]] = {}

    async def connect(self, user_id: UUID) -> Queue:
        queue: Queue = Queue()
        if user_id not in self._connections:
            self._connections[user_id] = []
        self._connections[user_id].append(queue)
        return queue

    def disconnect(self, user_id: UUID, queue: Queue):
        if user_id in self._connections:
            try:
                self._connections[user_id].remove(queue)
            except ValueError:
                pass
            if not self._connections[user_id]:
                del self._connections[user_id]

    async def send_to_user(self, user_id: UUID, data: dict):
        if user_id in self._connections:
            for queue in self._connections[user_id]:
                await queue.put(data)


sse_manager = SSEManager()
