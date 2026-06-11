# waoowaoo AI 影视 Studio — 核心架构要点

## 一、项目是什么

把**小说文本**自动生成为**短视频**的全链路 AI 工具。核心价值：用户只需粘贴小说，系统自动完成剧本分析 → 角色/场景提取 → 分镜生成 → 图片 → 视频 → 配音 → 口型同步。

---

## 二、技术栈

| 层 | 技术 |
|---|---|
| 前端 | Next.js 15 + React 19 + Tailwind v4 |
| 后端 | Next.js API Routes (Node.js) |
| 数据库 | MySQL + Prisma ORM |
| 任务队列 | Redis + BullMQ |
| 对象存储 | MinIO (S3 兼容) |
| 认证 | NextAuth.js |

---

## 三、全链路流程

```
用户粘贴小说
      │
      ▼
[1] 片段切分 (LLM)
    └─ 按场景/情节把全文分成 N 个"片段"(Clip)
    └─ 每个片段有 start/end 边界文本 + 角色/场景/道具标注
      │
      ▼
[2] Story→Script (LLM)
    ├─ 角色分析：提取人物、外貌描述
    ├─ 场景分析：提取地点、视觉描述
    ├─ 道具分析：提取关键道具
    └─ 分镜规划：每片段生成 5 个分镜(Panel)
      │
      ▼
[3] Script→Storyboard (LLM)
    └─ 每个分镜生成：描述、图片提示词、视频提示词、台词
      │
      ▼
[4] 资产生成（并行，BullMQ 队列）
    ├─ 角色图片 → image_character 任务
    ├─ 场景图片 → image_location 任务
    └─ 分镜图片 → image_panel 任务（带角色参考图）
      │
      ▼
[5] 视频生成
    └─ image_panel 图 + videoPrompt → video_panel 任务
       └─ 图生视频（Seedance i2v）
      │
      ▼
[6] 配音 TTS
    └─ 台词文本 → voice_line 任务
       └─ 每段对话生成 MP3 音频
      │
      ▼
[7] 口型同步 (可选)
    └─ 视频 + 音频 → lip_sync 任务
       └─ 输出口型对齐的最终视频
      │
      ▼
[8] 合成输出
    └─ 按时间轴拼接所有 panel 视频 + 音频 → 完整短片
```

---

## 四、核心数据模型

```
Project
  └─ NovelPromotionProject       # 影视项目配置（模型选择、风格等）
       ├─ NovelPromotionEpisode  # 集（一段小说文本）
       │    ├─ Clip              # 片段（LLM 切分的叙事单元）
       │    ├─ Storyboard        # 分镜组（对应一个 Clip）
       │    │    └─ Panel        # 单个分镜帧（图+视频+台词）
       │    └─ VoiceLine         # 台词配音
       ├─ NovelPromotionCharacter # 角色
       │    └─ CharacterAppearance # 角色形象（可多套）
       └─ NovelPromotionLocation  # 场景
            └─ LocationImage      # 场景图
```

---

## 五、任务队列架构

```
HTTP 请求
    │
    ▼ submitTask()
BullMQ Queue（Redis）
    │  waoowaoo-text   ← LLM 任务（分析、分镜文案）
    │  waoowaoo-image  ← 图片生成任务
    │  waoowaoo-video  ← 视频生成任务
    │  waoowaoo-voice  ← TTS 配音任务
    ▼
Worker 进程（tsx watch 启动）
    │  handleTextTask()
    │  handleImageTask()
    │  handleVideoTask()
    │  handleVoiceTask()
    ▼
Task 表（MySQL）记录状态
    queued → processing → completed / failed

前端通过 SSE（/api/sse）实时推送任务进度
```

---

## 六、AI 模型接入层

系统抽象了一套「模型网关」，支持两种接入方式：

### 方式 A：官方 SDK
```
bailian  → 阿里云百炼 SDK
siliconflow → 硅基流动 API
fal      → fal.ai SDK（主要用于口型同步）
```

### 方式 B：OpenAI Compatible（灵活接入）
```typescript
// 用户在设置页配置 baseUrl + apiKey
// 模型类型 llm/image/video 不同走法：

LLM:   POST baseUrl/chat/completions  (标准 OpenAI 格式)

Image/Video: 用「媒体模板」(compatMediaTemplate) 描述任意 API：
{
  create:  { method, path, bodyTemplate }  // 提交任务
  status:  { method, path }               // 轮询状态
  response: { taskIdPath, statusPath, outputUrlPath }  // 解析结果
  polling: { intervalMs, doneStates, failStates }
}
```

这套模板系统让系统可以接入任何异步图片/视频 API，无需改代码。

---

## 七、口型同步为什么是独立步骤

视频生成模型（Seedance/Wan 等）只输出**无声视频**，无法控制嘴形。口型同步是单独的 AI 任务：

```
分镜视频 (mp4)
      +            ──► Lip Sync 模型 ──► 嘴形与音频对齐的视频
配音音频 (mp3)
```

支持的 provider：fal（`kling-video/lipsync`）、vidu、bailian。

**如果不需要精确口型同步**，可以在 videoPrompt 里加 `"人物嘴唇微动，说话中"` 让动画有说话感，跳过这一步。

---

## 八、存储与媒体访问

```
生成结果 URL（Atlas CDN 链接，有效期短）
      │
      ▼ downloadAndUploadImage()
MinIO 对象存储（永久）
      │  key: images/panel-xxx.jpg
      ▼
MediaObject 表（publicId ↔ storageKey 映射）
      │
      ▼ /m/:publicId
应用内部代理（Next.js /m/ 路由）
    └─ 服务端获取 MinIO 签名 URL → 转发给浏览器
```

注意：MinIO 签名 URL 只在应用内部有效，不能直接给外部 API（如 Atlas）使用。

---

## 九、Prompt 工程要点

所有 AI prompt 存放在 `lib/prompts/` 目录，支持中英双语：

```
lib/prompts/novel-promotion/
  agent_clip.zh.txt          # 片段切分
  agent_storyboard_plan.zh.txt  # 分镜规划（默认5个）
  agent_single_panel_image.zh.txt  # 分镜图片提示词生成
  ...
```

- Prompt 文件在进程启动后**内存缓存**，修改后需重启才生效
- 变量用 `{variable_name}` 占位符替换
- JSON 输出时所有引号必须用「」替代，防止破坏 JSON 结构

---

## 十、关键配置文件

```
.env                    # 端口、数据库、MinIO、API Key 等
package.json scripts:
  dev:next   → Next.js 开发服务器（固定 -p 3100）
  dev:worker → BullMQ Worker 进程
  dev:watchdog → 任务心跳监控
  dev:board  → Bull Board 任务管理面板（:3010）
```
