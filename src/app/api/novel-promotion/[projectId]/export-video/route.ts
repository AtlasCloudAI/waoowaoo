import { NextRequest, NextResponse } from 'next/server'
import { requireProjectAuthLight, isErrorResponse } from '@/lib/api-auth'
import { apiHandler, ApiError } from '@/lib/api-errors'
import { prisma } from '@/lib/prisma'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { toFetchableUrl, getSignedUrl } from '@/lib/storage'
import ffmpegStatic from 'ffmpeg-static'

const execFileAsync = promisify(execFile)

function getFfmpegBin(): string {
  return ffmpegStatic || 'ffmpeg'
}

/**
 * GET /api/novel-promotion/[projectId]/export-video?episodeId=xxx
 * Returns the concatenated export video URL (or triggers generation)
 */
export const GET = apiHandler(async (
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) => {
  const { projectId } = await params
  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult

  const episodeId = request.nextUrl.searchParams.get('episodeId')
  if (!episodeId) throw new ApiError('INVALID_PARAMS')

  // Check if export already exists in public/exports
  const exportFileName = `final_${projectId}.mp4`
  const exportPath = join(process.cwd(), 'public', 'exports', exportFileName)
  const exportUrl = `/exports/${exportFileName}`

  if (existsSync(exportPath)) {
    return NextResponse.json({ success: true, videoUrl: exportUrl })
  }

  return NextResponse.json({ success: false, videoUrl: null, message: 'No export found. Use POST to generate.' })
})

/**
 * POST /api/novel-promotion/[projectId]/export-video
 * Fetches all panel videos, concatenates with ffmpeg, saves to public/exports
 */
export const POST = apiHandler(async (
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) => {
  const { projectId } = await params
  const authResult = await requireProjectAuthLight(projectId)
  if (isErrorResponse(authResult)) return authResult

  const body = await request.json().catch(() => ({}))
  const episodeId = typeof body.episodeId === 'string' ? body.episodeId : null
  if (!episodeId) throw new ApiError('INVALID_PARAMS')

  // Get all storyboards + panels with videos in order（鉴权已校验 projectId 归属，按 episodeId 取数即可）
  const storyboards = await prisma.novelPromotionStoryboard.findMany({
    where: { episodeId },
    include: { panels: { orderBy: { panelIndex: 'asc' } } },
    orderBy: { createdAt: 'asc' },
  })

  const panelVideos: string[] = []
  for (const sb of storyboards) {
    for (const panel of sb.panels) {
      if (panel.videoUrl) panelVideos.push(panel.videoUrl)
    }
  }

  if (panelVideos.length === 0) throw new ApiError('INVALID_PARAMS')

  const workDir = join(tmpdir(), `waoo-export-${randomUUID()}`)
  await mkdir(workDir, { recursive: true })

  try {
    // Download each video
    const localPaths: string[] = []
    for (let i = 0; i < panelVideos.length; i++) {
      const storageKey = panelVideos[i].replace(/^\/m\//, '')
      const fetchUrl = toFetchableUrl(getSignedUrl(storageKey))
      const internalUrl = fetchUrl.startsWith('/')
        ? `http://127.0.0.1:${process.env.PORT || 3100}${fetchUrl}`
        : fetchUrl

      const resp = await fetch(internalUrl)
      if (!resp.ok) continue
      const buf = Buffer.from(await resp.arrayBuffer())
      const clipPath = join(workDir, `clip_${String(i).padStart(2, '0')}.mp4`)
      await writeFile(clipPath, buf)
      localPaths.push(clipPath)
    }

    if (localPaths.length === 0) throw new Error('No videos downloaded')

    // Normalize each clip
    const ffmpeg = getFfmpegBin()
    const normPaths: string[] = []
    for (const src of localPaths) {
      const normPath = src.replace('.mp4', '_norm.mp4')
      await execFileAsync(ffmpeg, [
        '-y', '-i', src,
        '-vf', 'scale=854:480:force_original_aspect_ratio=decrease,pad=854:480:-1:-1',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
        '-c:a', 'aac', '-ar', '44100', '-ac', '2',
        normPath,
      ])
      normPaths.push(normPath)
    }

    // Write concat list
    const concatList = normPaths.map(p => `file '${p}'`).join('\n')
    const listPath = join(workDir, 'concat.txt')
    await writeFile(listPath, concatList)

    // Ensure output dir exists
    const outDir = join(process.cwd(), 'public', 'exports')
    await mkdir(outDir, { recursive: true })
    const outPath = join(outDir, `final_${projectId}.mp4`)

    await execFileAsync(ffmpeg, [
      '-y', '-f', 'concat', '-safe', '0', '-i', listPath,
      '-c', 'copy', outPath,
    ])

    return NextResponse.json({ success: true, videoUrl: `/exports/final_${projectId}.mp4` })
  } finally {
    // cleanup tmp
    execFile('rm', ['-rf', workDir], () => {})
  }
})
