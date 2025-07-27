/**
 * MCP HTML获取器客户端示例
 *
 * 这个示例展示了如何使用MCP客户端SDK调用MCP服务器
 */

import axios from "axios";
import { McpClient } from "@modelcontextprotocol/sdk/client/mcp.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// MCP服务器地址
const MCP_SERVER_URL = "http://localhost:3002/mcp";

/**
 * 使用MCP SDK客户端获取指定URL的HTML内容
 * @param {string} url 要获取HTML的URL
 * @param {number} timeout 超时时间（毫秒）
 * @returns {Promise<Object>} 包含HTML内容的对象
 */
async function fetchHtmlWithSdk(url, timeout = 5000) {
  try {
    // 创建传输对象
    const transport = new StreamableHTTPClientTransport({
      serverUrl: MCP_SERVER_URL,
    });

    // 创建MCP客户端
    const client = new McpClient();

    // 连接到服务器
    await client.connect(transport);

    // 调用fetch_html工具
    const result = await client.callTool("fetch_html", {
      url,
      timeout,
    });

    return result;
  } catch (error) {
    console.error("使用SDK获取HTML失败:", error.message);
    throw error;
  }
}

/**
 * 使用MCP SDK客户端获取网站元信息
 * @param {string} url 要获取元信息的URL
 * @param {number} timeout 超时时间（毫秒）
 * @returns {Promise<Object>} 包含网站元信息的对象
 */
async function fetchMetaWithSdk(url, timeout = 5000) {
  try {
    // 创建传输对象
    const transport = new StreamableHTTPClientTransport({
      serverUrl: MCP_SERVER_URL,
    });

    // 创建MCP客户端
    const client = new McpClient();

    // 连接到服务器
    await client.connect(transport);

    // 调用fetch_meta工具
    const result = await client.callTool("fetch_meta", {
      url,
      timeout,
    });

    return result;
  } catch (error) {
    console.error("使用SDK获取网站元信息失败:", error.message);
    throw error;
  }
}

/**
 * 获取MCP服务器元数据
 * @returns {Promise<Object>} MCP服务器元数据
 */
async function getMcpMetadata() {
  try {
    // 创建传输对象
    const transport = new StreamableHTTPClientTransport({
      serverUrl: MCP_SERVER_URL,
    });

    // 创建MCP客户端
    const client = new McpClient();

    // 连接到服务器
    await client.connect(transport);

    return client.metadata;
  } catch (error) {
    console.error("获取MCP元数据失败:", error.message);
    throw error;
  }
}

/**
 * 格式化内容显示
 * @param {Array} content 内容数组
 */
function formatContent(content) {
  if (!content || !Array.isArray(content)) {
    return "无内容";
  }

  return content
    .map((item) => {
      if (item.type === "text") {
        return item.text;
      } else if (item.type === "html") {
        return `[HTML内容，长度: ${item.html.length} 字符]`;
      } else {
        return `[${item.type} 类型内容]`;
      }
    })
    .join("\n");
}

// 运行示例
async function main() {
  try {
    // 获取MCP服务器元数据
    console.log("获取MCP服务器元数据...");
    const metadata = await getMcpMetadata();
    console.log("MCP服务器名称:", metadata.name);
    console.log("MCP服务器描述:", metadata.description);
    console.log("MCP服务器版本:", metadata.version);
    console.log(
      "可用工具:",
      metadata.tools
        .map((tool) => `${tool.name} (${tool.description})`)
        .join(", ")
    );

    // 使用SDK获取示例网站的HTML
    console.log("\n使用SDK获取示例网站的HTML...");
    const htmlResult = await fetchHtmlWithSdk("https://example.com");
    console.log("结果内容:");
    console.log(formatContent(htmlResult.content));

    // 使用SDK获取示例网站的元信息
    console.log("\n使用SDK获取示例网站的元信息...");
    const metaResult = await fetchMetaWithSdk("https://example.com");
    console.log("结果内容:");
    console.log(formatContent(metaResult.content));
  } catch (error) {
    console.error("执行失败:", error.message);
  }
}

// 执行主函数
main();
