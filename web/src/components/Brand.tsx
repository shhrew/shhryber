import { Radar } from 'lucide-react'

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Radar className="size-4.5" />
      </div>
      <span className="font-semibold tracking-tight">shhryber</span>
    </div>
  )
}
