import { useState, useCallback } from "react"
import { useSearchParams, useNavigate } from "next/navigation"
import { useForm } from "react-hook-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { useRouter } from "next/navigation"

interface ImportarErpProps {
  rotaApi: string // ex: "/api/crm/erp/clientes" ou "/api/crm/erp/representantes"
  tituloModal: string
  // callback recebe o(s) registro(s) escolhido(s). Para clientes/representantes únicos usa-se um objeto, para múltiplos um array.
  onSelecionar: (registro: any) => void
  // opcional: permitir múltipla seleção
  multi?: boolean
}

export function ImportarErpModal({
  rotaApi,
  tituloModal,
  onSelecionar,
  multi = false,
}: ImportarErpProps) {
  const [lista, setLista] = useState<any[]>([])
  const [carregando, setCarregando] = useState(false)
  const [busca, setBusca] = useState("")
  const { toast } = useToast()
  const navigate = useNavigate()
  const router = useRouter()

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const res = await fetch(`${rotaApi}?busca=${busca}&pagina=1&porPagina=20`, {
        credentials: "include", // ou header de auth se necessário
      })
      if (!res.ok) throw new Error("Erro ao carregar")
      const json = await res.json()
      setLista(json.itens || [])
    } catch (e: any) {
      toast({
        title: "Erro",
        description: e.message || "Não foi possível carregar a lista do ERP",
        variant: "destructive",
      })
    } finally {
      setCarregando(false)
    }
  }, [busca, rotaApi])

  const selecionar = useCallback(
    (registro: any) => {
      onSelecionar(registro)
      router?.push("/") // ou fechar modal como desejar
    },
    [onSelecionar, router]
  )

  return (
    <Dialog open={true} onOpenChange={() => {}}> {/* o controle de open virá do pai */}
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tituloModal}</DialogTitle>
        </DialogHeader>

        <Input
          placeholder="Pesquisar no ERP…"
          value={busca}
          onChange={e => setBusca(e.target.value)}
          onKeyDown={e => e.key === "Enter" && carregar()}
        />

        <div className="mt-4 overflow-y-auto max-h-[400px]">
          {carregando ? (
            <p>Carregando…</p>
          ) : (
            lista.map((c) => (
              <div
                key={c.id}
                className="p-3 border rounded cursor-pointer hover:bg-gray-100"
                onClick={() => selecionar(c)}
              >
                <strong>{c.razao_social || c.nome}</strong>{" "}{c.cnpj_cpf || c.email || c.telefone}
                {/* mostre os campos úteis para o usuário */}
              </div>
            ))}
          )}
        </div>

        <DialogFooter className="justify-end space-x-2">
          <Button onClick={() => router.pop()} className="secondary">Cancelar</Button>
          <Button onClick={carregar} disabled={carregando}>Buscar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}