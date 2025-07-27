# iLow Mono

这是一个使用 pnpm 管理的 monorepo 项目，包含了多个相关的包。

## 项目结构

```
ilow-mono/
├── packages/
│   ├── cli-test/       # CLI 测试工具
│   ├── ilow-backend/   # 后端服务
│   ├── ilow-cli/       # CLI 工具
│   ├── low-code/       # 低代码平台
│   └── my-n8n/         # n8n 相关工具
└── ...
```

## 开发指南

### 安装依赖

```bash
pnpm install
```

### 开发

```bash
pnpm dev
```

### 构建

```bash
pnpm build
```

### 测试

```bash
pnpm test
```

## 许可证

ISC