"use client"

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react"
import { KeyRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { logoUrlParaTipo } from "@/lib/contas-servicos"

interface ServicoLogoProps {
  tipo: string
  size?: number
  className?: string
}

export function ServicoLogo({ tipo, size = 36, className }: ServicoLogoProps) {
  const [erro, setErro] = useState(false)
  const url = logoUrlParaTipo(tipo)

  useEffect(() => {
    setErro(false)
  }, [tipo])

  if (!url || erro) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700",
          className
        )}
        style={{ width: size, height: size }}
        aria-label="Logo genérico de serviço"
      >
        <KeyRound size={Math.round(size * 0.5)} />
      </span>
    )
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-white dark:bg-slate-100 border border-slate-200 p-1.5",
        className
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={url}
        alt={`Logo de ${tipo}`}
        width={size - 12}
        height={size - 12}
        onError={() => setErro(true)}
        className="max-h-full max-w-full object-contain"
      />
    </span>
  )
}
