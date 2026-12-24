"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Loader2, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  CATEGORIAS_CONTA,
  servicosPorCategoria,
  type ContaServicoDTO,
} from "@/lib/contas-servicos"
import { ServicoLogo } from "./servico-logo"

interface ContaFormProps {
  conta?: ContaServicoDTO
  onSalvo: (conta: ContaServicoDTO) => void
  onCancelar: () => void
}

const VAZIO = {
  tipo: "outro",
  nome: "",
  usuario: "",
  url: "",
  porta: "",
  descricao: "",
  observacao: "",
  senha: "",
  secret: "",
  ativo: true,
}

const CAMPO_CLASSE =
  "h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"

export function ContaForm({ conta, onSalvo, onCancelar }: ContaFormProps) {
  const [form, setForm] = useState(VAZIO)
  const [removerSenha, setRemoverSenha] = useState(false)
  const [removerSecret, setRemoverSecret] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (conta) {
      setForm({
        tipo: conta.tipo,
        nome: conta.nome,
        usuario: conta.usuario ?? "",
        url: conta.url ?? "",
        porta: conta.porta != null ? String(conta.porta) : "",
        descricao: conta.descricao ?? "",
        observacao: conta.observacao ?? "",
        senha: "",
        secret: "",
        ativo: conta.ativo,
      })
    } else {
      setForm(VAZIO)
    }
    setRemoverSenha(false)
    setRemoverSecret(false)
  }, [conta])

  function atualizar<K extends keyof typeof VAZIO>(campo: K, valor: (typeof VAZIO)[K]) {
    setForm((prev) => ({ ...prev, [campo]: valor }))
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!form.nome.trim()) {
      toast.error("Informe o nome da conta")
      return
    }
    const portaTexto = form.porta.trim()
    if (portaTexto && (!/^\d+$/.test(portaTexto) || Number(portaTexto) > 65535)) {
      toast.error("Porta inválida (use um número de 1 a 65535)")
      return
    }
    setSalvando(true)
    try {
      const payload: Record<string, unknown> = {
        tipo: form.tipo,
        nome: form.nome.trim(),
        usuario: form.usuario.trim() || null,
        url: form.url.trim() || null,
        porta: portaTexto ? Number(portaTexto) : null,
        descricao: form.descricao.trim() || null,
        observacao: form.observacao.trim() || null,
        ativo: form.ativo,
      }
      if (conta) {
        if (form.senha) payload.senha = form.senha
        else if (removerSenha) payload.senha = null
        if (form.secret) payload.secret = form.secret
        else if (removerSecret) payload.secret = null
      } else {
        payload.senha = form.senha || null
        payload.secret = form.secret || null
      }

      const res = await fetch(
        conta ? `/api/admin/contas-servicos/${conta.id}` : "/api/admin/contas-servicos",
        {
          method: conta ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || "Erro ao salvar conta")
        return
      }
      toast.success(conta ? "Conta atualizada" : "Conta criada")
      setForm((prev) => ({ ...prev, senha: "", secret: "" }))
      onSalvo(data)
    } catch {
      toast.error("Erro de conexão ao salvar conta")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-end">
        <div>
          <label
            htmlFor="conta-tipo"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Serviço ou equipamento
          </label>
          <select
            id="conta-tipo"
            value={form.tipo}
            onChange={(e) => atualizar("tipo", e.target.value)}
            className={CAMPO_CLASSE}
          >
            {CATEGORIAS_CONTA.map((categoria) => (
              <optgroup key={categoria.id} label={categoria.label}>
                {servicosPorCategoria(categoria.id).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <ServicoLogo tipo={form.tipo} size={40} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="conta-nome"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Nome da conta <span className="text-red-500">*</span>
          </label>
          <input
            id="conta-nome"
            value={form.nome}
            onChange={(e) => atualizar("nome", e.target.value)}
            placeholder="Ex.: Google principal ou Router da matriz"
            required
            maxLength={120}
            className={CAMPO_CLASSE}
          />
        </div>
        <div>
          <label
            htmlFor="conta-usuario"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Usuário / Email
          </label>
          <input
            id="conta-usuario"
            value={form.usuario}
            onChange={(e) => atualizar("usuario", e.target.value)}
            placeholder="Ex.: admin@empresa.com"
            maxLength={255}
            className={CAMPO_CLASSE}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="conta-senha"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Senha {conta?.temSenha && "(deixe em branco para manter)"}
          </label>
          <input
            id="conta-senha"
            type="password"
            autoComplete="new-password"
            value={form.senha}
            onChange={(e) => {
              atualizar("senha", e.target.value)
              setRemoverSenha(false)
            }}
            placeholder={conta?.temSenha ? "••••••••" : "Senha de acesso"}
            className={CAMPO_CLASSE}
          />
          {conta?.temSenha && (
            <button
              type="button"
              onClick={() => {
                setRemoverSenha((v) => !v)
                atualizar("senha", "")
              }}
              className="mt-1.5 inline-flex items-center gap-1 text-xs text-red-600 hover:underline dark:text-red-400"
            >
              <Trash2 size={12} />
              {removerSenha ? "Senha será removida (clique para cancelar)" : "Remover senha salva"}
            </button>
          )}
        </div>
        <div>
          <label
            htmlFor="conta-secret"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Secret / Token / 2FA {conta?.temSecret && "(deixe em branco para manter)"}
          </label>
          <input
            id="conta-secret"
            type="password"
            autoComplete="off"
            value={form.secret}
            onChange={(e) => {
              atualizar("secret", e.target.value)
              setRemoverSecret(false)
            }}
            placeholder={conta?.temSecret ? "••••••••" : "Chave API, token ou código 2FA"}
            className={CAMPO_CLASSE}
          />
          {conta?.temSecret && (
            <button
              type="button"
              onClick={() => {
                setRemoverSecret((v) => !v)
                atualizar("secret", "")
              }}
              className="mt-1.5 inline-flex items-center gap-1 text-xs text-red-600 hover:underline dark:text-red-400"
            >
              <Trash2 size={12} />
              {removerSecret ? "Secret será removido (clique para cancelar)" : "Remover secret salvo"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_150px] gap-4">
        <div>
          <label
            htmlFor="conta-url"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            URL / Endereço de acesso
          </label>
          <input
            id="conta-url"
            type="text"
            value={form.url}
            onChange={(e) => atualizar("url", e.target.value)}
            placeholder="https://accounts.google.com, 192.168.1.1, mqtt://broker ou ssh://servidor"
            maxLength={500}
            className={CAMPO_CLASSE}
          />
        </div>
        <div>
          <label
            htmlFor="conta-porta"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Porta
          </label>
          <input
            id="conta-porta"
            type="number"
            inputMode="numeric"
            min={1}
            max={65535}
            value={form.porta}
            onChange={(e) => atualizar("porta", e.target.value)}
            placeholder="Ex.: 1883"
            className={CAMPO_CLASSE}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="conta-descricao"
          className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          Descrição
        </label>
        <textarea
          id="conta-descricao"
          value={form.descricao}
          onChange={(e) => atualizar("descricao", e.target.value)}
          rows={2}
          placeholder="Para que esta conta é usada"
          className={`${CAMPO_CLASSE} h-auto py-2`}
        />
      </div>

      <div>
        <label
          htmlFor="conta-observacao"
          className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          Observação
        </label>
        <textarea
          id="conta-observacao"
          value={form.observacao}
          onChange={(e) => atualizar("observacao", e.target.value)}
          rows={3}
          placeholder="Notas internas, titular, recuperação, cuidados..."
          className={`${CAMPO_CLASSE} h-auto py-2`}
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={form.ativo}
          onChange={(e) => atualizar("ativo", e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
        />
        Conta ativa
      </label>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={salvando}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {salvando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {conta ? "Salvar alterações" : "Criar conta"}
        </button>
      </div>
    </form>
  )
}
