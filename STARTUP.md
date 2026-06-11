# waoowaoo 项目启动指南

## 环境要求

- Node.js >= 18.18.0
- npm >= 9.0.0
- Docker Desktop（运行 MySQL / Redis / MinIO）

---

## 一、首次启动（全新环境）

### 1. 进入项目目录
```bash
cd /Users/zby/nsfw/waoowaoo
```

### 2. 复制环境变量（已有 .env 可跳过）
```bash
cp .env.example .env
```

`.env` 关键配置已设置好，无需修改：
- 服务端口固定为 **3100**
- MySQL: `localhost:13306`
- Redis: `localhost:16379`
- MinIO: `localhost:19000`

### 3. 安装依赖
```bash
npm install
```

### 4. 启动基础设施（Docker）
```bash
docker compose up mysql redis minio -d
```

### 5. 初始化数据库（首次必须执行）
```bash
npx prisma db push
```

### 6. 启动开发服务器
```bash
npm run dev
```

启动成功后访问：**http://localhost:3100**

---

## 二、日常启动（非首次）

```bash
cd /Users/zby/nsfw/waoowaoo

# 1. 确认 Docker 服务在跑
docker compose up mysql redis minio -d

# 2. 启动应用
npm run dev
```

---

## 三、登录账号

| 字段 | 值 |
|------|----|
| 用户名 | `admin` |
| 密码 | `admin123` |

登录地址：http://localhost:3100/zh/auth/signin

---

## 四、已配置的 AI 模型（Atlas Cloud）

API Key：在 Atlas Cloud 控制台获取你自己的 key，通过种子脚本注入（见 ONBOARDING.md）

| 类型 | 模型 | 说明 |
|------|------|------|
| LLM | `deepseek-ai/deepseek-v4-pro` | 默认分析模型 |
| LLM | `deepseek-ai/DeepSeek-V3-0324` | 备用 |
| LLM | `qwen/qwen3-32b` | 备用 |
| 图片（文生图） | `alibaba/wan-2.7/text-to-image` | 角色/场景图 |
| 图片（图生图） | `alibaba/wan-2.7/image-edit` | 分镜图（含参考图） |
| 视频 | `bytedance/seedance-2.0/image-to-video` | 默认图生视频 |
| 视频 | `bytedance/seedance-2.0/reference-to-video` | 参考图生视频 |

Atlas API 兼容 OpenAI 格式，BaseURL：`https://api.atlascloud.ai/v1`

---

## 五、视频生成支持带语音

Seedance 2.0 支持 `generate_audio: true`，可在视频 prompt 中加入对话台词，直接生成带声音的视频（跳过 TTS + 口型同步步骤）。

在视频 prompt 中加入说话描述即可：
```
人物说：「台词内容」，嘴唇随台词动作
```

---

## 六、进程说明

`npm run dev` 会同时启动 4 个进程：

| 进程 | 端口/说明 |
|------|---------|
| Next.js 前端+API | **:3100** |
| BullMQ Worker | 处理图片/视频/LLM/TTS 任务 |
| Watchdog | 任务心跳监控 |
| Bull Board | **:3010** 任务队列管理面板 |

---

## 七、常见问题

**图片/视频生成一直 pending？**
检查 Worker 进程是否正常启动（看 npm run dev 输出有无 worker 报错）。

**媒体文件 404？**
确认 `.env` 里 `INTERNAL_APP_URL=http://127.0.0.1:3100`，端口必须与实际运行端口一致。

**登录后跳转失败？**
确认 `.env` 里 `NEXTAUTH_URL=http://localhost:3100`。

**重启服务器后 prompt 不生效？**
prompt 文件有内存缓存，修改 `lib/prompts/` 下的文件后必须重启 `npm run dev`。

**端口被占用？**
项目固定使用 3100 端口，若被占用先执行：
```bash
pkill -f "next dev"
```

---

## 八、目录结构速查

```
waoowaoo/
├── src/
│   ├── app/api/          # API 路由
│   ├── lib/
│   │   ├── workers/      # BullMQ 任务处理器
│   │   ├── providers/    # AI 服务商 SDK 封装
│   │   ├── lipsync/      # 口型同步模块
│   │   └── model-gateway/ # 模型接入网关
├── lib/prompts/           # AI Prompt 模板（中英双语）
├── prisma/schema.prisma   # 数据库结构
├── .env                   # 环境变量（勿提交）
└── ARCHITECTURE.md        # 架构详解
```
