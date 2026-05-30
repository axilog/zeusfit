/**
 * lib/mcp-client.ts
 *
 * Минимальный MCP-клиент для StreamableHTTP транспорта.
 * Управляет сессией, получает список инструментов и выполняет вызовы.
 */

export interface McpTool {
  name: string;
  description: string;
  inputSchema: {
    type: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
}

export interface OllamaTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: McpTool["inputSchema"];
  };
}

export class McpClient {
  private sessionId: string | null = null;
  private reqId = 1;

  constructor(
    private readonly url: string,
    private readonly authHeader: string,
  ) {}

  async initialize(): Promise<void> {
    const res = await this.post(
      { method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "zeusfit-web", version: "1.0" } } },
      false,
    );
    this.sessionId = res.headers.get("mcp-session-id");
  }

  async listTools(): Promise<McpTool[]> {
    const data = await this.rpc("tools/list", {});
    return data.result?.tools ?? [];
  }

  async callTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<{ content: string; isError: boolean }> {
    const data = await this.rpc("tools/call", { name, arguments: args });
    if (data.error) throw new Error(data.error.message ?? JSON.stringify(data.error));
    const result = data.result ?? {};
    const content = result.content;
    const text = Array.isArray(content)
      ? content.map((c: any) => (c.type === "text" ? c.text : JSON.stringify(c))).join("\n")
      : JSON.stringify(result);
    return { content: text, isError: result.isError === true };
  }

  toOllamaTools(tools: McpTool[]): OllamaTool[] {
    return tools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));
  }

  private async rpc(method: string, params: unknown): Promise<any> {
    const res = await this.post({ method, params }, true);
    const text = await res.text();
    // SSE format: "data: {...}\n\n"
    const match = text.match(/^data: (.+)$/m);
    if (match) return JSON.parse(match[1]);
    return JSON.parse(text);
  }

  private async post(rpc: { method: string; params: unknown }, withSession: boolean): Promise<Response> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
    };
    if (this.authHeader) headers["Authorization"] = this.authHeader;
    if (withSession && this.sessionId) headers["Mcp-Session-Id"] = this.sessionId;

    const res = await fetch(this.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: this.reqId++, ...rpc }),
    });

    if (!res.ok && withSession) {
      const txt = await res.text();
      throw new Error(`MCP ${rpc.method} failed: ${res.status} ${txt}`);
    }
    return res;
  }
}
