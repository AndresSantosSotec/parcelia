import { ComponentProps, useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: ComponentProps<"input">) {
  const isControlledNumber = type === "number" && props.value !== undefined
  const [numberDraft, setNumberDraft] = useState(() => String(props.value ?? ""))
  const numberFocused = useRef(false)

  useEffect(() => {
    if (isControlledNumber && !numberFocused.current) {
      setNumberDraft(String(props.value ?? ""))
    }
  }, [isControlledNumber, props.value])

  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className
      )}
      {...props}
      value={isControlledNumber ? numberDraft : props.value}
      onFocus={(event) => {
        if (isControlledNumber) {
          numberFocused.current = true
          setNumberDraft(String(props.value ?? ""))
        }
        props.onFocus?.(event)
      }}
      onChange={(event) => {
        if (isControlledNumber) setNumberDraft(event.target.value)
        props.onChange?.(event)
      }}
      onBlur={(event) => {
        numberFocused.current = false
        if (isControlledNumber) setNumberDraft(String(props.value ?? ""))
        props.onBlur?.(event)
      }}
    />
  )
}

export { Input }
