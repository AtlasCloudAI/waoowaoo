#!/usr/bin/env node
/**
 * Atlas Cloud 模型配置种子脚本
 *
 * 作用：自动为本项目配置好所有 Atlas Cloud 模型（LLM / 图片 / 视频）。
 * 因为模型配置存在数据库里、不在代码里，全新部署后需要运行此脚本一次。
 *
 * 用法（先确保 dev 服务器已在 3100 端口启动）：
 *   ATLASCLOUD_API_KEY=你的key node scripts/seed-atlas-models.mjs
 *
 * 可选环境变量：
 *   APP_URL        默认 http://localhost:3100
 *   ADMIN_USER     默认 admin
 *   ADMIN_PASS     默认 admin123
 */

const KEY = process.env.ATLASCLOUD_API_KEY
if (!KEY) {
  console.error('❌ 缺少环境变量 ATLASCLOUD_API_KEY')
  console.error('   用法: ATLASCLOUD_API_KEY=你的key node scripts/seed-atlas-models.mjs')
  process.exit(1)
}
const BASE = process.env.APP_URL || 'http://localhost:3100'
const USER = process.env.ADMIN_USER || 'admin'
const PASS = process.env.ADMIN_PASS || 'admin123'

const PAYLOAD = 
JSON.parse(String.raw`{"providers": [{"id": "openai-compatible", "name": "Atlas Cloud", "baseUrl": "https://api.atlascloud.ai/v1", "apiKey": "__ATLAS_KEY__"}], "models": [{"provider": "openai-compatible", "modelId": "deepseek-ai/deepseek-v4-pro", "name": "DeepSeek V4 Pro", "type": "llm", "enabled": true, "price": 0, "llmProtocol": "chat-completions"}, {"provider": "openai-compatible", "modelId": "deepseek-ai/DeepSeek-V3-0324", "name": "DeepSeek V3", "type": "llm", "enabled": true, "price": 0, "llmProtocol": "chat-completions"}, {"provider": "openai-compatible", "modelId": "openai/gpt-image-2/text-to-image", "name": "GPT Image 2 文生图", "type": "image", "enabled": true, "price": 0, "compatMediaTemplate": {"version": 1, "mediaType": "image", "mode": "async", "create": {"method": "POST", "path": "https://api.atlascloud.ai/api/v1/model/generateImage", "contentType": "application/json", "bodyTemplate": {"model": "{{model}}", "prompt": "{{prompt}}", "quality": "medium", "size": "1024x1024", "output_format": "jpeg", "moderation": "low"}}, "status": {"method": "GET", "path": "https://api.atlascloud.ai/api/v1/model/prediction/{{task_id}}"}, "response": {"taskIdPath": "$.data.id", "statusPath": "$.data.status", "outputUrlPath": "$.data.outputs[0]", "outputUrlsPath": "$.data.outputs", "errorPath": "$.data.error"}, "polling": {"intervalMs": 4000, "timeoutMs": 120000, "doneStates": ["completed"], "failStates": ["failed"]}}, "compatMediaTemplateSource": "manual"}, {"provider": "openai-compatible", "modelId": "openai/gpt-image-2/edit", "name": "GPT Image 2 图生图（含参考）", "type": "image", "enabled": true, "price": 0, "compatMediaTemplate": {"version": 1, "mediaType": "image", "mode": "async", "create": {"method": "POST", "path": "https://api.atlascloud.ai/api/v1/model/generateImage", "contentType": "application/json", "bodyTemplate": {"model": "{{model}}", "prompt": "{{prompt}}", "images": "{{images}}", "quality": "medium", "size": "1024x1024", "output_format": "jpeg", "moderation": "low"}}, "status": {"method": "GET", "path": "https://api.atlascloud.ai/api/v1/model/prediction/{{task_id}}"}, "response": {"taskIdPath": "$.data.id", "statusPath": "$.data.status", "outputUrlPath": "$.data.outputs[0]", "outputUrlsPath": "$.data.outputs", "errorPath": "$.data.error"}, "polling": {"intervalMs": 4000, "timeoutMs": 120000, "doneStates": ["completed"], "failStates": ["failed"]}}, "compatMediaTemplateSource": "manual"}, {"provider": "openai-compatible", "modelId": "kwaivgi/kling-video-o3-std/reference-to-video", "name": "Kling O3 Std 参考图生视频", "type": "video", "enabled": true, "price": 0, "compatMediaTemplate": {"version": 1, "mediaType": "video", "mode": "async", "create": {"method": "POST", "path": "https://api.atlascloud.ai/api/v1/model/generateVideo", "contentType": "application/json", "bodyTemplate": {"model": "{{model}}", "prompt": "{{prompt}}", "images": ["{{image}}"], "duration": "{{duration}}", "aspect_ratio": "9:16", "sound": true}}, "status": {"method": "GET", "path": "https://api.atlascloud.ai/api/v1/model/prediction/{{task_id}}"}, "response": {"taskIdPath": "$.data.id", "statusPath": "$.data.status", "outputUrlPath": "$.data.outputs[0]", "outputUrlsPath": "$.data.outputs", "errorPath": "$.data.error"}, "polling": {"intervalMs": 5000, "timeoutMs": 300000, "doneStates": ["completed"], "failStates": ["failed"]}}, "compatMediaTemplateSource": "manual"}, {"provider": "openai-compatible", "modelId": "kwaivgi/kling-video-o3-pro/reference-to-video", "name": "Kling O3 Pro 参考图生视频", "type": "video", "enabled": true, "price": 0, "compatMediaTemplate": {"version": 1, "mediaType": "video", "mode": "async", "create": {"method": "POST", "path": "https://api.atlascloud.ai/api/v1/model/generateVideo", "contentType": "application/json", "bodyTemplate": {"model": "{{model}}", "prompt": "{{prompt}}", "images": ["{{image}}"], "duration": "{{duration}}", "aspect_ratio": "9:16", "sound": true}}, "status": {"method": "GET", "path": "https://api.atlascloud.ai/api/v1/model/prediction/{{task_id}}"}, "response": {"taskIdPath": "$.data.id", "statusPath": "$.data.status", "outputUrlPath": "$.data.outputs[0]", "outputUrlsPath": "$.data.outputs", "errorPath": "$.data.error"}, "polling": {"intervalMs": 5000, "timeoutMs": 300000, "doneStates": ["completed"], "failStates": ["failed"]}}, "compatMediaTemplateSource": "manual"}, {"provider": "openai-compatible", "modelId": "alibaba/wan-2.7/image-to-video", "name": "Wan 2.7 图生视频 480p", "type": "video", "enabled": true, "price": 0, "compatMediaTemplate": {"version": 1, "mediaType": "video", "mode": "async", "create": {"method": "POST", "path": "https://api.atlascloud.ai/api/v1/model/generateVideo", "contentType": "application/json", "bodyTemplate": {"model": "{{model}}", "prompt": "{{prompt}}", "image": "{{image}}", "resolution": "480P", "duration": "{{duration}}", "prompt_extend": true}}, "status": {"method": "GET", "path": "https://api.atlascloud.ai/api/v1/model/prediction/{{task_id}}"}, "response": {"taskIdPath": "$.data.id", "statusPath": "$.data.status", "outputUrlPath": "$.data.outputs[0]", "outputUrlsPath": "$.data.outputs", "errorPath": "$.data.error"}, "polling": {"intervalMs": 5000, "timeoutMs": 300000, "doneStates": ["completed"], "failStates": ["failed"]}}, "compatMediaTemplateSource": "manual"}], "defaultModels": {"analysisModel": "openai-compatible::deepseek-ai/deepseek-v4-pro", "characterModel": "openai-compatible::openai/gpt-image-2/text-to-image", "locationModel": "openai-compatible::openai/gpt-image-2/text-to-image", "storyboardModel": "openai-compatible::openai/gpt-image-2/edit", "editModel": "openai-compatible::openai/gpt-image-2/edit", "videoModel": "openai-compatible::kwaivgi/kling-video-o3-pro/reference-to-video", "audioModel": "", "lipSyncModel": "", "voiceDesignModel": ""}}`)

