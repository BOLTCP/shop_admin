"use client"

import { useCallback } from "react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import type { SpecNode } from "./spec-schema-builder"

interface SpecFieldsEditorProps {
  schema: SpecNode[]
  value: Record<string, unknown>
  onChange: (specs: Record<string, unknown>) => void
  errors?: Record<string, string>
}

/**
 * Renders dynamic form inputs for product specs based on the category's spec_schema.
 * Handles flat + nested (group) fields. Validates required fields via `errors` prop.
 */
export function SpecFieldsEditor({
  schema,
  value,
  onChange,
  errors,
}: SpecFieldsEditorProps) {
  const setField = useCallback(
    (key: string, fieldValue: unknown) => {
      onChange({ ...value, [key]: fieldValue })
    },
    [value, onChange]
  )

  if (schema.length === 0) return null

  return (
    <div className="space-y-3">
      <span className="text-sm font-medium">
        Product Specs ({schema.length} fields)
      </span>
      {schema.map((node) => (
        <SpecFieldInput
          key={node.key}
          node={node}
          value={value}
          onChange={onChange}
          errors={errors}
          prefix=""
        />
      ))}
    </div>
  )
}

function SpecFieldInput({
  node,
  value,
  onChange,
  errors,
  prefix,
}: {
  node: SpecNode
  value: Record<string, unknown>
  onChange: (specs: Record<string, unknown>) => void
  errors?: Record<string, string>
  prefix: string
}) {
  const fullKey = prefix ? `${prefix}.${node.key}` : node.key
  const fieldValue = value[fullKey]
  const error = errors?.[fullKey]

  const setField = useCallback(
    (v: unknown) => {
      onChange({ ...value, [fullKey]: v })
    },
    [value, onChange, fullKey]
  )

  if (node.type === "group") {
    return (
      <div className="border rounded-md p-3 space-y-2 bg-muted/20">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium">{node.label || node.key}</span>
          {node.required && (
            <Badge variant="outline" className="text-[10px] h-4">req</Badge>
          )}
        </div>
        {(node.children ?? []).map((child) => (
          <SpecFieldInput
            key={child.key}
            node={child}
            value={value}
            onChange={onChange}
            errors={errors}
            prefix={fullKey}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <label className="text-xs text-muted-foreground">
          {node.label || node.key}
          {node.required && <span className="text-destructive ml-0.5">*</span>}
        </label>
        <span className="text-[10px] text-muted-foreground/60">[{node.type}]</span>
      </div>

      {node.type === "text" && (
        <Input
          value={(fieldValue as string) ?? ""}
          onChange={(e) => setField(e.target.value)}
          placeholder={node.label || node.key}
          className="h-8 text-sm"
        />
      )}

      {node.type === "number" && (
        <Input
          type="number"
          value={(fieldValue as string) ?? ""}
          onChange={(e) => setField(e.target.value ? Number(e.target.value) : "")}
          placeholder={node.label || node.key}
          className="h-8 text-sm"
        />
      )}

      {node.type === "boolean" && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!fieldValue}
            onChange={(e) => setField(e.target.checked)}
            className="rounded"
          />
          {node.label || node.key}
        </label>
      )}

      {node.type === "select" && (
        <select
          value={(fieldValue as string) ?? ""}
          onChange={(e) => setField(e.target.value)}
          className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">-- select --</option>
          {(node.options ?? []).map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )}

      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </div>
  )
}

// ─── Utilities ────────────────────────────────────────────────────────────────

/**
 * Merge spec_schema arrays from ancestor categories (root → leaf).
 * Later entries override earlier ones by `key`.
 */
export function mergeSpecSchemas(schemas: (SpecNode[] | null | undefined)[]): SpecNode[] {
  const map = new Map<string, SpecNode>()
  for (const schema of schemas) {
    if (!Array.isArray(schema)) continue
    for (const node of schema) {
      map.set(node.key, node)
    }
  }
  return Array.from(map.values())
}

/**
 * Validate specs against a merged schema. Returns error map (key → message).
 * Empty map = valid.
 */
export function validateSpecs(
  schema: SpecNode[],
  specs: Record<string, unknown>,
  prefix = ""
): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const node of schema) {
    const fullKey = prefix ? `${prefix}.${node.key}` : node.key
    const val = specs[fullKey]

    if (node.required) {
      if (val === undefined || val === null || val === "") {
        errors[fullKey] = `${node.label || node.key} is required`
      }
    }

    if (node.type === "group" && node.children) {
      Object.assign(errors, validateSpecs(node.children, specs, fullKey))
    }
  }

  return errors
}
