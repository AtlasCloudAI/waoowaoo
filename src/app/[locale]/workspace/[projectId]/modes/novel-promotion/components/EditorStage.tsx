'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useSearchParams } from 'next/navigation'

export default function EditorStage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const projectId = params?.projectId as string | undefined
  const episodeId = searchParams?.get('episode') ?? undefined
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchExport = useCallback(async () => {
    if (!projectId || !episodeId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/novel-promotion/${projectId}/export-video?episodeId=${episodeId}`)
      const data = await res.json()
      if (data.success && data.videoUrl) setVideoUrl(data.videoUrl)
    } catch {
      // no export yet
    } finally {
      setLoading(false)
    }
  }, [projectId, episodeId])

  const generateExport = useCallback(async () => {
    if (!projectId || !episodeId) return
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch(`/api/novel-promotion/${projectId}/export-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ episodeId }),
      })
      const data = await res.json()
      if (data.success && data.videoUrl) {
        setVideoUrl(data.videoUrl)
      } else {
        setError(data.message || '生成失败，请重试')
      }
    } catch {
      setError('生成失败，请重试')
    } finally {
      setGenerating(false)
    }
  }, [projectId, episodeId])

  useEffect(() => {
    fetchExport()
  }, [fetchExport])

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="glass-surface rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-(--glass-text-primary)">🎬 AI 剪辑成片</h2>
          <button
            onClick={generateExport}
            disabled={generating || loading}
            className="glass-btn-base glass-btn-primary px-4 py-2 text-sm disabled:opacity-50"
          >
            {generating ? '拼接中...' : '重新生成成片'}
          </button>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-20 text-(--glass-text-secondary)">
            <span className="animate-spin mr-2">⟳</span> 加载中...
          </div>
        )}

        {!loading && !videoUrl && !generating && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-(--glass-text-secondary)">
            <div className="text-5xl">🎞️</div>
            <p className="text-base">尚未生成成片</p>
            <p className="text-sm opacity-60">点击上方按钮将所有分镜视频拼接为完整成片</p>
          </div>
        )}

        {generating && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-(--glass-text-secondary)">
            <div className="text-5xl animate-pulse">🎬</div>
            <p className="text-base">正在拼接视频片段...</p>
            <p className="text-sm opacity-60">通常需要 10–30 秒</p>
          </div>
        )}

        {videoUrl && !generating && (
          <div className="space-y-4">
            <video
              src={videoUrl}
              controls
              className="w-full rounded-xl bg-black"
              style={{ maxHeight: '540px' }}
            />
            <div className="flex items-center gap-3">
              <a
                href={videoUrl}
                download
                className="glass-btn-base glass-btn-secondary px-4 py-2 text-sm"
              >
                ⬇️ 下载成片
              </a>
              <span className="text-xs text-(--glass-text-tertiary)">
                {videoUrl}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