// 注入 key
PAYLOAD.providers[0].apiKey = KEY

function getCookies(res) {
  const arr = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie') || '']
  return arr.map((c) => c.split(';')[0]).filter(Boolean)
}

async function main() {
  // 1. 注册管理员账号（已存在则忽略）
  await fetch(`${BASE}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: USER, password: PASS }),
  }).catch(() => {})

  // 2. 获取 CSRF + 登录
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  const csrfCookies = getCookies(csrfRes)
  const { csrfToken } = await csrfRes.json()

  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cookie': csrfCookies.join('; ') },
    body: new URLSearchParams({ username: USER, password: PASS, csrfToken, redirect: 'false', callbackUrl: BASE }),
    redirect: 'manual',
  })
  // 合并 csrf 与登录后下发的 cookie（含 session-token）
  const allCookies = [...csrfCookies, ...getCookies(loginRes)]
  const sessionCookie = allCookies.find((c) => c.startsWith('next-auth.session-token='))
  if (!sessionCookie) {
    console.error('❌ 登录失败，请确认账号密码或服务器状态')
    process.exit(1)
  }

  // 3. 写入模型配置
  const putRes = await fetch(`${BASE}/api/user/api-config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Cookie': allCookies.join('; ') },
    body: JSON.stringify(PAYLOAD),
  })
  const result = await putRes.json()
  if (result.success) {
    console.log('✅ 模型配置成功！已配置：')
    PAYLOAD.models.forEach(m => console.log(`   [${m.type}] ${m.name}`))
    console.log(`\n现在用 ${USER} / ${PASS} 登录 ${BASE} 即可开始使用。`)
  } else {
    console.error('❌ 配置失败：', JSON.stringify(result).slice(0, 300))
    process.exit(1)
  }
}
main().catch(e => { console.error('❌ 出错：', e.message); process.exit(1) })
