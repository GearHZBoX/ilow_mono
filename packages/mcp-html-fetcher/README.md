# MCP HTML 获取器

这是一个基于 Model Context Protocol (MCP) SDK 实现的服务器，使用 StreamableHTTP 传输协议，用于根据URL获取对应站点的HTML内容和元信息。

## 功能特点

- 使用最新的 @modelcontextprotocol/sdk 实现标准化的MCP服务器
- 支持 StreamableHTTP 传输协议，提供更好的性能和可靠性
- 支持会话恢复和服务器状态持久化
- 提供多种工具：
  - `fetch_html`：获取指定URL的HTML内容
  - `fetch_meta`：获取指定URL的网站元信息（标题、描述、关键词等）
- 返回结构化内容，支持文本和HTML格式
- 支持设置请求超时时间

## 安装

```bash
cd packages/mcp-html-fetcher
pnpm install
```

## 使用方法

### 启动服务器

```bash
# 开发模式（使用nodemon自动重启）
pnpm run dev

# 生产模式
pnpm start
```

服务器默认运行在 http://localhost:3002/mcp

## 客户端使用方式

### 使用 MCP SDK 客户端（ESM格式）

```javascript
import { McpClient } from "@modelcontextprotocol/sdk/dist/esm/client/mcp.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/dist/esm/client/streamableHttp.js";

// 创建传输对象
const transport = new StreamableHTTPClientTransport({
  serverUrl: "http://localhost:3002/mcp",
});

// 创建MCP客户端
const client = new McpClient();

// 连接到服务器
await client.connect(transport);

// 调用fetch_html工具
const result = await client.callTool("fetch_html", {
  url: "https://example.com",
  timeout: 5000,
});

console.log(result);
```

## 可用工具

### fetch_html

获取指定URL的HTML内容。

**参数：**

- `url`（必需）：要获取HTML内容的URL
- `timeout`（可选）：请求超时时间，单位为毫秒，默认为5000毫秒

**返回：**

```json
{
  "content": [
    {
      "type": "text",
      "text": "成功获取 https://example.com 的HTML内容，状态码: 200，内容长度: 1234 字符"
    },
    {
      "type": "html",
      "html": "<!DOCTYPE html><html>...</html>"
    }
  ]
}
```

### fetch_meta

获取指定URL的网站元信息。

**参数：**

- `url`（必需）：要获取元信息的URL
- `timeout`（可选）：请求超时时间，单位为毫秒，默认为5000毫秒

**返回：**

```json
{
  "content": [
    {
      "type": "text",
      "text": "网站: https://example.com\n标题: Example Domain\n描述: This domain is for use in illustrative examples\n关键词: example, domain"
    }
  ]
}
```

## 与CodeBuddy集成

要将此MCP服务器与CodeBuddy集成，请确保服务器正在运行，然后在CodeBuddy的设置中添加以下配置：

```json
{
  "mcpServers": {
    "html-fetcher": {
      "disabled": false,
      "timeout": 60,
      "type": "sse",
      "url": "http://localhost:3002/mcp"
    }
  }
}
```

然后在CodeBuddy中使用以下工具：

```
<use_mcp_tool>
<server_name>html-fetcher</server_name>
<tool_name>fetch_html</tool_name>
<arguments>
{
  "url": "https://example.com",
  "timeout": 5000
}
</arguments>
</use_mcp_tool>
```

或者获取网站元信息：

```
<use_mcp_tool>
<server_name>html-fetcher</server_name>
<tool_name>fetch_meta</tool_name>
<arguments>
{
  "url": "https://example.com",
  "timeout": 5000
}
</arguments>
</use_mcp_tool>
```

## 环境变量

在`.env`文件中可以配置以下环境变量：

- `PORT`：服务器监听的端口号，默认为3002

## 高级功能

- **会话恢复**：服务器支持在连接断开后恢复会话
- **事件存储**：使用内存事件存储保存会话状态
- **流式传输**：支持通过SSE（Server-Sent Events）进行流式数据传输
