# waoowaoo 上手指南（给接手的 AI Agent）

> 这是一个把**小说/剧本文本自动生成短视频**的工具。
> 全链路：剧本分析 → 角色/场景提取 → 分镜 → 图片 → 视频（自带台词配音）→ 拼接成片。
> 已对接 **Atlas Cloud** 的 AI 模型（GPT Image 2 出图、Kling O3 出视频、DeepSeek V4 做分析）。

---

## ⚡ 快速启动（5 步）

> 前提：已安装 Docker Desktop 和 Node.js ≥ 18.18

```bash
# 1. 进入项目
cd waoowaoo

# 2. 复制环境变量（首次）
cp .env.example .env

# 3. 安装依赖
npm install

# 4. 启动基础设施（MySQL / Redis / MinIO）
docker compose up mysql redis minio -d

# 5. 初始化数据库表（首次必须）
npx prisma db push

# 6. 启动应用（固定 3100 端口）
npm run dev
```

启动后访问 **http://localhost:3100**

---

## 🔑 配置 Atlas Cloud 模型（关键！必做一次）

模型配置存在数据库里、**不在代码里**，所以全新部署后必须运行种子脚本配置一次。

**先去 [atlascloud.ai](https://www.atlascloud.ai) 注册并拿到你自己的 API Key**，然后：

```bash
# 等 npm run dev 启动完成后，另开一个终端运行：
ATLASCLOUD_API_KEY=你的key node scripts/seed-atlas-models.mjs
```

脚本会自动：
1. 注册管理员账号 `admin / admin123`
2. 配置好全部 7 个模型（见下表）并设为默认

跑完看到 `✅ 模型配置成功！` 即可。

---

## 📋 已预设的模型

| 用途 | 模型 | 说明 |
|------|------|------|
| 剧本分析/分镜文案 | `deepseek-ai/deepseek-v4-pro` | LLM |
| 角色图 / 场景图 | `openai/gpt-image-2/text-to-image` | 文生图，quality=medium |
| 分镜图 | `openai/gpt-image-2/edit` | 图生图，会参考角色图保持人物一致 |
| 视频（默认） | `kwaivgi/kling-video-o3-pro/reference-to-video` | 参考图生视频，自带配音 |
| 视频（备选） | `kling-o3-std` / `wan-2.7` 480p | 更便宜 |

> 所有图片走 480p/medium、视频时长按台词长度动态计算（5–15 秒），控制成本。

---

## 🎬 完整生成流程（API 调用顺序）

每一步都是异步任务，提交后轮询 `/api/tasks/{taskId}` 直到 `status=completed` 再进下一步。
登录后所有请求带 `Cookie: next-auth.session-token=...`。

```
1. 建项目        POST /api/projects  {name, mode:"novel-promotion"}
2. 配模型        PATCH /api/novel-promotion/{pid}  {analysisModel, characterModel, ...,  artStyle:"realistic"}
3. 建剧集        POST /api/novel-promotion/{pid}/episodes  {name, novelText}
4. 剧本分析      POST /api/novel-promotion/{pid}/story-to-script-stream  {episodeId, content, meta:{locale:"zh"}}
                 → 产出角色、场景、片段、台词(VoiceLine)
5. 生成分镜      POST /api/novel-promotion/{pid}/script-to-storyboard-stream  {episodeId, meta:{locale:"zh"}}
                 → 每片段 3 个分镜，台词自动拼进 panel.videoPrompt
6. 确认角色      POST /api/novel-promotion/{pid}/character-profile/confirm  {characterId, meta:{locale:"zh"}}
                 → 生成角色形象描述（每个主角各跑一次）
7. 角色图        POST /api/novel-promotion/{pid}/generate-image  {type:"character", id:characterId, meta:{locale:"zh"}}
8. 场景图        POST /api/novel-promotion/{pid}/generate-image  {type:"location", id:locationId, meta:{locale:"zh"}}
9. 分镜图        POST /api/novel-promotion/{pid}/regenerate-panel-image  {panelId, meta:{locale:"zh"}}
                 → 必须先有角色图，分镜图才能参考保持一致
10.视频         POST /api/novel-promotion/{pid}/generate-video  {storyboardId, panelIndex, videoModel:"openai-compatible::kwaivgi/kling-video-o3-pro/reference-to-video", locale:"zh", meta:{locale:"zh"}}
11.成片拼接      POST /api/novel-promotion/{pid}/export-video  {episodeId}
                 → ffmpeg 把所有分镜视频拼成完整成片，在 AI剪辑 页面播放
```

> 顺序很重要：**角色图必须先生成**，否则分镜图没参考、视频没法保持人物一致。每步确认成功再进下一步。

---

## ⚠️ 常见坑

- **端口固定 3100**：`package.json` 里 `dev:next` 写死了 `-p 3100`。`.env` 的 `NEXTAUTH_URL` / `INTERNAL_APP_URL` 也必须是 3100，否则图片/视频 404。
- **内容审核拦截**：GPT Image 2 / Kling 对暴力、武器、知名 IP（如漫威角色）敏感。被 `Content violates platform security policy` 拦时，改 panel 的 `description` 用中性词（"掌心炮"→"发光装置"，真人名→泛指角色）重试。
- **prompt 改了要重启**：`lib/prompts/` 下的提示词有内存缓存，改完必须重启 `npm run dev`。
- **台词进视频**：台词已自动拼进 `panel.videoPrompt`，Kling 的 `sound:true` 会直接念出来，不需要单独 TTS。
- **视频时长**：按台词字数自动算（中文 ~3.5 字/秒 + 2 秒缓冲，5–15 秒区间）。

---

## 📁 关键文件

```
scripts/seed-atlas-models.mjs              # 模型配置种子脚本（首次必跑）
src/lib/workers/video.worker.ts            # 视频生成：动态时长 + 用含台词的 videoPrompt
src/lib/workers/handlers/script-to-storyboard-helpers.ts  # 台词拼进 videoPrompt 的逻辑
src/app/api/novel-promotion/[projectId]/export-video/route.ts  # 成片拼接 API（ffmpeg）
src/app/.../components/EditorStage.tsx     # AI 剪辑页面（成片播放）
lib/prompts/novel-promotion/              # 所有 AI 提示词（中英双语）
ARCHITECTURE.md                            # 架构详解
STARTUP.md                                 # 启动细节
```

---

## 💰 成本参考（单条短视频，3角色2场景6分镜）

图片约 $0.76 + 视频约 $0.97 ≈ **$1.7 / ¥12**（视频按台词动态时长计）。
