"use client"

import { useState } from "react"

const AVATAR_COLORS = [
  "bg-violet-500",
  "bg-blue-500",
  "bg-cyan-500",
  "bg-teal-500",
  "bg-green-500",
  "bg-amber-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-rose-500",
  "bg-indigo-500",
]

function pickColor(name: string | null | undefined) {
  if (!name) return AVATAR_COLORS[0]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

interface BrandLogoProps {
  slug: string | null | undefined
  name: string | null | undefined
  logoUrl?: string | null | undefined
  size?: "sm" | "md" | "lg"
}

export function BrandLogo({ slug, name, logoUrl, size = "md" }: BrandLogoProps) {
  const [apiError, setApiError] = useState(false)
  const [storedError, setStoredError] = useState(false)

  const sizeClass = size === "sm" ? "h-7 w-7 text-xs" : size === "lg" ? "h-12 w-12 text-lg" : "h-9 w-9 text-sm"
  const initials = name ? name.slice(0, 2).toUpperCase() : "?"
  const apiSrc = slug ? `https://logos-api.apistemic.com/domain:${slug}.com?fallback=404` : null

  if (apiSrc && !apiError) {
    return (
      <img
        src={apiSrc}
        alt={name ?? ""}
        className={`${sizeClass} rounded-md object-contain bg-white border border-border p-0.5 shadow-sm`}
        onError={() => setApiError(true)}
      />
    )
  }

  if (logoUrl && !storedError) {
    return (
      <img
        src={logoUrl}
        alt={name ?? ""}
        className={`${sizeClass} rounded-md object-contain bg-white border border-border p-0.5 shadow-sm`}
        onError={() => setStoredError(true)}
      />
    )
  }

  return (
    <div className={`${sizeClass} ${pickColor(name)} rounded-md flex items-center justify-center font-bold text-white shadow-sm shrink-0`}>
      {initials}
    </div>
  )
}
