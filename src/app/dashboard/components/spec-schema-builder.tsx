"use client"

import { useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus, Trash2, ChevronRight } from "lucide-react"

export interface SpecNode {
  key: string
  label: string
  type: "text" | "number" | "boolean" | "select" | "group"
  required: boolean
  options?: string[]
  children?: SpecNode[]
}

const FIELD_TYPES: SpecNode["type"][] = [
  "text",
  "number",
  "boolean",
  "select",
  "group",
]

const MAX_DEPTH = 10
const MAX_BREADTH = 2

function makeEmptyNode(): SpecNode {
  return { key: "", label: "", type: "text", required: false }
}

interface SpecNodeEditorProps {
  node: SpecNode
  depth: number
  onChange: (updated: SpecNode) => void
  onRemove: () => void
}

function SpecNodeEditor({
  node,
  depth,
  onChange,
  onRemove,
}: SpecNodeEditorProps) {
  const updateField = useCallback(
    <K extends keyof SpecNode>(field: K, value: SpecNode[K]) => {
      const updated = { ...node, [field]: value }
      if (field === "type" && value === "group" && !updated.children) {
        updated.children = []
      }
      if (field === "type" && value !== "group") {
        delete updated.children
      }
      if (field === "type" && value === "select" && !updated.options) {
        updated.options = [""]
      }
      if (field === "type" && value !== "select") {
        delete updated.options
      }
      onChange(updated)
    },
    [node, onChange]
  )

  const addChild = useCallback(() => {
    if (!node.children || node.children.length >= MAX_BREADTH) return
    onChange({ ...node, children: [...node.children, makeEmptyNode()] })
  }, [node, onChange])

  const updateChild = useCallback(
    (idx: number, child: SpecNode) => {
      const children = [...(node.children ?? [])]
      children[idx] = child
      onChange({ ...node, children })
    },
    [node, onChange]
  )

  const removeChild = useCallback(
    (idx: number) => {
      const children = (node.children ?? []).filter((_, i) => i !== idx)
      onChange({ ...node, children })
    },
    [node, onChange]
  )

  const updateOption = useCallback(
    (idx: number, value: string) => {
      const opts = [...(node.options ?? [])]
      opts[idx] = value
      onChange({ ...node, options: opts })
    },
    [node, onChange]
  )

  const addOption = useCallback(() => {
    onChange({ ...node, options: [...(node.options ?? []), ""] })
  }, [node, onChange])

  const removeOption = useCallback(
    (idx: number) => {
      onChange({
        ...node,
        options: (node.options ?? []).filter((_, i) => i !== idx),
      })
    },
    [node, onChange]
  )

  return (
    <div
      className="border rounded-md p-3 space-y-2 bg-muted/20"
      style={{ marginLeft: depth > 0 ? 16 : 0 }}
    >
      <div className="flex items-center gap-2">
        {depth > 0 && (
          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
        )}
        <span className="text-xs text-muted-foreground shrink-0">
          D{depth}
        </span>
        <Input
          value={node.key}
          onChange={(e) => updateField("key", e.target.value)}
          placeholder="key"
          className="h-8 text-xs flex-1"
        />
        <Input
          value={node.label}
          onChange={(e) => updateField("label", e.target.value)}
          placeholder="label"
          className="h-8 text-xs flex-1"
        />
        <select
          value={node.type}
          onChange={(e) =>
            updateField("type", e.target.value as SpecNode["type"])
          }
          className="h-8 rounded-md border bg-background px-2 text-xs"
        >
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs whitespace-nowrap">
          <input
            type="checkbox"
            checked={node.required}
            onChange={(e) => updateField("required", e.target.checked)}
          />
          Req
        </label>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>
      </div>

      {node.type === "select" && (
        <div className="pl-4 space-y-1">
          <span className="text-xs text-muted-foreground">Options:</span>
          {(node.options ?? []).map((opt, i) => (
            <div key={i} className="flex items-center gap-1">
              <Input
                value={opt}
                onChange={(e) => updateOption(i, e.target.value)}
                placeholder={`option ${i + 1}`}
                className="h-7 text-xs"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => removeOption(i)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 text-xs"
            onClick={addOption}
          >
            + option
          </Button>
        </div>
      )}

      {node.type === "group" && (
        <div className="space-y-2 pl-2 border-l-2 border-muted">
          {(node.children ?? []).map((child, idx) => (
            <SpecNodeEditor
              key={idx}
              node={child}
              depth={depth + 1}
              onChange={(updated) => updateChild(idx, updated)}
              onRemove={() => removeChild(idx)}
            />
          ))}
          {depth + 1 < MAX_DEPTH &&
            (node.children ?? []).length < MAX_BREADTH && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={addChild}
              >
                <Plus className="h-3 w-3 mr-1" />
                Add child ({(node.children ?? []).length}/{MAX_BREADTH})
              </Button>
            )}
        </div>
      )}
    </div>
  )
}

interface SpecSchemaBuilderProps {
  value: SpecNode[]
  onChange: (schema: SpecNode[]) => void
}

export function SpecSchemaBuilder({ value: rawValue, onChange }: SpecSchemaBuilderProps) {
  const value: SpecNode[] = Array.isArray(rawValue) ? rawValue : []

  const addRoot = useCallback(() => {
    onChange([...value, makeEmptyNode()])
  }, [value, onChange])

  const updateNode = useCallback(
    (idx: number, updated: SpecNode) => {
      const next = [...value]
      next[idx] = updated
      onChange(next)
    },
    [value, onChange]
  )

  const removeNode = useCallback(
    (idx: number) => {
      onChange(value.filter((_, i) => i !== idx))
    },
    [value, onChange]
  )

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Spec Schema (optional)</span>
        <span className="text-xs text-muted-foreground">
          depth max {MAX_DEPTH} | breadth max {MAX_BREADTH}
        </span>
      </div>
      {value.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No spec fields defined. Add one to enforce product attribute structure.
        </p>
      )}
      {value.map((node, idx) => (
        <SpecNodeEditor
          key={idx}
          node={node}
          depth={0}
          onChange={(updated) => updateNode(idx, updated)}
          onRemove={() => removeNode(idx)}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={addRoot}
      >
        <Plus className="h-3.5 w-3.5 mr-1" />
        Add spec field
      </Button>
    </div>
  )
}
