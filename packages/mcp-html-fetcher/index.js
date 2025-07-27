// 使用ESM语法导入模块
import express from "express";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { z } from "zod";

// 导入MCP SDK - 使用正确的子路径导入
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

// 简单的内存事件存储实现
class InMemoryEventStore {
  constructor() {
    this.events = new Map();
  }

  async storeEvents(sessionId, events) {
    if (!this.events.has(sessionId)) {
      this.events.set(sessionId, []);
    }
    this.events.get(sessionId).push(...events);
    return events.length;
  }

  async getEvents(sessionId, afterId = null) {
    const events = this.events.get(sessionId) || [];
    if (!afterId) {
      return events;
    }
    const index = events.findIndex((e) => e.id === afterId);
    return index >= 0 ? events.slice(index + 1) : events;
  }
}

// 加载环境变量
dotenv.config();

// 创建Express应用
const app = express();
const PORT = process.env.PORT || 3002;

// 中间件
app.use(express.json());
app.use(
  cors({
    origin: "*", // 允许所有来源
  })
);

// 创建MCP服务器实例
const getServer = () => {
  const server = new McpServer(
    {
      name: "html-fetcher",
      description: "根据URL获取对应站点的HTML内容",
      version: "1.0.0",
    },
    { capabilities: { logging: {} } }
  );

  // 注册fetch_html工具
  server.registerTool(
    "fetch_html",
    {
      title: "HTML获取工具",
      description: "获取指定URL的HTML内容",
      inputSchema: {
        url: z.string().describe("要获取HTML内容的URL"),
        timeout: z.number().describe("请求超时时间（毫秒）").default(5000),
      },
    },
    async ({ url, timeout = 5000 }) => {
      if (!url) {
        throw new Error("缺少必要参数: url");
      }

      try {
        // 设置请求头，模拟浏览器请求
        const headers = {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        };

        // 发送请求获取HTML内容
        const response = await axios.get(url, {
          headers,
          timeout,
          maxContentLength: 10 * 1024 * 1024, // 限制响应大小为10MB
          validateStatus: function (status) {
            return status < 500; // 接受所有非500错误的状态码
          },
        });

        // 返回结果
        return {
          content: [
            {
              type: "text",
              text: `成功获取 ${url} 的HTML内容，状态码: ${response.status}，内容长度: ${response.data.length} 字符`,
            },
            {
              type: "html",
              html: response.data,
            },
          ],
        };
      } catch (error) {
        console.error("获取HTML内容时出错:", error.message);
        throw new Error(`获取HTML内容失败: ${error.message}`);
      }
    }
  );

  // 注册一个获取网站元信息的工具
  server.registerTool(
    "fetch_meta",
    {
      title: "网站元信息获取工具",
      description: "获取指定URL的网站元信息（标题、描述、关键词等）",
      inputSchema: {
        url: z.string().describe("要获取元信息的URL"),
        timeout: z.number().describe("请求超时时间（毫秒）").default(5000),
      },
    },
    async ({ url, timeout = 5000 }) => {
      if (!url) {
        throw new Error("缺少必要参数: url");
      }

      try {
        // 设置请求头，模拟浏览器请求
        const headers = {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        };

        // 发送请求获取HTML内容
        const response = await axios.get(url, {
          headers,
          timeout,
          maxContentLength: 10 * 1024 * 1024,
          validateStatus: function (status) {
            return status < 500;
          },
        });

        // 提取元信息
        const html = response.data;
        const title =
          html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "未找到标题";
        const description =
          html.match(
            /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i
          )?.[1] || "未找到描述";
        const keywords =
          html.match(
            /<meta[^>]*name=["']keywords["'][^>]*content=["']([^"']+)["'][^>]*>/i
          )?.[1] || "未找到关键词";

        // 返回结果
        return {
          content: [
            {
              type: "text",
              text: `网站: ${url}\n标题: ${title}\n描述: ${description}\n关键词: ${keywords}`,
            },
          ],
        };
      } catch (error) {
        console.error("获取网站元信息时出错:", error.message);
        throw new Error(`获取网站元信息失败: ${error.message}`);
      }
    }
  );

  return server;
};

// 存储传输对象的映射
const transports = {};

// MCP POST 请求处理
const mcpPostHandler = async (req, res) => {
  console.log("收到新的MCP请求");

  try {
    let transport;
    if (true) {
      // 新的初始化请求
      const eventStore = new InMemoryEventStore();
      transport = new StreamableHTTPServerTransport({
        eventStore, // 启用可恢复性
      });

      // 设置关闭处理程序以清理传输
      transport.onclose = () => {
        console.log("传输已关闭");
      };

      // 在处理请求之前将传输连接到MCP服务器
      const server = getServer();
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      return; // 已处理
    } else {
      // 无效请求 - 不是初始化请求
      res.status(400).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: "错误请求: 不是有效的初始化请求",
        },
        id: null,
      });
      return;
    }
  } catch (error) {
    console.error("处理MCP请求时出错:", error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "服务器内部错误",
        },
        id: null,
      });
    }
  }
};

// 处理SSE流的GET请求
const mcpGetHandler = async (req, res) => {
  console.log("here");
  const eventStore = new InMemoryEventStore();
  const transport = new StreamableHTTPServerTransport({
    eventStore, // 启用可恢复性
  });
  const server = getServer();
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
};

// 处理会话终止的DELETE请求
const mcpDeleteHandler = async (req, res) => {
  console.log("收到终止请求");
  try {
    res.status(200).send("请求已处理");
  } catch (error) {
    console.error("处理终止请求时出错:", error);
    if (!res.headersSent) {
      res.status(500).send("处理终止请求时出错");
    }
  }
};

// 设置路由
app.post("/mcp", mcpGetHandler);
app.get("/mcp", mcpGetHandler);
app.delete("/mcp", mcpGetHandler);

// 启动服务器
app.listen(PORT, () => {
  console.log(`MCP服务器运行在 http://localhost:${PORT}/mcp`);
  console.log(`服务器使用StreamableHTTP传输协议`);
  console.log(`支持会话恢复和SSE流`);
});

// 处理服务器关闭
process.on("SIGINT", async () => {
  console.log("正在关闭服务器...");
  console.log("服务器关闭完成");
  process.exit(0);
});
