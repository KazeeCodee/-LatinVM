"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Input } from "./input";

export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const target = props.name === "confirmPassword" ? "confirmación" : "contraseña";
  const label = (visible ? "Ocultar " : "Mostrar ") + target;
  return (
    <span className="relative block min-w-0">
      <Input autoComplete="new-password" {...props} type={visible ? "text" : "password"} className={cn(className, "pr-11")} />
      <Button type="button" variant="ghost" size="icon-sm" disabled={props.disabled} aria-controls={props.id}
        aria-label={label} title={label} onClick={() => setVisible(!visible)}
        className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground hover:text-foreground">
        <Icon aria-hidden />
      </Button>
    </span>
  );
}
