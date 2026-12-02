import {
  CABECALHO_CSV_PROGRAMADO,
  linhasCsvProgramado,
  type ItemProgramado,
} from "@/lib/bi/contas-pagar-programado-detalhe"

function celula(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === "") return ""
  if (typeof valor === "number") return String(valor).replace(".", ",")
  return `"${String(valor).replace(/"/g, '""')}"`
}

export function exportarCsvProgramado(itens: ItemProgramado[], referencia: string) {
  const linhas = linhasCsvProgramado(itens).map((linha) =>
    linha.map((valor) => celula(valor)).join(";")
  )
  const conteudo =
    "\uFEFF" +
    [CABECALHO_CSV_PROGRAMADO.map((titulo) => celula(titulo)).join(";"), ...linhas].join(
      "\r\n"
    )

  const blob = new Blob([conteudo], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `contas_a_pagar_programado_${referencia}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
